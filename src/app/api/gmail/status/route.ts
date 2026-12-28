import { NextResponse } from "next/server";
import { getGmailState, listCapturedEmails } from "@/lib/store";

export async function GET() {
  const [state, emails] = await Promise.all([getGmailState(), listCapturedEmails()]);
  return NextResponse.json({
    state: {
      connected: state.connected,
      email: state.email,
      connectedAt: state.connectedAt,
      lastSyncedAt: state.lastSyncedAt,
      lastSyncSummary: state.lastSyncSummary,
      isConfigured: state.isConfigured,
    },
    emails,
  });
}
