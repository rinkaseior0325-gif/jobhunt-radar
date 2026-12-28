import type { ApplicationStatus, EmailCategory } from "../types";

export interface ClassificationResult {
  category: EmailCategory;
  confidence: number;
  detectedCompany?: string;
  detectedRole?: string;
  extractedLinks?: string[];
  rationale: string;
}

const CATEGORY_TO_STATUS: Partial<Record<EmailCategory, ApplicationStatus>> = {
  applied: "applied",
  assessment: "assessment",
  interview: "interview",
  offer: "offer",
  rejected: "rejected",
};

const STATUS_RANK: Record<ApplicationStatus, number> = {
  new: 0,
  saved: 1,
  applied: 2,
  assessment: 3,
  interview: 4,
  offer: 5,
  rejected: 5,
  ghosted: 2,
};

export function mapCategoryToStatus(category: EmailCategory): ApplicationStatus | null {
  return CATEGORY_TO_STATUS[category] ?? null;
}

export function shouldAdvanceStatus(
  current: ApplicationStatus,
  incoming: ApplicationStatus
): boolean {
  // Never overwrite an offer with a stale application confirmation
  if (current === "offer" && incoming !== "offer") return false;
  if (incoming === "rejected" && current !== "offer") return true;
  return STATUS_RANK[incoming] >= STATUS_RANK[current];
}

function extractCompanyFromSender(from: string, subject: string): string | undefined {
  // Check "at <Company>" or "with <Company>" in subject
  const subjMatch = subject.match(/\b(?:at|with|from|to)\s+([A-Z][A-Za-z0-9&.'\- ]{1,38})(?:\s*[-–—|,.]|$)/);
  if (subjMatch?.[1]) {
    const cleaned = subjMatch[1].trim();
    if (!/^(your|our|the|this|my|a|an|interview|application)$/i.test(cleaned)) {
      return cleaned;
    }
  }

  // Fallback to sender domain (ignore generic job boards)
  const emailMatch = from.match(/@([a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/);
  if (emailMatch?.[1]) {
    const domain = emailMatch[1].toLowerCase();
    if (
      /gmail\.com|yahoo\.com|outlook\.com|linkedin\.com|jobsdb\.com|indeed\.com|greenhouse\.io|lever\.co|ashbyhq\.com|workday\.com/.test(
        domain
      )
    ) {
      const displayMatch = from.match(/^"?([^"<]+)"?\s*</);
      if (displayMatch?.[1]) {
        return displayMatch[1].replace(/\s*(recruiting|careers|talent|hr|team|no-reply|noreply)\s*/gi, "").trim() || undefined;
      }
      return undefined;
    }
    const base = domain.split(".")[0];
    return base ? base.charAt(0).toUpperCase() + base.slice(1) : undefined;
  }
  return undefined;
}

function extractRoleFromSubject(subject: string): string | undefined {
  const match =
    subject.match(/(?:for|role:|position:|—|-)\s*(?:the\s+)?([A-Z][A-Za-z0-9/()&., \-]{3,55})(?:\s+at\s+|\s+with\s+|$)/) ||
    subject.match(/application[:\s]+([A-Z][A-Za-z0-9/()&., \-]{3,55})/i);
  if (!match?.[1]) return undefined;
  const candidate = match[1].trim();
  if (/thank you|your application|interview|update/i.test(candidate)) return undefined;
  return candidate;
}

function extractJobLinks(text: string): string[] {
  const regex = /https?:\/\/[^\s"'<>]+(?:linkedin\.com\/jobs|jobsdb\.com|greenhouse\.io|lever\.co|ashbyhq\.com|careers)[^\s"'<>]*/gi;
  return Array.from(new Set(text.match(regex) ?? [])).slice(0, 10);
}

export function classifyJobEmail(input: {
  from: string;
  subject: string;
  snippet: string;
  bodyText?: string;
}): ClassificationResult {
  const text = `${input.subject}\n${input.snippet}\n${input.bodyText ?? ""}`.toLowerCase();
  const detectedCompany = extractCompanyFromSender(input.from, input.subject);
  const detectedRole = extractRoleFromSubject(input.subject);
  const extractedLinks = extractJobLinks(`${input.snippet}\n${input.bodyText ?? ""}`);

  // 1. Job alert digests (LinkedIn / JobsDB)
  if (
    /jobalerts|job alert|new jobs? matching|recommended jobs|jobs you may be interested/i.test(
      `${input.from} ${text}`
    )
  ) {
    return {
      category: "job_alert",
      confidence: 0.94,
      detectedCompany: /linkedin/i.test(input.from)
        ? "LinkedIn"
        : /jobsdb/i.test(input.from)
        ? "JobsDB"
        : detectedCompany,
      extractedLinks,
      rationale: "Detected automated job alert email digest; extracted links for fetcher review.",
    };
  }

  // 2. Offer (highest stakes — check before generic interview/update)
  if (
    /\b(job offer|offer of employment|formal offer|pleased to extend an offer|offer letter|compensation package|welcome to the team)\b/.test(
      text
    )
  ) {
    return {
      category: "offer",
      confidence: 0.95,
      detectedCompany,
      detectedRole,
      rationale: "Matched employment offer keywords (offer letter / extend an offer / welcome to the team).",
    };
  }

  // 3. Rejection
  if (
    /\b(unfortunately|regret to inform|not moving forward|will not be proceeding|other candidates|position has been filled|decided to pursue other|unable to offer you)\b/.test(
      text
    )
  ) {
    return {
      category: "rejected",
      confidence: 0.93,
      detectedCompany,
      detectedRole,
      rationale: "Matched rejection phrasing (not moving forward / other candidates / regret to inform).",
    };
  }

  // 4. Interview invitation / scheduling
  if (
    /\b(invitation to interview|schedule (?:a|an|your) (?:call|interview|chat|screen)|would love to (?:chat|speak|interview)|interview confirmation|technical screen|hiring manager (?:call|interview)|availability for (?:a|an) interview|calendly|zoom interview|google meet)\b/.test(
      text
    )
  ) {
    return {
      category: "interview",
      confidence: 0.92,
      detectedCompany,
      detectedRole,
      rationale: "Matched interview invitation or scheduling keywords.",
    };
  }

  // 5. Assessment / coding test
  if (
    /\b(online assessment|coding (?:challenge|test|assessment)|hackerrank|codility|take[- ]home (?:assignment|task|project)|case study|skills assessment)\b/.test(
      text
    )
  ) {
    return {
      category: "assessment",
      confidence: 0.91,
      detectedCompany,
      detectedRole,
      rationale: "Matched assessment / coding challenge / take-home keywords.",
    };
  }

  // 6. Application confirmation
  if (
    /\b(thank you for applying|thanks for applying|application (?:has been )?(?:received|submitted|sent)|we(?:'ve| have) received your application|application confirmation)\b/.test(
      text
    )
  ) {
    return {
      category: "applied",
      confidence: 0.93,
      detectedCompany,
      detectedRole,
      rationale: "Matched application confirmation phrasing.",
    };
  }

  // 7. General status update / recruiter follow-up
  if (/\b(status of your application|application update|reviewing your application|recruiting team|talent acquisition|next steps)\b/.test(text)) {
    return {
      category: "update",
      confidence: 0.72,
      detectedCompany,
      detectedRole,
      rationale: "Matched general recruiting / application status update keywords.",
    };
  }

  return {
    category: "ignored",
    confidence: 0.4,
    detectedCompany,
    detectedRole,
    rationale: "No strong job-application status keywords detected.",
  };
}
