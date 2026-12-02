import { ImageResponse } from "next/og";
import { parseTargetHost } from "@/lib/validators";
import { runDomainAudit } from "@/lib/server/audit-engine";
import type { SecurityGrade } from "@/types/telemetry";

export const runtime = "nodejs";
export const alt = "NetPulse Security Report";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

function gradeAccent(grade: SecurityGrade | undefined): string {
  if (!grade) return "#06B6D4";
  if (grade === "A+" || grade === "A" || grade === "A-") return "#10B981";
  if (grade === "B+" || grade === "B") return "#06B6D4";
  if (grade === "C" || grade === "D") return "#F59E0B";
  return "#F43F5E";
}

export default async function ReportOgImage({
  params,
}: {
  params: Promise<{ domain: string }>;
}) {
  const { domain: rawParam } = await params;
  const decoded = decodeURIComponent(rawParam || "").trim();
  const parsed = parseTargetHost(decoded);
  const hostname = parsed.ok ? parsed.data.hostname : decoded || "target";

  const audit = parsed.ok
    ? await runDomainAudit(hostname, 443, { useCache: true, customBudgetMs: 5500 }).catch(
        () => null
      )
    : null;

  const accent = gradeAccent(audit?.grade);
  const gradeLabel = audit ? audit.grade : "LIVE";
  const scoreLabel = audit ? `${audit.score}/100` : "Real-Time Audit";
  const tlsLabel = audit?.ssl.protocol ?? "TLS";
  const headersLabel = audit ? `${audit.issuesCount.pass}/6 Headers Passed` : "6 Header Checks";

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "58px 64px",
          background: "linear-gradient(135deg, #090C11 0%, #0F172A 55%, #082F49 100%)",
          color: "#F8FAFC",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <span style={{ fontSize: "20px", fontWeight: 700, color: "#22D3EE" }}>
              NETPULSE SECURITY REPORT
            </span>
            <span style={{ fontSize: "52px", fontWeight: 800, marginTop: "6px" }}>
              {hostname}
            </span>
          </div>

          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              minWidth: "180px",
              padding: "20px 28px",
              borderRadius: "20px",
              border: `3px solid ${accent}`,
              background: "rgba(15, 23, 42, 0.85)",
            }}
          >
            <span style={{ fontSize: "58px", fontWeight: 900, color: accent, lineHeight: 1 }}>
              {gradeLabel}
            </span>
            <span style={{ fontSize: "22px", color: "#E2E8F0", marginTop: "8px", fontWeight: 700 }}>
              {scoreLabel}
            </span>
          </div>
        </div>

        <div style={{ display: "flex", gap: "20px", fontSize: "24px", color: "#CBD5E1" }}>
          <div
            style={{
              padding: "14px 22px",
              borderRadius: "12px",
              background: "rgba(15, 23, 42, 0.7)",
              border: "1px solid rgba(148, 163, 184, 0.25)",
              display: "flex",
            }}
          >
            TLS: {tlsLabel}
          </div>
          <div
            style={{
              padding: "14px 22px",
              borderRadius: "12px",
              background: "rgba(15, 23, 42, 0.7)",
              border: "1px solid rgba(148, 163, 184, 0.25)",
              display: "flex",
            }}
          >
            {headersLabel}
          </div>
          {audit?.ssl.issuer && (
            <div
              style={{
                padding: "14px 22px",
                borderRadius: "12px",
                background: "rgba(15, 23, 42, 0.7)",
                border: "1px solid rgba(148, 163, 184, 0.25)",
                display: "flex",
              }}
            >
              CA: {audit.ssl.issuer.O || audit.ssl.issuer.CN || "Trusted"}
            </div>
          )}
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            fontSize: "20px",
            color: "#94A3B8",
          }}
        >
          <span>SSL/TLS, HTTP Headers, DNS (SPF/DMARC/CAA) &amp; RDAP/ASN Diagnostics</span>
          <span style={{ color: "#22D3EE", fontWeight: 700 }}>netpulse.magixa.tech</span>
        </div>
      </div>
    ),
    { ...size }
  );
}
