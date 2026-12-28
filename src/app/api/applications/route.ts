import { NextRequest, NextResponse } from "next/server";
import {
  deleteApplication,
  listApplications,
  upsertApplication,
} from "@/lib/store";
import type { ApplicationStatus, TrackedApplication } from "@/lib/types";

export async function GET() {
  const applications = await listApplications();
  return NextResponse.json({ applications });
}

export async function POST(req: NextRequest) {
  const body = await req.json();
  const status: ApplicationStatus = body.status || "saved";
  const now = new Date().toISOString();
  const app: TrackedApplication = {
    id: body.id || `app-${Date.now()}`,
    jobId: body.jobId,
    company: String(body.company || "Unknown Company"),
    title: String(body.title || "Untitled Role"),
    url: body.url,
    source: body.source,
    status,
    salaryText: body.salaryText,
    location: body.location,
    notes: String(body.notes || ""),
    appliedAt: status === "applied" ? now : body.appliedAt,
    lastUpdatedAt: now,
    autoUpdatedByGmail: false,
    timeline: body.timeline || [
      {
        id: `ev-${Date.now()}`,
        type: "status_change",
        title: `Added as ${status}`,
        detail: "Manually tracked from JobHunt Radar.",
        timestamp: now,
      },
    ],
  };
  const saved = await upsertApplication(app);
  return NextResponse.json({ application: saved });
}

export async function PATCH(req: NextRequest) {
  const body = await req.json();
  const { id, status, notes } = body;
  if (!id) return NextResponse.json({ error: "id is required" }, { status: 400 });
  const existing = (await listApplications()).find((a) => a.id === id);
  if (!existing) return NextResponse.json({ error: "Application not found" }, { status: 404 });

  const now = new Date().toISOString();
  const updated: TrackedApplication = {
    ...existing,
    status: status ?? existing.status,
    notes: notes !== undefined ? String(notes) : existing.notes,
    appliedAt: status === "applied" && !existing.appliedAt ? now : existing.appliedAt,
    lastUpdatedAt: now,
    timeline:
      status && status !== existing.status
        ? [
            {
              id: `ev-${Date.now()}`,
              type: "status_change",
              title: `Moved to ${status}`,
              detail: `Status updated manually from ${existing.status} to ${status}.`,
              timestamp: now,
            },
            ...existing.timeline,
          ]
        : existing.timeline,
  };
  const saved = await upsertApplication(updated);
  return NextResponse.json({ application: saved });
}

export async function DELETE(req: NextRequest) {
  const id = req.nextUrl.searchParams.get("id");
  if (!id) return NextResponse.json({ error: "id is required" }, { status: 400 });
  await deleteApplication(id);
  return NextResponse.json({ deleted: true });
}
