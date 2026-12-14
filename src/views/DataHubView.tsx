import React, { useEffect, useState } from "react";
import {
  ShieldCheck,
  Database,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
  Layers,
  Lock,
} from "lucide-react";
import { api } from "../api";
import { LoadingState, SectionHeader } from "../components/ui";

export function DataHubView() {
  const [audit, setAudit] = useState<any>(null);
  const [tab, setTab] = useState<"imputation" | "anonymization" | "categories" | "raw">("imputation");
  const [rawSource, setRawSource] = useState<"transactions" | "inventory" | "interactions" | "webTraffic">("inventory");
  const [rerunning, setRerunning] = useState(false);
  const [rerunMsg, setRerunMsg] = useState("");

  useEffect(() => {
    api.dataPipeline().then(setAudit);
  }, []);

  async function rerunPipeline() {
    setRerunning(true);
    setRerunMsg("");
    try {
      const res = await api.reprocess();
      setAudit(res.audit);
      setRerunMsg(`Pipeline executed cleanly — Quality Score ${res.dataQualityScore}/100.`);
    } catch (e: any) {
      setRerunMsg(`Error: ${e.message}`);
    } finally {
      setRerunning(false);
    }
  }

  if (!audit) return <LoadingState message="Loading data preprocessing & audit report…" />;

  const counts = audit.sourceCounts;

  return (
    <div className="space-y-6 animate-fade-up">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight">Data & Preprocessing Pipeline Hub</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Full auditability of PII anonymization, category grouping, missing inventory imputation, and feature engineering.
          </p>
        </div>
        <button
          onClick={rerunPipeline}
          disabled={rerunning}
          className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-50 transition-colors"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${rerunning ? "animate-spin" : ""}`} />
          {rerunning ? "Running Python Pipeline…" : "Re-run Preprocessing Pipeline"}
        </button>
      </div>

      {rerunMsg && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-800">
          {rerunMsg}
        </div>
      )}

      {/* Pipeline Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3.5">
        <div className="card-surface p-4">
          <div className="text-[11px] text-slate-500">Data Quality Score</div>
          <div className="tabular-nums text-2xl font-bold text-emerald-700 mt-1">{audit.dataQualityScore}/100</div>
          <div className="text-[10px] text-slate-400">seed {audit.seed}</div>
        </div>
        <div className="card-surface p-4">
          <div className="text-[11px] text-slate-500">Anonymized Profiles</div>
          <div className="tabular-nums text-2xl font-bold text-slate-900 mt-1">{counts.customers}</div>
          <div className="text-[10px] text-slate-400">SHA-256 salted tokens</div>
        </div>
        <div className="card-surface p-4">
          <div className="text-[11px] text-slate-500">Transactions / Baskets</div>
          <div className="tabular-nums text-2xl font-bold text-slate-900 mt-1">{counts.transactionLines.toLocaleString()}</div>
          <div className="text-[10px] text-slate-400">{counts.uniqueBaskets.toLocaleString()} multi-item baskets</div>
        </div>
        <div className="card-surface p-4">
          <div className="text-[11px] text-slate-500">Interaction Logs</div>
          <div className="tabular-nums text-2xl font-bold text-slate-900 mt-1">{counts.interactionLogs.toLocaleString()}</div>
          <div className="text-[10px] text-slate-400">JSONL web & app events</div>
        </div>
        <div className="card-surface p-4 border-amber-200 bg-amber-50/30">
          <div className="text-[11px] text-amber-800">Imputed Stock Rows</div>
          <div className="tabular-nums text-2xl font-bold text-amber-700 mt-1">{counts.imputedInventoryRecords}</div>
          <div className="text-[10px] text-amber-700">of {counts.inventoryRecords} SKU×Region cells</div>
        </div>
      </div>

      {/* Visual Stage Flow */}
      <section className="card-surface p-5">
        <SectionHeader
          title="End-to-End Preprocessing Lineage"
          subtitle="Executed by scripts/generate_and_preprocess.py across 8 synthetic raw CSV/JSONL sources."
        />
        <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
          {audit.stages.map((st: any, idx: number) => (
            <div key={st.id} className="relative rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 flex flex-col justify-between gap-2">
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-[10px] font-mono font-bold text-slate-400">STAGE {idx + 1}</span>
                  {st.status === "warning" ? (
                    <AlertTriangle className="h-3.5 w-3.5 text-amber-600" />
                  ) : (
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                  )}
                </div>
                <div className="text-xs font-bold text-slate-900 leading-snug">{st.title}</div>
                <p className="text-[11px] text-slate-600 mt-1 leading-relaxed">{st.detail}</p>
              </div>
              <div className="pt-2 border-t border-slate-200/70 text-[10px] font-mono text-slate-500 flex items-center justify-between">
                <span>In: {st.recordsIn.toLocaleString()}</span>
                <ArrowRight className="h-3 w-3" />
                <span>Out: {st.recordsOut.toLocaleString()}</span>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Tabs for Deep Inspection */}
      <div className="flex flex-wrap gap-1.5">
        {[
          { id: "imputation", label: `Missing Inventory Imputation (${audit.imputationAudit.length})`, icon: AlertTriangle },
          { id: "anonymization", label: "PII Anonymization Proof", icon: Lock },
          { id: "categories", label: "Category Grouping Map", icon: Layers },
          { id: "raw", label: "Raw Data Sample Preview", icon: Database },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              onClick={() => setTab(t.id as any)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                tab === t.id ? "bg-teal-700 text-white border-teal-700" : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
              }`}
            >
              <Icon className="h-3.5 w-3.5" /> {t.label}
            </button>
          );
        })}
      </div>

      {tab === "imputation" && (
        <section className="card-surface p-5">
          <SectionHeader
            title="Missing / Corrupted Inventory Imputation Audit Log"
            subtitle="Every imputed cell propagates a data-confidence penalty and Store Ops cycle-count warning directly into recommendations."
          />
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-[11px] text-slate-500 text-left">
                  <th className="py-2 font-medium">SKU / Product</th>
                  <th className="py-2 font-medium">Region</th>
                  <th className="py-2 font-medium">Raw Value</th>
                  <th className="py-2 font-medium">Detected Issue</th>
                  <th className="py-2 font-medium text-right">Imputed Units</th>
                  <th className="py-2 font-medium">Method Used</th>
                  <th className="py-2 font-medium text-right">Confidence</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {audit.imputationAudit.map((row: any, i: number) => (
                  <tr key={i} className="hover:bg-amber-50/30">
                    <td className="py-2.5 pr-3">
                      <span className="font-mono text-[10px] text-slate-400 mr-1.5">{row.sku}</span>
                      <span className="font-semibold text-slate-900">{row.productName}</span>
                    </td>
                    <td className="py-2.5 pr-2 text-slate-700">{row.regionName}</td>
                    <td className="py-2.5 pr-2">
                      <span className="font-mono text-[11px] bg-rose-50 text-rose-700 border border-rose-200 px-1.5 py-0.5 rounded">
                        {row.rawValue}
                      </span>
                    </td>
                    <td className="py-2.5 pr-2 text-slate-600">{row.reason}</td>
                    <td className="py-2.5 pr-2 text-right tabular-nums font-bold text-teal-700">{row.imputedUnits} u</td>
                    <td className="py-2.5 pr-2 text-slate-700">{row.method}</td>
                    <td className="py-2.5 text-right tabular-nums font-semibold text-amber-700">{Math.round(row.confidence * 100)}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {tab === "anonymization" && (
        <section className="card-surface p-5">
          <SectionHeader
            title="Customer PII Anonymization Before → After Comparison"
            subtitle="Direct identifiers (full name, loyalty card suffix) are dropped; IDs become salted SHA-256 tokens before analytics or AI scoring."
            right={
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-1 text-[11px] font-semibold text-emerald-700">
                <ShieldCheck className="h-3.5 w-3.5" /> PII Stripped in Processed Output
              </span>
            }
          />
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-[11px] text-slate-500 text-left">
                  <th className="py-2 font-medium">Raw Source (Dropped)</th>
                  <th className="py-2 font-medium">Raw Email / Phone</th>
                  <th className="py-2 font-medium text-center">→</th>
                  <th className="py-2 font-medium">Pseudonymous Token</th>
                  <th className="py-2 font-medium">Masked Contact</th>
                  <th className="py-2 font-medium">Segment</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {audit.anonymizationSamples.map((s: any, i: number) => (
                  <tr key={i} className="hover:bg-slate-50">
                    <td className="py-2.5 pr-3">
                      <span className="font-mono text-[10px] text-slate-400 mr-1">{s.rawId}</span>
                      <span className="line-through text-slate-400">{s.rawName}</span>
                    </td>
                    <td className="py-2.5 pr-2 font-mono text-[11px] text-slate-400 line-through">
                      {s.rawEmail} · {s.rawPhone}
                    </td>
                    <td className="py-2.5 text-center text-teal-600">→</td>
                    <td className="py-2.5 pr-2 font-mono text-[11px] font-bold text-teal-800">{s.token}</td>
                    <td className="py-2.5 pr-2 font-mono text-[11px] text-slate-700">
                      {s.maskedEmail} · {s.maskedPhone}
                    </td>
                    <td className="py-2.5">
                      <span className="font-mono text-[10px] bg-slate-100 px-2 py-0.5 rounded">{s.segmentId}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {tab === "categories" && (
        <section className="card-surface p-5">
          <SectionHeader
            title="Product Category Taxonomy Grouping"
            subtitle="16 raw fine-grained retail sub-categories normalized into 4 cross-functional planning macro-categories."
          />
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {Object.entries(
              Object.entries(audit.categoryMapping as Record<string, string>).reduce<Record<string, string[]>>((acc, [sub, macro]) => {
                acc[macro] = acc[macro] || [];
                acc[macro].push(sub);
                return acc;
              }, {})
            ).map(([macro, subs]) => (
              <div key={macro} className="rounded-xl border border-slate-200 bg-slate-50/60 p-4">
                <div className="text-xs font-bold text-teal-800 mb-2">{macro}</div>
                <ul className="space-y-1.5">
                  {subs.map((s) => (
                    <li key={s} className="text-[11px] text-slate-700 bg-white border border-slate-200/80 rounded-lg px-2.5 py-1.5">
                      {s}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>
      )}

      {tab === "raw" && (
        <section className="card-surface p-5 space-y-3">
          <SectionHeader
            title="Raw Multi-Source Sample Preview (data/raw/)"
            subtitle="Inspect the actual synthetic files ingested before preprocessing."
            right={
              <div className="flex flex-wrap gap-1">
                {(["inventory", "transactions", "interactions", "webTraffic"] as const).map((src) => (
                  <button
                    key={src}
                    onClick={() => setRawSource(src)}
                    className={`rounded-md px-2.5 py-1 text-[11px] font-medium border capitalize ${
                      rawSource === src ? "bg-slate-900 text-white border-slate-900" : "bg-white text-slate-600 border-slate-200"
                    }`}
                  >
                    {src}
                  </button>
                ))}
              </div>
            }
          />
          <div className="overflow-x-auto rounded-lg border border-slate-200 bg-slate-950 p-4">
            <pre className="text-[11px] font-mono text-emerald-300 leading-relaxed">
              {JSON.stringify(audit.rawPreview[rawSource], null, 2)}
            </pre>
          </div>
        </section>
      )}
    </div>
  );
}
