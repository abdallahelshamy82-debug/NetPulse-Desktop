import { NextRequest, NextResponse } from "next/server";
import { spawn } from "child_process";
import fs from "fs";
import path from "path";
import { performance } from "perf_hooks";
import { parseTargetHost } from "@/lib/validators";
import {
  isCloudEnvironment,
  NetworkGuardError,
  resolveAllValidatedHosts,
  selectReachableHost,
} from "@/lib/network-guard";
import { lookupIpNetworkIntel } from "@/lib/intel";
import { parseTracerouteOutput } from "@/lib/traceroute-parser";
import type { TracerouteResult } from "@/types/telemetry";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function execTraceroute(ip: string, maxHops: number, timeoutMs = 22000): Promise<string> {
  return new Promise((resolve, reject) => {
    const isWin = process.platform === "win32";
    const systemRoot = process.env.SystemRoot || "C:\\Windows";
    const winBin = path.join(systemRoot, "System32", "tracert.exe");
    const cmd = isWin ? (fs.existsSync(winBin) ? winBin : "tracert") : "traceroute";
    const args = isWin
      ? ["-d", "-h", String(maxHops), "-w", "600", ip]
      : ["-n", "-m", String(maxHops), "-w", "1", ip];

    const child = spawn(cmd, args, {
      windowsHide: true,
      stdio: ["ignore", "pipe", "pipe"],
    });

    let stdout = "";
    let stderr = "";
    let settled = false;

    const killTimer = setTimeout(() => {
      try {
        child.kill();
      } catch {
        // ignore
      }
      if (!settled) {
        settled = true;
        resolve(stdout);
      }
    }, timeoutMs);

    child.stdout?.setEncoding("utf8");
    child.stdout?.on("data", (chunk: string) => {
      stdout += chunk;
    });

    child.stderr?.setEncoding("utf8");
    child.stderr?.on("data", (chunk: string) => {
      stderr += chunk;
    });

    child.on("error", (err) => {
      clearTimeout(killTimer);
      if (!settled) {
        settled = true;
        reject(err);
      }
    });

    child.on("close", () => {
      clearTimeout(killTimer);
      if (!settled) {
        settled = true;
        if (stdout.trim()) resolve(stdout);
        else reject(new Error(stderr.trim() || "Traceroute produced no output."));
      }
    });
  });
}

export async function POST(req: NextRequest) {
  if (isCloudEnvironment()) {
    return NextResponse.json(
      {
        available: false,
        mode: "cloud-disabled",
        error: "Visual Traceroute requires NetPulse Desktop.",
      },
      { status: 403 }
    );
  }

  try {
    const body = (await req.json()) as { target?: unknown; maxHops?: unknown };
    const parsed = parseTargetHost(body.target);
    if (!parsed.ok) {
      return NextResponse.json({ error: parsed.error }, { status: 400 });
    }

    const { hostname, raw } = parsed.data;
    const requestedHops = typeof body.maxHops === "number" ? Math.round(body.maxHops) : 18;
    const maxHops = Math.min(25, Math.max(6, requestedHops));

    const start = performance.now();
    const candidates = await resolveAllValidatedHosts(hostname, true, 2500);
    const resolved = await selectReachableHost(candidates, 443, 1200);
    const resolvedIp = resolved.address;

    const rawOutput = await execTraceroute(resolvedIp, maxHops, 22000);
    const { hops, bottleneckHop } = parseTracerouteOutput(rawOutput);

    // Enrich unique public hops (max 12) with ASN & Country metadata in parallel
    const publicIps = Array.from(
      new Set(
        hops
          .filter((h) => h.ip && !h.isPrivate)
          .map((h) => h.ip as string)
      )
    ).slice(0, 12);

    const intelEntries = await Promise.all(
      publicIps.map(async (ip) => [ip, await lookupIpNetworkIntel(ip, 1200)] as const)
    );
    const intelMap = new Map(intelEntries);

    for (const hop of hops) {
      if (hop.ip && intelMap.has(hop.ip)) {
        const intel = intelMap.get(hop.ip);
        if (intel) {
          hop.asn = intel.asn;
          hop.org = intel.org;
          hop.countryCode = intel.countryCode;
        }
      }
    }

    const reachedTarget = hops.some((h) => h.ip === resolvedIp);
    const durationMs = Math.round(performance.now() - start);

    const payload: TracerouteResult = {
      target: raw,
      hostname,
      resolvedIp,
      scannedAt: new Date().toISOString(),
      durationMs,
      maxHops,
      reachedTarget,
      bottleneckHop,
      hops,
    };

    return NextResponse.json(payload);
  } catch (err) {
    if (err instanceof NetworkGuardError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    const message = err instanceof Error ? err.message : "Failed to trace network path.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
