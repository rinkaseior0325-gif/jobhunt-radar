"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  BookmarkPlus,
  Building2,
  ExternalLink,
  MapPin,
  Sparkles,
} from "lucide-react";
import type { JobPosting } from "@/lib/types";

export default function JobDetailPage() {
  const params = useParams<{ id: string }>();
  const [job, setJob] = useState<JobPosting | null>(null);
  const [loading, setLoading] = useState(true);
  const [enriching, setEnriching] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    async function load() {
      const res = await fetch(`/api/jobs/${params.id}`);
      if (res.ok) {
        const data = await res.json();
        setJob(data.job);
      }
      setLoading(false);
    }
    load();
  }, [params.id]);

  async function handleTrack() {
    if (!job) return;
    const salaryText = job.salary.min
      ? `${job.salary.isEstimated ? "Est. " : ""}${job.salary.currency} ${job.salary.min.toLocaleString()}–${job.salary.max?.toLocaleString()}/${job.salary.period}`
      : "Undisclosed";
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
        salaryText,
        location: job.location,
      }),
    });
    if (res.ok) setNotice("Saved to your Application Pipeline.");
  }

  async function handleEnrich() {
    if (!job) return;
    setEnriching(true);
    setNotice(null);
    const res = await fetch(`/api/jobs/${job.id}`, { method: "POST" });
    const data = await res.json();
    if (data.job) setJob(data.job);
    setNotice(data.message || "Company intel refreshed.");
    setEnriching(false);
  }

  if (loading) return <div className="card muted">Loading job dossier...</div>;
  if (!job) {
    return (
      <div className="card">
        <p>Job posting not found.</p>
        <Link href="/" className="btn" style={{ marginTop: 12 }}>
          <ArrowLeft size={14} /> Back to Matches
        </Link>
      </div>
    );
  }

  const tier = job.match.totalScore >= 80 ? "high" : job.match.totalScore >= 65 ? "mid" : "low";
  const intel = job.companyIntel;

  return (
    <div>
      <Link href="/" className="muted" style={{ display: "inline-flex", alignItems: "center", gap: 6, marginBottom: 14 }}>
        <ArrowLeft size={14} /> Back to Job Matches
      </Link>

      <div className="page-header">
        <div style={{ display: "flex", gap: 16, alignItems: "flex-start" }}>
          <div className={`score-box ${tier}`}>
            <span className="score-num">{job.match.totalScore}</span>
            <span className="score-lbl">Match</span>
          </div>
          <div>
            <h1 className="page-title">{job.title}</h1>
            <div className="job-meta" style={{ marginTop: 6 }}>
              <span><Building2 size={14} style={{ verticalAlign: -2 }} /> {job.company}</span>
              <span><MapPin size={14} style={{ verticalAlign: -2 }} /> {job.location}</span>
              <span style={{ textTransform: "capitalize" }}>{job.workMode}</span>
              <span>{job.jobNature}</span>
            </div>
          </div>
        </div>
        <div className="header-actions">
          <button className="btn" onClick={handleEnrich} disabled={enriching}>
            <Sparkles size={14} /> {enriching ? "Enriching..." : "Enrich Intel (AI)"}
          </button>
          <button className="btn" onClick={handleTrack}>
            <BookmarkPlus size={14} /> Track in Pipeline
          </button>
          <a href={job.directCompanyUrl || job.url} target="_blank" rel="noreferrer" className="btn btn-primary">
            Apply Directly <ExternalLink size={14} />
          </a>
        </div>
      </div>

      {notice && <div className="banner ok" style={{ marginBottom: 16 }}>{notice}</div>}

      <div className="grid-2" style={{ alignItems: "start" }}>
        {/* Left column: Role, Requirements, Salary, Red Flags */}
        <div className="stack">
          <section className="card">
            <h2 className="section-title">Salary & Benefits</h2>
            <div style={{ fontSize: "1.25rem", fontWeight: 700, fontFamily: "var(--font-mono), monospace" }}>
              {job.salary.min
                ? `${job.salary.isEstimated ? "Est. " : ""}${job.salary.currency} ${job.salary.min.toLocaleString()} – ${job.salary.max?.toLocaleString() ?? ""} / ${job.salary.period}`
                : "Undisclosed"}
            </div>
            <div className="tag-row" style={{ marginTop: 6 }}>
              <span className={`badge ${job.salary.isEstimated ? "badge-warn" : "badge-accent"}`}>
                {job.salary.isEstimated ? `Estimated (${job.salary.confidence || "low"} confidence)` : "Listed by employer"}
              </span>
            </div>
            {job.salary.basis && <p className="muted" style={{ marginTop: 8 }}>{job.salary.basis}</p>}
            <div className="divider" />
            <div className="section-title" style={{ fontSize: "0.86rem" }}>Benefits</div>
            {job.benefits.length > 0 ? (
              <div className="tag-row">
                {job.benefits.map((b) => (
                  <span key={b} className="badge badge-neutral">{b}</span>
                ))}
              </div>
            ) : (
              <p className="muted">No specific benefits extracted from listing text.</p>
            )}
          </section>

          <section className="card">
            <h2 className="section-title">Requirements & Job Details</h2>
            <div className="stack" style={{ gap: 8, fontSize: "0.9rem" }}>
              <div><strong>Experience:</strong> {job.requirements.experienceYears || "Not specified"}</div>
              <div><strong>Education:</strong> {job.requirements.education || "Not specified"}</div>
              <div><strong>Languages:</strong> {job.requirements.languages?.join(", ") || "Not specified"}</div>
              <div>
                <strong>Matched Skills:</strong>{" "}
                <div className="tag-row">
                  {job.match.matchedSkills.length > 0
                    ? job.match.matchedSkills.map((s) => <span key={s} className="badge badge-accent">{s}</span>)
                    : <span className="muted">None detected</span>}
                </div>
              </div>
              {job.match.missingSkills.length > 0 && (
                <div>
                  <strong>Missing / Gap Skills:</strong>
                  <div className="tag-row">
                    {job.match.missingSkills.map((s) => <span key={s} className="badge badge-warn">{s}</span>)}
                  </div>
                </div>
              )}
            </div>
            <div className="divider" />
            <p style={{ fontSize: "0.88rem", color: "var(--ink-secondary)", whiteSpace: "pre-wrap" }}>
              {job.description}
            </p>
          </section>

          {job.redFlags.length > 0 && (
            <section className="card" style={{ background: "var(--danger-soft)", borderColor: "#e7c0bc" }}>
              <h2 className="section-title" style={{ color: "var(--danger)" }}>
                <AlertTriangle size={16} /> Red-Flag & Ghost-Job Signals
              </h2>
              <ul style={{ paddingLeft: 18, display: "flex", flexDirection: "column", gap: 6, fontSize: "0.87rem", color: "var(--danger)" }}>
                {job.redFlags.map((flag, i) => (
                  <li key={i}>{flag}</li>
                ))}
              </ul>
            </section>
          )}
        </div>

        {/* Right column: Match Breakdown & Company Intel */}
        <div className="stack">
          <section className="card">
            <h2 className="section-title">Why This Score?</h2>
            <div className="stack" style={{ gap: 10 }}>
              {[
                { label: "Skills Match (42%)", val: job.match.skillsScore },
                { label: "Career Path & Keywords (25%)", val: job.match.careerPathScore },
                { label: "Experience Fit (23%)", val: job.match.experienceScore },
                { label: "Education Fit (10%)", val: job.match.educationScore },
              ].map((item) => (
                <div key={item.label}>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.82rem", marginBottom: 4 }}>
                    <span>{item.label}</span>
                    <span className="mono">{item.val}%</span>
                  </div>
                  <div className="bar-track">
                    <div className="bar-fill" style={{ width: `${item.val}%` }} />
                  </div>
                </div>
              ))}
            </div>
            {job.match.reasons.length > 0 && (
              <ul style={{ paddingLeft: 18, marginTop: 12, fontSize: "0.85rem", color: "var(--ink-secondary)" }}>
                {job.match.reasons.map((r, i) => <li key={i}>{r}</li>)}
              </ul>
            )}
          </section>

          <section className="card">
            <h2 className="section-title">Company Intelligence & Culture</h2>
            <div className="grid-2" style={{ gap: 10, fontSize: "0.85rem", marginBottom: 12 }}>
              <div><strong>Country / HQ:</strong><br /><span className="muted">{intel.country}</span></div>
              <div><strong>Industry:</strong><br /><span className="muted">{intel.industry}</span></div>
              <div><strong>Fame Score:</strong><br /><span className="mono">{intel.fameScore}/100</span></div>
              <div>
                <strong>OT Culture:</strong><br />
                <span className={`badge ${intel.otCulture === "common" || intel.otCulture === "heavy" ? "badge-danger" : intel.otCulture === "rare" ? "badge-accent" : "badge-warn"}`}>
                  {intel.otCulture}
                </span>
              </div>
              <div>
                <strong>Toxic Manager Risk:</strong><br />
                <span className={`badge ${intel.toxicManagerSignal === "elevated" ? "badge-danger" : intel.toxicManagerSignal === "low" ? "badge-accent" : "badge-neutral"}`}>
                  {intel.toxicManagerSignal}
                </span>
              </div>
            </div>

            <div className="divider" />
            <div className="stack" style={{ gap: 10, fontSize: "0.87rem" }}>
              <div><strong>Reputation:</strong> <span className="muted">{intel.fameSummary}</span></div>
              <div><strong>Working Culture:</strong> <span className="muted">{intel.cultureSummary}</span></div>
              <div><strong>Environment:</strong> <span className="muted">{intel.environmentSummary}</span></div>
              <div><strong>Management / Toxicity Notes:</strong> <span className="muted">{intel.toxicManagerNotes}</span></div>
              <div><strong>OT Notes:</strong> <span className="muted">{intel.otNotes}</span></div>
              <div><strong>Benefits & Wellbeing:</strong> <span className="muted">{intel.benefitsWellbeing}</span></div>
            </div>

            <div className="divider" />
            <div className="grid-2" style={{ gap: 12, fontSize: "0.84rem" }}>
              <div>
                <strong style={{ color: "var(--accent)" }}>Pros</strong>
                <ul style={{ paddingLeft: 16, marginTop: 4 }}>
                  {intel.pros.map((p, i) => <li key={i}>{p}</li>)}
                </ul>
              </div>
              <div>
                <strong style={{ color: "var(--danger)" }}>Cons / Watchouts</strong>
                <ul style={{ paddingLeft: 16, marginTop: 4 }}>
                  {intel.cons.map((c, i) => <li key={i}>{c}</li>)}
                </ul>
              </div>
            </div>

            {intel.sources.length > 0 && (
              <>
                <div className="divider" />
                <div className="tag-row">
                  {intel.sources.map((src) => (
                    <a key={src.url} href={src.url} target="_blank" rel="noreferrer" className="btn btn-sm">
                      {src.label} <ExternalLink size={12} />
                    </a>
                  ))}
                </div>
              </>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
