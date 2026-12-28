import { NextRequest, NextResponse } from "next/server";
import { runAutomatedFetch } from "@/lib/fetchers";
import {
  addFetchLog,
  getProfile,
  getSettings,
  listJobs,
  upsertJobs,
} from "@/lib/store";

export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (secret) {
    const auth = req.headers.get("authorization");
    if (auth !== `Bearer ${secret}`) {
      return NextResponse.json({ error: "Unauthorized cron request" }, { status: 401 });
    }
  }

  const [existingJobs, profile, settings] = await Promise.all([
    listJobs(),
    getProfile(),
    getSettings(),
  ]);
  const { jobs, log } = await runAutomatedFetch({
    existingJobs,
    profile,
    settings,
    trigger: "cron",
  });
  await upsertJobs(jobs);
  await addFetchLog(log);
  return NextResponse.json({ ok: true, log });
}
