import { NextRequest, NextResponse } from "next/server";
import { scoreJobMatch } from "@/lib/matching";
import { getProfile, getSettings, listJobs, saveProfile, upsertJobs } from "@/lib/store";
import type { UserProfile } from "@/lib/types";

export async function GET() {
  const profile = await getProfile();
  return NextResponse.json({ profile });
}

export async function PUT(req: NextRequest) {
  const body = (await req.json()) as UserProfile;
  const saved = await saveProfile(body);
  // Re-score cached jobs whenever profile changes
  const [jobs, settings] = await Promise.all([listJobs(), getSettings()]);
  if (jobs.length > 0) {
    const rescored = jobs.map((job) => ({
      ...job,
      match: scoreJobMatch(job, saved, settings),
    }));
    await upsertJobs(rescored);
  }
  return NextResponse.json({ profile: saved, rescoredCount: jobs.length });
}
