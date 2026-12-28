import { buildCompanyIntel } from "../intel";
import {
  buildDedupeKey,
  detectRedFlags,
  estimateSalaryFallback,
  extractSkillsFromText,
  scoreJobMatch,
} from "../matching";
import type {
  CompanyWatchTarget,
  FetchRunLog,
  JobPosting,
  JobSource,
  SearchSettings,
  UserProfile,
  WorkMode,
} from "../types";

function stripHtml(html: string): string {
  return html
    .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, " ")
    .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, " ")
    .trim();
}

function inferWorkMode(location: string, text: string): WorkMode {
  const combined = `${location} ${text}`.toLowerCase();
  if (/\bremote\b|\bwfh\b|work from home|distributed/.test(combined)) {
    if (/\bhybrid\b/.test(combined)) return "hybrid";
    return "remote";
  }
  if (/\bhybrid\b/.test(combined)) return "hybrid";
  if (/\bon[- ]?site\b|in[- ]?office/.test(combined)) return "onsite";
  return "unknown";
}

function matchesSearchKeywords(
  title: string,
  description: string,
  location: string,
  settings: SearchSettings
): boolean {
  const hay = `${title} ${description}`.toLowerCase();
  // Exclude keywords filter
  for (const ex of settings.excludeKeywords) {
    if (ex.trim() && hay.includes(ex.trim().toLowerCase())) return false;
  }
  // Keywords check (match any keyword; if empty, allow all)
  const kwOk =
    settings.keywords.length === 0 ||
    settings.keywords.some((kw) => kw.trim() && hay.includes(kw.trim().toLowerCase()));

  // Location check (soft — allow Hong Kong, Remote, APAC, or configured locations)
  const locOk =
    settings.locations.length === 0 ||
    settings.locations.some((loc) =>
      `${location} ${title}`.toLowerCase().includes(loc.trim().toLowerCase())
    ) ||
    /apac|asia|global|anywhere/i.test(location);

  return kwOk && locOk;
}

function buildNormalizedJob(params: {
  id: string;
  title: string;
  company: string;
  location: string;
  description: string;
  url: string;
  source: JobSource;
  postedAt: string;
  target?: CompanyWatchTarget;
  profile: UserProfile;
  settings: SearchSettings;
}): JobPosting {
  const cleanDesc = stripHtml(params.description).slice(0, 2600);
  const postedAt = params.postedAt || new Date().toISOString();
  const { redFlags, isGhostRisk } = detectRedFlags(params.title, cleanDesc, postedAt);
  const skills = extractSkillsFromText(`${params.title} ${cleanDesc}`);
  const salary = estimateSalaryFallback(params.title, params.location, cleanDesc);
  const workMode = inferWorkMode(params.location, cleanDesc);
  const industry = params.target?.industry || params.settings.industries[0] || "Technology";
  const companyIntel = buildCompanyIntel(params.company, params.target, industry);

  const reqYearsMatch = cleanDesc.match(/(\d+\s*\+?\s*(?:-\s*\d+\s*)?(?:years?|yrs?))/i);
  const eduMatch = cleanDesc.match(/(bachelor'?s?|master'?s?|phd|higher diploma)[^.]{0,60}/i);

  const draft: JobPosting = {
    id: params.id,
    dedupeKey: buildDedupeKey(params.company, params.title),
    title: params.title,
    company: params.company,
    location: params.location || "Global / Remote",
    workMode,
    industry,
    jobNature: params.settings.jobNatures[0] || "Full-time",
    source: params.source,
    sourcesSeen: [params.source],
    url: params.url,
    directCompanyUrl: params.source === "greenhouse" || params.source === "lever" || params.source === "ashby" ? params.url : undefined,
    postedAt,
    fetchedAt: new Date().toISOString(),
    description: cleanDesc,
    requirements: {
      experienceYears: reqYearsMatch?.[1],
      education: eduMatch?.[0]?.trim(),
      skills,
      languages: /cantonese/i.test(cleanDesc) ? ["Cantonese", "English"] : ["English"],
    },
    benefits: [
      ...(cleanDesc.toLowerCase().includes("equity") || cleanDesc.toLowerCase().includes("rsu") ? ["Equity / RSUs"] : []),
      ...(cleanDesc.toLowerCase().includes("medical") || cleanDesc.toLowerCase().includes("health") ? ["Medical & health benefits"] : []),
      ...(cleanDesc.toLowerCase().includes("13th") || cleanDesc.toLowerCase().includes("double pay") ? ["13th-month / double pay"] : []),
      ...(workMode === "hybrid" ? ["Hybrid work"] : workMode === "remote" ? ["Remote work"] : []),
    ],
    salary,
    redFlags,
    companyIntel,
    match: {
      totalScore: 0,
      skillsScore: 0,
      experienceScore: 0,
      careerPathScore: 0,
      educationScore: 0,
      matchedSkills: [],
      missingSkills: [],
      reasons: [],
      warnings: [],
    },
    isGhostRisk,
    snapshotText: `${params.title} @ ${params.company}\n${params.location}\n\n${cleanDesc}`,
  };

  draft.match = scoreJobMatch(draft, params.profile, params.settings);
  return draft;
}

