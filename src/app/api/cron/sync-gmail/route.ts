import { NextRequest, NextResponse } from "next/server";
import { syncGmailMessages } from "@/lib/gmail/client";
import { getSettings } from "@/lib/store";

export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (secret) {
    const auth = req.headers.get("authorization");
    if (auth !== `Bearer ${secret}`) {
      return NextResponse.json({ error: "Unauthorized cron request" }, { status: 401 });
    }
  }

  const settings = await getSettings();
  if (!settings.gmailAutoSync) {
    return NextResponse.json({ ok: true, skipped: "gmailAutoSync disabled" });
  }

  const result = await syncGmailMessages(settings.gmailLookbackDays || 30);
  return NextResponse.json({ ok: true, ...result });
}
