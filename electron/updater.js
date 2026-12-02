const https = require("https");
const fs = require("fs");
const path = require("path");

const GITHUB_LATEST_API =
  "https://api.github.com/repos/abdallahelshamy82-debug/NetPulse-Desktop/releases/latest";

function normalizeVersion(v) {
  return String(v || "")
    .trim()
    .replace(/^v/i, "")
    .split("-")[0]
    .split(".")
    .map((n) => parseInt(n, 10) || 0);
}

function isNewerVersion(latest, current) {
  const a = normalizeVersion(latest);
  const b = normalizeVersion(current);
  const len = Math.max(a.length, b.length);
  for (let i = 0; i < len; i++) {
    const x = a[i] || 0;
    const y = b[i] || 0;
    if (x > y) return true;
    if (x < y) return false;
  }
  return false;
}

function fetchJson(url, maxRedirects = 3) {
  return new Promise((resolve, reject) => {
    const req = https.get(
      url,
      {
        headers: {
          "User-Agent": "NetPulse-Desktop-Updater/2.0",
          Accept: "application/vnd.github+json",
        },
        timeout: 8000,
      },
      (res) => {
        if (
          res.headers.location &&
          [301, 302, 307, 308].includes(res.statusCode || 0) &&
          maxRedirects > 0
        ) {
          res.resume();
          fetchJson(res.headers.location, maxRedirects - 1).then(resolve).catch(reject);
          return;
        }
        let body = "";
        res.setEncoding("utf8");
        res.on("data", (chunk) => {
          body += chunk;
        });
        res.on("end", () => {
          if ((res.statusCode || 0) >= 400) {
            reject(new Error(`GitHub API HTTP ${res.statusCode}`));
            return;
          }
          try {
            resolve(JSON.parse(body));
          } catch (err) {
            reject(err);
          }
        });
      }
    );
    req.on("timeout", () => req.destroy(new Error("Update check timed out")));
    req.on("error", reject);
  });
}

async function checkForUpdate(currentVersion) {
  try {
    const release = await fetchJson(GITHUB_LATEST_API);
    const latestTag = release?.tag_name || "";
    const latestVersion = latestTag.replace(/^v/i, "");
    const assets = Array.isArray(release?.assets) ? release.assets : [];
    const setupAsset =
      assets.find((a) => typeof a?.name === "string" && /setup.*\.exe$/i.test(a.name)) ||
      assets.find((a) => typeof a?.name === "string" && /\.exe$/i.test(a.name));

    return {
      currentVersion,
      latestVersion: latestVersion || null,
      updateAvailable: Boolean(latestVersion && isNewerVersion(latestVersion, currentVersion)),
      releaseUrl: release?.html_url || null,
      downloadUrl: setupAsset?.browser_download_url || null,
      checkedAt: new Date().toISOString(),
    };
  } catch (err) {
    return {
      currentVersion,
      latestVersion: null,
      updateAvailable: false,
      releaseUrl: null,
      downloadUrl: null,
      checkedAt: new Date().toISOString(),
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

function downloadFile(url, destPath, maxRedirects = 5) {
  return new Promise((resolve, reject) => {
    const parsed = new URL(url);
    if (
      parsed.protocol !== "https:" ||
      (!parsed.hostname.endsWith("github.com") &&
        !parsed.hostname.endsWith("githubusercontent.com"))
    ) {
      reject(new Error("Blocked non-GitHub update download host."));
      return;
    }

    const req = https.get(
      url,
      {
        headers: { "User-Agent": "NetPulse-Desktop-Updater/2.0" },
        timeout: 60000,
      },
      (res) => {
        if (
          res.headers.location &&
          [301, 302, 307, 308].includes(res.statusCode || 0) &&
          maxRedirects > 0
        ) {
          res.resume();
          downloadFile(res.headers.location, destPath, maxRedirects - 1)
            .then(resolve)
            .catch(reject);
          return;
        }
        if ((res.statusCode || 0) >= 400) {
          res.resume();
          reject(new Error(`Download failed with HTTP ${res.statusCode}`));
          return;
        }
        const out = fs.createWriteStream(destPath);
        res.pipe(out);
        out.on("finish", () => {
          out.close(() => resolve(destPath));
        });
        out.on("error", (err) => {
          try {
            fs.unlinkSync(destPath);
          } catch {}
          reject(err);
        });
      }
    );
    req.on("timeout", () => req.destroy(new Error("Installer download timed out")));
    req.on("error", reject);
  });
}

module.exports = {
  isNewerVersion,
  checkForUpdate,
  downloadFile,
  buildTempInstallerPath: (tempDir) => path.join(tempDir, "NetPulse-Desktop-Setup.exe"),
};
