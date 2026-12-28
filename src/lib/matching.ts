import type {
  JobPosting,
  MatchBreakdown,
  SalaryInfo,
  SearchSettings,
  UserProfile,
} from "./types";

const RED_FLAG_PATTERNS: { pattern: RegExp; label: string }[] = [
  { pattern: /\bfast[- ]paced\b/i, label: '"fast-paced" — may indicate tight deadlines or crunch' },
  { pattern: /\bwear many hats\b/i, label: '"wear many hats" — scope may exceed one role' },
  { pattern: /\bwork hard[,\s]+play hard\b/i, label: '"work hard, play hard" — often correlates with long hours' },
  { pattern: /\bthrive under pressure\b/i, label: '"thrive under pressure" — potentially stressful workload' },
  { pattern: /\bunlimited overtime|ot required|frequent overtime\b/i, label: "Mentions overtime expectation" },
  { pattern: /\bsalary commensurate\b/i, label: '"salary commensurate with experience" — undisclosed pay' },
  { pattern: /\burgent(ly)?\s+(hiring|needed|required)?\b/i, label: '"urgent hiring" — verify team turnover / churn' },
  { pattern: /\brockstar|ninja|guru\b/i, label: "Buzzword title phrasing (rockstar/ninja/guru)" },
  { pattern: /\bno work[- ]life|weekend work\b/i, label: "Potential weekend/after-hours work expectation" },
];

const KNOWN_SKILLS = [
  "TypeScript",
  "JavaScript",
  "React",
  "Next.js",
  "Vue",
  "Angular",
  "Node.js",
  "Python",
  "Java",
  "Go",
  "Rust",
  "C#",
  "C++",
  "SQL",
  "PostgreSQL",
  "MySQL",
  "MongoDB",
  "Redis",
  "Firebase",
  "Firestore",
  "AWS",
  "GCP",
  "Azure",
  "Docker",
  "Kubernetes",
  "Terraform",
  "GraphQL",
  "REST APIs",
  "CI/CD",
  "Git",
  "Machine Learning",
  "LLM",
  "Data Analysis",
  "Figma",
  "Product Management",
  "Agile",
  "Distributed Systems",
  "Cloud",
];

export function buildDedupeKey(company: string, title: string): string {
  const norm = (s: string) =>
    s
      .toLowerCase()
      .replace(/\b(senior|sr|junior|jr|lead|staff|principal|urgent|immediate)\b/g, "")
      .replace(/[^a-z0-9]/g, "")
      .trim();
  return `${norm(company)}::${norm(title)}`;
}

export function extractSkillsFromText(text: string): string[] {
  const found = new Set<string>();
  for (const skill of KNOWN_SKILLS) {
    const escaped = skill.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const re = new RegExp(`(?:^|[^a-zA-Z0-9])${escaped}(?:$|[^a-zA-Z0-9])`, "i");
    if (re.test(text)) found.add(skill);
  }
  return Array.from(found);
}

export function detectRedFlags(title: string, description: string, postedAt: string): {
  redFlags: string[];
  isGhostRisk: boolean;
} {
  const combined = `${title}\n${description}`;
  const redFlags: string[] = [];
  for (const rule of RED_FLAG_PATTERNS) {
    if (rule.pattern.test(combined)) redFlags.push(rule.label);
  }

  const ageDays = Math.floor((Date.now() - new Date(postedAt).getTime()) / (1000 * 60 * 60 * 24));
  const isGhostRisk = ageDays >= 60;
  if (isGhostRisk) {
    redFlags.push(`Posted ${ageDays} days ago — possible ghost job or slow hiring pipeline`);
  }

  return { redFlags, isGhostRisk };
}

export function parseYearsFromText(text?: string): number | null {
  if (!text) return null;
  const match = text.match(/(\d+)\s*\+?\s*(?:-\s*\d+\s*)?(?:years?|yrs?)/i);
  return match ? Number.parseInt(match[1], 10) : null;
}

