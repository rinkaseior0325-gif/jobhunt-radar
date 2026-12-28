export type JobSource = "linkedin" | "jobsdb" | "greenhouse" | "lever" | "ashby" | "company_site" | "manual";

export type WorkMode = "remote" | "hybrid" | "onsite" | "unknown";

export type ApplicationStatus =
  | "new"
  | "saved"
  | "applied"
  | "assessment"
  | "interview"
  | "offer"
  | "rejected"
  | "ghosted";

export type EmailCategory =
  | "applied"
  | "assessment"
  | "interview"
  | "offer"
  | "rejected"
  | "update"
  | "job_alert"
  | "ignored";

export interface SalaryInfo {
  min?: number;
  max?: number;
  currency: string;
  period: "month" | "year";
  isEstimated: boolean;
  confidence?: "high" | "medium" | "low";
  basis?: string;
  sources?: string[];
}

export interface CompanyIntel {
  companyName: string;
  country: string;
  industry: string;
  size?: string;
  website?: string;
  fameScore: number; // 0-100
  fameSummary: string;
  cultureSummary: string;
  environmentSummary: string;
  toxicManagerSignal: "low" | "moderate" | "elevated" | "unknown";
  toxicManagerNotes: string;
  benefitsWellbeing: string;
  otCulture: "rare" | "occasional" | "common" | "heavy" | "unknown";
  otNotes: string;
  generalComments: string[];
  pros: string[];
  cons: string[];
  sources: { label: string; url: string }[];
  updatedAt: string;
}

export interface MatchBreakdown {
  totalScore: number; // 0-100
  skillsScore: number;
  experienceScore: number;
  careerPathScore: number;
  educationScore: number;
  matchedSkills: string[];
  missingSkills: string[];
  reasons: string[];
  warnings: string[];
}

export interface JobPosting {
  id: string;
  dedupeKey: string;
  title: string;
  company: string;
  location: string;
  workMode: WorkMode;
  industry: string;
  jobNature: string;
  source: JobSource;
  sourcesSeen: JobSource[];
  url: string;
  directCompanyUrl?: string;
  postedAt: string;
  fetchedAt: string;
  description: string;
  requirements: {
    experienceYears?: string;
    education?: string;
    skills: string[];
    languages?: string[];
  };
  benefits: string[];
  salary: SalaryInfo;
  redFlags: string[];
  companyIntel: CompanyIntel;
  match: MatchBreakdown;
  isGhostRisk: boolean;
  snapshotText: string;
}

export interface TrackedApplication {
  id: string;
  jobId?: string;
  company: string;
  title: string;
  url?: string;
  source?: JobSource;
  status: ApplicationStatus;
  salaryText?: string;
  location?: string;
  notes: string;
  appliedAt?: string;
  lastUpdatedAt: string;
  lastEmailAt?: string;
  autoUpdatedByGmail: boolean;
  timeline: ApplicationEvent[];
}

export interface ApplicationEvent {
  id: string;
  type: "status_change" | "gmail_event" | "note";
  category?: EmailCategory;
  title: string;
  detail: string;
  timestamp: string;
  emailId?: string;
}

export interface CapturedEmail {
  id: string;
  gmailMessageId: string;
  threadId?: string;
  from: string;
  subject: string;
  snippet: string;
  receivedAt: string;
  category: EmailCategory;
  confidence: number;
  detectedCompany?: string;
  detectedRole?: string;
  matchedApplicationId?: string;
  extractedLinks?: string[];
  rationale: string;
  userOverridden?: boolean;
}

export interface UserProfile {
  fullName: string;
  headline: string;
  currentRole: string;
  yearsExperience: number;
  careerPath: string;
  targetRoles: string[];
  education: {
    degree: string;
    field: string;
    institution: string;
    graduationYear?: string;
  }[];
  skills: string[];
  languages: string[];
  linkedinUrl: string;
  resumeFileName?: string;
  resumeSummary?: string;
  resumeText?: string;
  updatedAt: string;
}

export interface CompanyWatchTarget {
  id: string;
  name: string;
  provider: "greenhouse" | "lever" | "ashby" | "custom";
  slugOrUrl: string;
  enabled: boolean;
  country?: string;
  industry?: string;
}

export interface SearchSettings {
  keywords: string[];
  industries: string[];
  jobNatures: string[];
  locations: string[];
  workModes: WorkMode[];
  minMonthlySalaryHKD?: number;
  excludeKeywords: string[];
  excludedCompanies: string[];
  excludeAgencies: boolean;
  enabledSources: {
    linkedin: boolean;
    jobsdb: boolean;
    companySites: boolean;
  };
  watchTargets: CompanyWatchTarget[];
  minMatchScoreAlert: number;
  gmailAutoSync: boolean;
  gmailLookbackDays: number;
  updatedAt: string;
}

export interface FetchRunLog {
  id: string;
  startedAt: string;
  finishedAt: string;
  trigger: "cron" | "manual" | "gmail_alert";
  sourcesChecked: string[];
  fetchedCount: number;
  newCount: number;
  dedupedCount: number;
  errors: string[];
}

export interface GmailIntegrationState {
  connected: boolean;
  email?: string;
  connectedAt?: string;
  lastSyncedAt?: string;
  lastSyncSummary?: string;
  encryptedTokens?: string;
  isConfigured: boolean;
}
