import net from "net";
import { extractRegistrableDomain } from "@/lib/domain-utils";
import type { DomainRegistrationInfo, EndpointNetworkIntel } from "@/types/telemetry";

const CACHE_TTL_MS = 15 * 60 * 1000;
const MAX_CACHE_ENTRIES = 200;

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

const rdapCache = new Map<string, CacheEntry<DomainRegistrationInfo | null>>();
const intelCache = new Map<string, CacheEntry<EndpointNetworkIntel | null>>();

function getCached<T>(cache: Map<string, CacheEntry<T>>, key: string): T | undefined {
  const hit = cache.get(key);
  if (!hit) return undefined;
  if (Date.now() > hit.expiresAt) {
    cache.delete(key);
    return undefined;
  }
  return hit.value;
}

function setCached<T>(cache: Map<string, CacheEntry<T>>, key: string, value: T): void {
  if (cache.size >= MAX_CACHE_ENTRIES) {
    const firstKey = cache.keys().next().value;
    if (firstKey !== undefined) {
      cache.delete(firstKey);
    }
  }
  cache.set(key, { value, expiresAt: Date.now() + CACHE_TTL_MS });
}

function isPrivateOrLoopbackIp(ip: string): boolean {
  const lower = ip.trim().toLowerCase();
  if (!lower) return true;
  if (
    lower.startsWith("127.") ||
    lower.startsWith("10.") ||
    lower.startsWith("192.168.") ||
    lower.startsWith("169.254.") ||
    lower === "::1" ||
    lower.startsWith("fc") ||
    lower.startsWith("fd") ||
    lower.startsWith("fe80")
  ) {
    return true;
  }
  if (lower.startsWith("172.")) {
    const secondOctet = Number(lower.split(".")[1]);
    if (Number.isInteger(secondOctet) && secondOctet >= 16 && secondOctet <= 31) {
      return true;
    }
  }
  return false;
}

interface RdapEvent {
  eventAction?: string;
  eventDate?: string;
}

interface RdapEntity {
  roles?: string[];
  handle?: string;
  vcardArray?: [string, Array<[string, Record<string, unknown>, string, string]>];
}

interface RdapResponse {
  events?: RdapEvent[];
  entities?: RdapEntity[];
}

function extractRegistrarName(entities: RdapEntity[] | undefined): string | null {
  if (!Array.isArray(entities)) return null;
  const registrar = entities.find(
    (ent) => Array.isArray(ent.roles) && ent.roles.includes("registrar")
  );
  if (!registrar) return null;

  const vcardRows = Array.isArray(registrar.vcardArray?.[1]) ? registrar.vcardArray[1] : null;
  if (vcardRows) {
    const fnRow = vcardRows.find((row) => Array.isArray(row) && row[0] === "fn" && typeof row[3] === "string");
    if (fnRow && fnRow[3].trim()) {
      return fnRow[3].trim();
    }
  }

  return typeof registrar.handle === "string" && registrar.handle.trim()
    ? registrar.handle.trim()
    : null;
}

/**
 * Fetches domain registration metadata (registrar & expiry) via public RDAP with bounded timeout.
 */
export async function lookupDomainRdap(
  hostname: string,
  timeoutMs = 2200
): Promise<DomainRegistrationInfo | null> {
  const regDomain = extractRegistrableDomain(hostname);
  if (!regDomain) return null;

  const cached = getCached(rdapCache, regDomain);
  if (cached !== undefined) return cached;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(`https://rdap.org/domain/${encodeURIComponent(regDomain)}`, {
      signal: controller.signal,
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; NetPulse/1.2)",
        Accept: "application/rdap+json, application/json",
      },
    });

    if (!res.ok) {
      return null;
    }

    const data = (await res.json()) as RdapResponse;
    const events = Array.isArray(data.events) ? data.events : [];
    const expEvent = events.find((e) => e.eventAction === "expiration")?.eventDate ?? null;
    const regEvent = events.find((e) => e.eventAction === "registration")?.eventDate ?? null;

    let daysRemaining: number | null = null;
    if (expEvent) {
      const expTime = new Date(expEvent).getTime();
      if (!Number.isNaN(expTime)) {
        daysRemaining = Math.floor((expTime - Date.now()) / 86_400_000);
      }
    }

    const info: DomainRegistrationInfo = {
      domain: regDomain,
      registrar: extractRegistrarName(data.entities),
      registeredAt: regEvent,
      expiresAt: expEvent,
      daysRemaining,
    };

    setCached(rdapCache, regDomain, info);
    return info;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

interface IpWhoisResponse {
  success?: boolean;
  country?: string;
  country_code?: string;
  city?: string;
  connection?: {
    asn?: number;
    org?: string;
    isp?: string;
  };
}

/**
 * Fetches public ASN, hosting organization, and country/city intelligence for a resolved endpoint IP.
 */
export async function lookupIpNetworkIntel(
  ip: string | null,
  timeoutMs = 1800
): Promise<EndpointNetworkIntel | null> {
  if (!ip || net.isIP(ip) === 0 || isPrivateOrLoopbackIp(ip)) {
    return null;
  }

  const cached = getCached(intelCache, ip);
  if (cached !== undefined) return cached;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(`https://ipwho.is/${encodeURIComponent(ip)}`, {
      signal: controller.signal,
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; NetPulse/1.2)",
        Accept: "application/json",
      },
    });

    if (!res.ok) {
      return null;
    }

    const data = (await res.json()) as IpWhoisResponse;
    if (!data || data.success === false) {
      return null;
    }

    const intel: EndpointNetworkIntel = {
      asn: data.connection?.asn ? `AS${data.connection.asn}` : null,
      org: data.connection?.org || data.connection?.isp || null,
      country: data.country || null,
      countryCode: data.country_code || null,
      city: data.city || null,
    };

    setCached(intelCache, ip, intel);
    return intel;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}
