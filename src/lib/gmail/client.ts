import { google } from "googleapis";
import { decryptSecret, encryptSecret } from "../crypto";
import {
  getGmailState,
  listApplications,
  listCapturedEmails,
  saveGmailState,
  upsertApplication,
  upsertCapturedEmail,
} from "../store";
import type { CapturedEmail, TrackedApplication } from "../types";
import {
  classifyJobEmail,
  mapCategoryToStatus,
  shouldAdvanceStatus,
} from "./classifier";

export const GMAIL_SCOPES = [
  "https://www.googleapis.com/auth/gmail.readonly",
  "https://www.googleapis.com/auth/userinfo.email",
];

function getRedirectUri(): string {
  if (process.env.GOOGLE_REDIRECT_URI) return process.env.GOOGLE_REDIRECT_URI;
  const base = (process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000").replace(/\/$/, "");
  return `${base}/api/auth/gmail/callback`;
}

export function createOAuthClient() {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  if (!clientId || !clientSecret) {
    throw new Error("Google OAuth is not configured. Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET.");
  }
  return new google.auth.OAuth2(clientId, clientSecret, getRedirectUri());
}

export function getGmailAuthUrl(state = "jobhunt-radar"): string {
  const oauth2 = createOAuthClient();
  return oauth2.generateAuthUrl({
    access_type: "offline",
    prompt: "consent",
    scope: GMAIL_SCOPES,
    state,
  });
}

export async function exchangeCodeAndSaveTokens(code: string): Promise<{ email?: string }> {
  const oauth2 = createOAuthClient();
  const { tokens } = await oauth2.getToken(code);
  oauth2.setCredentials(tokens);

  let email: string | undefined;
  try {
    const oauthApi = google.oauth2({ version: "v2", auth: oauth2 });
    const me = await oauthApi.userinfo.get();
    email = me.data.email ?? undefined;
  } catch {
    // Email lookup is optional
  }

  await saveGmailState({
    connected: true,
    email,
    connectedAt: new Date().toISOString(),
    encryptedTokens: encryptSecret(JSON.stringify(tokens)),
    isConfigured: true,
  });

  return { email };
}

function getHeader(headers: Array<{ name?: string | null; value?: string | null }>, name: string): string {
  return headers.find((h) => h.name?.toLowerCase() === name.toLowerCase())?.value ?? "";
}

function decodeBody(payload?: {
  body?: { data?: string | null } | null;
  parts?: Array<{ mimeType?: string | null; body?: { data?: string | null } | null }>;
}): string {
  if (!payload) return "";
  if (payload.body?.data) {
    return Buffer.from(payload.body.data, "base64url").toString("utf8");
  }
  const textPart = payload.parts?.find((p) => p.mimeType === "text/plain" && p.body?.data);
  if (textPart?.body?.data) {
    return Buffer.from(textPart.body.data, "base64url").toString("utf8");
  }
  const htmlPart = payload.parts?.find((p) => p.mimeType === "text/html" && p.body?.data);
  if (htmlPart?.body?.data) {
    return Buffer.from(htmlPart.body.data, "base64url")
      .toString("utf8")
      .replace(/<[^>]+>/g, " ");
  }
  return "";
}

function findMatchingApplication(
  applications: TrackedApplication[],
  company?: string,
  role?: string
): TrackedApplication | undefined {
  if (!company && !role) return undefined;
  const c = company?.toLowerCase() ?? "";
  const r = role?.toLowerCase() ?? "";
  return applications.find((app) => {
    const appC = app.company.toLowerCase();
    const appT = app.title.toLowerCase();
    const companyHit = c && (appC.includes(c) || c.includes(appC));
    const roleHit = r && (appT.includes(r.split(" ")[0] || "") || r.includes(appT.split(" ")[0] || ""));
    return companyHit || (roleHit && appC.length > 0 && c.length === 0);
  });
}

export async function syncGmailMessages(lookbackDays = 30): Promise<{
  scanned: number;
  captured: number;
  applicationsUpdated: number;
  summary: string;
}> {
  const gmailState = await getGmailState();
  if (!gmailState.connected || !gmailState.encryptedTokens) {
    return {
      scanned: 0,
      captured: 0,
      applicationsUpdated: 0,
      summary: "Gmail is not connected yet. Connect your Google account in the Gmail Sync Center.",
    };
  }

  const oauth2 = createOAuthClient();
  const tokens = JSON.parse(decryptSecret(gmailState.encryptedTokens));
  oauth2.setCredentials(tokens);

  const gmail = google.gmail({ version: "v1", auth: oauth2 });
  const query = `newer_than:${Math.max(1, Math.min(lookbackDays, 180))}d (application OR interview OR offer OR assessment OR "moving forward" OR unfortunately OR jobsdb OR linkedin OR recruiting OR "thank you for applying")`;

  const listRes = await gmail.users.messages.list({
    userId: "me",
    q: query,
    maxResults: 40,
  });

  const messageRefs = listRes.data.messages ?? [];
  const existingEmails = await listCapturedEmails();
  const seenGmailIds = new Set(existingEmails.map((e) => e.gmailMessageId));
  const applications = await listApplications();

  let captured = 0;
  let applicationsUpdated = 0;

  for (const ref of messageRefs) {
    if (!ref.id || seenGmailIds.has(ref.id)) continue;

    const full = await gmail.users.messages.get({
      userId: "me",
      id: ref.id,
      format: "full",
    });

    const headers = full.data.payload?.headers ?? [];
    const from = getHeader(headers, "From");
    const subject = getHeader(headers, "Subject") || "(No subject)";
    const dateHeader = getHeader(headers, "Date");
    const receivedAt = dateHeader ? new Date(dateHeader).toISOString() : new Date().toISOString();
    const snippet = full.data.snippet ?? "";
    const bodyText = decodeBody(full.data.payload).slice(0, 4000);

    const classified = classifyJobEmail({ from, subject, snippet, bodyText });
    if (classified.category === "ignored") continue;

    let matchedApp = findMatchingApplication(
      applications,
      classified.detectedCompany,
      classified.detectedRole
    );

    const nextStatus = mapCategoryToStatus(classified.category);
    const emailRecord: CapturedEmail = {
      id: `em-${ref.id}`,
      gmailMessageId: ref.id,
      threadId: full.data.threadId ?? undefined,
      from,
      subject,
      snippet,
      receivedAt,
      category: classified.category,
      confidence: classified.confidence,
      detectedCompany: classified.detectedCompany,
      detectedRole: classified.detectedRole,
      extractedLinks: classified.extractedLinks,
      rationale: classified.rationale,
    };

    if (nextStatus && (matchedApp || classified.detectedCompany)) {
      if (!matchedApp) {
        matchedApp = {
          id: `app-gmail-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
          company: classified.detectedCompany || "Unknown Company",
          title: classified.detectedRole || subject.slice(0, 60),
          status: nextStatus,
          notes: "Auto-created from Gmail status email.",
          appliedAt: nextStatus === "applied" ? receivedAt : undefined,
          lastUpdatedAt: new Date().toISOString(),
          lastEmailAt: receivedAt,
          autoUpdatedByGmail: true,
          timeline: [],
        };
        applications.unshift(matchedApp);
      }

      if (shouldAdvanceStatus(matchedApp.status, nextStatus)) {
        matchedApp.status = nextStatus;
        matchedApp.autoUpdatedByGmail = true;
      }
      matchedApp.lastEmailAt = receivedAt;
      matchedApp.timeline = [
        {
          id: `ev-${ref.id}`,
          type: "gmail_event",
          category: classified.category,
          title: `Gmail: ${classified.category.toUpperCase()}`,
          detail: `${subject} (from ${from})`,
          timestamp: receivedAt,
          emailId: emailRecord.id,
        },
        ...matchedApp.timeline,
      ];

      await upsertApplication(matchedApp);
      emailRecord.matchedApplicationId = matchedApp.id;
      applicationsUpdated++;
    }

    await upsertCapturedEmail(emailRecord);
    captured++;
  }

  const summary = `Scanned ${messageRefs.length} messages · captured ${captured} new job emails · updated ${applicationsUpdated} tracked applications.`;
  await saveGmailState({
    ...gmailState,
    lastSyncedAt: new Date().toISOString(),
    lastSyncSummary: summary,
  });

  return {
    scanned: messageRefs.length,
    captured,
    applicationsUpdated,
    summary,
  };
}
