/**
 * Writes data/alerts.seed.json (~1000 alerts).
 * Run from this folder: npm run generate-seed
 */
import { mkdirSync, writeFileSync } from "fs";
import { dirname, join } from "path";
import { fileURLToPath } from "url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, "..");
const outDir = join(root, "data");
const outFile = join(outDir, "alerts.seed.json");

const severities = ["critical", "high", "medium", "low", "info"];
const severityWeights = [0.02, 0.08, 0.2, 0.35, 0.35];
const statuses = ["new", "investigating", "resolved", "false_positive"];
const statusWeights = [0.35, 0.15, 0.35, 0.15];
const categories = [
  "malware",
  "phishing",
  "unauthorized_access",
  "data_exfiltration",
  "policy_violation",
  "suspicious_login",
];
const sources = [
  "endpoint-agent",
  "email-gateway",
  "firewall",
  "cloud-audit",
  "ids-ips",
  "siem-correlation",
];
const analysts = ["alice", "bob", "carol", "dave", null, null, null];

function mulberry32(a) {
  return function () {
    let t = (a += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pickWeighted(rng, items, weights) {
  const x = rng();
  let acc = 0;
  for (let i = 0; i < items.length; i++) {
    acc += weights[i];
    if (x <= acc) return items[i];
  }
  return items[items.length - 1];
}

function randomIsoInWindow(rng, daysBack) {
  const now = Date.now();
  const start = now - daysBack * 24 * 60 * 60 * 1000;
  const t = start + rng() * (now - start);
  return new Date(t).toISOString();
}

function buildAlert(rng, i) {
  const sev = pickWeighted(rng, severities, severityWeights);
  const status = pickWeighted(rng, statuses, statusWeights);
  const category = categories[Math.floor(rng() * categories.length)];
  const source = sources[Math.floor(rng() * sources.length)];
  const id = `ALT-${String(100000 + i).slice(1)}`;
  const host = `wkstn-${Math.floor(rng() * 9000 + 1000)}.corp.local`;
  const user = `user${Math.floor(rng() * 500)}`;
  const ip = `10.${Math.floor(rng() * 255)}.${Math.floor(rng() * 255)}.${Math.floor(rng() * 254) + 1}`;
  const asset = rng() < 0.4 ? host : rng() < 0.7 ? user : ip;
  const assignee =
    status === "new" && rng() < 0.5
      ? null
      : analysts[Math.floor(rng() * analysts.length)];

  const titleTemplates = {
    malware: ["Suspicious process chain detected", "Possible trojan activity", "Quarantine event: malicious DLL"],
    phishing: ["High-risk email link", "Credential harvesting pattern", "Spoofed sender domain"],
    unauthorized_access: ["Off-hours admin login", "Privilege escalation attempt", "Unexpected API key usage"],
    data_exfiltration: ["Large outbound transfer", "Unusual cloud bucket access", "Bulk DNS tunneling"],
    policy_violation: ["USB storage mounted", "Unapproved cloud sync", "Shadow IT application"],
    suspicious_login: ["Impossible travel login", "New device + new geo", "Brute-force pattern"],
  };
  const titles = titleTemplates[category];
  const title = titles[Math.floor(rng() * titles.length)];

  const raw_event = {
    detector: source,
    confidence: Number((0.55 + rng() * 0.44).toFixed(2)),
    mitre: rng() < 0.3 ? ["T1078", "T1566"] : ["T1059"],
    host,
    user,
    ip,
    trace_id: `tr_${Math.floor(rng() * 1e12).toString(36)}`,
  };

  return {
    id,
    timestamp: randomIsoInWindow(rng, 21),
    title,
    severity: sev,
    status,
    category,
    source,
    affected_asset: asset,
    assignee,
    description: `${title} on ${asset}. Correlation score elevated; review raw_event for context.`,
    raw_event,
  };
}

const COUNT = 1000;
const rng = mulberry32(42);
const alerts = [];
for (let i = 0; i < COUNT; i++) alerts.push(buildAlert(rng, i));

mkdirSync(outDir, { recursive: true });
writeFileSync(outFile, JSON.stringify(alerts, null, 0), "utf8");
console.log(`Wrote ${COUNT} alerts to ${outFile}`);
