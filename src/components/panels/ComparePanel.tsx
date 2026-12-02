"use client";

import React, { useState } from "react";
import { motion } from "framer-motion";
import {
  GitCompareArrows,
  Globe,
  RefreshCw,
  Trophy,
  AlertCircle,
  CheckCircle2,
  XCircle,
  AlertTriangle,
} from "lucide-react";
import type { AuditResult, DnsPingResult } from "@/types/telemetry";
import type { Dictionary, Locale } from "@/lib/i18n";
import { getGradePalette } from "@/components/charts/ScoreGauge";

interface ComparePanelProps {
  t: Dictionary;
  lang: Locale;
}

interface TargetCompareBundle {
  audit: AuditResult;
  dns: DnsPingResult | null;
}

const QUICK_PAIRS: Array<[string, string]> = [
  ["github.com", "cloudflare.com"],
  ["magixa.tech", "vercel.com"],
];

export function ComparePanel({ t, lang }: ComparePanelProps) {
  const [targetA, setTargetA] = useState("github.com");
  const [targetB, setTargetB] = useState("cloudflare.com");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resA, setResA] = useState<TargetCompareBundle | null>(null);
  const [resB, setResB] = useState<TargetCompareBundle | null>(null);

  const isAr = lang === "ar";
  const proseDir = isAr ? "rtl" : "ltr";

  const fetchTargetBundle = async (host: string): Promise<TargetCompareBundle> => {
    const auditRes = await fetch("/api/audit", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ target: host }),
    });
    const auditText = await auditRes.text();
    const auditJson = JSON.parse(auditText) as AuditResult & { error?: string };
    if (!auditRes.ok) {
      throw new Error(auditJson.error || `HTTP ${auditRes.status}`);
    }

    const dnsRes = await fetch("/api/dns-ping", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ target: host, pulses: 3 }),
    }).catch(() => null);

    let dns: DnsPingResult | null = null;
    if (dnsRes && dnsRes.ok) {
      dns = (await dnsRes.json()) as DnsPingResult;
    }

    return { audit: auditJson, dns };
  };

  const runComparison = async (pairOverride?: [string, string]) => {
    const a = (pairOverride ? pairOverride[0] : targetA).trim();
    const b = (pairOverride ? pairOverride[1] : targetB).trim();
    if (!a || !b) return;

    setLoading(true);
    setError(null);
    try {
      const [bundleA, bundleB] = await Promise.all([
        fetchTargetBundle(a),
        fetchTargetBundle(b),
      ]);
      setResA(bundleA);
      setResB(bundleB);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Comparison failed.");
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void runComparison();
  };

  const renderHeaderBadge = (status: "pass" | "warn" | "fail") => {
    if (status === "pass") {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/15 text-emerald-500 border border-emerald-500/25">
          <CheckCircle2 className="w-3 h-3" />
          {t.common.pass}
        </span>
      );
    }
    if (status === "warn") {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-500/15 text-amber-500 border border-amber-500/25">
          <AlertTriangle className="w-3 h-3" />
          {t.common.warn}
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-rose-500/15 text-rose-500 border border-rose-500/25">
        <XCircle className="w-3 h-3" />
        {t.common.fail}
      </span>
    );
  };

  const headerCheckStatus = (audit: AuditResult, id: string): "pass" | "warn" | "fail" => {
    return audit.headers.find((h) => h.id === id)?.status ?? "fail";
  };

  const winnerSide =
    resA && resB
      ? resA.audit.score > resB.audit.score
        ? "A"
        : resB.audit.score > resA.audit.score
          ? "B"
          : "TIE"
      : null;

  return (
    <div className="space-y-5">
      {/* Header + Dual Target Form */}
      <div className="rounded-xl bg-canvas-elevated border border-stroke p-5 shadow-panel">
        <div className="flex items-center gap-2.5 mb-4">
          <div className="p-2 rounded-lg bg-violet-500/10 border border-violet-500/20 text-violet-400">
            <GitCompareArrows className="w-5 h-5" />
          </div>
          <div>
            <h1 dir={proseDir} className="text-lg font-bold tracking-tight text-ink">
              {t.compare.title}
            </h1>
            <p dir={proseDir} className="text-xs text-ink-secondary mt-0.5">
              {t.compare.subtitle}
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-12 gap-2.5">
          <div className="relative md:col-span-5">
            <Globe className="w-4 h-4 text-ink-muted absolute top-1/2 -translate-y-1/2 start-3.5 pointer-events-none" />
            <input
              type="text"
              value={targetA}
              onChange={(e) => setTargetA(e.target.value)}
              placeholder={t.compare.placeholderA}
              className="w-full h-11 ps-10 pe-4 rounded-lg bg-canvas border border-stroke focus:border-cyan-500 outline-none text-sm font-mono text-ink ltr-data"
            />
          </div>

          <div className="relative md:col-span-5">
            <Globe className="w-4 h-4 text-ink-muted absolute top-1/2 -translate-y-1/2 start-3.5 pointer-events-none" />
            <input
              type="text"
              value={targetB}
              onChange={(e) => setTargetB(e.target.value)}
              placeholder={t.compare.placeholderB}
              className="w-full h-11 ps-10 pe-4 rounded-lg bg-canvas border border-stroke focus:border-cyan-500 outline-none text-sm font-mono text-ink ltr-data"
            />
          </div>

          <button
            type="submit"
            disabled={loading || !targetA.trim() || !targetB.trim()}
            className="md:col-span-2 h-11 px-4 rounded-lg bg-cyan-500 hover:bg-cyan-400 disabled:opacity-50 text-slate-950 font-semibold text-sm inline-flex items-center justify-center gap-2 shadow-glowCyan transition-all"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
            <span dir={proseDir}>{loading ? t.common.scanning : t.compare.cta}</span>
          </button>
        </form>

        <div className="flex flex-wrap items-center gap-2 mt-3">
          <span dir={proseDir} className="text-[11px] font-medium text-ink-muted">
            {t.common.quickTargets}
            {isAr ? "" : ":"}
          </span>
          {QUICK_PAIRS.map(([a, b]) => (
            <button
              key={`${a}-${b}`}
              type="button"
              disabled={loading}
              onClick={() => {
                setTargetA(a);
                setTargetB(b);
                void runComparison([a, b]);
              }}
              className="px-2.5 py-0.5 rounded-md text-xs font-mono ltr-data bg-canvas-subtle hover:bg-cyan-500/15 hover:text-cyan-500 border border-stroke text-ink-secondary transition-colors"
            >
              {a} vs {b}
            </button>
          ))}
        </div>

        {loading && (
          <div className="mt-4 h-1.5 w-full rounded-full bg-canvas-subtle overflow-hidden">
            <div className="h-full w-1/3 rounded-full bg-gradient-to-r from-violet-400 via-cyan-400 to-emerald-400 animate-scan-line" />
          </div>
        )}

        {error && (
          <div className="mt-4 p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-500 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span dir={proseDir} className={isAr ? "text-right flex-1" : "flex-1"}>
              <strong>{t.common.errorPrefix}:</strong> {error}
            </span>
          </div>
        )}
      </div>

      {/* Empty State */}
      {(!resA || !resB) && !loading && (
        <div className="rounded-xl bg-canvas-elevated border border-dashed border-stroke-strong p-12 text-center">
          <div className="w-14 h-14 rounded-2xl bg-violet-500/10 border border-violet-500/20 text-violet-400 flex items-center justify-center mx-auto mb-4">
            <GitCompareArrows className="w-7 h-7" />
          </div>
          <h2 dir={proseDir} className="text-base font-semibold text-ink">
            {t.common.noDataYet}
          </h2>
          <p dir={proseDir} className="text-xs text-ink-secondary max-w-md mx-auto mt-1.5">
            {t.compare.emptyHint}
          </p>
        </div>
      )}

      {/* Results Comparison Matrix */}
      {resA && resB && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25 }}
          className="space-y-5"
        >
          {/* Dual Score Summary Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {[
              { side: "A" as const, data: resA },
              { side: "B" as const, data: resB },
            ].map(({ side, data }) => {
              const pal = getGradePalette(data.audit.grade);
              const isWinner = winnerSide === side;
              return (
                <div
                  key={side}
                  className={`rounded-xl bg-canvas-elevated border p-5 shadow-panel flex items-center justify-between gap-4 ${
                    isWinner ? "border-emerald-500/50" : "border-stroke"
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-mono font-bold text-ink truncate ltr-data">
                        {data.audit.hostname}
                      </span>
                      {isWinner && (
                        <span
                          dir={proseDir}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-500 border border-emerald-500/30"
                        >
                          <Trophy className="w-3 h-3" />
                          {t.compare.winnerBadge}
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] font-mono text-ink-muted mt-1 ltr-data">
                      {data.audit.resolvedIp ?? "—"} • {data.audit.ssl.protocol ?? "—"}
                      {data.audit.ssl.alpnProtocol === "h2" ? " • HTTP/2" : ""}
                    </div>
                  </div>
                  <div
                    className={`px-3.5 py-2 rounded-xl border text-center shrink-0 ${pal.bg} ${pal.border}`}
                  >
                    <div className={`text-xl font-mono font-extrabold ${pal.text} ltr-data`}>
                      {data.audit.grade}
                    </div>
                    <div className="text-[11px] font-mono text-ink-secondary ltr-data">
                      {data.audit.score}/100
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Detailed Attribute Comparison Table */}
          <div className="rounded-xl bg-canvas-elevated border border-stroke overflow-hidden shadow-panel">
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="bg-canvas-subtle/80 border-b border-stroke text-ink-muted text-[11px]">
                    <th dir={proseDir} className="py-3 px-4 text-start font-semibold">
                      {t.compare.metricCol}
                    </th>
                    <th className="py-3 px-4 text-start font-mono font-bold text-ink ltr-data">
                      {resA.audit.hostname}
                    </th>
                    <th className="py-3 px-4 text-start font-mono font-bold text-ink ltr-data">
                      {resB.audit.hostname}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stroke">
                  <tr>
                    <td dir={proseDir} className="py-2.5 px-4 font-medium text-ink-secondary">
                      {t.audit.overallScore}
                    </td>
                    <td className="py-2.5 px-4 font-mono font-bold text-ink ltr-data">
                      {resA.audit.grade} ({resA.audit.score}/100)
                    </td>
                    <td className="py-2.5 px-4 font-mono font-bold text-ink ltr-data">
                      {resB.audit.grade} ({resB.audit.score}/100)
                    </td>
                  </tr>
                  <tr>
                    <td dir={proseDir} className="py-2.5 px-4 font-medium text-ink-secondary">
                      {t.audit.protocol}
                    </td>
                    <td className="py-2.5 px-4 font-mono ltr-data">
                      {resA.audit.ssl.protocol ?? "—"}
                      {resA.audit.http.http3Supported ? " • HTTP/3" : ""}
                    </td>
                    <td className="py-2.5 px-4 font-mono ltr-data">
                      {resB.audit.ssl.protocol ?? "—"}
                      {resB.audit.http.http3Supported ? " • HTTP/3" : ""}
                    </td>
                  </tr>
                  <tr>
                    <td dir={proseDir} className="py-2.5 px-4 font-medium text-ink-secondary">
                      {t.audit.legacyTlsLabel}
                    </td>
                    <td className="py-2.5 px-4 text-left">
                      <span dir={proseDir} className="inline-block">
                        {resA.audit.ssl.tls10Supported || resA.audit.ssl.tls11Supported
                          ? t.audit.legacyTlsEnabled
                          : t.audit.legacyTlsDisabled}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 text-left">
                      <span dir={proseDir} className="inline-block">
                        {resB.audit.ssl.tls10Supported || resB.audit.ssl.tls11Supported
                          ? t.audit.legacyTlsEnabled
                          : t.audit.legacyTlsDisabled}
                      </span>
                    </td>
                  </tr>
                  <tr>
                    <td dir={proseDir} className="py-2.5 px-4 font-medium text-ink-secondary">
                      {t.audit.daysRemaining}
                    </td>
                    <td className="py-2.5 px-4 font-mono ltr-data">
                      {resA.audit.ssl.daysRemaining ?? "—"} d
                    </td>
                    <td className="py-2.5 px-4 font-mono ltr-data">
                      {resB.audit.ssl.daysRemaining ?? "—"} d
                    </td>
                  </tr>
                  {(
                    [
                      ["hsts", "Strict-Transport-Security"],
                      ["csp", "Content-Security-Policy"],
                      ["xfo", "X-Frame-Options"],
                      ["xcto", "X-Content-Type-Options"],
                      ["rp", "Referrer-Policy"],
                      ["pp", "Permissions-Policy"],
                    ] as const
                  ).map(([id, label]) => (
                    <tr key={id}>
                      <td className="py-2.5 px-4 font-mono text-ink-secondary ltr-data">{label}</td>
                      <td className="py-2.5 px-4">
                        {renderHeaderBadge(headerCheckStatus(resA.audit, id))}
                      </td>
                      <td className="py-2.5 px-4">
                        {renderHeaderBadge(headerCheckStatus(resB.audit, id))}
                      </td>
                    </tr>
                  ))}
                  <tr>
                    <td dir={proseDir} className="py-2.5 px-4 font-medium text-ink-secondary">
                      {t.dns.emailSecTitle}
                    </td>
                    <td className="py-2.5 px-4 font-mono text-[11px] ltr-data">
                      SPF: {resA.dns?.domainSecurity?.spf.policy ?? "none"} • DMARC:{" "}
                      {resA.dns?.domainSecurity?.dmarc.policy ?? "none"} • CAA:{" "}
                      {resA.dns?.domainSecurity?.caa.present ? "yes" : "open"}
                    </td>
                    <td className="py-2.5 px-4 font-mono text-[11px] ltr-data">
                      SPF: {resB.dns?.domainSecurity?.spf.policy ?? "none"} • DMARC:{" "}
                      {resB.dns?.domainSecurity?.dmarc.policy ?? "none"} • CAA:{" "}
                      {resB.dns?.domainSecurity?.caa.present ? "yes" : "open"}
                    </td>
                  </tr>
                  <tr>
                    <td dir={proseDir} className="py-2.5 px-4 font-medium text-ink-secondary">
                      {t.dns.httpTtfb} / {t.dns.tcpConnect}
                    </td>
                    <td className="py-2.5 px-4 font-mono text-cyan-500 ltr-data">
                      TTFB: {resA.dns?.stats.ttfb.avg ?? "—"}ms • TCP:{" "}
                      {resA.dns?.stats.tcp.avg ?? "—"}ms
                    </td>
                    <td className="py-2.5 px-4 font-mono text-cyan-500 ltr-data">
                      TTFB: {resB.dns?.stats.ttfb.avg ?? "—"}ms • TCP:{" "}
                      {resB.dns?.stats.tcp.avg ?? "—"}ms
                    </td>
                  </tr>
                  <tr>
                    <td dir={proseDir} className="py-2.5 px-4 font-medium text-ink-secondary">
                      {t.audit.hostingAsn}
                    </td>
                    <td className="py-2.5 px-4 text-ink-secondary truncate max-w-[220px]">
                      {resA.audit.networkIntel
                        ? `${resA.audit.networkIntel.asn ?? ""} ${resA.audit.networkIntel.org ?? ""}`.trim()
                        : "—"}
                    </td>
                    <td className="py-2.5 px-4 text-ink-secondary truncate max-w-[220px]">
                      {resB.audit.networkIntel
                        ? `${resB.audit.networkIntel.asn ?? ""} ${resB.audit.networkIntel.org ?? ""}`.trim()
                        : "—"}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </motion.div>
      )}
    </div>
  );
}
