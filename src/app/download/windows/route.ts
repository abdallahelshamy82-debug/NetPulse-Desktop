import { NextResponse } from "next/server";

const DIRECT_INSTALLER_URL =
  "https://github.com/abdallahelshamy82-debug/NetPulse-Desktop/releases/latest/download/NetPulse-Desktop-Setup.exe";

export function GET() {
  return NextResponse.redirect(DIRECT_INSTALLER_URL, {
    status: 302,
    headers: {
      "Cache-Control": "no-store, max-age=0",
    },
  });
}
