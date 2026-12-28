import { NextRequest, NextResponse } from "next/server";
import { createManualJobPosting, dedupeJobs } from "@/lib/fetchers";
import { getProfile, getSettings, getStorageMode, listJobs, upsertJobs } from "@/lib/store";

export async function GET() {
  const jobs = await listJobs();
  return NextResponse.json({
    jobs,
    storageMode: getStorageMode(),
  });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { title, company, location, description, url, source } = body;
    if (!title || !company) {
      return NextResponse.json({ error: "title and company are required" }, { status: 400 });
    }
    const [profile, settings, existing] = await Promise.all([
      getProfile(),
      getSettings(),
      listJobs(),
    ]);
    const created = createManualJobPosting({
      title: String(title),
      company: String(company),
      location: String(location || "Hong Kong"),
      description: String(description || ""),
      url: String(url || ""),
      source: source || "manual",
      profile,
      settings,
    });
    const { merged } = dedupeJobs(existing, [created]);
    await upsertJobs(merged);
    return NextResponse.json({ job: created });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to import job" },
      { status: 500 }
    );
  }
}
