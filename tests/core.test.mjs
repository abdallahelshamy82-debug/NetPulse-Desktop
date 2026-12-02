import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);

const { extractRegistrableDomain, getAncestorDomains } = require("../.test-dist/lib/domain-utils.js");
const { parseTargetHost, parsePortListStrict } = require("../.test-dist/lib/validators.js");
const {
  isPrivateIpAddress,
  parseTracerouteOutput,
} = require("../.test-dist/lib/traceroute-parser.js");
const {
  detectRecommendedPlatform,
  generateSecurityFixConfig,
} = require("../.test-dist/lib/fix-generator.js");
const { isNewerVersion } = require("../electron/updater.js");

test("domain-utils extracts registrable domains and ancestor chains", () => {
  assert.equal(extractRegistrableDomain("dwd-edu.vercel.app"), "vercel.app");
  assert.equal(extractRegistrableDomain("api.staging.example.co.uk"), "example.co.uk");
  assert.equal(extractRegistrableDomain("localhost"), null);
  assert.equal(extractRegistrableDomain("192.168.1.1"), null);

  assert.deepEqual(getAncestorDomains("a.b.example.com"), ["b.example.com", "example.com"]);
  assert.deepEqual(getAncestorDomains("magixa.tech"), []);
});

test("validators safely parse targets and port lists", () => {
  const urlTarget = parseTargetHost("https://NetPulse.Magixa.Tech:8443/report?x=1");
  assert.equal(urlTarget.ok, true);
  if (urlTarget.ok) {
    assert.equal(urlTarget.data.hostname, "netpulse.magixa.tech");
    assert.equal(urlTarget.data.port, 8443);
    assert.equal(urlTarget.data.isIp, false);
  }

  const ipTarget = parseTargetHost("1.1.1.1");
  assert.equal(ipTarget.ok, true);
  if (ipTarget.ok) {
    assert.equal(ipTarget.data.hostname, "1.1.1.1");
    assert.equal(ipTarget.data.isIp, true);
  }

  assert.equal(parseTargetHost("javascript:alert(1)").ok, false);
  assert.equal(parseTargetHost("ftp://files.example.com").ok, false);
  assert.equal(parseTargetHost("").ok, false);

  const ports = parsePortListStrict([443, "80", 443, 99999, 22]);
  assert.equal(ports.ok, true);
  if (ports.ok) {
    assert.deepEqual(ports.ports, [22, 80, 443]);
  }
});

test("traceroute-parser parses Windows tracert output and detects bottleneck hop", () => {
  assert.equal(isPrivateIpAddress("192.168.1.1"), true);
  assert.equal(isPrivateIpAddress("172.16.0.1"), true);
  assert.equal(isPrivateIpAddress("10.0.0.1"), true);
  assert.equal(isPrivateIpAddress("1.1.1.1"), false);

  const sampleTracert = [
    "Tracing route to 1.1.1.1 over a maximum of 16 hops",
    "",
    "  1    <1 ms    <1 ms     1 ms  192.168.1.1",
    "  2     9 ms    10 ms    11 ms  10.20.0.1",
    "  3     *        *        *     Request timed out.",
    "  4    55 ms    57 ms    56 ms  196.205.10.2",
    "  5    58 ms    59 ms    60 ms  1.1.1.1",
    "",
    "Trace complete.",
  ].join("\r\n");

  const parsed = parseTracerouteOutput(sampleTracert);
  assert.equal(parsed.hops.length, 5);
  assert.equal(parsed.hops[0].ip, "192.168.1.1");
  assert.equal(parsed.hops[0].isPrivate, true);
  assert.equal(parsed.hops[2].timedOut, true);
  assert.equal(parsed.hops[2].ip, null);
  assert.equal(parsed.hops[4].ip, "1.1.1.1");
  assert.equal(parsed.hops[4].isPrivate, false);
  assert.equal(parsed.bottleneckHop, 4);
});

test("fix-generator selects recommended platform and calculates projected score", () => {
  const sampleAudit = {
    target: "example.com",
    url: "https://example.com/",
    grade: "B",
    score: 70,
    totalMs: 120,
    ssl: {
      available: true,
      authorized: true,
      isExpired: false,
      isNotYetValid: false,
      tls10Supported: false,
      tls11Supported: false,
    },
    http: {
      statusCode: 200,
      protocol: "HTTP/1.1",
      http3Advertised: false,
      http3AltSvc: null,
      redirectedToHttps: true,
      redirects: 0,
      serverHeader: "Vercel",
      poweredByHeader: null,
      techDisclosureWarning: false,
    },
    headers: [
      {
        name: "Strict-Transport-Security",
        present: true,
        value: "max-age=31536000",
        status: "pass",
        score: 12,
        maxScore: 12,
        recommendation: "",
      },
      {
        name: "Content-Security-Policy",
        present: false,
        value: null,
        status: "fail",
        score: 0,
        maxScore: 15,
        recommendation: "Add CSP",
      },
    ],
  };

  assert.equal(detectRecommendedPlatform(sampleAudit), "vercel");

  const vercelFix = generateSecurityFixConfig(sampleAudit, "vercel");
  assert.equal(vercelFix.filename, "vercel.json");
  assert.equal(vercelFix.missingCount, 1);
  assert.equal(vercelFix.projectedScore, 85);
  assert.equal(vercelFix.projectedGrade, "A-");
  assert.match(vercelFix.code, /Content-Security-Policy/);

  const nginxFix = generateSecurityFixConfig(sampleAudit, "nginx");
  assert.equal(nginxFix.filename, "nginx.conf");
  assert.match(nginxFix.code, /add_header Content-Security-Policy/);
});

test("electron updater compares semver strings accurately", () => {
  assert.equal(isNewerVersion("v2.0.0", "1.2.0"), true);
  assert.equal(isNewerVersion("2.0.1", "2.0.0"), true);
  assert.equal(isNewerVersion("v2.0.0", "2.0.0"), false);
  assert.equal(isNewerVersion("1.2.0", "2.0.0"), false);
  assert.equal(isNewerVersion("v2.0.0-beta.1", "1.2.0"), true);
});
