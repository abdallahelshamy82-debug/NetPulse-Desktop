import { NextRequest, NextResponse } from "next/server";
import { NetworkGuardError } from "@/lib/network-guard";
import { enforceCloudRateLimit } from "@/lib/rate-limit";
import { AuditConnectionError, runDomainAudit } from "@/lib/server/audit-engine";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

export async function POST(req: NextRequest) {
  try {
    const rateLimited = enforceCloudRateLimit(req, "audit", 20);
    if (rateLimited) return rateLimited;

    const body = (await req.json()) as { target?: unknown; port?: unknown };
    const result = await runDomainAudit(body.target, body.port, { useCache: false });
    return NextResponse.json(result);
  } catch (err) {
    if (err instanceof NetworkGuardError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    if (err instanceof AuditConnectionError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    const message = err instanceof Error ? err.message : "Unexpected error during SSL audit.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
