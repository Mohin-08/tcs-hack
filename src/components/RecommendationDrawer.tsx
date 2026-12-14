import React from "react";
import {
  X,
  SlidersHorizontal,
  Send,
  AlertTriangle,
  CheckCircle2,
  ShieldAlert,
  Database,
  History,
  Sparkles,
  Link2,
  ArrowRight,
  Package,
} from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Cell,
  ReferenceLine,
} from "recharts";
import type { Recommendation } from "../types";
import { fmtCurrency, fmtSignedCurrency, stockHealthMeta, scoreBarColor } from "../utils";
import { StatusBadge, ScoreRing } from "./ui";

interface Props {
  rec: Recommendation | null;
  onClose: () => void;
  onSimulate: (rec: Recommendation) => void;
  onQueueApproval: (rec: Recommendation) => void;
}

export function RecommendationDrawer({ rec, onClose, onSimulate, onQueueApproval }: Props) {
  if (!rec) return null;

  const factors = [
    { name: "Customer Fit", score: rec.scoreBreakdown.customerFit },
    { name: "Inventory Readiness", score: rec.scoreBreakdown.inventoryReadiness },
    { name: "Margin Integrity", score: rec.scoreBreakdown.marginIntegrity },
    { name: "Affinity Synergy", score: rec.scoreBreakdown.affinitySynergy },
    { name: "Demand Alignment", score: rec.scoreBreakdown.demandAlignment },
  ];

  const sh = stockHealthMeta(rec.inventoryContext.stockHealth);

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="absolute inset-0 bg-slate-900/30 backdrop-blur-[1px]" onClick={onClose} />
      <aside className="relative z-10 flex h-full w-full max-w-2xl flex-col bg-white shadow-2xl border-l border-slate-200 animate-slide-in">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-6 py-4 bg-slate-50/70">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 mb-1.5">
              <span className="font-mono text-[11px] font-semibold text-slate-500">{rec.id}</span>
              <StatusBadge status={rec.status} compact />
              <span className="text-[11px] px-2 py-0.5 rounded-full bg-slate-200/70 text-slate-700 font-medium">
                {rec.promoType}{rec.discountPct > 0 ? ` · ${rec.discountPct}%` : ""}
              </span>
              {rec.inventoryContext.imputed && (
                <span className="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-800 font-medium">
                  <Database className="h-3 w-3" />
                  Imputed Stock ({Math.round(rec.inventoryContext.dataConfidence * 100)}%)
                </span>
              )}
            </div>
            <h2 className="text-lg font-bold text-slate-900 leading-tight">{rec.title}</h2>
            <p className="text-xs text-slate-500 mt-1">
              {rec.productName} ({rec.sku}) · {rec.regionName} ({rec.stores} stores) · {rec.segmentName} · {rec.channel} · {rec.durationDays}d
            </p>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200/60 hover:text-slate-700 transition-colors"
            aria-label="Close explanation drawer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
          {/* Scores Banner */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <ScoreRing score={rec.compositeScore} size={62} stroke={6} />
              <div>
                <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  AI Alignment Score
                </div>
                <div className="text-sm font-medium text-slate-700 mt-0.5">
                  Objective: <span className="capitalize font-semibold text-teal-700">{rec.objective}</span>
                </div>
                <div className="flex items-center gap-3 mt-1.5 text-xs text-slate-600">
                  <span>Mktg <strong className="tabular-nums text-slate-900">{rec.teamScores.marketing}</strong></span>
                  <span>Merch <strong className="tabular-nums text-slate-900">{rec.teamScores.merchandising}</strong></span>
                  <span>Ops <strong className="tabular-nums text-slate-900">{rec.teamScores.storeOps}</strong></span>
                </div>
              </div>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-right">
              <div>
                <div className="text-[11px] text-slate-500">Net Profit</div>
                <div className={`tabular-nums text-sm font-bold ${rec.metrics.incrementalGrossProfit >= 0 ? "text-emerald-700" : "text-rose-700"}`}>
                  {fmtSignedCurrency(rec.metrics.incrementalGrossProfit, true)}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500">Eff. Margin</div>
                <div className={`tabular-nums text-sm font-bold ${rec.metrics.effectiveGrossMarginPct >= rec.metrics.marginFloorPct ? "text-slate-900" : "text-rose-700"}`}>
                  {rec.metrics.effectiveGrossMarginPct}%
                </div>
                <div className="text-[10px] text-slate-400">floor {rec.metrics.marginFloorPct}%</div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500">Stockout Risk</div>
                <div className={`tabular-nums text-sm font-bold ${rec.metrics.stockoutProb < 20 ? "text-emerald-700" : rec.metrics.stockoutProb < 42 ? "text-amber-700" : "text-rose-700"}`}>
                  {rec.metrics.stockoutProb}%
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500">ROI</div>
                <div className={`tabular-nums text-sm font-bold ${rec.metrics.roi >= 1.5 ? "text-teal-700" : rec.metrics.roi >= 0 ? "text-slate-900" : "text-rose-700"}`}>
                  {rec.metrics.roi}×
                </div>
              </div>
            </div>
          </div>

          {/* Why Recommended */}
          <section>
            <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-teal-700 mb-2.5">
              <Sparkles className="h-3.5 w-3.5" />
              Why AI {rec.status === "blocked" ? "Flagged This Offer" : "Recommended This Offer"}
            </div>
            <div className="space-y-2">
              {rec.whyRecommended.map((line, i) => (
                <div key={i} className="flex items-start gap-2.5 rounded-lg bg-teal-50/50 border border-teal-100 px-3 py-2 text-xs text-slate-700 leading-relaxed">
                  <CheckCircle2 className="h-3.5 w-3.5 text-teal-600 shrink-0 mt-0.5" />
                  <span>{line}</span>
                </div>
              ))}
            </div>
          </section>

          {/* AI Optimal Alternative */}
          {rec.optimalAlternative && rec.optimalAlternative.compositeScore > rec.compositeScore + 3 && (
            <section className="rounded-xl border border-teal-200 bg-gradient-to-r from-teal-50 to-emerald-50/60 p-4">
              <div className="flex items-center justify-between gap-2 mb-1">
                <span className="text-xs font-semibold text-teal-800 flex items-center gap-1.5">
                  <Sparkles className="h-3.5 w-3.5" /> Higher-Alignment Alternative Found
                </span>
                <span className="text-[11px] font-bold text-teal-700 tabular-nums">
                  Score {rec.optimalAlternative.compositeScore} vs {rec.compositeScore}
                </span>
              </div>
              <p className="text-xs text-slate-700 leading-relaxed">
                Switching to <strong>{rec.optimalAlternative.promoType}</strong>
                {rec.optimalAlternative.discountPct > 0 ? ` (${rec.optimalAlternative.discountPct}% off)` : ""} via{" "}
                <strong>{rec.optimalAlternative.channel}</strong> changes incremental profit by{" "}
                <strong className={rec.optimalAlternative.profitDeltaVsCurrent >= 0 ? "text-emerald-700" : "text-rose-700"}>
                  {fmtSignedCurrency(rec.optimalAlternative.profitDeltaVsCurrent)}
                </strong>{" "}
                and adjusts stockout risk by{" "}
                <strong className={rec.optimalAlternative.riskDeltaVsCurrent <= 0 ? "text-emerald-700" : "text-amber-700"}>
                  {rec.optimalAlternative.riskDeltaVsCurrent > 0 ? "+" : ""}{rec.optimalAlternative.riskDeltaVsCurrent} pts
                </strong>
                .
              </p>
            </section>
          )}

          {/* Factor Breakdown + Profit Bridge */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <section className="rounded-xl border border-slate-200 p-4">
              <h3 className="text-xs font-semibold text-slate-800 mb-3">Scoring Factor Breakdown</h3>
              <div className="space-y-2.5">
                {factors.map((f) => (
                  <div key={f.name}>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-slate-600">{f.name}</span>
                      <span className="tabular-nums font-semibold text-slate-900">{f.score}/100</span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                      <div className={`h-full rounded-full ${scoreBarColor(f.score)}`} style={{ width: `${f.score}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            </section>

            <section className="rounded-xl border border-slate-200 p-4">
              <h3 className="text-xs font-semibold text-slate-800 mb-2">Incremental Profit Drivers</h3>
              <div className="h-44">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={rec.profitBridge.filter((b) => b.type !== "base" && b.type !== "total")}
                    layout="vertical"
                    margin={{ top: 4, right: 16, left: 4, bottom: 0 }}
                  >
                    <XAxis type="number" tickFormatter={(v) => fmtCurrency(v, true)} tick={{ fontSize: 10 }} />
                    <YAxis type="category" dataKey="label" width={92} tick={{ fontSize: 10 }} />
                    <ReferenceLine x={0} stroke="#94a3b8" />
                    <Tooltip formatter={(val: number) => fmtSignedCurrency(val)} />
                    <Bar dataKey="value" radius={[3, 3, 3, 3]}>
                      {rec.profitBridge
                        .filter((b) => b.type !== "base" && b.type !== "total")
                        .map((entry, idx) => (
                          <Cell key={idx} fill={entry.value >= 0 ? "#059669" : "#E11D48"} />
                        ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>
          </div>

          {/* Operational Risks & Mitigations */}
          <section>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2.5 flex items-center gap-1.5">
              <ShieldAlert className="h-3.5 w-3.5" /> Operational Risks & Mitigations
            </h3>
            <div className="space-y-2.5">
              {rec.risks.map((r, i) => (
                <div
                  key={i}
                  className={`rounded-xl border p-3.5 ${
                    r.severity === "high"
                      ? "bg-rose-50/70 border-rose-200"
                      : r.severity === "medium"
                        ? "bg-amber-50/70 border-amber-200"
                        : "bg-emerald-50/60 border-emerald-200"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="text-xs font-semibold text-slate-900 flex items-center gap-1.5">
                      {r.severity === "high" ? (
                        <ShieldAlert className="h-3.5 w-3.5 text-rose-600" />
                      ) : r.severity === "medium" ? (
                        <AlertTriangle className="h-3.5 w-3.5 text-amber-600" />
                      ) : (
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                      )}
                      {r.title}
                    </span>
                    <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded bg-white/80 text-slate-600 border border-slate-200/80">
                      {r.team}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">{r.detail}</p>
                  <p className="text-[11px] text-slate-800 mt-1.5 font-medium">
                    Mitigation: <span className="font-normal text-slate-700">{r.mitigation}</span>
                  </p>
                </div>
              ))}
            </div>
          </section>

          {/* Inventory & Affinity Context */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <section className="rounded-xl border border-slate-200 p-4">
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-xs font-semibold text-slate-800 flex items-center gap-1.5">
                  <Package className="h-3.5 w-3.5 text-slate-500" /> Inventory Snapshot
                </h3>
                <span className={`text-[10px] px-2 py-0.5 rounded-full border font-semibold ${sh.bg}`}>
                  {sh.label}
                </span>
              </div>
              <dl className="grid grid-cols-2 gap-y-2 gap-x-3 text-xs">
                <div><dt className="text-slate-500">Usable Stock</dt><dd className="tabular-nums font-semibold">{rec.inventoryContext.usableUnits} units</dd></div>
                <div><dt className="text-slate-500">In Transit</dt><dd className="tabular-nums font-semibold">{rec.inventoryContext.inTransitUnits} units</dd></div>
                <div><dt className="text-slate-500">Days of Supply</dt><dd className="tabular-nums font-semibold">{rec.inventoryContext.daysOfSupply}d → {rec.metrics.endingDaysOfSupply}d</dd></div>
                <div><dt className="text-slate-500">Lead Time</dt><dd className="tabular-nums font-semibold">{rec.inventoryContext.effectiveLeadTime} days</dd></div>
                <div><dt className="text-slate-500">Excess Cleared</dt><dd className="tabular-nums font-semibold text-teal-700">{rec.metrics.excessUnitsCleared} units</dd></div>
                <div><dt className="text-slate-500">Store Readiness</dt><dd className="tabular-nums font-semibold">{rec.inventoryContext.storeReadinessPct}%</dd></div>
              </dl>
            </section>

            <section className="rounded-xl border border-slate-200 p-4">
              <h3 className="text-xs font-semibold text-slate-800 flex items-center gap-1.5 mb-2">
                <Link2 className="h-3.5 w-3.5 text-slate-500" /> Co-Purchase Affinity
              </h3>
              {rec.affinityContext ? (
                <div className="space-y-2 text-xs">
                  <div className="font-medium text-slate-800">
                    {rec.affinityContext.anchorName} + {rec.affinityContext.companionName}
                  </div>
                  <div className="grid grid-cols-3 gap-2 pt-1">
                    <div className="rounded-lg bg-slate-50 p-2 text-center border border-slate-100">
                      <div className="tabular-nums font-bold text-teal-700">{rec.affinityContext.lift}×</div>
                      <div className="text-[10px] text-slate-500">Lift</div>
                    </div>
                    <div className="rounded-lg bg-slate-50 p-2 text-center border border-slate-100">
                      <div className="tabular-nums font-bold text-slate-800">{rec.affinityContext.confidencePct}%</div>
                      <div className="text-[10px] text-slate-500">Confidence</div>
                    </div>
                    <div className="rounded-lg bg-slate-50 p-2 text-center border border-slate-100">
                      <div className="tabular-nums font-bold text-slate-800">{rec.affinityContext.blendedMarginPct}%</div>
                      <div className="text-[10px] text-slate-500">Margin</div>
                    </div>
                  </div>
                  <p className="text-[11px] text-slate-500">
                    Observed in {rec.affinityContext.coPurchases} multi-item baskets.
                  </p>
                </div>
              ) : (
                <p className="text-xs text-slate-500">No strong basket affinity rule above 1.35× lift for this SKU.</p>
              )}
            </section>
          </div>

          {/* Historical Comparables */}
          <section>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2.5 flex items-center gap-1.5">
              <History className="h-3.5 w-3.5" /> Historical Campaign Evidence
            </h3>
            <div className="space-y-2">
              {rec.historicalComparables.map((h) => (
                <div key={h.id} className="rounded-xl border border-slate-200 p-3 bg-white">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[10px] text-slate-400">{h.id}</span>
                      <span className="text-xs font-semibold text-slate-900">{h.name}</span>
                    </div>
                    <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${
                      h.outcome === "Strong"
                        ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                        : h.outcome === "Poor"
                          ? "bg-rose-50 text-rose-700 border-rose-200"
                          : "bg-slate-100 text-slate-600 border-slate-200"
                    }`}>
                      {h.outcome} · ROI {h.roi}×
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-3 text-[11px] text-slate-500 mb-1">
                    <span>{h.season}</span>
                    <span>{h.regionName}</span>
                    <span>{h.discountPct}% off · Lift +{h.liftPct}%</span>
                    <span className={h.incrementalProfit >= 0 ? "text-emerald-700 font-medium" : "text-rose-700 font-medium"}>
                      Profit {fmtSignedCurrency(h.incrementalProfit, true)}
                    </span>
                    {h.stockoutFlag && <span className="text-rose-600 font-medium">Stocked out ({h.stockoutDays}d)</span>}
                  </div>
                  <p className="text-[11px] text-slate-600 italic">“{h.lesson}”</p>
                </div>
              ))}
            </div>
          </section>
        </div>

        {/* Sticky Footer */}
        <div className="border-t border-slate-200 bg-white px-6 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <button
            onClick={() => onSimulate(rec)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            Tune in What-If Simulator
          </button>
          <button
            onClick={() => onQueueApproval(rec)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800 transition-colors shadow-sm"
          >
            <Send className="h-3.5 w-3.5" />
            {rec.status === "blocked" ? "Submit with Risk Review" : "Send to Approval Workflow"}
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </aside>
    </div>
  );
}
