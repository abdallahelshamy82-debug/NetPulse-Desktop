import { NextResponse } from "next/server";
import os from "os";
import fs from "fs";
import path from "path";
import net from "net";
import dns from "dns";
import { execFile } from "child_process";
import { performance } from "perf_hooks";
import { isCloudEnvironment } from "@/lib/network-guard";
import type { LanDeviceItem, LanScanResult } from "@/types/telemetry";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function execFileText(cmd: string, args: string[], timeoutMs = 4000): Promise<string> {
  return new Promise((resolve) => {
    execFile(cmd, args, { timeout: timeoutMs, windowsHide: true }, (_err, stdout) => {
      resolve(stdout || "");
    });
  });
}

function findPrimaryIpv4Adapter(): {
  interfaceName: string;
  localIp: string;
  prefix: string;
  subnetCidr: string;
} | null {
  const ifaces = os.networkInterfaces();
  const candidates: Array<{
    interfaceName: string;
    localIp: string;
    prefix: string;
    subnetCidr: string;
    score: number;
  }> = [];

  for (const [name, addrs] of Object.entries(ifaces)) {
    if (!addrs) continue;
    for (const addr of addrs) {
      if (addr.internal || addr.family !== "IPv4") continue;
      if (addr.address.startsWith("169.254.")) continue;
      const parts = addr.address.split(".");
      if (parts.length !== 4) continue;
      const prefix = parts.slice(0, 3).join(".");
      const isVirtual = /vmware|virtualbox|vbox|hyper-v|wsl|vethernet|docker|loopback|nord|tailscale|zerotier/i.test(
        name
      );
      let score = isVirtual ? 0 : 10;
      if (/wi-?fi|wlan|ethernet/i.test(name)) score += 5;
      if (addr.address.startsWith("192.168.") || addr.address.startsWith("10.")) score += 2;
      candidates.push({
        interfaceName: name,
        localIp: addr.address,
        prefix,
        subnetCidr: `${prefix}.0/24`,
        score,
      });
    }
  }

  candidates.sort((a, b) => b.score - a.score);
  return candidates[0] ?? null;
}

async function detectDefaultGateway(prefix: string): Promise<string | null> {
  if (process.platform === "win32") {
    const sysRoot = process.env.SystemRoot || "C:\\Windows";
    const ipconfigBin = path.join(sysRoot, "System32", "ipconfig.exe");
    const out = await execFileText(fs.existsSync(ipconfigBin) ? ipconfigBin : "ipconfig", [], 3000);
    const regex = /Default Gateway[^\r\n:]*:\s*(\d{1,3}(?:\.\d{1,3}){3})/gi;
    let match: RegExpExecArray | null;
    while ((match = regex.exec(out)) !== null) {
      if (match[1].startsWith(`${prefix}.`)) {
        return match[1];
      }
    }
  } else {
    const out = await execFileText("ip", ["route", "show", "default"], 2500);
    const m = /via\s+(\d{1,3}(?:\.\d{1,3}){3})/.exec(out);
    if (m && m[1].startsWith(`${prefix}.`)) {
      return m[1];
    }
  }
  return null;
}

function probeTcpFast(ip: string, port: number, timeoutMs: number): Promise<number | null> {
  return new Promise((resolve) => {
    const start = performance.now();
    let settled = false;
    const sock = net.createConnection({ host: ip, port });
    const done = (val: number | null) => {
      if (settled) return;
      settled = true;
      sock.destroy();
      resolve(val);
    };
    sock.setTimeout(timeoutMs);
    sock.once("connect", () => done(Number((performance.now() - start).toFixed(1))));
    sock.once("timeout", () => done(null));
    sock.once("error", (err: NodeJS.ErrnoException) => {
      // ECONNREFUSED on a LAN IP still proves the host is alive at Layer 3!
      if (err.code === "ECONNREFUSED") {
        done(Number((performance.now() - start).toFixed(1)));
      } else {
        done(null);
      }
    });
  });
}

function probeSingleOpenPort(ip: string, port: number, timeoutMs: number): Promise<boolean> {
  return new Promise((resolve) => {
    let settled = false;
    const sock = net.createConnection({ host: ip, port });
    const done = (open: boolean) => {
      if (settled) return;
      settled = true;
      sock.destroy();
      resolve(open);
    };
    sock.setTimeout(timeoutMs);
    sock.once("connect", () => done(true));
    sock.once("timeout", () => done(false));
    sock.once("error", () => done(false));
  });
}

async function runWithConcurrency<T>(
  items: T[],
  limit: number,
  worker: (item: T) => Promise<void>
): Promise<void> {
  let idx = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (idx < items.length) {
      const cur = idx++;
      await worker(items[cur]);
    }
  });
  await Promise.all(workers);
}

function isMulticastOrBroadcast(ip: string, mac: string | null): boolean {
  const octets = ip.split(".").map(Number);
  if (octets.length !== 4 || octets.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
    return true;
  }
  if (octets[0] >= 224) return true;
  if (octets[3] === 0 || octets[3] === 255) return true;
  if (mac && (mac === "ff:ff:ff:ff:ff:ff" || mac.startsWith("01:00:5e"))) {
    return true;
  }
  return false;
}

