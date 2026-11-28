const FALLBACK_SITE_URL = "https://netpulse-desktop-six.vercel.app";

/**
 * Resolves the canonical public origin for metadata, sitemap, robots, and OpenGraph URLs.
 * Automatically honors NEXT_PUBLIC_SITE_URL (e.g. https://netpulse.magixa.tech) when configured.
 */
export function getSiteUrl(): string {
  const raw = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (!raw) {
    return FALLBACK_SITE_URL;
  }
  const normalized = raw.replace(/\/+$/, "");
  if (normalized.startsWith("https://") || normalized.startsWith("http://")) {
    return normalized;
  }
  return `https://${normalized}`;
}
