"use client";

import { useEffect, useState } from "react";
import { Plus, Save, Trash2 } from "lucide-react";
import type { CompanyWatchTarget, FetchRunLog, SearchSettings } from "@/lib/types";

export default function SettingsPage() {
  const [settings, setSettings] = useState<SearchSettings | null>(null);
  const [logs, setLogs] = useState<FetchRunLog[]>([]);
  const [storageMode, setStorageMode] = useState("local_preview");

  const [keywordsText, setKeywordsText] = useState("");
  const [industriesText, setIndustriesText] = useState("");
  const [locationsText, setLocationsText] = useState("");
  const [excludeText, setExcludeText] = useState("");

  const [newTarget, setNewTarget] = useState<{
    name: string;
    provider: CompanyWatchTarget["provider"];
    slugOrUrl: string;
    industry: string;
  }>({ name: "", provider: "greenhouse", slugOrUrl: "", industry: "Technology" });

  const [notice, setNotice] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    async function load() {
      const res = await fetch("/api/settings");
      const data = await res.json();
      const s: SearchSettings = data.settings;
      setSettings(s);
      setLogs(data.fetchLogs ?? []);
      setStorageMode(data.storageMode ?? "local_preview");
      setKeywordsText(s.keywords.join(", "));
      setIndustriesText(s.industries.join(", "));
      setLocationsText(s.locations.join(", "));
      setExcludeText(s.excludeKeywords.join(", "));
    }
    load();
  }, []);

  async function handleSave() {
    if (!settings) return;
    setSaving(true);
    setNotice(null);
    const payload: SearchSettings = {
      ...settings,
      keywords: keywordsText.split(",").map((s) => s.trim()).filter(Boolean),
      industries: industriesText.split(",").map((s) => s.trim()).filter(Boolean),
      locations: locationsText.split(",").map((s) => s.trim()).filter(Boolean),
      excludeKeywords: excludeText.split(",").map((s) => s.trim()).filter(Boolean),
    };
    const res = await fetch("/api/settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      const data = await res.json();
      setSettings(data.settings);
      setNotice("Settings saved. Future automated fetches and matches will use these rules.");
    }
    setSaving(false);
  }

  function addWatchTarget() {
    if (!settings || !newTarget.name.trim() || !newTarget.slugOrUrl.trim()) return;
    const item: CompanyWatchTarget = {
      id: `wt-${Date.now()}`,
      name: newTarget.name.trim(),
      provider: newTarget.provider,
      slugOrUrl: newTarget.slugOrUrl.trim(),
      industry: newTarget.industry.trim(),
      enabled: true,
    };
    setSettings({ ...settings, watchTargets: [...settings.watchTargets, item] });
    setNewTarget({ name: "", provider: "greenhouse", slugOrUrl: "", industry: "Technology" });
  }

  if (!settings) return <div className="card muted">Loading settings...</div>;

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Search & Automation Settings</h1>
          <p className="page-subtitle">
            Configure keywords, target industries, salary floor, trustworthy company career pages, and automated sync schedules.
          </p>
        </div>
        <button className="btn btn-primary" onClick={handleSave} disabled={saving}>
          <Save size={15} /> {saving ? "Saving..." : "Save Settings"}
        </button>
      </div>

      {notice && <div className="banner ok" style={{ marginBottom: 16 }}>{notice}</div>}

      <div className="grid-2" style={{ alignItems: "start", marginBottom: 18 }}>
        <section className="card stack">
          <h2 className="section-title">Search Criteria & Filters</h2>
          <div className="field">
            <label>Keywords (comma-separated)</label>
            <input className="input" value={keywordsText} onChange={(e) => setKeywordsText(e.target.value)} />
          </div>
          <div className="field">
            <label>Target Industries (comma-separated)</label>
            <input className="input" value={industriesText} onChange={(e) => setIndustriesText(e.target.value)} />
          </div>
          <div className="field">
            <label>Preferred Locations (comma-separated)</label>
            <input className="input" value={locationsText} onChange={(e) => setLocationsText(e.target.value)} />
          </div>
          <div className="field">
            <label>Minimum Monthly Salary (HKD)</label>
            <input
              className="input"
              type="number"
              value={settings.minMonthlySalaryHKD ?? 0}
              onChange={(e) => setSettings({ ...settings, minMonthlySalaryHKD: Number(e.target.value) })}
            />
          </div>
          <div className="field">
            <label>Exclude Keywords (comma-separated)</label>
            <input className="input" value={excludeText} onChange={(e) => setExcludeText(e.target.value)} />
          </div>
          <div className="divider" />
          <div className="stack" style={{ gap: 8, fontSize: "0.86rem" }}>
            <label style={{ display: "flex", alignItems: "center", gap: 8, cursor: "pointer" }}>
              <input
                type="checkbox"
                checked={settings.enabledSources.companySites}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    enabledSources: { ...settings.enabledSources, companySites: e.target.checked },
                  })
                }
              />
              Fetch trustworthy company career pages (Greenhouse / Lever / Ashby)
            </label>
            <label style={{ display: "flex", alignItems: "center", gap: 8, cursor: "pointer" }}>
              <input
                type="checkbox"
                checked={settings.gmailAutoSync}
                onChange={(e) => setSettings({ ...settings, gmailAutoSync: e.target.checked })}
              />
              Enable automatic Gmail status sync (every 2 hours via Vercel Cron)
            </label>
          </div>
        </section>

        <section className="card stack">
          <h2 className="section-title">Trustworthy Company Watchlist</h2>
          <p className="muted">
            Direct public ATS feeds require zero scraping and return reliable, up-to-date openings.
          </p>
          <div className="stack" style={{ gap: 8 }}>
            {settings.watchTargets.map((target) => (
              <div
                key={target.id}
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  padding: "8px 10px",
                  borderRadius: 8,
                  border: "1px solid var(--border)",
                  background: "var(--surface-subtle)",
                  fontSize: "0.85rem",
                }}
              >
                <label style={{ display: "flex", alignItems: "center", gap: 8, cursor: "pointer" }}>
                  <input
                    type="checkbox"
                    checked={target.enabled}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        watchTargets: settings.watchTargets.map((t) =>
                          t.id === target.id ? { ...t, enabled: e.target.checked } : t
                        ),
                      })
                    }
                  />
                  <span>
                    <strong>{target.name}</strong>{" "}
                    <span className="muted mono">({target.provider}:{target.slugOrUrl})</span>
                  </span>
                </label>
                <button
                  className="btn btn-sm"
                  onClick={() =>
                    setSettings({
                      ...settings,
                      watchTargets: settings.watchTargets.filter((t) => t.id !== target.id),
                    })
                  }
                >
                  <Trash2 size={13} />
                </button>
              </div>
            ))}
          </div>

          <div className="divider" />
          <div className="grid-2" style={{ gap: 8 }}>
            <input
              className="input"
              placeholder="Company name"
              value={newTarget.name}
              onChange={(e) => setNewTarget({ ...newTarget, name: e.target.value })}
            />
            <select
              className="select"
              value={newTarget.provider}
              onChange={(e) =>
                setNewTarget({ ...newTarget, provider: e.target.value as CompanyWatchTarget["provider"] })
              }
            >
              <option value="greenhouse">Greenhouse</option>
              <option value="lever">Lever</option>
              <option value="ashby">Ashby</option>
            </select>
            <input
              className="input"
              placeholder="Board slug (e.g. stripe)"
              value={newTarget.slugOrUrl}
              onChange={(e) => setNewTarget({ ...newTarget, slugOrUrl: e.target.value })}
            />
            <button type="button" className="btn" onClick={addWatchTarget}>
              <Plus size={14} /> Add Company
            </button>
          </div>
        </section>
      </div>

      <section className="card">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
          <h2 className="section-title" style={{ marginBottom: 0 }}>Cloud Storage & Recent Fetch Runs</h2>
          <span className={`badge ${storageMode === "firebase" ? "badge-accent" : "badge-warn"}`}>
            Storage: {storageMode === "firebase" ? "Firebase Firestore" : "Local Preview"}
          </span>
        </div>
        {logs.length === 0 ? (
          <p className="muted">No fetch runs logged yet.</p>
        ) : (
          <div className="stack" style={{ gap: 8 }}>
            {logs.map((log) => (
              <div
                key={log.id}
                style={{
                  padding: "10px 12px",
                  borderRadius: 8,
                  border: "1px solid var(--border)",
                  background: "var(--surface-subtle)",
                  fontSize: "0.83rem",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 8 }}>
                  <strong>{log.trigger.toUpperCase()} run · {log.fetchedCount} fetched ({log.newCount} new, {log.dedupedCount} merged)</strong>
                  <span className="muted mono">{new Date(log.startedAt).toLocaleString()}</span>
                </div>
                <div className="muted" style={{ marginTop: 3 }}>
                  Sources: {log.sourcesChecked.join(", ")}
                </div>
                {log.errors.length > 0 && (
                  <div style={{ color: "var(--danger)", marginTop: 4 }}>
                    Errors: {log.errors.join(" | ")}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
