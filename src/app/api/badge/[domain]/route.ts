import { NextRequest, NextResponse } from "next/server";
import { enforceCloudRateLimit } from "@/lib/rate-limit";
import { runDomainAudit } from "@/lib/server/audit-engine";
import type { SecurityGrade } from "@/types/telemetry";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

function escapeXml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function gradeBadgeColor(grade: SecurityGrade): string {
  if (grade === "A+" || grade === "A" || grade === "A-") return "#10b981";
  if (grade === "B+" || grade === "B") return "#06b6d4";
  if (grade === "C" || grade === "D") return "#f59e0b";
  return "#f43f5e";
}

function buildFlatBadgeSvg(leftLabel: string, rightLabel: string, rightColor: string): string {
  const leftWidth = Math.max(66, Math.round(leftLabel.length * 6.8 + 16));
  const rightWidth = Math.max(72, Math.round(rightLabel.length * 6.6 + 18));
  const totalWidth = leftWidth + rightWidth;
  const safeLeft = escapeXml(leftLabel);
  const safeRight = escapeXml(rightLabel);
  const leftX = Math.round(leftWidth / 2);
  const rightX = Math.round(leftWidth + rightWidth / 2);

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${totalWidth}" height="20" role="img" aria-label="${safeLeft}: ${safeRight}">
  <title>${safeLeft}: ${safeRight}</title>
  <linearGradient id="s" x2="0" y2="100%">
    <stop offset="0" stop-color="#bbb" stop-opacity=".1"/>
    <stop offset="1" stop-opacity=".1"/>
  </linearGradient>
  <clipPath id="r">
    <rect width="${totalWidth}" height="20" rx="3" fill="#fff"/>
  </clipPath>
  <g clip-path="url(#r)">
    <rect width="${leftWidth}" height="20" fill="#0f172a"/>
    <rect x="${leftWidth}" width="${rightWidth}" height="20" fill="${rightColor}"/>
    <rect width="${totalWidth}" height="20" fill="url(#s)"/>
  </g>
  <g fill="#fff" text-anchor="middle" font-family="Verdana,Geneva,DejaVu Sans,sans-serif" text-rendering="geometricPrecision" font-size="11">
    <text x="${leftX}" y="15" fill="#010101" fill-opacity=".3">${safeLeft}</text>
    <text x="${leftX}" y="14" fill="#e2e8f0">${safeLeft}</text>
    <text x="${rightX}" y="15" fill="#010101" fill-opacity=".3">${safeRight}</text>
    <text x="${rightX}" y="14" fill="#ffffff" font-weight="700">${safeRight}</text>
  </g>
</svg>`;
}

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ domain: string }> }
) {
  const rateLimited = enforceCloudRateLimit(req, "badge", 40);
  if (rateLimited) return rateLimited;

  const { domain: rawParam } = await context.params;
  const domain = decodeURIComponent(rawParam || "").trim();

  let rightText = "unreachable";
  let rightColor = "#64748b";

  try {
    const audit = await runDomainAudit(domain, 443, { useCache: true, customBudgetMs: 6500 });
    rightText = `${audit.grade} (${audit.score}/100)`;
    rightColor = gradeBadgeColor(audit.grade);
  } catch {
    rightText = "unreachable";
    rightColor = "#64748b";
  }

  const svg = buildFlatBadgeSvg("NetPulse", rightText, rightColor);
  return new NextResponse(svg, {
    status: 200,
    headers: {
      "Content-Type": "image/svg+xml; charset=utf-8",
      "Cache-Control": "public, max-age=600, s-maxage=1800, stale-while-revalidate=3600",
    },
  });
}