async function fetchGreenhouseTarget(
  target: CompanyWatchTarget,
  profile: UserProfile,
  settings: SearchSettings
): Promise<JobPosting[]> {
  const url = `https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(target.slugOrUrl)}/jobs?content=true`;
  const res = await fetch(url, { next: { revalidate: 0 } });
  if (!res.ok) throw new Error(`Greenhouse (${target.slugOrUrl}) returned HTTP ${res.status}`);
  const data = (await res.json()) as {
    jobs?: Array<{
      id: number;
      title: string;
      absolute_url: string;
      updated_at?: string;
      location?: { name?: string };
      content?: string;
    }>;
  };
  const items = data.jobs ?? [];
  const results: JobPosting[] = [];
  for (const job of items) {
    const loc = job.location?.name || "Global";
    const content = job.content || "";
    if (!matchesSearchKeywords(job.title, content, loc, settings)) continue;
    results.push(
      buildNormalizedJob({
        id: `gh-${target.slugOrUrl}-${job.id}`,
        title: job.title,
        company: target.name,
        location: loc,
        description: content,
        url: job.absolute_url,
        source: "greenhouse",
        postedAt: job.updated_at || new Date().toISOString(),
        target,
        profile,
        settings,
      })
    );
    if (results.length >= 12) break;
  }
  return results;
}

async function fetchLeverTarget(
  target: CompanyWatchTarget,
  profile: UserProfile,
  settings: SearchSettings
): Promise<JobPosting[]> {
  const url = `https://api.lever.co/v0/postings/${encodeURIComponent(target.slugOrUrl)}?mode=json`;
  const res = await fetch(url, { next: { revalidate: 0 } });
  if (!res.ok) throw new Error(`Lever (${target.slugOrUrl}) returned HTTP ${res.status}`);
  const items = (await res.json()) as Array<{
    id: string;
    text: string;
    hostedUrl: string;
    createdAt?: number;
    descriptionPlain?: string;
    categories?: { location?: string };
  }>;
  const results: JobPosting[] = [];
  for (const job of items) {
    const loc = job.categories?.location || "Global";
    const desc = job.descriptionPlain || "";
    if (!matchesSearchKeywords(job.text, desc, loc, settings)) continue;
    results.push(
      buildNormalizedJob({
        id: `lv-${target.slugOrUrl}-${job.id}`,
        title: job.text,
        company: target.name,
        location: loc,
        description: desc,
        url: job.hostedUrl,
        source: "lever",
        postedAt: job.createdAt ? new Date(job.createdAt).toISOString() : new Date().toISOString(),
        target,
        profile,
        settings,
      })
    );
    if (results.length >= 12) break;
  }
  return results;
}

async function fetchAshbyTarget(
  target: CompanyWatchTarget,
  profile: UserProfile,
  settings: SearchSettings
): Promise<JobPosting[]> {
  const url = `https://api.ashbyhq.com/posting-api/job-board/${encodeURIComponent(target.slugOrUrl)}`;
  const res = await fetch(url, { next: { revalidate: 0 } });
  if (!res.ok) throw new Error(`Ashby (${target.slugOrUrl}) returned HTTP ${res.status}`);
  const data = (await res.json()) as {
    jobs?: Array<{
      id: string;
      title: string;
      jobUrl: string;
      publishedAt?: string;
      location?: string;
      descriptionPlain?: string;
      descriptionHtml?: string;
    }>;
  };
  const results: JobPosting[] = [];
  for (const job of data.jobs ?? []) {
    const loc = job.location || "Global";
    const desc = job.descriptionPlain || job.descriptionHtml || "";
    if (!matchesSearchKeywords(job.title, desc, loc, settings)) continue;
    results.push(
      buildNormalizedJob({
        id: `ab-${target.slugOrUrl}-${job.id}`,
        title: job.title,
        company: target.name,
        location: loc,
        description: desc,
        url: job.jobUrl,
        source: "ashby",
        postedAt: job.publishedAt || new Date().toISOString(),
        target,
        profile,
        settings,
      })
    );
    if (results.length >= 12) break;
  }
  return results;
}

