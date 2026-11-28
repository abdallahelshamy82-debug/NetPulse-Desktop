import net from "net";

const MULTI_PART_TLDS = new Set([
  "co.uk",
  "org.uk",
  "ac.uk",
  "gov.uk",
  "com.eg",
  "edu.eg",
  "gov.eg",
  "org.eg",
  "net.eg",
  "com.sa",
  "com.ae",
  "co.jp",
  "com.au",
  "com.br",
  "co.in",
  "com.tr",
]);

/**
 * Extracts the registrable apex domain from a hostname (e.g. dwd-edu.vercel.app -> vercel.app).
 * Returns null for IP literals, localhost, or single-label hostnames.
 */
export function extractRegistrableDomain(hostname: string): string | null {
  const clean = hostname.trim().toLowerCase().replace(/\.+$/, "");
  if (!clean || net.isIP(clean) !== 0 || clean === "localhost") {
    return null;
  }

  const labels = clean.split(".").filter(Boolean);
  if (labels.length < 2) {
    return null;
  }

  const lastTwo = `${labels[labels.length - 2]}.${labels[labels.length - 1]}`;
  if (MULTI_PART_TLDS.has(lastTwo)) {
    return labels.length >= 3 ? labels.slice(-3).join(".") : null;
  }

  return lastTwo;
}

/**
 * Returns parent domain candidates up to the registrable apex domain (max 3 ancestors),
 * or [] when hostname is already the registrable domain.
 */
export function getAncestorDomains(hostname: string): string[] {
  const clean = hostname.trim().toLowerCase().replace(/\.+$/, "");
  const regDomain = extractRegistrableDomain(clean);
  if (!regDomain || clean === regDomain) {
    return [];
  }

  const labels = clean.split(".").filter(Boolean);
  const regLabelsCount = regDomain.split(".").length;
  const ancestors: string[] = [];

  for (let i = 1; i <= labels.length - regLabelsCount && ancestors.length < 3; i++) {
    const candidate = labels.slice(i).join(".");
    ancestors.push(candidate);
    if (candidate === regDomain) {
      break;
    }
  }

  return ancestors;
}
