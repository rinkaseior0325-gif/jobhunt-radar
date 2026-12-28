import { NextRequest, NextResponse } from "next/server";
import { getSettings, getStorageMode, listFetchLogs, saveSettings } from "@/lib/store";
import type { SearchSettings } from "@/lib/types";

export async function GET() {
  const [settings, fetchLogs] = await Promise.all([getSettings(), listFetchLogs()]);
  return NextResponse.json({
    settings,
    fetchLogs,
    storageMode: getStorageMode(),
  });
}

export async function PUT(req: NextRequest) {
  const body = (await req.json()) as SearchSettings;
  const saved = await saveSettings(body);
  return NextResponse.json({ settings: saved });
}
