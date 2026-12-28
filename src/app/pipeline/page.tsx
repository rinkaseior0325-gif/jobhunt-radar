"use client";

import { useEffect, useState } from "react";
import { Mail, Trash2, X } from "lucide-react";
import type { ApplicationStatus, TrackedApplication } from "@/lib/types";

const COLUMNS: { key: ApplicationStatus; label: string }[] = [
  { key: "saved", label: "Saved" },
  { key: "applied", label: "Applied" },
  { key: "assessment", label: "Assessment" },
  { key: "interview", label: "Interview" },
  { key: "offer", label: "Offer" },
  { key: "rejected", label: "Rejected / Closed" },
];

export default function PipelinePage() {
  const [apps, setApps] = useState<TrackedApplication[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<TrackedApplication | null>(null);

  async function load() {
    setLoading(true);
    const res = await fetch("/api/applications");
    const data = await res.json();
    setApps(data.applications ?? []);
    setLoading(false);
  }

  useEffect(() => {
    load();
  }, []);

  async function moveStatus(id: string, status: ApplicationStatus) {
    const res = await fetch("/api/applications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status }),
    });
    if (res.ok) {
      await load();
      if (selected?.id === id) {
        const data = await res.json();
        setSelected(data.application);
      }
    }
  }

  async function removeApp(id: string) {
    await fetch(`/api/applications?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    setSelected(null);
    await load();
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Application Pipeline</h1>
          <p className="page-subtitle">
            Cards automatically advance when Gmail Sync captures application confirmations, assessments, interviews, offers, or rejections.
          </p>
        </div>
      </div>

      {loading ? (
        <div className="card muted">Loading pipeline...</div>
      ) : (
        <div className="kanban-board">
          {COLUMNS.map((col) => {
            const colApps = apps.filter((a) =>
              col.key === "rejected" ? a.status === "rejected" || a.status === "ghosted" : a.status === col.key
            );
            return (
              <div key={col.key} className="kanban-col">
                <div className="kanban-head">
                  <span>{col.label}</span>
                  <span className="mono">{colApps.length}</span>
                </div>
                {colApps.map((app) => (
                  <div key={app.id} className="kanban-card">
                    <div
                      style={{ fontWeight: 650, fontSize: "0.88rem", cursor: "pointer" }}
                      onClick={() => setSelected(app)}
                    >
                      {app.title}
                    </div>
                    <div className="muted" style={{ fontSize: "0.8rem" }}>
                      {app.company}
                    </div>
                    {app.salaryText && (
                      <div className="mono" style={{ fontSize: "0.75rem", color: "var(--ink-secondary)" }}>
                        {app.salaryText}
                      </div>
                    )}
                    {app.autoUpdatedByGmail && (
                      <div>
                        <span className="badge badge-accent" style={{ fontSize: "0.68rem" }}>
                          <Mail size={10} /> Gmail synced
                        </span>
                      </div>
                    )}
                    <select
                      className="select"
                      style={{ padding: "4px 6px", fontSize: "0.76rem", marginTop: 4 }}
                      value={app.status}
                      onChange={(e) => moveStatus(app.id, e.target.value as ApplicationStatus)}
                    >
                      <option value="saved">Saved</option>
                      <option value="applied">Applied</option>
                      <option value="assessment">Assessment</option>
                      <option value="interview">Interview</option>
                      <option value="offer">Offer</option>
                      <option value="rejected">Rejected</option>
                      <option value="ghosted">Ghosted</option>
                    </select>
                  </div>
                ))}
              </div>
            );
          })}
        </div>
      )}

      {selected && (
        <div className="modal-backdrop" onClick={() => setSelected(null)}>
          <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12 }}>
              <div>
                <h2 style={{ fontSize: "1.1rem", fontWeight: 700 }}>{selected.title}</h2>
                <p className="muted">{selected.company} · {selected.location}</p>
              </div>
              <button className="btn btn-sm" onClick={() => setSelected(null)}>
                <X size={14} />
              </button>
            </div>
            <div className="divider" />
            <div className="section-title" style={{ fontSize: "0.86rem" }}>Timeline & Gmail Events</div>
            <div className="stack" style={{ gap: 8 }}>
              {selected.timeline.map((ev) => (
                <div key={ev.id} style={{ padding: "10px 12px", borderRadius: 8, background: "var(--surface-subtle)", border: "1px solid var(--border)" }}>
                  <div style={{ fontWeight: 600, fontSize: "0.85rem" }}>{ev.title}</div>
                  <div className="muted" style={{ fontSize: "0.8rem" }}>{ev.detail}</div>
                  <div className="muted mono" style={{ fontSize: "0.72rem", marginTop: 4 }}>
                    {new Date(ev.timestamp).toLocaleString()}
                  </div>
                </div>
              ))}
            </div>
            <div className="divider" />
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <button className="btn btn-danger btn-sm" onClick={() => removeApp(selected.id)}>
                <Trash2 size={13} /> Delete
              </button>
              <button className="btn btn-sm" onClick={() => setSelected(null)}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
