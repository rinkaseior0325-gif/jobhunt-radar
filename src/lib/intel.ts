import type { CompanyIntel, CompanyWatchTarget, SalaryInfo } from "./types";

const KNOWN_COMPANY_INTEL: Record<string, Partial<CompanyIntel>> = {
  stripe: {
    country: "United States (Global incl. APAC)",
    industry: "FinTech / Payments Infrastructure",
    size: "8,000+ employees",
    website: "https://stripe.com",
    fameScore: 95,
    fameSummary: "Globally respected payments infrastructure company with strong engineering culture.",
    cultureSummary: "Writing-centric, autonomous, rigorous technical standards.",
    environmentSummary: "Well-resourced tooling and strong peers; launch sprints can feel demanding.",
    toxicManagerSignal: "low",
    toxicManagerNotes: "Public reviews generally report competent, respectful managers (varies by team).",
    benefitsWellbeing: "Equity (RSUs), medical/dental, learning stipend, wellness budget.",
    otCulture: "occasional",
    otNotes: "Async-friendly overall; occasional late calls for US/APAC overlap.",
    pros: ["Top-tier engineering brand", "Strong total compensation", "High peer caliber"],
    cons: ["High expectations", "Cross-timezone calls from APAC"],
  },
  cloudflare: {
    country: "United States (Global)",
    industry: "Cloud & Cybersecurity",
    size: "4,000+ employees",
    website: "https://www.cloudflare.com",
    fameScore: 91,
    fameSummary: "Major internet infrastructure and security company known for deep systems engineering.",
    cultureSummary: "Technically ambitious, fast shipping, transparent external engineering blog.",
    environmentSummary: "Hybrid/global offices with strong technical ownership.",
    toxicManagerSignal: "low",
    toxicManagerNotes: "Generally positive peer culture; ask about team pace and on-call load.",
    benefitsWellbeing: "Equity, medical coverage, flexible PTO/leave policies depending on region.",
    otCulture: "occasional",
    otNotes: "Teams running core edge infrastructure may have structured on-call rotations.",
    pros: ["Interesting large-scale systems problems", "Strong global reputation"],
    cons: ["Fast iteration pace", "On-call expectations on infra teams"],
  },
  gitlab: {
    country: "United States / All-Remote Global",
    industry: "Developer Tools / DevSecOps",
    size: "2,000+ employees",
    website: "https://about.gitlab.com",
    fameScore: 88,
    fameSummary: "Pioneer of all-remote work and public handbook-driven transparency.",
    cultureSummary: "Async-first, written documentation culture, low meeting overhead.",
    environmentSummary: "Fully remote with home-office stipend.",
    toxicManagerSignal: "low",
    toxicManagerNotes: "Well-documented management practices via the public GitLab Handbook.",
    benefitsWellbeing: "Remote stipend, flexible hours, equity, wellness days.",
    otCulture: "rare",
    otNotes: "Strongly emphasizes async results over face time.",
    pros: ["True remote flexibility", "Clear public handbook", "Low OT culture"],
    cons: ["Requires strong self-management and written communication"],
  },
  airbnb: {
    country: "United States / Global",
    industry: "Travel & Marketplace Technology",
    size: "7,000+ employees",
    website: "https://careers.airbnb.com",
    fameScore: 93,
    fameSummary: "Global consumer marketplace with strong design and engineering reputation.",
    cultureSummary: "Product-driven, strong design craft, Live and Work Anywhere flexibility.",
    environmentSummary: "Modern tooling and structured release cycles.",
    toxicManagerSignal: "low",
    toxicManagerNotes: "Generally favorable employee sentiment on manager quality and team cohesion.",
    benefitsWellbeing: "Travel credits, equity, comprehensive medical, generous leave.",
    otCulture: "occasional",
    otNotes: "Structured seasonal releases can create short busy windows.",
    pros: ["Strong brand & compensation", "Flexible work policy"],
    cons: ["Competitive hiring bar", "Seasonal launch crunches"],
  },
};