export function scoreJobMatch(
  job: Pick<
    JobPosting,
    "title" | "company" | "location" | "workMode" | "description" | "requirements" | "salary" | "redFlags" | "isGhostRisk" | "industry"
  >,
  profile: UserProfile,
  settings: SearchSettings
): MatchBreakdown {
  const profileSkillsLower = new Set(profile.skills.map((s) => s.toLowerCase()));
  const jobSkills =
    job.requirements.skills.length > 0
      ? job.requirements.skills
      : extractSkillsFromText(`${job.title} ${job.description}`);

  const matchedSkills: string[] = [];
  const missingSkills: string[] = [];

  for (const sk of jobSkills) {
    if (profileSkillsLower.has(sk.toLowerCase())) {
      matchedSkills.push(sk);
    } else {
      missingSkills.push(sk);
    }
  }

  const skillsScore =
    jobSkills.length === 0 ? 60 : Math.round((matchedSkills.length / jobSkills.length) * 100);

  // Experience alignment
  const reqYears = parseYearsFromText(job.requirements.experienceYears || job.description);
  let experienceScore = 80;
  if (reqYears !== null) {
    const diff = profile.yearsExperience - reqYears;
    if (diff >= 0 && diff <= 4) experienceScore = 95;
    else if (diff >= -1) experienceScore = 82;
    else if (diff >= -2) experienceScore = 62;
    else if (diff > 4) experienceScore = 72;
    else experienceScore = 40;
  }

  // Career path / target role alignment
  const titleLower = job.title.toLowerCase();
  const pathText = `${profile.careerPath} ${profile.targetRoles.join(" ")} ${settings.keywords.join(" ")}`.toLowerCase();
  const targetHits = profile.targetRoles.filter((role) =>
    titleLower.includes(role.toLowerCase().split(" ")[0] || "")
  ).length;
  const keywordHits = settings.keywords.filter((kw) =>
    `${job.title} ${job.description} ${job.industry}`.toLowerCase().includes(kw.toLowerCase())
  ).length;
  const industryMatch = settings.industries.some((ind) =>
    job.industry.toLowerCase().includes(ind.toLowerCase())
  );
  let careerPathScore = 50 + targetHits * 15 + Math.min(keywordHits * 7, 25) + (industryMatch ? 12 : 0);
  if (pathText.includes("senior") && titleLower.includes("intern")) careerPathScore -= 30;
  careerPathScore = Math.max(15, Math.min(100, Math.round(careerPathScore)));

  // Education alignment
  const eduText = (job.requirements.education || "").toLowerCase();
  const userEduText = profile.education.map((e) => `${e.degree} ${e.field}`).join(" ").toLowerCase();
  let educationScore = 85;
  if (eduText.includes("phd") && !userEduText.includes("phd")) educationScore = 45;
  else if (eduText.includes("master") && !userEduText.includes("master") && !userEduText.includes("phd"))
    educationScore = 68;
  else if (eduText.includes("bachelor") || eduText.includes("degree")) educationScore = 90;

  const rawTotal =
    skillsScore * 0.42 + experienceScore * 0.23 + careerPathScore * 0.25 + educationScore * 0.1;

  // Mild penalty for ghost risk / heavy red flags
  const flagPenalty = Math.min(job.redFlags.length * 2.5, 12) + (job.isGhostRisk ? 6 : 0);
  const totalScore = Math.max(5, Math.min(100, Math.round(rawTotal - flagPenalty)));

  const reasons: string[] = [];
  const warnings: string[] = [];

  if (jobSkills.length > 0) {
    reasons.push(`Matches ${matchedSkills.length} of ${jobSkills.length} listed technical skills`);
  }
  if (industryMatch) {
    reasons.push(`Matches your target industry (${job.industry})`);
  }
  if (reqYears !== null && profile.yearsExperience >= reqYears) {
    reasons.push(`Experience (${profile.yearsExperience} yrs) meets the ${reqYears}+ yr guideline`);
  }
  if (job.salary.isEstimated) {
    warnings.push("Salary is estimated because the listing does not publish a range");
  }
  if (
    settings.minMonthlySalaryHKD &&
    job.salary.currency === "HKD" &&
    job.salary.period === "month" &&
    job.salary.min &&
    job.salary.min < settings.minMonthlySalaryHKD
  ) {
    warnings.push(
      `Salary low end (HKD ${job.salary.min.toLocaleString()}/mo) is below your HKD ${settings.minMonthlySalaryHKD.toLocaleString()}/mo floor`
    );
  }
  if (job.isGhostRisk) {
    warnings.push("Listing has been open for 60+ days (ghost-job risk)");
  }
  if (job.redFlags.length >= 2) {
    warnings.push(`${job.redFlags.length} potential JD red flags detected`);
  }

  return {
    totalScore,
    skillsScore,
    experienceScore,
    careerPathScore,
    educationScore,
    matchedSkills,
    missingSkills,
    reasons,
    warnings,
  };
}

