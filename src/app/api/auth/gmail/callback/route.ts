import { NextRequest, NextResponse } from "next/server";
import { exchangeCodeAndSaveTokens } from "@/lib/gmail/client";

export async function GET(req: NextRequest) {
  const code = req.nextUrl.searchParams.get("code");
  const error = req.nextUrl.searchParams.get("error");
  const base = (process.env.NEXT_PUBLIC_APP_URL || req.nextUrl.origin).replace(/\/$/, "");

  if (error) {
    return NextResponse.redirect(`${base}/gmail?error=${encodeURIComponent(error)}`);
  }
  if (!code) {
    return NextResponse.redirect(`${base}/gmail?error=${encodeURIComponent("Missing OAuth code")}`);
  }

  try {
    await exchangeCodeAndSaveTokens(code);
    return NextResponse.redirect(`${base}/gmail?connected=1`);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to complete Google OAuth";
    return NextResponse.redirect(`${base}/gmail?error=${encodeURIComponent(msg)}`);
  }
}
