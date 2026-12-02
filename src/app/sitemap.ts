import type { MetadataRoute } from "next";
import { getSiteUrl } from "@/lib/site-url";

const FEATURED_REPORT_DOMAINS = [
  "magixa.tech",
  "github.com",
  "cloudflare.com",
  "vercel.com",
  "google.com",
  "mozilla.org",
  "nextjs.org",
  "npmjs.com",
];

export default function sitemap(): MetadataRoute.Sitemap {
  const siteUrl = getSiteUrl();
  const now = new Date();

  return [
    {
      url: siteUrl,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 1,
    },
    ...FEATURED_REPORT_DOMAINS.map((domain) => ({
      url: `${siteUrl}/report/${encodeURIComponent(domain)}`,
      lastModified: now,
      changeFrequency: "daily" as const,
      priority: 0.8,
    })),
  ];
}
