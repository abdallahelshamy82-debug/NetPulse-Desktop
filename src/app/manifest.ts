import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "NetPulse — Network Telemetry & Cybersecurity Suite",
    short_name: "NetPulse",
    description:
      "Live SSL/TLS certificate & security headers auditor, DNS radar (SPF/DMARC/CAA), RDAP/ASN lookup, and TCP port scanner by Magixa.",
    start_url: "/",
    display: "standalone",
    background_color: "#090C11",
    theme_color: "#06B6D4",
    icons: [
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
      },
    ],
  };
}
