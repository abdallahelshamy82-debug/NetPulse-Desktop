# NetPulse Desktop — Code Signing Policy

Free code signing provided by [SignPath.io](https://about.signpath.io/), certificate by [SignPath Foundation](https://signpath.org/).

## 1. Team Roles & Governance

All project maintainers enforce Multi-Factor Authentication (MFA) on both GitHub and SignPath accounts.

| Role | Member / Identity | Responsibilities |
| :--- | :--- | :--- |
| **Committers / Authors** | `abdallahelshamy82-debug` (Abdallah Elshamy / Magixa) | Source code authoring, test verification, and maintenance |
| **Reviewers** | `abdallahelshamy82-debug` (Abdallah Elshamy / Magixa) | Code review, security checks, and CI validation |
| **Approvers** | `abdallahelshamy82-debug` (Abdallah Elshamy / Magixa) | Approving release signing requests on SignPath.io |

## 2. Build & Provenance

- Official Windows release installers (`NetPulse-Desktop-Setup.exe`) are built strictly from tagged commits in the public GitHub repository (`abdallahelshamy82-debug/NetPulse-Desktop`).
- Unsigned build artifacts are compiled on official GitHub-hosted `windows-latest` runners via [`.github/workflows/release-windows.yml`](.github/workflows/release-windows.yml) after passing unit tests (`npm test`), TypeScript typechecking (`npm run typecheck`), and ESLint (`npm run lint`).
- Signed outputs and matching `SHA256SUMS.txt` checksums are published directly to [GitHub Releases](https://github.com/abdallahelshamy82-debug/NetPulse-Desktop/releases/latest).

## 3. Privacy Policy & Network Behavior

This program will not transfer any information to other networked systems unless specifically requested by the user or the person installing or operating it.

- **Zero Telemetry / Analytics:** NetPulse collects zero usage analytics, tracking beacons, or background telemetry.
- **User-Initiated Diagnostics Only:** Network probes (SSL/TLS handshakes, DNS queries, TCP port checks, visual traceroutes, LAN scans, and optional RDAP/ASN lookups) run strictly when triggered by the user for the target specified by the user.
- **Release Update Check:** In Desktop mode, the in-app updater performs a read-only check against GitHub Releases (`api.github.com`) for `NetPulse-Desktop` latest version metadata without transmitting any personal or device data.

## 4. License & Compliance

- Released cleanly under the OSI-approved **MIT License** ([`LICENSE`](LICENSE)).
- Contains no closed-source proprietary modules, adware, or telemetry SDKs.
- For vulnerability reporting, see [`SECURITY.md`](SECURITY.md).
