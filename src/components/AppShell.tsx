"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Briefcase,
  Kanban,
  Mail,
  Settings,
  UserCircle2,
} from "lucide-react";
import type { ReactNode } from "react";

const NAV_ITEMS = [
  { href: "/", label: "Job Matches", icon: Briefcase },
  { href: "/pipeline", label: "Pipeline", icon: Kanban },
  { href: "/gmail", label: "Gmail Sync", icon: Mail },
  { href: "/profile", label: "Profile & CV", icon: UserCircle2 },
  { href: "/settings", label: "Settings", icon: Settings },
];

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();

  const isActive = (href: string) =>
    href === "/" ? pathname === "/" || pathname.startsWith("/jobs/") : pathname.startsWith(href);

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <Link href="/" className="brand">
          <div className="brand-mark">JR</div>
          <div className="brand-text">
            <span className="brand-name">JobHunt Radar</span>
            <span className="brand-sub">HK & Global Tracker</span>
          </div>
        </Link>

        <nav className="nav-list" aria-label="Main navigation">
          {NAV_ITEMS.map(({ href, label, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              className={`nav-link ${isActive(href) ? "active" : ""}`}
            >
              <Icon size={17} strokeWidth={1.9} />
              <span>{label}</span>
            </Link>
          ))}
        </nav>

        <div className="sidebar-footer">
          <div>
            <span className="status-dot ok" />
            <strong>Vercel + Firebase ready</strong>
          </div>
          <p className="muted" style={{ marginTop: 4, fontSize: "0.73rem" }}>
            Cron fetchers & Gmail read-only sync configured via environment variables.
          </p>
        </div>
      </aside>

      <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column" }}>
        <header className="mobile-topbar">
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <div className="brand-mark" style={{ width: 26, height: 26, fontSize: "0.8rem" }}>
              JR
            </div>
            <span className="brand-name">JobHunt Radar</span>
          </div>
          <nav className="mobile-nav" aria-label="Mobile navigation">
            {NAV_ITEMS.map(({ href, label, icon: Icon }) => (
              <Link
                key={href}
                href={href}
                className={`nav-link ${isActive(href) ? "active" : ""}`}
                style={{ padding: "6px 10px", fontSize: "0.82rem" }}
              >
                <Icon size={15} />
                <span>{label}</span>
              </Link>
            ))}
          </nav>
        </header>

        <main className="main-content">{children}</main>
      </div>
    </div>
  );
}
