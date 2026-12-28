import { NextRequest, NextResponse } from "next/server";
import {
  classifyJobEmail,
  mapCategoryToStatus,
  shouldAdvanceStatus,
} from "@/lib/gmail/classifier";
import { syncGmailMessages } from "@/lib/gmail/client";
import {
  getSettings,
  listApplications,
  upsertApplication,
  upsertCapturedEmail,
} from "@/lib/store";
import type { CapturedEmail, TrackedApplication } from "@/lib/types";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));

    // Optional test-classifier mode so users can try email classification without OAuth yet
    if (body?.mode === "simulate") {
      const from = String(body.from || "recruiting@example.com");
      const subject = String(body.subject || "");
      const snippet = String(body.snippet || "");
      if (!subject) {
        return NextResponse.json({ error: "subject is required" }, { status: 400 });
      }
      const result = classifyJobEmail({ from, subject, snippet });
      const now = new Date().toISOString();
      const emailRecord: CapturedEmail = {
        id: `em-sim-${Date.now()}`,
        gmailMessageId: `sim-${Date.now()}`,
        from,
        subject,
        snippet,
        receivedAt: now,
        category: result.category,
        confidence: result.confidence,
        detectedCompany: result.detectedCompany,
        detectedRole: result.detectedRole,
        extractedLinks: result.extractedLinks,
        rationale: result.rationale,
      };

      const nextStatus = mapCategoryToStatus(result.category);
      let updatedApp: TrackedApplication | undefined;
      if (nextStatus && result.detectedCompany) {
        const apps = await listApplications();
        const found = apps.find((a) =>
          a.company.toLowerCase().includes(result.detectedCompany!.toLowerCase()) ||
          result.detectedCompany!.toLowerCase().includes(a.company.toLowerCase())
        );
        if (found) {
          if (shouldAdvanceStatus(found.status, nextStatus)) {
            found.status = nextStatus;
            found.autoUpdatedByGmail = true;
          }
          found.lastEmailAt = now;
          found.timeline = [
            {
              id: `ev-${Date.now()}`,
              type: "gmail_event",
              category: result.category,
              title: `Gmail (test): ${result.category.toUpperCase()}`,
              detail: subject,
              timestamp: now,
              emailId: emailRecord.id,
            },
            ...found.timeline,
          ];
          updatedApp = await upsertApplication(found);
          emailRecord.matchedApplicationId = found.id;
        }
      }

      if (result.category !== "ignored") {
        await upsertCapturedEmail(emailRecord);
      }

      return NextResponse.json({
        mode: "simulate",
        classification: result,
        email: emailRecord,
        updatedApplication: updatedApp,
      });
    }

    const settings = await getSettings();
    const syncResult = await syncGmailMessages(settings.gmailLookbackDays || 30);
    return NextResponse.json(syncResult);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gmail sync failed" },
      { status: 500 }
    );
  }
}
