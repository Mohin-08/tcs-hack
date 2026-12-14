import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
export const LOG_DIR = path.join(ROOT, "data", "logs");
export const LOG_FILE = path.join(LOG_DIR, "activity.jsonl");

const MAX_MEMORY = 600;
let buffer = [];
let seq = 1;

function makeId() {
  const num = String(seq++).padStart(4, "0");
  return `LOG-${num}`;
}

function seedIfEmpty(meta = {}) {
  if (fs.existsSync(LOG_FILE)) {
    try {
      const raw = fs.readFileSync(LOG_FILE, "utf-8").trim();
      if (raw) {
        const lines = raw.split(/\r?\n/).filter(Boolean);
        buffer = lines
          .slice(-MAX_MEMORY)
          .map((line) => {
            try {
              return JSON.parse(line);
            } catch {
              return null;
            }
          })
          .filter(Boolean);
        seq = Math.max(lines.length + 1, buffer.length + 1);
        return;
      }
    } catch {
      // fall through to seed
    }
  }

  fs.mkdirSync(LOG_DIR, { recursive: true });
  const now = Date.now();
  const seeds = [
    { offsetMin: -42, level: "info", source: "pipeline", actor: "System (Python 3.15)", summary: "Ingested 8 raw CSV/JSONL retail datasets (customers, products, stock, transactions, logs, traffic, demand, history)", meta: { seed: 20261214, recordsIn: 4657 } },
    { offsetMin: -41, level: "audit", source: "pipeline", actor: "System (Python 3.15)", summary: "Anonymized 200 customer profiles via salted SHA-256 tokens; dropped raw names & card digits", meta: { anonymized: 200, fieldsDropped: ["full_name", "loyalty_card_last4"] } },
    { offsetMin: -40, level: "warn", source: "pipeline", actor: "System (Python 3.15)", summary: "Detected & imputed 14 missing/corrupted inventory rows; flagged downstream offers for cycle counts", meta: { imputedCount: 14, totalCells: 144, dataQualityScore: meta.dataQualityScore ?? 96.3 } },
    { offsetMin: -39, level: "info", source: "ai-engine", actor: "AlignIQ Engine", summary: "Mined 18 high-lift co-purchase affinity rules (Lift >= 1.35x) from 1,150 multi-item baskets", meta: { rulesMined: 18, minLift: 1.35 } },
    { offsetMin: -28, level: "audit", source: "workflow", actor: "David Park (Store Ops)", summary: "CMP-2041 (Ceramic Mug + Burr Grinder Bundle) approved by all teams and transitioned to Scheduled", meta: { campaignId: "CMP-2041", status: "Scheduled" } },
    { offsetMin: -19, level: "warn", source: "workflow", actor: "Priya Nair (Merchandising)", summary: "CMP-2045 (ANC Headphones West 24%) marked Changes Requested — effective margin below 25% floor", meta: { campaignId: "CMP-2045", reason: "margin_floor_breach" } },
    { offsetMin: -11, level: "warn", source: "ai-engine", actor: "AlignIQ Guardrail", summary: "Blocked 6 high-risk promotion traps during portfolio scoring (incl. SKU-101 Parka Flash 30% Mountain West)", meta: { blockedCount: 6, topTrap: "SKU-101::MTN-WEST" } },
    { offsetMin: -2, level: "info", source: "api", actor: "System", summary: "AlignIQ Express 5 API server initialized with structured JSONL logging & rebalance overlay support", meta: { port: Number(process.env.PORT || 3001) } },
  ];

  buffer = [];
  for (const s of seeds) {
    const entry = {
      id: makeId(),
      timestamp: new Date(now + s.offsetMin * 60_000).toISOString(),
      level: s.level,
      source: s.source,
      actor: s.actor,
      summary: s.summary,
      method: null,
      route: null,
      statusCode: null,
      latencyMs: null,
      meta: s.meta,
    };
    buffer.push(entry);
    fs.appendFileSync(LOG_FILE, JSON.stringify(entry) + "\n", "utf-8");
  }
}

export function initLogger(meta = {}) {
  seedIfEmpty(meta);
}

export function logEvent({
  level = "info",
  source = "api",
  actor = "System",
  summary,
  method = null,
  route = null,
  statusCode = null,
  latencyMs = null,
  meta = null,
}) {
  if (!summary) return null;
  fs.mkdirSync(LOG_DIR, { recursive: true });
  const entry = {
    id: makeId(),
    timestamp: new Date().toISOString(),
    level,
    source,
    actor,
    summary,
    method,
    route,
    statusCode,
    latencyMs,
    meta,
  };
  buffer.push(entry);
  if (buffer.length > MAX_MEMORY) {
    buffer = buffer.slice(-MAX_MEMORY);
  }
  try {
    fs.appendFileSync(LOG_FILE, JSON.stringify(entry) + "\n", "utf-8");
  } catch {
    // non-fatal if disk write fails
  }
  return entry;
}

export function queryLogs({ level = "ALL", source = "ALL", search = "", limit = 150 } = {}) {
  let rows = [...buffer].reverse(); // newest first
  if (level && level !== "ALL") rows = rows.filter((r) => r.level === level);
  if (source && source !== "ALL") rows = rows.filter((r) => r.source === source);
  if (search) {
    const q = String(search).toLowerCase();
    rows = rows.filter(
      (r) =>
        r.summary.toLowerCase().includes(q) ||
        r.actor.toLowerCase().includes(q) ||
        r.source.toLowerCase().includes(q) ||
        (r.route || "").toLowerCase().includes(q) ||
        JSON.stringify(r.meta || {}).toLowerCase().includes(q)
    );
  }

  const all = buffer;
  const latencies = all.map((r) => r.latencyMs).filter((x) => typeof x === "number" && Number.isFinite(x));
  const avgLatencyMs = latencies.length ? Math.round(latencies.reduce((a, b) => a + b, 0) / latencies.length) : 0;

  return {
    summary: {
      total: all.length,
      infoCount: all.filter((r) => r.level === "info").length,
      warnCount: all.filter((r) => r.level === "warn").length,
      auditCount: all.filter((r) => r.level === "audit").length,
      errorCount: all.filter((r) => r.level === "error").length,
      avgLatencyMs,
      sources: [...new Set(all.map((r) => r.source))].sort(),
    },
    logFile: "data/logs/activity.jsonl",
    logs: rows.slice(0, Math.min(300, Math.max(10, Number(limit) || 150))),
  };
}

export function logsToCsv() {
  const headers = ["id", "timestamp", "level", "source", "actor", "method", "route", "statusCode", "latencyMs", "summary", "meta"];
  const esc = (v) => `"${String(v ?? "").replaceAll('"', '""')}"`;
  const lines = [
    headers.join(","),
    ...[...buffer].reverse().map((r) =>
      [
        r.id,
        r.timestamp,
        r.level,
        r.source,
        r.actor,
        r.method,
        r.route,
        r.statusCode,
        r.latencyMs,
        r.summary,
        r.meta ? JSON.stringify(r.meta) : "",
      ]
        .map(esc)
        .join(",")
    ),
  ];
  return lines.join("\n");
}

export function clearLogs() {
  buffer = [];
  fs.mkdirSync(LOG_DIR, { recursive: true });
  fs.writeFileSync(LOG_FILE, "", "utf-8");
  return logEvent({
    level: "audit",
    source: "workflow",
    actor: "Operator",
    summary: "Activity log buffer rotated and cleared",
  });
}
