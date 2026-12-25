import { cache } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { parseTargetHost } from "@/lib/validators";
import { getSiteUrl } from "@/lib/site-url";
import { isCloudEnvironment } from "@/lib/network-guard";
import { runDomainAudit } from "@/lib/server/audit-engine";
import { NetPulseWorkspace } from "@/components/NetPulseWorkspace";

export const dynamic = "force-dynamic";

const getCachedReportAudit = cache(async (hostname: string) => {
  return runDomainAudit(hostname, 443, { useCache: true, customBudgetMs: 6500 }).catch(
    () => null
  );
});

export async function generateMetadata({
  params,
}: {
  params: Promise<{ domain: string }>;
}): Promise<Metadata> {
  const { domain: rawParam } = await params;
  const decoded = decodeURIComponent(rawParam || "").trim();
  const parsed = parseTargetHost(decoded);
  if (!parsed.ok || parsed.data.isIp) {
    return { title: "Security Report", robots: { index: false, follow: true } };
  }

  const hostname = parsed.data.hostname;
  const audit = await getCachedReportAudit(hostname);
  const siteUrl = getSiteUrl();
  const canonicalPath = `/report/${encodeURIComponent(hostname)}`;
  const title = audit
    ? `${hostname} Security Report — Grade ${audit.grade} (${audit.score}/100)`
    : `${hostname} SSL/TLS & Security Headers Report`;
  const description = audit
    ? `Live SSL/TLS & security headers audit for ${hostname}: Grade ${audit.grade} (${audit.score}/100), ${audit.ssl.protocol ?? "TLS"}, ${audit.issuesCount.pass}/6 security headers passed.`
    : `Inspect live SSL certificate validity, TLS ciphers, HTTP security headers, SPF/DMARC/CAA, and RDAP/ASN posture for ${hostname}.`;

  return {
    title,
    description,
    robots: {
      index: false,
      follow: true,
    },
    alternates: {
      canonical: canonicalPath,
    },
    openGraph: {
      type: "article",
      url: `${siteUrl}${canonicalPath}`,
      title,
      description,
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
    },
  };
}

export default async function DomainReportPage({
  params,
}: {
  params: Promise<{ domain: string }>;
}) {
  const { domain: rawParam } = await params;
  const decoded = decodeURIComponent(rawParam || "").trim();
  const parsed = parseTargetHost(decoded);

  if (!parsed.ok || parsed.data.isIp) {
    redirect("/");
  }

  const hostname = parsed.data.hostname;
  const audit = await getCachedReportAudit(hostname);
  const siteUrl = getSiteUrl();

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "WebPage",
    name: `${hostname} Security & SSL Report — NetPulse`,
    url: `${siteUrl}/report/${encodeURIComponent(hostname)}`,
    description: audit
      ? `Security Score ${audit.score}/100 (Grade ${audit.grade}) for ${hostname}`
      : `Live security diagnostic report for ${hostname}`,
    isPartOf: {
      "@type": "WebSite",
      name: "NetPulse by Magixa",
      url: siteUrl,
    },
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <section className="sr-only">
        <h1>
          {hostname} SSL/TLS &amp; Cybersecurity Report{" "}
          {audit ? `— Grade ${audit.grade} (${audit.score}/100)` : ""}
        </h1>
        {audit && (
          <p>
            Protocol: {audit.ssl.protocol ?? "Unknown"}, Issuer:{" "}
            {audit.ssl.issuer.O || audit.ssl.issuer.CN || "Unknown"}, Passed Headers:{" "}
            {audit.issuesCount.pass} of {audit.headers.length}.
          </p>
        )}
      </section>
      <NetPulseWorkspace
        initialTarget={hostname}
        initialAudit={audit}
        initialCloudMode={isCloudEnvironment()}
      />
    </>
  );
}
