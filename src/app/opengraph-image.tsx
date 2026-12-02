import { ImageResponse } from "next/og";

export const runtime = "nodejs";
export const alt = "NetPulse — SSL/TLS, DNS & Cybersecurity Diagnostic Suite";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "64px",
          background: "linear-gradient(135deg, #090C11 0%, #0F172A 55%, #082F49 100%)",
          color: "#F8FAFC",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "18px" }}>
          <div
            style={{
              width: "54px",
              height: "54px",
              borderRadius: "14px",
              border: "2px solid #22D3EE",
              background: "rgba(6, 182, 212, 0.16)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: "28px",
              fontWeight: 800,
              color: "#22D3EE",
            }}
          >
            NP
          </div>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <span style={{ fontSize: "34px", fontWeight: 800, letterSpacing: "-0.02em" }}>
              NetPulse v2.0
            </span>
            <span style={{ fontSize: "18px", color: "#22D3EE" }}>
              Live Network Telemetry &amp; Cybersecurity Suite
            </span>
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "16px", maxWidth: "960px" }}>
          <div style={{ fontSize: "50px", fontWeight: 800, lineHeight: 1.15 }}>
            SSL/TLS, HTTP Headers, DNS Radar &amp; Port Diagnostics — 100% Real Probes
          </div>
          <div style={{ fontSize: "24px", color: "#94A3B8" }}>
            OpenSSL Certificate Chain • Legacy TLS 1.0/1.1 • HTTP/2 &amp; HTTP/3 • SPF / DMARC / CAA • RDAP &amp; ASN • Arabic RTL PDF Reports
          </div>
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            fontSize: "18px",
            color: "#34D399",
          }}
        >
          <div style={{ display: "flex", gap: "18px" }}>
            <span>• TLSv1.3 &amp; Cipher Inspection</span>
            <span>• Real Socket TTFB Telemetry</span>
            <span>• Bilingual EN / AR</span>
          </div>
          <span style={{ color: "#22D3EE", fontWeight: 700 }}>netpulse.magixa.tech</span>
        </div>
      </div>
    ),
    { ...size }
  );
}
