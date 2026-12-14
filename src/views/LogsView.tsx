import React, { useEffect, useState } from "react";
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Download,
  RefreshCw,
  Search,
  ShieldAlert,
  Trash2,
  ChevronDown,
  ChevronRight,
  FileText,
} from "lucide-react";
import { api } from "../api";
import type { LogEntry } from "../types";
import { LoadingState, SectionHeader } from "../components/ui";

function levelBadge(level: LogEntry["level"]) {
  switch (level) {
    case "audit":
      return "bg-teal-50 text-teal-800 border-teal-200";
    case "warn":
      return "bg-amber-50 text-amber-800 border-amber-200";
    case "error":
      return "bg-rose-50 text-rose-800 border-rose-200";
    default:
      return "bg-slate-100 text-slate-700 border-slate-200";
  }
}

function formatTime(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleTimeString("en-US", {
    hour12: false,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

export function LogsView() {
  const [level, setLevel] = useState("ALL");
  const [source, setSource] = useState("ALL");
  const [search, setSearch] = useState("");
  const [live, setLive] = useState(true);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [data, setData] = useState<{
    summary: {
      total: number;
      infoCount: number;
      warnCount: number;
      auditCount: number;
      errorCount: number;
      avgLatencyMs: number;
      sources: string[];
    };
    logFile: string;
    logs: LogEntry[];
  } | null>(null);
  const [busy, setBusy] = useState(false);

  async function load() {
    const res = await api.logs({ level, source, search, limit: "200" });
    setData(res);
  }

  useEffect(() => {
    load().catch(() => {});
  }, [level, source, search]);

  useEffect(() => {
    if (!live) return;
    const t = setInterval(() => {
      load().catch(() => {});
    }, 4000);
    return () => clearInterval(t);
  }, [live, level, source, search]);

  async function handleClear() {
    setBusy(true);
    try {
      await api.clearLogs();
      await load();
    } finally {
      setBusy(false);
    }
  }

  if (!data) return <LoadingState message="Streaming structured activity & telemetry logs…" />;

  const { summary, logs, logFile } = data;

  return (
    <div className="space-y-5 animate-fade-up">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight">Activity & Telemetry Logs</h1>
          <p className="text-xs text-slate-500 mt-0.5 flex items-center gap-1.5">
            <FileText className="h-3.5 w-3.5 text-slate-400" />
            Persisted newline-delimited JSON audit stream: <code className="font-mono text-slate-700">{logFile}</code>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setLive((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
              live
                ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                : "bg-white text-slate-600 border-slate-300"
            }`}
          >
            <span className={`h-2 w-2 rounded-full ${live ? "bg-emerald-500 animate-pulse" : "bg-slate-400"}`} />
            {live ? "Live (4s)" : "Paused"}
          </button>
          <button
            onClick={() => load()}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className="h-3.5 w-3.5" /> Refresh
          </button>
          <a
            href="/api/logs/export"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5" /> Export CSV
          </a>
          <button
            disabled={busy}
            onClick={handleClear}
            className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
          >
            <Trash2 className="h-3.5 w-3.5" /> Rotate Log
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3.5">
        <div className="card-surface p-4">
          <div className="text-[11px] text-slate-500 flex items-center gap-1">
            <Activity className="h-3.5 w-3.5 text-slate-400" /> Total Events
          </div>
          <div className="tabular-nums text-2xl font-bold text-slate-900 mt-1">{summary.total}</div>
        </div>
        <div className="card-surface p-4">
          <div className="text-[11px] text-teal-700 flex items-center gap-1">
            <CheckCircle2 className="h-3.5 w-3.5" /> Audit Decisions
          </div>
          <div className="tabular-nums text-2xl font-bold text-teal-800 mt-1">{summary.auditCount}</div>
        </div>
        <div className="card-surface p-4">
          <div className="text-[11px] text-amber-700 flex items-center gap-1">
            <AlertTriangle className="h-3.5 w-3.5" /> Guardrails / Warns
          </div>
          <div className="tabular-nums text-2xl font-bold text-amber-700 mt-1">{summary.warnCount}</div>
        </div>
        <div className="card-surface p-4">
          <div className="text-[11px] text-rose-700 flex items-center gap-1">
            <ShieldAlert className="h-3.5 w-3.5" /> Errors
          </div>
          <div className="tabular-nums text-2xl font-bold text-rose-700 mt-1">{summary.errorCount}</div>
        </div>
        <div className="card-surface p-4">
          <div className="text-[11px] text-slate-500">Avg API Latency</div>
          <div className="tabular-nums text-2xl font-bold text-slate-900 mt-1">
            {summary.avgLatencyMs}
            <span className="text-xs font-medium text-slate-500 ml-1">ms</span>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="card-surface p-4 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search event summary, actor, SKU, route, or JSON payload…"
            className="w-full rounded-lg border border-slate-300 pl-8 pr-3 py-1.5 text-xs focus:outline-none focus:border-teal-500"
          />
        </div>
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          {["ALL", "audit", "info", "warn", "error"].map((lv) => (
            <button
              key={lv}
              onClick={() => setLevel(lv)}
              className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium uppercase ${
                level === lv ? "bg-slate-900 text-white border-slate-900" : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
              }`}
            >
              {lv}
            </button>
          ))}
        </div>
        <select
          value={source}
          onChange={(e) => setSource(e.target.value)}
          className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs bg-white"
        >
          <option value="ALL">All Sources</option>
          {summary.sources.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
      </div>

      {/* Stream Table */}
      <section className="card-surface p-5">
        <SectionHeader
          title={`Structured Event Stream (${logs.length} shown)`}
          subtitle="Click any row with payload metadata to inspect the exact JSON context."
        />
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-[11px] text-slate-500 text-left">
                <th className="py-2 w-6" />
                <th className="py-2 pr-3 font-medium">Time</th>
                <th className="py-2 pr-3 font-medium">Level</th>
                <th className="py-2 pr-3 font-medium">Source</th>
                <th className="py-2 pr-3 font-medium">Actor</th>
                <th className="py-2 pr-3 font-medium">Event Summary</th>
                <th className="py-2 font-medium text-right">Latency</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {logs.map((row) => {
                const hasMeta = row.meta && Object.keys(row.meta).length > 0;
                const open = expandedId === row.id;
                return (
                  <React.Fragment key={row.id}>
                    <tr
                      onClick={() => hasMeta && setExpandedId(open ? null : row.id)}
                      className={`hover:bg-slate-50 transition-colors ${hasMeta ? "cursor-pointer" : ""}`}
                    >
                      <td className="py-2.5 pr-1 text-slate-400">
                        {hasMeta ? (
                          open ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />
                        ) : null}
                      </td>
                      <td className="py-2.5 pr-3 font-mono text-[11px] text-slate-500 whitespace-nowrap">
                        <div>{formatTime(row.timestamp)}</div>
                        <div className="text-[9px] text-slate-400">{row.id}</div>
                      </td>
                      <td className="py-2.5 pr-3 whitespace-nowrap">
                        <span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full border ${levelBadge(row.level)}`}>
                          {row.level}
                        </span>
                      </td>
                      <td className="py-2.5 pr-3 font-mono text-[11px] text-slate-700 whitespace-nowrap">
                        {row.source}
                      </td>
                      <td className="py-2.5 pr-3 text-slate-600 whitespace-nowrap">{row.actor}</td>
                      <td className="py-2.5 pr-3 text-slate-900">
                        <span className="font-medium">{row.summary}</span>
                        {row.statusCode && row.statusCode >= 400 && (
                          <span className="ml-2 text-[10px] font-mono px-1.5 py-0.5 rounded bg-rose-50 text-rose-700 border border-rose-200">
                            HTTP {row.statusCode}
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 text-right font-mono text-[11px] text-slate-500 whitespace-nowrap">
                        {row.latencyMs !== null ? `${row.latencyMs}ms` : "—"}
                      </td>
                    </tr>
                    {open && hasMeta && (
                      <tr className="bg-slate-950">
                        <td colSpan={7} className="p-3">
                          <pre className="text-[11px] font-mono text-teal-300 overflow-x-auto leading-relaxed">
                            {JSON.stringify(row.meta, null, 2)}
                          </pre>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })}
              {!logs.length && (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-500">
                    No log events match the current filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
