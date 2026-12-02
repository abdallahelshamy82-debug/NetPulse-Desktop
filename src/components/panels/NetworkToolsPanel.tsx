"use client";

import React, { useState } from "react";
import { motion } from "framer-motion";
import {
  Route,
  Wifi,
  Globe,
  RefreshCw,
  AlertCircle,
  Copy,
  Check,
  Router,
  Monitor,
  ShieldAlert,
  AlertTriangle,
} from "lucide-react";
import type { LanScanResult, TracerouteResult } from "@/types/telemetry";
import type { Dictionary, Locale } from "@/lib/i18n";

interface NetworkToolsPanelProps {
  t: Dictionary;
  lang: Locale;
  target: string;
  onTargetChange: (val: string) => void;
  cloudDisabled: boolean;
}

const QUICK_TRACE_HOSTS = ["magixa.tech", "cloudflare.com", "1.1.1.1"];

export function NetworkToolsPanel({
  t,
  lang,
  target,
  onTargetChange,
  cloudDisabled,
}: NetworkToolsPanelProps) {
  const [subTab, setSubTab] = useState<"trace" | "lan">("trace");
  const [traceResult, setTraceResult] = useState<TracerouteResult | null>(null);
  const [traceLoading, setTraceLoading] = useState(false);
  const [traceError, setTraceError] = useState<string | null>(null);

  const [lanResult, setLanResult] = useState<LanScanResult | null>(null);
  const [lanLoading, setLanLoading] = useState(false);
  const [lanError, setLanError] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const isAr = lang === "ar";
  const proseDir = isAr ? "rtl" : "ltr";

  const handleCopy = (key: string, value: string) => {
    navigator.clipboard?.writeText(value).catch(() => undefined);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1500);
  };

  const runTraceroute = async (override?: string) => {
    const host = (override ?? target).trim();
    if (!host) return;
    setTraceLoading(true);
    setTraceError(null);
    try {
      const res = await fetch("/api/traceroute", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ target: host, maxHops: 18 }),
      });
      const json = (await res.json()) as TracerouteResult & { error?: string };
      if (!res.ok) {
        throw new Error(json.error || `HTTP ${res.status}`);
      }
      setTraceResult(json);
    } catch (err) {
      setTraceError(err instanceof Error ? err.message : "Traceroute failed.");
    } finally {
      setTraceLoading(false);
    }
  };

  const runLanScan = async () => {
    setLanLoading(true);
    setLanError(null);
    try {
      const res = await fetch("/api/lan-scan", { method: "POST" });
      const json = (await res.json()) as LanScanResult & { error?: string };
      if (!res.ok) {
        throw new Error(json.error || `HTTP ${res.status}`);
      }
      setLanResult(json);
    } catch (err) {
      setLanError(err instanceof Error ? err.message : "LAN scan failed.");
    } finally {
      setLanLoading(false);
    }
  };

  const maxRtt =
    traceResult?.hops.reduce((m, h) => (h.rttMs && h.rttMs > m ? h.rttMs : m), 1) ?? 1;

  return (
    <div className="space-y-5">
      {/* Header + Sub-Tab Switcher */}
      <div className="rounded-xl bg-canvas-elevated border border-stroke p-5 shadow-panel flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-500">
            {subTab === "trace" ? <Route className="w-5 h-5" /> : <Wifi className="w-5 h-5" />}
          </div>
          <div>
            <h1 dir={proseDir} className="text-lg font-bold tracking-tight text-ink">
              {t.netTools.title}
            </h1>
            <p dir={proseDir} className="text-xs text-ink-secondary mt-0.5">
              {t.netTools.subtitle}
            </p>
          </div>
        </div>

        <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-canvas border border-stroke">
          <button
            type="button"
            onClick={() => setSubTab("trace")}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${
              subTab === "trace"
                ? "bg-cyan-500/15 text-cyan-500 border border-cyan-500/30"
                : "text-ink-secondary hover:text-ink"
            }`}
          >
            <Route className="w-3.5 h-3.5" />
            <span dir={proseDir}>{t.netTools.tabTrace}</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab("lan")}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${
              subTab === "lan"
                ? "bg-emerald-500/15 text-emerald-500 border border-emerald-500/30"
                : "text-ink-secondary hover:text-ink"
            }`}
          >
            <Wifi className="w-3.5 h-3.5" />
            <span dir={proseDir}>{t.netTools.tabLan}</span>
          </button>
        </div>
      </div>

      {cloudDisabled ? (
        <div className="rounded-xl bg-canvas-elevated border border-amber-500/30 p-10 text-center space-y-3 shadow-panel">
          <div className="w-12 h-12 rounded-2xl bg-amber-500/10 border border-amber-500/25 text-amber-500 flex items-center justify-center mx-auto">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <h2 dir={proseDir} className="text-base font-bold text-ink">
            {t.system.cloudDisabledTitle}
          </h2>
          <p dir={proseDir} className="text-xs text-ink-secondary max-w-xl mx-auto leading-relaxed">
            {t.netTools.cloudDisabledDesc}
          </p>
        </div>
      ) : subTab === "trace" ? (
        <>
          <div className="rounded-xl bg-canvas-elevated border border-stroke p-5 shadow-panel">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void runTraceroute();
              }}
              className="flex flex-col sm:flex-row gap-2.5"
            >
              <div className="relative flex-1">
                <Globe className="w-4 h-4 text-ink-muted absolute top-1/2 -translate-y-1/2 start-3.5 pointer-events-none" />
                <input
                  type="text"
                  value={target}
                  onChange={(e) => onTargetChange(e.target.value)}
                  placeholder={t.common.hostPlaceholder}
                  className="w-full h-11 ps-10 pe-4 rounded-lg bg-canvas border border-stroke focus:border-cyan-500 outline-none text-sm font-mono text-ink ltr-data"
                />
              </div>
              <button
                type="submit"
                disabled={traceLoading || !target.trim()}
                className="h-11 px-5 rounded-lg bg-cyan-500 hover:bg-cyan-400 disabled:opacity-50 text-slate-950 font-semibold text-sm inline-flex items-center justify-center gap-2 shadow-glowCyan shrink-0"
              >
                <RefreshCw className={`w-4 h-4 ${traceLoading ? "animate-spin" : ""}`} />
                <span dir={proseDir}>
                  {traceLoading ? t.common.scanning : t.netTools.runTrace}
                </span>
              </button>
            </form>

            <div className="flex flex-wrap items-center gap-2 mt-3">
              <span dir={proseDir} className="text-[11px] font-medium text-ink-muted">
                {t.common.quickTargets}
                {isAr ? "" : ":"}
              </span>
              {QUICK_TRACE_HOSTS.map((h) => (
                <button
                  key={h}
                  type="button"
                  disabled={traceLoading}
                  onClick={() => {
                    onTargetChange(h);
                    void runTraceroute(h);
                  }}
                  className="px-2.5 py-0.5 rounded-md text-xs font-mono ltr-data bg-canvas-subtle hover:bg-cyan-500/15 hover:text-cyan-500 border border-stroke text-ink-secondary"
                >
                  {h}
                </button>
              ))}
            </div>

            {traceLoading && (
              <div className="mt-4 h-1.5 w-full rounded-full bg-canvas-subtle overflow-hidden">
                <div className="h-full w-1/3 rounded-full bg-gradient-to-r from-cyan-400 via-emerald-400 to-cyan-400 animate-scan-line" />
              </div>
            )}

            {traceError && (
              <div className="mt-4 p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-500 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span dir={proseDir} className="flex-1">
                  <strong>{t.common.errorPrefix}:</strong> {traceError}
                </span>
              </div>
            )}
          </div>

          {!traceResult && !traceLoading ? (
            <div className="rounded-xl bg-canvas-elevated border border-dashed border-stroke-strong p-12 text-center">
              <Route className="w-8 h-8 text-cyan-500 mx-auto mb-3" />
              <h2 dir={proseDir} className="text-sm font-semibold text-ink">
                {t.common.noDataYet}
              </h2>
              <p dir={proseDir} className="text-xs text-ink-secondary max-w-md mx-auto mt-1">
                {t.netTools.traceEmptyHint}
              </p>
            </div>
          ) : (
            traceResult && (
              <motion.div
                key={traceResult.scannedAt}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                className="rounded-xl bg-canvas-elevated border border-stroke p-5 shadow-panel space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-stroke">
                  <div className="text-xs font-mono ltr-data text-ink">
                    {traceResult.hostname} → {traceResult.resolvedIp} ({traceResult.hops.length}{" "}
                    hops • {traceResult.durationMs}ms)
                  </div>
                  {traceResult.bottleneckHop !== null && (
                    <span
                      dir={proseDir}
                      className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-500/15 text-amber-500 border border-amber-500/30"
                    >
                      <AlertTriangle className="w-3 h-3" />
                      {t.netTools.bottleneckLabel} #{traceResult.bottleneckHop}
                    </span>
                  )}
                </div>

                <div className="space-y-2">
                  {traceResult.hops.map((hop) => {
                    const barPct =
                      hop.rttMs !== null ? Math.min(100, Math.round((hop.rttMs / maxRtt) * 100)) : 0;
                    const isBottleneck = traceResult.bottleneckHop === hop.hop;
                    return (
                      <div
                        key={hop.hop}
                        className={`p-3 rounded-lg border flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
                          isBottleneck
                            ? "bg-amber-500/10 border-amber-500/35"
                            : "bg-canvas-subtle/80 border-stroke"
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="w-7 h-7 rounded-md bg-canvas border border-stroke font-mono text-xs font-bold text-cyan-500 flex items-center justify-center shrink-0 ltr-data">
                            #{hop.hop}
                          </span>
                          <div className="min-w-0">
                            <div className="text-xs font-mono font-semibold text-ink ltr-data truncate">
                              {hop.ip ?? "* * * (Timeout)"}
                            </div>
                            <div className="text-[10px] text-ink-muted truncate">
                              {hop.isPrivate
                                ? "Private / ISP Gateway"
                                : hop.asn
                                  ? `${hop.asn}${hop.org ? ` • ${hop.org}` : ""}${hop.countryCode ? ` (${hop.countryCode})` : ""}`
                                  : hop.ip
                                    ? "Public Backbone Router"
                                    : "ICMP Filtered"}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-3 sm:w-56 shrink-0">
                          <div className="flex-1 h-2 rounded-full bg-canvas overflow-hidden">
                            <div
                              className={`h-full rounded-full ${
                                isBottleneck
                                  ? "bg-amber-500"
                                  : hop.rttMs !== null && hop.rttMs > 120
                                    ? "bg-cyan-500"
                                    : "bg-emerald-500"
                              }`}
                              style={{ width: `${barPct}%` }}
                            />
                          </div>
                          <span className="w-16 text-end font-mono text-xs font-bold text-ink ltr-data">
                            {hop.rttMs !== null ? `${hop.rttMs} ms` : "—"}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </motion.div>
            )
          )}
        </>
      ) : (
        <>
          <div className="rounded-xl bg-canvas-elevated border border-stroke p-5 shadow-panel flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 dir={proseDir} className="text-sm font-bold text-ink">
                {t.netTools.lanHeading}
              </h2>
              <p dir={proseDir} className="text-xs text-ink-secondary mt-0.5">
                {t.netTools.lanDesc}
              </p>
            </div>
            <button
              type="button"
              disabled={lanLoading}
              onClick={() => void runLanScan()}
              className="h-10 px-5 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-semibold text-xs inline-flex items-center gap-2 shadow-glowEmerald shrink-0"
            >
              <RefreshCw className={`w-4 h-4 ${lanLoading ? "animate-spin" : ""}`} />
              <span dir={proseDir}>{lanLoading ? t.common.scanning : t.netTools.runLan}</span>
            </button>
          </div>

          {lanError && (
            <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-500 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span dir={proseDir} className="flex-1">
                <strong>{t.common.errorPrefix}:</strong> {lanError}
              </span>
            </div>
          )}

          {!lanResult && !lanLoading ? (
            <div className="rounded-xl bg-canvas-elevated border border-dashed border-stroke-strong p-12 text-center">
              <Wifi className="w-8 h-8 text-emerald-500 mx-auto mb-3" />
              <h2 dir={proseDir} className="text-sm font-semibold text-ink">
                {t.common.noDataYet}
              </h2>
              <p dir={proseDir} className="text-xs text-ink-secondary max-w-md mx-auto mt-1">
                {t.netTools.lanEmptyHint}
              </p>
            </div>
          ) : (
            lanResult && (
              <motion.div
                key={lanResult.scannedAt}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                className="space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 rounded-xl bg-canvas-elevated border border-stroke text-xs font-mono ltr-data">
                  <span>
                    {lanResult.interfaceName} • {lanResult.subnetCidr} • Local: {lanResult.localIp}
                  </span>
                  <span className="text-emerald-500 font-bold">
                    {lanResult.devices.length} devices • {lanResult.durationMs}ms
                  </span>
                </div>

                <div className="rounded-xl bg-canvas-elevated border border-stroke overflow-hidden shadow-panel">
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="bg-canvas-subtle/80 border-b border-stroke text-ink-muted text-[11px]">
                          <th dir={proseDir} className="py-2.5 px-4 text-start font-semibold">
                            {t.system.ipv4}
                          </th>
                          <th dir={proseDir} className="py-2.5 px-4 text-start font-semibold">
                            {t.system.macAddress}
                          </th>
                          <th dir={proseDir} className="py-2.5 px-4 text-start font-semibold">
                            {t.netTools.deviceCol}
                          </th>
                          <th dir={proseDir} className="py-2.5 px-4 text-start font-semibold">
                            {t.ports.openPorts}
                          </th>
                          <th dir={proseDir} className="py-2.5 px-4 text-end font-semibold">
                            {t.common.latency}
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-stroke">
                        {lanResult.devices.map((dev) => (
                          <tr key={dev.ip} className="hover:bg-canvas-subtle/60 transition-colors">
                            <td className="py-2.5 px-4 font-mono font-bold text-ink ltr-data">
                              {dev.ip}
                            </td>
                            <td className="py-2.5 px-4 font-mono text-ink-secondary ltr-data">
                              {dev.mac ? (
                                <span className="inline-flex items-center gap-1.5">
                                  {dev.mac}
                                  <button
                                    type="button"
                                    onClick={() => handleCopy(`mac-${dev.ip}`, dev.mac ?? "")}
                                    className="text-ink-muted hover:text-ink"
                                  >
                                    {copiedKey === `mac-${dev.ip}` ? (
                                      <Check className="w-3 h-3 text-emerald-500" />
                                    ) : (
                                      <Copy className="w-3 h-3" />
                                    )}
                                  </button>
                                </span>
                              ) : (
                                "—"
                              )}
                            </td>
                            <td className="py-2.5 px-4">
                              <div className="flex flex-wrap items-center gap-1.5">
                                {dev.isGateway && (
                                  <span
                                    dir={proseDir}
                                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-500/15 text-amber-500 border border-amber-500/30"
                                  >
                                    <Router className="w-3 h-3" />
                                    {t.netTools.gatewayBadge}
                                  </span>
                                )}
                                {dev.isLocalHost && (
                                  <span
                                    dir={proseDir}
                                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-cyan-500/15 text-cyan-500 border border-cyan-500/30"
                                  >
                                    <Monitor className="w-3 h-3" />
                                    {t.netTools.thisDeviceBadge}
                                  </span>
                                )}
                                <span className="font-mono text-ink-secondary ltr-data">
                                  {dev.hostname || (!dev.isGateway && !dev.isLocalHost ? "LAN Node" : "")}
                                </span>
                              </div>
                            </td>
                            <td className="py-2.5 px-4 font-mono ltr-data">
                              {dev.openPorts.length > 0 ? (
                                <div className="flex flex-wrap gap-1">
                                  {dev.openPorts.map((p) => (
                                    <span
                                      key={p}
                                      className="px-1.5 py-0.5 rounded text-[10px] bg-emerald-500/15 text-emerald-500 border border-emerald-500/25"
                                    >
                                      :{p}
                                    </span>
                                  ))}
                                </div>
                              ) : (
                                <span className="text-ink-muted">—</span>
                              )}
                            </td>
                            <td className="py-2.5 px-4 text-end font-mono text-ink-secondary ltr-data">
                              {dev.latencyMs !== null ? `${dev.latencyMs} ms` : "ARP"}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </motion.div>
            )
          )}
        </>
      )}
    </div>
  );
}
