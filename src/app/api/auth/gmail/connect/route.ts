import { NextResponse } from "next/server";
import { getGmailAuthUrl } from "@/lib/gmail/client";

export async function GET() {
  try {
    const authUrl = getGmailAuthUrl();
    return NextResponse.redirect(authUrl);
  } catch (err) {
    const base = (process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000").replace(/\/$/, "");
    const message = encodeURIComponent(
      err instanceof Error ? err.message : "Google OAuth not configured"
    );
    return NextResponse.redirect(`${base}/gmail?error=${message}`);
  }
}
