import type { AuditResult, SecurityGrade, SecurityHeaderCheck } from "@/types/telemetry";

export type FixPlatform = "nextjs" | "vercel" | "nginx" | "apache" | "cloudflare";

export interface GeneratedFixOutput {
  platform: FixPlatform;
  filename: string;
  code: string;
  missingCount: number;
  projectedScore: number;
  projectedGrade: SecurityGrade;
}

const RECOMMENDED_HEADER_VALUES: Record<string, string> = {
  "Strict-Transport-Security": "max-age=31536000; includeSubDomains; preload",
  "Content-Security-Policy":
    "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https:; object-src 'none'; base-uri 'self'; frame-ancestors 'self';",
  "X-Frame-Options": "DENY",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
};

export function detectRecommendedPlatform(audit: AuditResult): FixPlatform {
  const srv = (audit.http.serverHeader ?? "").toLowerCase();
  const pow = (audit.http.poweredByHeader ?? "").toLowerCase();
  if (srv.includes("vercel")) return "vercel";
  if (pow.includes("next.js")) return "nextjs";
  if (srv.includes("cloudflare")) return "cloudflare";
  if (srv.includes("nginx")) return "nginx";
  if (srv.includes("apache")) return "apache";
  return "nextjs";
}

function gradeForProjectedScore(score: number, audit: AuditResult): SecurityGrade {
  if (!audit.ssl.available || !audit.ssl.authorized || audit.ssl.isExpired || audit.ssl.isNotYetValid) {
    return "F";
  }
  if (audit.ssl.tls10Supported || audit.ssl.tls11Supported) {
    return score >= 76 ? "B" : score >= 68 ? "B" : "C";
  }
  if (score >= 95) return "A+";
  if (score >= 88) return "A";
  if (score >= 82) return "A-";
  if (score >= 76) return "B+";
  if (score >= 68) return "B";
  if (score >= 55) return "C";
  if (score >= 40) return "D";
  return "F";
}

function headersNeedingFix(checks: SecurityHeaderCheck[]): Array<{ key: string; value: string }> {
  return checks
    .filter((h) => h.status !== "pass")
    .map((h) => ({
      key: h.name,
      value: RECOMMENDED_HEADER_VALUES[h.name] ?? "",
    }))
    .filter((item) => Boolean(item.value));
}

export function generateSecurityFixConfig(
  audit: AuditResult,
  platform: FixPlatform
): GeneratedFixOutput {
  const needed = headersNeedingFix(audit.headers);
  const potentialGain = audit.headers.reduce((sum, h) => sum + (h.maxScore - h.score), 0);
  const disclosureGain = audit.http.techDisclosureWarning ? 2 : 0;
  const projectedScore = Math.min(100, audit.score + potentialGain + disclosureGain);
  const projectedGrade = gradeForProjectedScore(projectedScore, audit);

  const pairs =
    needed.length > 0
      ? needed
      : Object.entries(RECOMMENDED_HEADER_VALUES).map(([key, value]) => ({ key, value }));

  if (platform === "nextjs") {
    const headerObjs = pairs
      .map(
        ({ key, value }) =>
          `          { key: "${key}", value: "${value.replace(/"/g, '\\"')}" },`
      )
      .join("\n");

    return {
      platform,
      filename: "next.config.ts",
      missingCount: needed.length,
      projectedScore,
      projectedGrade,
      code: `import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
${headerObjs}
        ],
      },
    ];
  },
};

export default nextConfig;`,
    };
  }

  if (platform === "vercel") {
    const headerJson = pairs
      .map(
        ({ key, value }) =>
          `        { "key": "${key}", "value": "${value.replace(/"/g, '\\"')}" }`
      )
      .join(",\n");

    return {
      platform,
      filename: "vercel.json",
      missingCount: needed.length,
      projectedScore,
      projectedGrade,
      code: `{
  "$schema": "https://openapi.vercel.sh/vercel.json",
  "headers": [
    {
      "source": "/(.*)",
      "headers": [
${headerJson}
      ]
    }
  ]
}`,
    };
  }

  if (platform === "nginx") {
    const directives = pairs
      .map(({ key, value }) => `add_header ${key} "${value.replace(/"/g, '\\"')}" always;`)
      .join("\n");

    return {
      platform,
      filename: "nginx.conf",
      missingCount: needed.length,
      projectedScore,
      projectedGrade,
      code: `# Place inside your HTTPS server { ... } block
server_tokens off;
${directives}`,
    };
  }

  if (platform === "apache") {
    const lines = pairs
      .map(({ key, value }) => `  Header always set ${key} "${value.replace(/"/g, '\\"')}"`)
      .join("\n");

    return {
      platform,
      filename: ".htaccess",
      missingCount: needed.length,
      projectedScore,
      projectedGrade,
      code: `<IfModule mod_headers.c>
  Header unset X-Powered-By
${lines}
</IfModule>`,
    };
  }

  // Cloudflare Pages / _headers
  const cfLines = pairs.map(({ key, value }) => `  ${key}: ${value}`).join("\n");
  return {
    platform,
    filename: "_headers",
    missingCount: needed.length,
    projectedScore,
    projectedGrade,
    code: `/*
${cfLines}`,
  };
}
