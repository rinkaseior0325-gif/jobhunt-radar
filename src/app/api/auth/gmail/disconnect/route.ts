import { NextResponse } from "next/server";
import { clearGmailState } from "@/lib/store";

export async function POST() {
  await clearGmailState();
  return NextResponse.json({ disconnected: true });
}
