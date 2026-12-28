"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  BookmarkPlus,
  Building2,
  ExternalLink,
  MapPin,
  Plus,
  RefreshCw,
  ShieldCheck,
  X,
} from "lucide-react";
import type { JobPosting, JobSource } from "@/lib/types";

function formatSalary(job: JobPosting): string {
  const { min, max, currency, period, isEstimated } = job.salary;
  if (!min && !max) return "Undisclosed";
  const fmt = (n?: number) => {
    if (!n) return "";
    if (n >= 1000) return `${Math.round(n / 1000)}k`;
    return `${n}`;
  };
  const range = min && max ? `${fmt(min)}–${fmt(max)}` : fmt(min || max);
  return `${isEstimated ? "Est. " : ""}${currency} ${range}/${period === "month" ? "mo" : "yr"}`;
}

function sourceLabel(src: JobSource): string {
  switch (src) {
    case "linkedin":
      return "LinkedIn";
    case "jobsdb":
      return "JobsDB";
    case "greenhouse":
      return "Greenhouse";
    case "lever":
      return "Lever";
    case "ashby":
      return "Ashby";
    case "company_site":
      return "Company Site";
    default:
      return "Manual";
  }
}

export default function MatchesPage() {
  const [jobs, setJobs] = useState<JobPosting[]>([]);
  const [storageMode, setStorageMode] = useState<"firebase" | "local_preview">("local_preview");
  const [loading, setLoading] = useState(true);
  const [fetching, setFetching] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const [query, setQuery] = useState("");
  const [sourceFilter, setSourceFilter] = useState("all");
  const [modeFilter, setModeFilter] = useState("all");
  const [minScore, setMinScore] = useState(0);
  const [hideGhost, setHideGhost] = useState(false);

  const [showImport, setShowImport] = useState(false);
  const [importForm, setImportForm] = useState({
    title: "",
    company: "",
    location: "Hong Kong",
    source: "linkedin" as JobSource,
    url: "",
    description: "",
  });

  async function loadJobs() {
    setLoading(true);
    try {
      const res = await fetch("/api/jobs");
      const data = await res.json();
      setJobs(data.jobs ?? []);
      setStorageMode(data.storageMode ?? "local_preview");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadJobs();
  }, []);

  async function handleRunFetch() {
    setFetching(true);
    setMessage(null);
    try {
      const res = await fetch("/api/jobs/fetch", { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Fetch failed");
      const log = data.log;
      setMessage(
        `Fetcher finished: checked ${log.sourcesChecked.length} sources · fetched ${log.fetchedCount} · ${log.newCount} new · ${log.dedupedCount} merged duplicates.`
      );
      await loadJobs();
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Failed to run fetcher");
    } finally {
      setFetching(false);
    }
  }

  async function handleTrack(job: JobPosting) {
    const res = await fetch("/api/applications", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        jobId: job.id,
        company: job.company,
        title: job.title,
        url: job.directCompanyUrl || job.url,
        source: job.source,
        status: "saved",
        salaryText: formatSalary(job),
        location: job.location,
      }),
    });
    if (res.ok) {
      setMessage(`Saved "${job.title}" at ${job.company} to your Pipeline.`);
    }
  }

  async function handleImport(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/jobs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(importForm),
    });
    if (res.ok) {
      setShowImport(false);
      setImportForm({ title: "", company: "", location: "Hong Kong", source: "linkedin", url: "", description: "" });
      setMessage("Imported job, scored match, and checked company red flags.");
      await loadJobs();
    }
  }

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return jobs.filter((job) => {
      if (hideGhost && job.isGhostRisk) return false;
      if (job.match.totalScore < minScore) return false;
      if (sourceFilter !== "all" && !job.sourcesSeen.includes(sourceFilter as JobSource)) return false;
      if (modeFilter !== "all" && job.workMode !== modeFilter) return false;
      if (
        q &&
        !`${job.title} ${job.company} ${job.location} ${job.industry} ${job.requirements.skills.join(" ")}`
          .toLowerCase()
          .includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [jobs, query, sourceFilter, modeFilter, minScore, hideGhost]);

  const highMatchCount = jobs.filter((j) => j.match.totalScore >= 80).length;
  const avgScore = jobs.length
    ? Math.round(jobs.reduce((acc, j) => acc + j.match.totalScore, 0) / jobs.length)
    : 0;
  const redFlagJobs = jobs.filter((j) => j.redFlags.length >= 2 || j.isGhostRisk).length;

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Job Matches</h1>
          <p className="page-subtitle">
            Ranked automatically from your profile, career path, education, and skillsets — with cross-source deduplication.
          </p>
        </div>
        <div className="header-actions">
          <button className="btn" onClick={() => setShowImport(true)}>
            <Plus size={15} />
            Import Job URL / JD
          </button>
          <button className="btn btn-primary" onClick={handleRunFetch} disabled={fetching}>
            <RefreshCw size={15} className={fetching ? "spin" : ""} />
            {fetching ? "Fetching..." : "Run Fetcher Now"}
          </button>
        </div>
      </div>

      {storageMode === "local_preview" && (
        <div className="banner warn" style={{ marginBottom: 16 }}>
          <span>
            <strong>Preview mode:</strong> Firebase env vars are not connected yet, so sample data is stored locally. Add your Firebase credentials in Vercel to enable cloud persistence.
          </span>
          <Link href="/settings" className="btn btn-sm">
            View Settings
          </Link>
        </div>
      )}

      {message && (
        <div className="banner ok" style={{ marginBottom: 16 }}>
          <span>{message}</span>
          <button className="btn btn-sm" onClick={() => setMessage(null)}>
            Dismiss
          </button>
        </div>
      )}

      <div className="stats-row">
        <div className="stat-card">
          <div className="stat-label">Tracked Matches</div>
          <div className="stat-value">{jobs.length}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">80%+ Strong Fit</div>
          <div className="stat-value" style={{ color: "var(--accent)" }}>
            {highMatchCount}
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Average Score</div>
          <div className="stat-value">{avgScore}%</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Red-Flag Warnings</div>
          <div className="stat-value" style={{ color: redFlagJobs > 0 ? "var(--danger)" : "inherit" }}>
            {redFlagJobs}
          </div>
        </div>
      </div>

      <div className="filter-bar">
        <input
          className="input"
          placeholder="Search title, company, skill, location..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <select className="select" value={sourceFilter} onChange={(e) => setSourceFilter(e.target.value)}>
          <option value="all">All Sources</option>
          <option value="greenhouse">Greenhouse (Direct)</option>
          <option value="lever">Lever (Direct)</option>
          <option value="ashby">Ashby (Direct)</option>
          <option value="jobsdb">JobsDB</option>
          <option value="linkedin">LinkedIn</option>
        </select>
        <select className="select" value={modeFilter} onChange={(e) => setModeFilter(e.target.value)}>
          <option value="all">Any Work Mode</option>
          <option value="remote">Remote</option>
          <option value="hybrid">Hybrid</option>
          <option value="onsite">On-site</option>
        </select>
        <select className="select" value={minScore} onChange={(e) => setMinScore(Number(e.target.value))}>
          <option value={0}>Any Score</option>
          <option value={60}>Score ≥ 60</option>
          <option value={75}>Score ≥ 75</option>
          <option value={85}>Score ≥ 85</option>
        </select>
        <label style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: "0.83rem", cursor: "pointer" }}>
          <input type="checkbox" checked={hideGhost} onChange={(e) => setHideGhost(e.target.checked)} />
          Hide ghost-job risk
        </label>
      </div>

      {loading ? (
        <div className="card muted">Loading ranked job matches...</div>
      ) : filtered.length === 0 ? (
        <div className="card muted">No jobs match the current filters. Try lowering the score filter or running the fetcher.</div>
      ) : (
        <div className="stack">
          {filtered.map((job) => {
            const tier = job.match.totalScore >= 80 ? "high" : job.match.totalScore >= 65 ? "mid" : "low";
            return (
              <article key={job.id} className="card card-interactive job-row">
                <div className={`score-box ${tier}`}>
                  <span className="score-num">{job.match.totalScore}</span>
                  <span className="score-lbl">Match</span>
                </div>

                <div style={{ minWidth: 0 }}>
                  <Link href={`/jobs/${job.id}`} className="job-title">
                    {job.title}
                  </Link>
                  <div className="job-meta">
                    <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                      <Building2 size={14} /> {job.company}
                    </span>
                    <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                      <MapPin size={14} /> {job.location}
                    </span>
                    <span>{job.industry}</span>
                    <span style={{ textTransform: "capitalize" }}>{job.workMode}</span>
                  </div>

                  <div className="tag-row">
                    {job.sourcesSeen.map((s) => (
                      <span key={s} className="badge badge-info">
                        {sourceLabel(s)}
                      </span>
                    ))}
                    {job.companyIntel.otCulture !== "unknown" && (
                      <span className={`badge ${job.companyIntel.otCulture === "common" || job.companyIntel.otCulture === "heavy" ? "badge-danger" : "badge-accent"}`}>
                        OT: {job.companyIntel.otCulture}
                      </span>
                    )}
                    {job.companyIntel.fameScore >= 80 && (
                      <span className="badge badge-neutral">
                        <ShieldCheck size={12} /> Fame {job.companyIntel.fameScore}/100
                      </span>
                    )}
                    {job.redFlags.length > 0 && (
                      <span className="badge badge-warn">
                        <AlertTriangle size={12} /> {job.redFlags.length} flag{job.redFlags.length > 1 ? "s" : ""}
                      </span>
                    )}
                    {job.match.matchedSkills.slice(0, 4).map((sk) => (
                      <span key={sk} className="badge badge-neutral">
                        {sk}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="job-side">
                  <div>
                    <div className="salary-text">{formatSalary(job)}</div>
                    {job.salary.isEstimated && (
                      <div className="muted" style={{ fontSize: "0.72rem", textAlign: "right" }}>
                        Confidence: {job.salary.confidence || "low"}
                      </div>
                    )}
                  </div>
                  <div style={{ display: "flex", gap: 6 }}>
                    <button className="btn btn-sm" onClick={() => handleTrack(job)}>
                      <BookmarkPlus size={13} /> Save
                    </button>
                    <Link href={`/jobs/${job.id}`} className="btn btn-sm">
                      Details
                    </Link>
                    <a
                      href={job.directCompanyUrl || job.url}
                      target="_blank"
                      rel="noreferrer"
                      className="btn btn-sm"
                      title="Open posting"
                    >
                      <ExternalLink size={13} />
                    </a>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {showImport && (
        <div className="modal-backdrop" onClick={() => setShowImport(false)}>
          <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
              <h2 style={{ fontSize: "1.1rem", fontWeight: 700 }}>Import Job from LinkedIn / JobsDB / Company Site</h2>
              <button className="btn btn-sm" onClick={() => setShowImport(false)}>
                <X size={14} />
              </button>
            </div>
            <form onSubmit={handleImport} className="stack">
              <div className="grid-2">
                <div className="field">
                  <label>Job Title *</label>
                  <input
                    className="input"
                    required
                    value={importForm.title}
                    onChange={(e) => setImportForm({ ...importForm, title: e.target.value })}
                  />
                </div>
                <div className="field">
                  <label>Company *</label>
                  <input
                    className="input"
                    required
                    value={importForm.company}
                    onChange={(e) => setImportForm({ ...importForm, company: e.target.value })}
                  />
                </div>
              </div>
              <div className="grid-2">
                <div className="field">
                  <label>Location</label>
                  <input
                    className="input"
                    value={importForm.location}
                    onChange={(e) => setImportForm({ ...importForm, location: e.target.value })}
                  />
                </div>
                <div className="field">
                  <label>Source</label>
                  <select
                    className="select"
                    value={importForm.source}
                    onChange={(e) => setImportForm({ ...importForm, source: e.target.value as JobSource })}
                  >
                    <option value="linkedin">LinkedIn</option>
                    <option value="jobsdb">JobsDB</option>
                    <option value="company_site">Company Career Page</option>
                    <option value="manual">Manual</option>
                  </select>
                </div>
              </div>
              <div className="field">
                <label>Posting URL</label>
                <input
                  className="input"
                  placeholder="https://..."
                  value={importForm.url}
                  onChange={(e) => setImportForm({ ...importForm, url: e.target.value })}
                />
              </div>
              <div className="field">
                <label>Job Description Text</label>
                <textarea
                  className="textarea"
                  placeholder="Paste the job description to extract skills, salary range, and red flags..."
                  value={importForm.description}
                  onChange={(e) => setImportForm({ ...importForm, description: e.target.value })}
                />
              </div>
              <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
                <button type="button" className="btn" onClick={() => setShowImport(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  Import & Score Match
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