async function readArpTable(prefix: string): Promise<Map<string, string>> {
  const macMap = new Map<string, string>();
  const isWin = process.platform === "win32";
  const sysRoot = process.env.SystemRoot || "C:\\Windows";
  const arpBin = isWin ? path.join(sysRoot, "System32", "arp.exe") : "arp";
  const out = await execFileText(fs.existsSync(arpBin) ? arpBin : "arp", ["-a"], 3000);

  for (const line of out.split(/\r?\n/)) {
    const ipMatch = /\b(\d{1,3}(?:\.\d{1,3}){3})\b/.exec(line);
    if (!ipMatch) continue;
    const ip = ipMatch[1];
    if (!ip.startsWith(`${prefix}.`)) continue;

    const macMatch = /\b([0-9a-f]{2}(?:[:-][0-9a-f]{2}){5})\b/i.exec(line);
    const mac = macMatch ? macMatch[1].toLowerCase().replace(/-/g, ":") : null;
    if (isMulticastOrBroadcast(ip, mac)) continue;
    if (mac) {
      macMap.set(ip, mac);
    }
  }

  return macMap;
}

async function reverseDnsSafe(ip: string): Promise<string | null> {
  try {
    const names = await Promise.race([
      dns.promises.reverse(ip),
      new Promise<string[]>((_, rej) => setTimeout(() => rej(new Error("timeout")), 350)),
    ]);
    return names[0] ?? null;
  } catch {
    return null;
  }
}

export async function POST() {
  if (isCloudEnvironment()) {
    return NextResponse.json(
      {
        available: false,
        mode: "cloud-disabled",
        error: "Local LAN Scanner requires NetPulse Desktop.",
      },
      { status: 403 }
    );
  }

  try {
    const start = performance.now();
    const adapter = findPrimaryIpv4Adapter();
    if (!adapter) {
      return NextResponse.json(
        { error: "No active external IPv4 LAN/Wi-Fi adapter detected on this host." },
        { status: 404 }
      );
    }

    const { interfaceName, localIp, prefix, subnetCidr } = adapter;
    const gatewayIp = await detectDefaultGateway(prefix);

    // 1. Fast /24 discovery sweep to populate OS ARP table & measure active host RTTs
    const allHosts: string[] = [];
    for (let host = 1; host <= 254; host++) {
      const candidate = `${prefix}.${host}`;
      if (candidate !== localIp) {
        allHosts.push(candidate);
      }
    }

    const liveLatency = new Map<string, number>();
    await runWithConcurrency(allHosts, 50, async (ip) => {
      const rtt = (await probeTcpFast(ip, 80, 190)) ?? (await probeTcpFast(ip, 445, 190));
      if (rtt !== null) {
        liveLatency.set(ip, rtt);
      }
    });

    // 2. Read OS ARP cache after sweep to catch silent mobile/IoT devices that answered Layer-2 ARP
    const arpMap = await readArpTable(prefix);

    const discoveredIps = new Set<string>([localIp]);
    if (gatewayIp && !isMulticastOrBroadcast(gatewayIp, null)) {
      discoveredIps.add(gatewayIp);
    }
    for (const ip of liveLatency.keys()) discoveredIps.add(ip);
    for (const ip of arpMap.keys()) discoveredIps.add(ip);

    const sortedIps = Array.from(discoveredIps).sort((a, b) => {
      const lastA = Number(a.split(".")[3]) || 0;
      const lastB = Number(b.split(".")[3]) || 0;
      return lastA - lastB;
    });

    const commonLanPorts = [22, 80, 443, 445, 3389, 8080];
    const devices: LanDeviceItem[] = await Promise.all(
      sortedIps.map(async (ip) => {
        const isLocal = ip === localIp;
        const [hostname, portHits] = await Promise.all([
          isLocal ? Promise.resolve(os.hostname()) : reverseDnsSafe(ip),
          Promise.all(commonLanPorts.map((p) => probeSingleOpenPort(ip, p, 240))),
        ]);

        const openPorts = commonLanPorts.filter((_, idx) => portHits[idx]);
        let mac = arpMap.get(ip) ?? null;
        if (isLocal && !mac) {
          const ifaceAddrs = os.networkInterfaces()[interfaceName] ?? [];
          const hit = ifaceAddrs.find((a) => a.address === localIp);
          if (hit?.mac && hit.mac !== "00:00:00:00:00:00") {
            mac = hit.mac.toLowerCase();
          }
        }

        return {
          ip,
          mac,
          hostname,
          isGateway: gatewayIp === ip,
          isLocalHost: isLocal,
          openPorts,
          latencyMs: isLocal ? 0 : (liveLatency.get(ip) ?? null),
        };
      })
    );

    const payload: LanScanResult = {
      scannedAt: new Date().toISOString(),
      durationMs: Math.round(performance.now() - start),
      interfaceName,
      localIp,
      subnetCidr,
      gatewayIp,
      devices,
    };

    return NextResponse.json(payload);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to scan local network.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
