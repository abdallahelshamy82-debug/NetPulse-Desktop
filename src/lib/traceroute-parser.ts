import type { TracerouteHop } from "@/types/telemetry";

export function isPrivateIpAddress(ip: string): boolean {
  const clean = ip.trim().toLowerCase();
  if (
    clean.startsWith("10.") ||
    clean.startsWith("192.168.") ||
    clean.startsWith("127.") ||
    clean.startsWith("169.254.") ||
    clean === "::1" ||
    clean.startsWith("fc") ||
    clean.startsWith("fd") ||
    clean.startsWith("fe80")
  ) {
    return true;
  }
  if (clean.startsWith("172.")) {
    const second = Number(clean.split(".")[1]);
    if (Number.isInteger(second) && second >= 16 && second <= 31) {
      return true;
    }
  }
  if (clean.startsWith("100.")) {
    const second = Number(clean.split(".")[1]);
    if (Number.isInteger(second) && second >= 64 && second <= 127) {
      return true;
    }
  }
  return false;
}

function parseRttSamples(rest: string): (number | null)[] {
  const matches = rest.match(/<\s*1\s*ms|\d+(?:\.\d+)?\s*ms|\*/gi) ?? [];
  const samples: (number | null)[] = [];
  for (const tok of matches.slice(0, 3)) {
    const clean = tok.trim().toLowerCase();
    if (clean === "*") {
      samples.push(null);
    } else if (clean.startsWith("<")) {
      samples.push(0.5);
    } else {
      const val = parseFloat(clean.replace(/ms/i, "").trim());
      if (Number.isFinite(val)) {
        samples.push(Number(val.toFixed(1)));
      }
    }
  }
  return samples;
}

function averageRtt(rtts: (number | null)[]): number | null {
  const valid = rtts.filter((v): v is number => typeof v === "number" && Number.isFinite(v));
  if (valid.length === 0) return null;
  return Number((valid.reduce((a, b) => a + b, 0) / valid.length).toFixed(1));
}

/**
 * Parses Windows `tracert -d` and Unix `traceroute -n` text output into structured hops,
 * and identifies the largest latency jump (>= 25ms delta) as the primary bottleneck hop.
 */
export function parseTracerouteOutput(raw: string): {
  hops: TracerouteHop[];
  bottleneckHop: number | null;
} {
  const hops: TracerouteHop[] = [];
  const lines = raw.split(/\r?\n/);

  for (const line of lines) {
    const trimmed = line.trim();
    const hopMatch = /^(\d{1,2})\s+(.+)$/.exec(trimmed);
    if (!hopMatch) continue;

    const hopNum = Number(hopMatch[1]);
    if (!Number.isInteger(hopNum) || hopNum < 1 || hopNum > 64) continue;

    const rest = hopMatch[2];
    const rtts = parseRttSamples(rest);

    // Extract IPv4 or IPv6 address from line
    const ipv4Match = /\b(\d{1,3}(?:\.\d{1,3}){3})\b/.exec(rest);
    const ipv6Match = /\b([0-9a-f:]{4,})\b/i.exec(
      rest.replace(/<\s*1\s*ms|\d+(?:\.\d+)?\s*ms|Request timed out\.?/gi, "")
    );
    const ip = ipv4Match
      ? ipv4Match[1]
      : ipv6Match && ipv6Match[1].includes(":")
        ? ipv6Match[1]
        : null;

    const avg = averageRtt(rtts);
    const timedOut = ip === null || avg === null;

    hops.push({
      hop: hopNum,
      ip,
      rttMs: avg,
      rtts,
      timedOut,
      isPrivate: ip ? isPrivateIpAddress(ip) : false,
    });
  }

  let bottleneckHop: number | null = null;
  let maxJump = 0;
  let prevRtt: number | null = null;

  for (const h of hops) {
    if (h.rttMs !== null) {
      const jump = prevRtt !== null ? h.rttMs - prevRtt : 0;
      if (jump >= 25 && jump > maxJump) {
        maxJump = jump;
        bottleneckHop = h.hop;
      }
      prevRtt = h.rttMs;
    }
  }

  return { hops, bottleneckHop };
}