export function estimateSalaryFallback(
  title: string,
  location: string,
  description: string
): SalaryInfo {
  // First check if a salary range appears inside the JD text
  const hkdMatch = description.match(/HK\$?\s?([\d,]{4,7})\s*(?:-|to|–)\s*HK?\$?\s?([\d,]{4,7})/i);
  if (hkdMatch) {
    const min = Number(hkdMatch[1].replace(/,/g, ""));
    const max = Number(hkdMatch[2].replace(/,/g, ""));
    if (min > 8000 && max >= min) {
      return {
        min,
        max,
        currency: "HKD",
        period: max > 200000 ? "year" : "month",
        isEstimated: false,
        confidence: "high",
        basis: "Extracted directly from job description text.",
      };
    }
  }

  const usdMatch = description.match(/\$\s?([\d,]{2,3})k\s*(?:-|to|–)\s*\$?\s?([\d,]{2,3})k/i);
  if (usdMatch) {
    const minUsd = Number(usdMatch[1]) * 1000;
    const maxUsd = Number(usdMatch[2]) * 1000;
    return {
      min: Math.round((minUsd * 7.8) / 12),
      max: Math.round((maxUsd * 7.8) / 12),
      currency: "HKD",
      period: "month",
      isEstimated: true,
      confidence: "high",
      basis: `Converted from USD $${usdMatch[1]}k–$${usdMatch[2]}k/yr mentioned in posting.`,
    };
  }

  const t = title.toLowerCase();
  let min = 32000;
  let max = 48000;
  if (t.includes("staff") || t.includes("principal") || t.includes("head") || t.includes("director")) {
    min = 75000;
    max = 115000;
  } else if (t.includes("senior") || t.includes("lead")) {
    min = 50000;
    max = 78000;
  } else if (t.includes("junior") || t.includes("graduate") || t.includes("entry")) {
    min = 22000;
    max = 32000;
  } else if (t.includes("engineer") || t.includes("developer")) {
    min = 36000;
    max = 58000;
  }

  const isGlobal = /remote|us|united states|singapore|london|global/i.test(location);
  if (isGlobal) {
    min = Math.round(min * 1.15);
    max = Math.round(max * 1.25);
  }

  return {
    min,
    max,
    currency: "HKD",
    period: "month",
    isEstimated: true,
    confidence: "low",
    basis: "Heuristic market estimate based on role seniority & location (connect GEMINI_API_KEY/OPENAI_API_KEY for live web-informed enrichment).",
  };
}

export function extractProfileInsightsFromResume(text: string): {
  skills: string[];
  yearsExperience?: number;
  summary: string;
} {
  const skills = extractSkillsFromText(text);
  const yearsMatch = text.match(/(\d+)\s*\+?\s*years?\s+(?:of\s+)?experience/i);
  const yearsExperience = yearsMatch ? Number.parseInt(yearsMatch[1], 10) : undefined;
  const clean = text.replace(/\s+/g, " ").trim();
  return {
    skills,
    yearsExperience,
    summary: clean.slice(0, 320) + (clean.length > 320 ? "…" : ""),
  };
}
