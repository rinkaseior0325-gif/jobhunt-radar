"use client";

import { useEffect, useState } from "react";
import { Save, Upload } from "lucide-react";
import type { UserProfile } from "@/lib/types";

export default function ProfilePage() {
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [skillsText, setSkillsText] = useState("");
  const [targetRolesText, setTargetRolesText] = useState("");
  const [languagesText, setLanguagesText] = useState("");
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    async function load() {
      const res = await fetch("/api/profile");
      const data = await res.json();
      const p: UserProfile = data.profile;
      setProfile(p);
      setSkillsText(p.skills.join(", "));
      setTargetRolesText(p.targetRoles.join(", "));
      setLanguagesText(p.languages.join(", "));
    }
    load();
  }, []);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!profile) return;
    setSaving(true);
    setNotice(null);
    const updated: UserProfile = {
      ...profile,
      skills: skillsText.split(",").map((s) => s.trim()).filter(Boolean),
      targetRoles: targetRolesText.split(",").map((s) => s.trim()).filter(Boolean),
      languages: languagesText.split(",").map((s) => s.trim()).filter(Boolean),
    };
    const res = await fetch("/api/profile", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(updated),
    });
    const data = await res.json();
    if (res.ok) {
      setProfile(data.profile);
      setNotice(`Profile saved and re-scored ${data.rescoredCount} cached job matches.`);
    }
    setSaving(false);
  }

  async function handleResumeUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !profile) return;
    const form = new FormData();
    form.append("file", file);
    const res = await fetch("/api/profile/resume", { method: "POST", body: form });
    const data = await res.json();
    if (!res.ok) {
      setNotice(data.error || "Could not parse resume file.");
      return;
    }
    const mergedSkills = Array.from(
      new Set([
        ...skillsText.split(",").map((s) => s.trim()).filter(Boolean),
        ...(data.skills ?? []),
      ])
    );
    setSkillsText(mergedSkills.join(", "));
    setProfile({
      ...profile,
      resumeFileName: data.fileName,
      resumeSummary: data.summary,
      resumeText: data.resumeText,
      yearsExperience: data.yearsExperience ?? profile.yearsExperience,
    });
    setNotice(`Parsed ${data.fileName}: detected ${data.skills?.length ?? 0} skills. Click Save Profile to re-score matches.`);
  }

  if (!profile) return <div className="card muted">Loading profile...</div>;

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Profile & Resume</h1>
          <p className="page-subtitle">
            Used to rank job matches across your experience, career path, academic background, and skillsets.
          </p>
        </div>
      </div>

      {notice && (
        <div className="banner ok" style={{ marginBottom: 16 }}>
          <span>{notice}</span>
          <button className="btn btn-sm" onClick={() => setNotice(null)}>Dismiss</button>
        </div>
      )}

      <div className="grid-2" style={{ alignItems: "start" }}>
        <form onSubmit={handleSave} className="card stack">
          <h2 className="section-title">Career Profile</h2>
          <div className="grid-2">
            <div className="field">
              <label>Full Name</label>
              <input
                className="input"
                value={profile.fullName}
                onChange={(e) => setProfile({ ...profile, fullName: e.target.value })}
              />
            </div>
            <div className="field">
              <label>Years of Experience</label>
              <input
                className="input"
                type="number"
                min={0}
                value={profile.yearsExperience}
                onChange={(e) => setProfile({ ...profile, yearsExperience: Number(e.target.value) })}
              />
            </div>
          </div>

          <div className="field">
            <label>Current Role / Headline</label>
            <input
              className="input"
              value={profile.currentRole}
              onChange={(e) => setProfile({ ...profile, currentRole: e.target.value })}
            />
          </div>

          <div className="field">
            <label>Career Path Goal</label>
            <textarea
              className="textarea"
              value={profile.careerPath}
              onChange={(e) => setProfile({ ...profile, careerPath: e.target.value })}
            />
          </div>

          <div className="field">
            <label>Target Roles (comma-separated)</label>
            <input
              className="input"
              value={targetRolesText}
              onChange={(e) => setTargetRolesText(e.target.value)}
            />
          </div>

          <div className="field">
            <label>Skillsets (comma-separated)</label>
            <textarea
              className="textarea"
              value={skillsText}
              onChange={(e) => setSkillsText(e.target.value)}
            />
          </div>

          <div className="field">
            <label>Languages (comma-separated)</label>
            <input
              className="input"
              value={languagesText}
              onChange={(e) => setLanguagesText(e.target.value)}
            />
          </div>

          <div className="field">
            <label>LinkedIn Profile URL</label>
            <input
              className="input"
              placeholder="https://www.linkedin.com/in/your-profile"
              value={profile.linkedinUrl}
              onChange={(e) => setProfile({ ...profile, linkedinUrl: e.target.value })}
            />
            <span className="muted" style={{ fontSize: "0.76rem" }}>
              Tip: LinkedIn restricts scraping live profile pages. Export your profile via LinkedIn → More → &quot;Save to PDF&quot; and upload it on the right.
            </span>
          </div>

          <button type="submit" className="btn btn-primary" disabled={saving}>
            <Save size={15} /> {saving ? "Saving & Re-scoring..." : "Save Profile & Re-score Jobs"}
          </button>
        </form>

        <div className="stack">
          <section className="card stack">
            <h2 className="section-title">Resume / LinkedIn PDF Upload</h2>
            <p className="muted">
              Upload a `.txt`, `.md`, or text-based resume / LinkedIn export to extract skills automatically.
            </p>
            <label className="btn" style={{ width: "fit-content", cursor: "pointer" }}>
              <Upload size={15} /> Choose Resume File
              <input
                type="file"
                accept=".txt,.md,.pdf"
                onChange={handleResumeUpload}
                style={{ display: "none" }}
              />
            </label>
            {profile.resumeFileName && (
              <div style={{ fontSize: "0.84rem" }}>
                <strong>Last uploaded:</strong> {profile.resumeFileName}
              </div>
            )}
            {profile.resumeSummary && (
              <p className="muted" style={{ fontSize: "0.82rem", background: "var(--surface-subtle)", padding: 10, borderRadius: 8, border: "1px solid var(--border)" }}>
                {profile.resumeSummary}
              </p>
            )}
          </section>

          <section className="card stack">
            <h2 className="section-title">Academic Background</h2>
            {profile.education.map((edu, idx) => (
              <div key={idx} className="stack" style={{ gap: 8 }}>
                <input
                  className="input"
                  placeholder="Degree (e.g. Bachelor of Science)"
                  value={edu.degree}
                  onChange={(e) => {
                    const next = [...profile.education];
                    next[idx] = { ...edu, degree: e.target.value };
                    setProfile({ ...profile, education: next });
                  }}
                />
                <input
                  className="input"
                  placeholder="Field of Study"
                  value={edu.field}
                  onChange={(e) => {
                    const next = [...profile.education];
                    next[idx] = { ...edu, field: e.target.value };
                    setProfile({ ...profile, education: next });
                  }}
                />
                <input
                  className="input"
                  placeholder="University / Institution"
                  value={edu.institution}
                  onChange={(e) => {
                    const next = [...profile.education];
                    next[idx] = { ...edu, institution: e.target.value };
                    setProfile({ ...profile, education: next });
                  }}
                />
              </div>
            ))}
          </section>
        </div>
      </div>
    </div>
  );
}
