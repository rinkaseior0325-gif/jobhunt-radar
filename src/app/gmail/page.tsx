"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, Mail, RefreshCw, Send, Unplug } from "lucide-react";
import type { CapturedEmail, EmailCategory, GmailIntegrationState } from "@/lib/types";

function categoryBadge(cat: EmailCategory): string {
  switch (cat) {
    case "offer":
      return "badge-accent";
    case "interview":
      return "badge-info";
    case "assessment":
      return "badge-warn";
    case "rejected":
      return "badge-danger";
    case "applied":
      return "badge-neutral";
    case "job_alert":
      return "badge-info";
    default:
      return "badge-neutral";
  }
}

export default function GmailPage() {
  const [state, setState] = useState<GmailIntegrationState>({ connected: false, isConfigured: false });
  const [emails, setEmails] = useState<CapturedEmail[]>([]);
  const [syncing, setSyncing] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const [testFrom, setTestFrom] = useState("recruiting@stripe.com");
  const [testSubject, setTestSubject] = useState("Offer letter — Full-Stack Software Engineer at Stripe");
  const [testSnippet, setTestSnippet] = useState("We are pleased to extend an offer of employment for the Full-Stack Engineer role.");

  async function load() {
    const res = await fetch("/api/gmail/status");
    const data = await res.json();
    setState(data.state);
    setEmails(data.emails ?? []);
  }

  useEffect(() => {
    load();
    const params = new URLSearchParams(window.location.search);
    if (params.get("connected") === "1") {
      setNotice("Gmail connected successfully (read-only access). Click Sync Now to scan recent job emails.");
    } else if (params.get("error")) {
      setNotice(`OAuth error: ${params.get("error")}`);
    }
  }, []);

  async function handleSync() {
    setSyncing(true);
    setNotice(null);
    const res = await fetch("/api/gmail/sync", { method: "POST" });
    const data = await res.json();
    setNotice(data.summary || data.error || "Sync complete.");
    await load();
    setSyncing(false);
  }

  async function handleDisconnect() {
    await fetch("/api/auth/gmail/disconnect", { method: "POST" });
    setNotice("Gmail disconnected and encrypted tokens removed.");
    await load();
  }

  async function handleSimulate(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/gmail/sync", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        mode: "simulate",
        from: testFrom,
        subject: testSubject,
        snippet: testSnippet,
      }),
    });
    const data = await res.json();
    if (res.ok) {
      setNotice(
        `Classified as "${data.classification.category.toUpperCase()}" (${Math.round(
          data.classification.confidence * 100
        )}% confidence)${
          data.updatedApplication ? ` and updated "${data.updatedApplication.company}" in your Pipeline.` : "."
        }`
      );
      await load();
    }
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Gmail Sync Center</h1>
          <p className="page-subtitle">
            Connect your job-hunting Gmail account (read-only) to auto-capture confirmations, assessments, interviews, offers, rejections, and job alerts.
          </p>
        </div>
        <div className="header-actions">
          {state.connected ? (
            <>
              <button className="btn btn-primary" onClick={handleSync} disabled={syncing}>
                <RefreshCw size={15} /> {syncing ? "Syncing..." : "Sync Gmail Now"}
              </button>
              <button className="btn btn-danger" onClick={handleDisconnect}>
                <Unplug size={15} /> Disconnect
              </button>
            </>
          ) : (
            <a href="/api/auth/gmail/connect" className="btn btn-primary">
              <Mail size={15} /> Connect Gmail Account
            </a>
          )}
        </div>
      </div>

      {notice && (
        <div className="banner ok" style={{ marginBottom: 16 }}>
          <span>{notice}</span>
          <button className="btn btn-sm" onClick={() => setNotice(null)}>Dismiss</button>
        </div>
      )}

      <div className="grid-2" style={{ marginBottom: 18 }}>
        <section className="card">
          <h2 className="section-title">Connection Status</h2>
          <div className="stack" style={{ gap: 8, fontSize: "0.88rem" }}>
            <div>
              <strong>Status:</strong>{" "}
              {state.connected ? (
                <span className="badge badge-accent"><CheckCircle2 size={12} /> Connected</span>
              ) : (
                <span className="badge badge-warn">Not connected</span>
              )}
            </div>
            {state.email && <div><strong>Account:</strong> {state.email}</div>}
            <div>
              <strong>Scope:</strong> <span className="mono">gmail.readonly</span> (never sends or deletes emails)
            </div>
            <div>
              <strong>Google OAuth env vars:</strong>{" "}
              {state.isConfigured ? (
                <span className="badge badge-accent">Configured</span>
              ) : (
                <span className="badge badge-warn">Add GOOGLE_CLIENT_ID & GOOGLE_CLIENT_SECRET</span>
              )}
            </div>
            <div>
              <strong>Auto-sync schedule:</strong> Every 2 hours via Vercel Cron (<span className="mono">/api/cron/sync-gmail</span>)
            </div>
            {state.lastSyncSummary && (
              <p className="muted" style={{ marginTop: 4 }}>Last sync: {state.lastSyncSummary}</p>
            )}
          </div>
        </section>

        <section className="card">
          <h2 className="section-title">Test Email Classifier (No OAuth Needed)</h2>
          <form onSubmit={handleSimulate} className="stack" style={{ gap: 10 }}>
            <div className="field">
              <label>Sender</label>
              <input className="input" value={testFrom} onChange={(e) => setTestFrom(e.target.value)} />
            </div>
            <div className="field">
              <label>Subject</label>
              <input className="input" value={testSubject} onChange={(e) => setTestSubject(e.target.value)} />
            </div>
            <div className="field">
              <label>Snippet / Body</label>
              <textarea
                className="textarea"
                style={{ minHeight: 62 }}
                value={testSnippet}
                onChange={(e) => setTestSnippet(e.target.value)}
              />
            </div>
            <button type="submit" className="btn">
              <Send size={14} /> Run Classifier & Update Pipeline
            </button>
          </form>
        </section>
      </div>

      <section className="card">
        <h2 className="section-title">Captured Job Emails ({emails.length})</h2>
        {emails.length === 0 ? (
          <p className="muted">No captured emails yet. Connect Gmail or run the classifier test above.</p>
        ) : (
          <div className="stack" style={{ gap: 10 }}>
            {emails.map((em) => (
              <div
                key={em.id}
                style={{
                  padding: "12px 14px",
                  borderRadius: 10,
                  border: "1px solid var(--border)",
                  background: "var(--surface-subtle)",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 10, flexWrap: "wrap" }}>
                  <div>
                    <span className={`badge ${categoryBadge(em.category)}`} style={{ marginRight: 8 }}>
                      {em.category.replace("_", " ").toUpperCase()}
                    </span>
                    <strong style={{ fontSize: "0.92rem" }}>{em.subject}</strong>
                  </div>
                  <span className="muted mono" style={{ fontSize: "0.75rem" }}>
                    {Math.round(em.confidence * 100)}% · {new Date(em.receivedAt).toLocaleDateString()}
                  </span>
                </div>
                <div className="muted" style={{ fontSize: "0.81rem", marginTop: 4 }}>
                  From: {em.from} {em.detectedCompany ? `· Company: ${em.detectedCompany}` : ""}
                </div>
                <p style={{ fontSize: "0.85rem", marginTop: 6, color: "var(--ink-secondary)" }}>{em.snippet}</p>
                <p className="muted" style={{ fontSize: "0.76rem", marginTop: 4 }}>{em.rationale}</p>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
