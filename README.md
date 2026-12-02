# NetPulse v2.0.1 (Web & Windows Desktop)

**Network Telemetry, SSL/TLS Auditing, DNS Profiling & Cybersecurity Diagnostic Suite**

- **Live Web App (Custom Domain & Vercel):** [https://netpulse.magixa.tech](https://netpulse.magixa.tech) ([Vercel Mirror](https://netpulse-desktop-six.vercel.app))
- **Public SEO Security Reports:** [e.g. `netpulse.magixa.tech/report/github.com`](https://netpulse.magixa.tech/report/github.com) • **Live SVG Badges:** `/api/badge/[domain]`
- **Direct Windows Installer (`.exe`):** [Download `NetPulse-Desktop-Setup.exe`](https://netpulse.magixa.tech/download/windows) | [GitHub Releases](https://github.com/abdallahelshamy82-debug/NetPulse-Desktop/releases/latest)

NetPulse is a hybrid **Next.js 15 (App Router)** + **Electron 35** diagnostic workbench engineered around real Node.js network sockets (`tls`, `https`, `http`, `dns`, `net`) and native OS hardware telemetry — with **zero mock data**. It ships both as a purpose-built **Web diagnostic platform** (with shareable `?target=...&tab=...` links, Cloud Probe region badges, client-side Browser RTT comparison, and sliding-window rate limiting) and as a standalone **Windows Desktop application** from a single codebase.

> **Bilingual UI (English + Arabic):** Instant language switching between English and Arabic, keeping the desktop chrome (`DesktopTitleBar`, sidebar navigation, window controls, charts, and technical telemetry) structurally locked in LTR while rendering Arabic prose, Bidi mixed labels, and exported Arabic A4 PDF reports in proper native RTL.

---

## Architecture Overview (Dual-Mode)

| Capability | Windows Desktop Mode (Electron Standalone) | Cloud / Web Mode (Vercel Serverless) |
| :--- | :--- | :--- |
| **Runtime** | Electron 35 + embedded Next.js standalone server on `127.0.0.1` (`ELECTRON_RUN_AS_NODE=1`, `NETPULSE_DESKTOP_MODE=1`) | Standard Next.js Node.js serverless routes (`VERCEL=1` / `NETPULSE_CLOUD_MODE=1`) |
| **System Telemetry** | Electron IPC via `electron/telemetry.js` + Windows PDH `typeperf.exe` | Explicitly disabled (`HTTP 403`) to protect cloud host privacy |
| **Private / LAN Targets** | Allowed when running locally in non-cloud Desktop mode | Strictly blocked via SSRF & DNS-rebinding guards |
| **PDF Security Reports** | Native Chromium `webContents.printToPDF()` + save dialog & `window.print()` fallback | Browser `window.print()` A4 print stylesheet |

---

## Core Diagnostic Modules

1. **Live SSL/TLS & Security Headers Auditor (`/api/audit`)**
   - Performs direct Node.js `tls.connect` handshakes (with `ALPN` `HTTP/2` negotiation, active **TLS 1.0 / TLS 1.1 deprecation downgrade checks**, `Alt-Svc` **HTTP/3 QUIC** detection, and `/.well-known/security.txt` RFC 9116 lookup) plus pinned HTTPS requests to inspect the full OpenSSL certificate chain, SHA-256 fingerprint, Subject Alternative Names (SANs), cipher suite, **RDAP Domain Expiry / Registrar**, and **IP ASN / GeoIP network intelligence**.
   - Evaluates weighted security headers (`Strict-Transport-Security`, directive-aware `Content-Security-Policy` separating `script-src` vs `style-src`, `X-Frame-Options` + CSP `frame-ancestors`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`), flags `Server` / `X-Powered-By` version disclosure, audits `Set-Cookie` flags (`Secure`, `HttpOnly` on sensitive cookies, `SameSite`), caps untrusted/expired chains at **Grade F (`<= 35/100`)**, and caps deprecated TLS 1.0/1.1 servers at **Grade B**.

2. **DNS Radar, Email/CAA Security & Multi-Stage Latency Telemetry (`/api/dns-ping`)**
   - Extracts live `A`, `AAAA`, `MX`, `TXT`, `NS`, `CNAME`, `CAA`, and `SOA` zone records alongside **Email Spoofing & CA Authorization posture (`SPF`, `_dmarc`, `CAA` with RFC 7489 / RFC 8659 subdomain inheritance)** and consecutive single-socket `DNS / TCP / TLS / HTTP TTFB` lifecycle pulses, min/avg/max/jitter statistics, and interactive SVG charting (`LatencyChart`).
   - Isolates pure OS `dns.promises.lookup` latency from Anycast enrichment, pairs Cloud Node probes with live client-side **Browser RTT** comparison in Web mode, automatically falls back to public resolvers (`1.1.1.1` / `8.8.8.8`) if local OS DNS fails on large `TXT` payloads, and surfaces an **OS Cache** badge when DNS resolves from local cache (`< 2 ms`).

3. **Paced TCP Port Scanner & Service Banner Grabbing (`/api/port-scan`)**
   - Probes standard (`21, 22, 80, 443, 3000, 3306, 5432, 6379, 8080`), Web/Proxy, Database, or custom TCP port lists (up to 24 ports) using `net.Socket`, with lightweight **TCP Service Banner Grabbing** (`SSH`, `FTP`, `HTTP` status/server, `MySQL`, etc.) without inflating raw TCP handshake latency.
   - Prioritizes `443` and `80` first with paced socket launches (`60 ms` stagger, concurrency `3`) to prevent ISP SYN drops, performs automatic **multi-IP Anycast failover** (`resolveAllValidatedHosts`) when an upstream edge IP blackholes connections, retries critical web ports once on domains, supports **Fast (`1.8s`) / Deep (`3.5s`)** timeout modes, and classifies `open`, `closed` (`ECONNREFUSED`), `filtered` (`TIMEOUT`), and OS `error` states.

4. **Native System Telemetry (`electron/telemetry.js` & `/api/system`)**
   - On Windows, spawns a single persistent `C:\Windows\System32\typeperf.exe` collector (`% Processor Utility`, `% Processor Performance` live Turbo clock, and live Network Interface RX/TX bytes/sec) matching Windows Task Manager with zero per-poll CPU spikes, paired with continuous per-core delta sampling, usable physical RAM, Private Working Set App Memory, native System Disk space (`fs.statfs`), and live network adapters (`IPv4`, `IPv6`, `MAC`, `CIDR`).
   - Guarantees zero-orphan teardown (`before-quit` kills both the `typeperf.exe` child and the entire embedded Next.js process tree via Windows `taskkill.exe /T /F`).

5. **Offline Arabic (RTL) & English Printable PDF Reports + Domain Comparison + Auto-Fix Generator**
   - Exports formatted A4 engineering security reports (`PrintableReport.tsx`) in either **Arabic (`dir="rtl"`)** or **English (`dir="ltr"`)**, **1-Click Auto-Fix Server Configs** (`Next.js`, `Vercel`, `Nginx`, `Apache`, `Cloudflare`) with projected grade simulation, **Side-by-Side Domain Comparison**, public SSR `/report/[domain]` pages, embeddable SVG badges (`/api/badge/[domain]`), and **Desktop Visual Traceroute + Local LAN/Wi-Fi ARP Scanner + GitHub Releases Auto-Updater**.

---

## Security & Engineering Design

- **Electron Process Hardening (`electron/main.js`, `electron/preload.js`)**:
  - Enforces `contextIsolation: true`, `nodeIntegration: false`, and `sandbox: true` on `BrowserWindow`.
  - Locks `will-navigate` to the trusted local server origin, denies popup windows cleanly (`shell.openExternal` for external `http(s)` links only), and verifies every `ipcMain.handle` call against `assertTrustedSender(event)` (`webContents` + `senderFrame.url` origin check).
- **SSRF, Redirect & DNS-Rebinding Defense (`src/lib/network-guard.ts`)**:
  - Blocks literal, resolved, and redirect-hop private/reserved/metadata IPs (`127.0.0.0/8`, RFC 1918, `169.254.0.0/16`, `100.64.0.0/10`, `::1`, `fc00::/7`, `fe80::/10`, IPv4-mapped `::ffff:...`, NAT64) whenever cloud mode is active.
  - Wraps DNS resolution with explicit timeouts and pins outbound `tls.connect` / `http(s).request` calls to the exact validated IP via `createPinnedLookup`.
- **Honest Engineering Scope Note (Single-Handshake TLS vs Exhaustive Multi-Minute Scanners)**:
  - NetPulse performs a fast single-handshake OpenSSL inspection (`~100–300 ms`) to give immediate visibility into chain validity, expiry, TLS version, active cipher suite, HTTP headers, and cookie flags. Exhaustive multi-minute scanners (such as Qualys SSL Labs) actively probe dozens of deprecated protocol downgrades (TLS 1.0/1.1, SSLv3), weak ciphers, and side-channel attacks (BEAST, ROBOT, POODLE) — treat NetPulse as rapid developer/ops feedback alongside periodic full external cipher-matrix audits.

---

## Screenshots

### 1. Live SSL/TLS Certificate & Security Headers Auditor
![NetPulse SSL & Security Audit](docs/screenshots/ssl-audit.png)

### 2. DNS Radar & Multi-Pulse Latency Telemetry
![NetPulse DNS Radar & Latency Chart](docs/screenshots/dns-radar.png)

### 3. Real-Time System Telemetry & CPU/Memory Stream
![NetPulse System Telemetry](docs/screenshots/system-telemetry.png)

### 4. Printable Arabic (RTL) A4 PDF Security Report
![NetPulse Arabic RTL Printable Security Report](docs/screenshots/arabic-pdf-report.png)

---

## Quick Start & Build Commands

### Prerequisites
- **Node.js** 20+ (tested on Node v20 / v22)
- **Windows 10/11 (x64)** for Electron desktop packaging & Windows PDH telemetry

```bash
# 1. Install dependencies
npm install

# 2. Run web development server (http://127.0.0.1:3000)
npm run dev

# 3. Run type checking & linting
npm run typecheck
npm run lint

# 4. Run standard Next.js production build (Vercel / Web deployment)
npm run build

# 5. Launch Electron connected to Next.js dev server
npm run electron:dev

# 6. Build unpacked Windows Electron app (dist-electron/win-unpacked)
npm run electron:pack

# 7. Build final Windows NSIS Installer & Portable .exe (dist-electron/)
npm run electron:dist
```

---

## Download (Windows Desktop v2.0.1)

Download and run the standard Windows Setup Wizard directly from **`netpulse.magixa.tech`** or **[GitHub Releases](https://github.com/abdallahelshamy82-debug/NetPulse-Desktop/releases/latest)**:

- **Windows Installer (NSIS Setup Wizard x64):** [`NetPulse-Desktop-Setup.exe`](https://netpulse.magixa.tech/download/windows)
- **Installer Integrity Checksum:** [`SHA256SUMS.txt`](https://github.com/abdallahelshamy82-debug/NetPulse-Desktop/releases/latest/download/SHA256SUMS.txt)

Verify integrity after downloading in PowerShell:

```powershell
Get-FileHash .\NetPulse-Desktop-Setup.exe -Algorithm SHA256
```

### Code Signing, Privacy & Policies

- Free code signing provided by [SignPath.io](https://about.signpath.io/), certificate by [SignPath Foundation](https://signpath.org/).
- **Policies & License:** [`CODE_SIGNING_POLICY.md`](CODE_SIGNING_POLICY.md) • [`SECURITY.md`](SECURITY.md) • [`LICENSE`](LICENSE) (MIT)
- **Automated Windows Signing Pipeline ([`.github/workflows/release-windows.yml`](.github/workflows/release-windows.yml)):**
  - Builds the Windows installer cleanly on GitHub-hosted `windows-latest` runners.
  - Automatically signs releases via SignPath when GitHub Repository Secret `SIGNPATH_API_TOKEN` and Repository Variable `SIGNPATH_ORGANIZATION_ID` are configured (or supports `CSC_LINK` / `CSC_KEY_PASSWORD` / Microsoft Trusted Signing).
- **SHA-256 Verification (`SHA256SUMS.txt`):** Every release publishes the installer's SHA-256 digest so users can confirm the binary is unmodified before execution.
- **Why self-signed certificates are NOT used:** Self-signed Authenticode certificates are not trusted by Windows SmartScreen and introduce explicit *"Unknown publisher / Untrusted root"* errors rather than removing warnings.

> **Packaging Note:** `package.json` uses a custom `scripts/after-pack.js` (`rcedit`) hook to embed the NetPulse application icon and Magixa PE version metadata directly into `NetPulse Desktop.exe` and `NetPulse-Desktop-Setup.exe` without requiring Windows Developer Mode for `winCodeSign` symlink extraction.