export function dedupeJobs(existing: JobPosting[], incoming: JobPosting[]): {
  merged: JobPosting[];
  newCount: number;
  dedupedCount: number;
} {
  const byKey = new Map<string, JobPosting>();
  for (const job of existing) byKey.set(job.dedupeKey, job);

  let newCount = 0;
  let dedupedCount = 0;

  for (const job of incoming) {
    const found = byKey.get(job.dedupeKey);
    if (found) {
      dedupedCount++;
      const sourcesSeen = Array.from(new Set([...found.sourcesSeen, ...job.sourcesSeen]));
      byKey.set(job.dedupeKey, {
        ...found,
        sourcesSeen,
        directCompanyUrl: found.directCompanyUrl || job.directCompanyUrl,
        fetchedAt: new Date().toISOString(),
      });
    } else {
      newCount++;
      byKey.set(job.dedupeKey, job);
    }
  }

  return {
    merged: Array.from(byKey.values()).sort((a, b) => b.match.totalScore - a.match.totalScore),
    newCount,
    dedupedCount,
  };
}

export async function runAutomatedFetch(params: {
  existingJobs: JobPosting[];
  profile: UserProfile;
  settings: SearchSettings;
  trigger: "cron" | "manual";
}): Promise<{ jobs: JobPosting[]; log: FetchRunLog }> {
  const startedAt = new Date().toISOString();
  const sourcesChecked: string[] = [];
  const errors: string[] = [];
  const incoming: JobPosting[] = [];

  if (params.settings.enabledSources.companySites) {
    const activeTargets = params.settings.watchTargets.filter((t) => t.enabled);
    for (const target of activeTargets) {
      if (
        params.settings.excludedCompanies.some(
          (c) => c.trim().toLowerCase() === target.name.toLowerCase()
        )
      ) {
        continue;
      }
      sourcesChecked.push(`${target.provider}:${target.slugOrUrl}`);
      try {
        if (target.provider === "greenhouse") {
          incoming.push(...(await fetchGreenhouseTarget(target, params.profile, params.settings)));
        } else if (target.provider === "lever") {
          incoming.push(...(await fetchLeverTarget(target, params.profile, params.settings)));
        } else if (target.provider === "ashby") {
          incoming.push(...(await fetchAshbyTarget(target, params.profile, params.settings)));
        }
      } catch (err) {
        errors.push(err instanceof Error ? err.message : String(err));
      }
    }
  }

  // Note: LinkedIn & JobsDB block unauthenticated server scraping.
  // Their postings enter safely via Gmail job-alert parsing and manual URL/text import.
  if (params.settings.enabledSources.linkedin) sourcesChecked.push("linkedin:gmail-alert-channel");
  if (params.settings.enabledSources.jobsdb) sourcesChecked.push("jobsdb:gmail-alert-channel");

  const { merged, newCount, dedupedCount } = dedupeJobs(params.existingJobs, incoming);

  const log: FetchRunLog = {
    id: `run-${Date.now()}`,
    startedAt,
    finishedAt: new Date().toISOString(),
    trigger: params.trigger,
    sourcesChecked,
    fetchedCount: incoming.length,
    newCount,
    dedupedCount,
    errors,
  };

  return { jobs: merged, log };
}

export function createManualJobPosting(params: {
  title: string;
  company: string;
  location: string;
  description: string;
  url: string;
  source: JobSource;
  profile: UserProfile;
  settings: SearchSettings;
}): JobPosting {
  return buildNormalizedJob({
    id: `manual-${Date.now()}`,
    title: params.title,
    company: params.company,
    location: params.location,
    description: params.description,
    url: params.url,
    source: params.source,
    postedAt: new Date().toISOString(),
    profile: params.profile,
    settings: params.settings,
  });
}
