import { NextResponse } from "next/server";
import { runAutomatedFetch } from "@/lib/fetchers";
import {
  addFetchLog,
  getProfile,
  getSettings,
  listJobs,
  upsertJobs,
} from "@/lib/store";

export async function POST() {
  try {
    const [existingJobs, profile, settings] = await Promise.all([
      listJobs(),
      getProfile(),
      getSettings(),
    ]);
    const { jobs, log } = await runAutomatedFetch({
      existingJobs,
      profile,
      settings,
      trigger: "manual",
    });
    await upsertJobs(jobs);
    await addFetchLog(log);
    return NextResponse.json({ log, totalJobs: jobs.length });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Automated fetch failed" },
      { status: 500 }
    );
  }
}