export function buildCompanyIntel(
  companyName: string,
  target?: CompanyWatchTarget,
  fallbackIndustry = "Technology"
): CompanyIntel {
  const key = companyName.trim().toLowerCase();
  const known = KNOWN_COMPANY_INTEL[key];
  const nowIso = new Date().toISOString();

  if (known) {
    return {
      companyName,
      country: known.country || target?.country || "Global",
      industry: known.industry || target?.industry || fallbackIndustry,
      size: known.size,
      website: known.website,
      fameScore: known.fameScore ?? 80,
      fameSummary: known.fameSummary || "Recognized employer on your trustworthy company watchlist.",
      cultureSummary: known.cultureSummary || "Verify team-specific culture during hiring manager call.",
      environmentSummary: known.environmentSummary || "Standard professional environment.",
      toxicManagerSignal: known.toxicManagerSignal || "unknown",
      toxicManagerNotes: known.toxicManagerNotes || "Check Glassdoor, Blind, and local forums for team-level notes.",
      benefitsWellbeing: known.benefitsWellbeing || "Review full benefits package in offer stage.",
      otCulture: known.otCulture || "unknown",
      otNotes: known.otNotes || "Ask directly about typical working hours and on-call expectations.",
      generalComments: known.generalComments || [
        "Pre-seeded intelligence profile; configure GEMINI_API_KEY or OPENAI_API_KEY to fetch live summaries.",
      ],
      pros: known.pros || ["Direct official company career page"],
      cons: known.cons || ["Confirm exact team culture during interview"],
      sources: [
        ...(known.website ? [{ label: "Official Website", url: known.website }] : []),
        {
          label: "Search Glassdoor Reviews",
          url: `https://www.glassdoor.com/Search/results.htm?keyword=${encodeURIComponent(companyName)}`,
        },
        {
          label: "Search Reddit Sentiment",
          url: `https://www.reddit.com/search/?q=${encodeURIComponent(`${companyName} culture overtime interview`)}`,
        },
      ],
      updatedAt: nowIso,
    };
  }

  return {
    companyName,
    country: target?.country || "Unknown / Verify",
    industry: target?.industry || fallbackIndustry,
    fameScore: 55,
    fameSummary: "No cached reputation dossier yet. Use the research links below or enable AI enrichment.",
    cultureSummary: "Pending review lookup (Glassdoor / Blind / Reddit / LIHKG).",
    environmentSummary: "Pending verification during interview process.",
    toxicManagerSignal: "unknown",
    toxicManagerNotes: "No automated red-flag reviews cached yet — ask interviewers about team turnover.",
    benefitsWellbeing: "Check the job posting benefits section and confirm 13th-month / MPF / medical details.",
    otCulture: "unknown",
    otNotes: "Ask: 'What does a normal week look like during peak delivery?'",
    generalComments: [
      `Quick-check links generated for ${companyName} so you can verify OT, management style, and salary reports.`,
    ],
    pros: ["Review official listing details"],
    cons: ["Limited cached sentiment data"],
    sources: [
      {
        label: "Glassdoor Reviews",
        url: `https://www.glassdoor.com/Search/results.htm?keyword=${encodeURIComponent(companyName)}`,
      },
      {
        label: "Reddit / Community",
        url: `https://www.reddit.com/search/?q=${encodeURIComponent(`${companyName} working culture OT`)}`,
      },
      {
        label: "Google Salary Search",
        url: `https://www.google.com/search?q=${encodeURIComponent(`${companyName} salary Hong Kong Glassdoor`)}`,
      },
    ],
    updatedAt: nowIso,
  };
}

export async function enrichCompanyAndSalaryWithAI(
  companyName: string,
  title: string,
  location: string,
  description: string
): Promise<{
  intelPatch?: Partial<CompanyIntel>;
  salaryPatch?: Partial<SalaryInfo>;
}> {
  const geminiKey = process.env.GEMINI_API_KEY;
  if (!geminiKey) return {};

  const prompt = `You are a Hong Kong & global career research assistant. Return ONLY strict JSON (no markdown fences) for:
Company: ${companyName}
Role: ${title}
Location: ${location}
Job snippet: ${description.slice(0, 600)}

JSON shape:
{
  "country": "string",
  "industry": "string",
  "fameScore": number (0-100),
  "fameSummary": "string",
  "cultureSummary": "string",
  "environmentSummary": "string",
  "toxicManagerSignal": "low" | "moderate" | "elevated" | "unknown",
  "toxicManagerNotes": "string",
  "benefitsWellbeing": "string",
  "otCulture": "rare" | "occasional" | "common" | "heavy" | "unknown",
  "otNotes": "string",
  "pros": ["string"],
  "cons": ["string"],
  "salaryMinHKDMonthly": number | null,
  "salaryMaxHKDMonthly": number | null,
  "salaryConfidence": "high" | "medium" | "low",
  "salaryBasis": "string"
}`;

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(geminiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { responseMimeType: "application/json", temperature: 0.2 },
        }),
      }
    );
    if (!res.ok) return {};
    const json = await res.json();
    const text = json?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) return {};
    const parsed = JSON.parse(text);

    return {
      intelPatch: {
        country: parsed.country,
        industry: parsed.industry,
        fameScore: typeof parsed.fameScore === "number" ? parsed.fameScore : undefined,
        fameSummary: parsed.fameSummary,
        cultureSummary: parsed.cultureSummary,
        environmentSummary: parsed.environmentSummary,
        toxicManagerSignal: parsed.toxicManagerSignal,
        toxicManagerNotes: parsed.toxicManagerNotes,
        benefitsWellbeing: parsed.benefitsWellbeing,
        otCulture: parsed.otCulture,
        otNotes: parsed.otNotes,
        pros: Array.isArray(parsed.pros) ? parsed.pros : undefined,
        cons: Array.isArray(parsed.cons) ? parsed.cons : undefined,
      },
      salaryPatch:
        parsed.salaryMinHKDMonthly && parsed.salaryMaxHKDMonthly
          ? {
              min: Math.round(parsed.salaryMinHKDMonthly),
              max: Math.round(parsed.salaryMaxHKDMonthly),
              currency: "HKD",
              period: "month",
              isEstimated: true,
              confidence: parsed.salaryConfidence || "medium",
              basis: parsed.salaryBasis || "AI-estimated market range.",
            }
          : undefined,
    };
  } catch {
    return {};
  }
}
