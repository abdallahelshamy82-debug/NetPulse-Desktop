import type { Metadata } from "next";
import { IBM_Plex_Sans_Arabic, JetBrains_Mono } from "next/font/google";
import { getSiteUrl } from "@/lib/site-url";
import "./globals.css";

const ibmPlexArabic = IBM_Plex_Sans_Arabic({
  subsets: ["arabic", "latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-ibm-plex-arabic",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

const siteUrl = getSiteUrl();

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "NetPulse — Network Telemetry, SSL/TLS & DNS Diagnostic Suite",
    template: "%s | NetPulse",
  },
  description:
    "Live SSL/TLS certificate & security headers auditor, TLS 1.0/1.1 & HTTP/3 check, DNS radar (SPF/DMARC/CAA), RDAP & ASN lookup, TCP port scanner, and Arabic/English PDF security reports.",
  keywords: [
    "SSL Checker",
    "TLS 1.3 Audit",
    "HTTP Security Headers Analyzer",
    "DNS Lookup SPF DMARC CAA",
    "TCP Port Scanner",
    "Network Latency TTFB",
    "RDAP Domain Expiry",
    "Magixa",
    "NetPulse Magixa",
    "netpulse.magixa.tech",
    "فحص شهادات SSL",
    "فحص أمان المواقع",
    "فحص DNS و DMARC",
    "فحص المنافذ TCP",
    "سرعة الاستجابة TTFB",
    "NetPulse",
  ],
  authors: [{ name: "Magixa", url: "https://magixa.tech" }],
  creator: "Magixa",
  publisher: "Magixa",
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    url: siteUrl,
    siteName: "NetPulse by Magixa",
    title: "NetPulse — SSL/TLS, Security Headers, DNS Radar & Port Scanner",
    description:
      "Real-time Node.js TLS, HTTP/2 & HTTP/3, SPF/DMARC/CAA DNS, RDAP/ASN, and TCP socket cybersecurity diagnostics.",
    locale: "en_US",
    alternateLocale: ["ar_EG"],
  },
  twitter: {
    card: "summary_large_image",
    title: "NetPulse — SSL/TLS, DNS & Cybersecurity Diagnostic Suite",
    description:
      "Live OpenSSL handshake, security headers grading, SPF/DMARC/CAA DNS radar, TCP banner grabbing & printable PDF reports.",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  icons: {
    icon: "/icon.svg",
  },
};

const jsonLdSchema = {
  "@context": "https://schema.org",
  "@type": "WebApplication",
  name: "NetPulse",
  url: siteUrl,
  applicationCategory: "DeveloperApplication",
  operatingSystem: "Web, Windows 10/11",
  inLanguage: ["en", "ar"],
  author: {
    "@type": "Organization",
    name: "Magixa",
    url: "https://magixa.tech",
  },
  description:
    "Live SSL/TLS, HTTP Security Headers, DNS (SPF/DMARC/CAA), RDAP/ASN, and TCP Port cybersecurity diagnostic platform.",
  offers: {
    "@type": "Offer",
    price: "0",
    priceCurrency: "USD",
  },
};

const initThemeScript = `
(function() {
  try {
    var theme = localStorage.getItem('netpulse_theme_v1');
    if (theme === 'light') {
      document.documentElement.classList.remove('dark');
    } else {
      document.documentElement.classList.add('dark');
    }
    var lang = localStorage.getItem('netpulse_lang_v1');
    document.documentElement.dir = 'ltr';
    if (lang === 'ar') {
      document.documentElement.lang = 'ar';
    } else {
      document.documentElement.lang = 'en';
    }
  } catch (e) {
    document.documentElement.classList.add('dark');
  }
})();
`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      dir="ltr"
      className={`${ibmPlexArabic.variable} ${jetbrainsMono.variable} dark`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: initThemeScript }} />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLdSchema) }}
        />
      </head>
      <body className="font-sans antialiased overflow-hidden bg-canvas text-ink selection:bg-cyan-500/25 selection:text-cyan-400">
        {children}
      </body>
    </html>
  );
}
