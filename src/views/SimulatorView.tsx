import React, { useEffect, useState } from "react";
import {
  Sparkles,
  Send,
  ShieldAlert,
  AlertTriangle,
  CheckCircle2,
  Database,
  ArrowRight,
  RotateCcw,
} from "lucide-react";
import {
  ResponsiveContainer,
  ComposedChart,
  Area,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
  BarChart,
  Bar,
  Cell,
} from "recharts";
import { api } from "../api";
import type { BootstrapData, Objective, Recommendation, SimParams } from "../types";
import { fmtCurrency, fmtSignedCurrency } from "../utils";
import { ScoreRing, SectionHeader, StatusBadge } from "../components/ui";

interface Props {
  bootstrap: BootstrapData;
  initialParams: SimParams;
  onCreateCampaign: (sim: Recommendation) => void;
}

export function SimulatorView({ bootstrap, initialParams, onCreateCampaign }: Props) {
  const [params, setParams] = useState<SimParams>(initialParams);
  const [result, setResult] = useState<{
    proposed: Recommendation;
    baseline: Recommendation;
    optimal: Recommendation | null;
  } | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setParams(initialParams);
  }, [initialParams]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setLoading(true);
      api
        .simulate(params)
        .then((res) => setResult(res))
        .catch(() => {})
        .finally(() => setLoading(false));
    }, 110);
    return () => clearTimeout(timer);
  }, [params]);

  function update<K extends keyof SimParams>(key: K, val: SimParams[K]) {
    setParams((prev) => {
      const next = { ...prev, [key]: val };
      if (key === "promoType" && val === "No Promo / Hold Price") {
        next.discountPct = 0;
      } else if (key === "promoType" && val === "Loyalty Points" && prev.discountPct > 14) {
        next.discountPct = 6;
      } else if (key === "promoType" && val === "Bundle" && !prev.companionSku) {
        next.companionSku = "";
      }
      return next;
    });
  }

  function applyOptimal() {
    if (!result?.optimal) return;
    setParams({
      sku: result.optimal.sku,
      companionSku: result.optimal.companionSku || "",
      regionId: result.optimal.regionId,
      segmentId: result.optimal.segmentId,
      promoType: result.optimal.promoType,
      discountPct: result.optimal.discountPct,
      durationDays: result.optimal.durationDays,
      channel: result.optimal.channel,
      marketingSpend: result.optimal.marketingSpend,
      objective: result.optimal.objective,
      safetyStockDays: result.optimal.safetyStockDays,
    });
  }

  const proposed = result?.proposed;
  const baseline = result?.baseline;
  const optimal = result?.optimal;

  return (
    <div className="space-y-5 animate-fade-up">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight">Interactive What-If Simulator</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Stress-test discount depth, duration, channel, and safety buffers against live inventory and margin floors.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setParams(initialParams)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <RotateCcw className="h-3.5 w-3.5" /> Reset
          </button>
          {proposed && (
            <button
              onClick={() => onCreateCampaign(proposed)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-teal-800 shadow-xs"
            >
              <Send className="h-3.5 w-3.5" />
              Save to Approval Workflow
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Controls Sidebar */}
        <section className="card-surface p-5 xl:col-span-4 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
            <h2 className="text-sm font-semibold text-slate-900">Scenario Controls</h2>
            {loading && <span className="text-[11px] text-teal-600 font-medium">Calculating…</span>}
          </div>

          <div className="space-y-3 text-xs">
            <div>
              <label className="block font-medium text-slate-600 mb-1">Primary Product (SKU)</label>
              <select
                value={params.sku}
                onChange={(e) => update("sku", e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-2.5 py-2 bg-white focus:border-teal-500 focus:outline-none"
              >
                {bootstrap.products.map((p) => (
                  <option key={p.sku} value={p.sku}>
                    {p.sku} · {p.name} (${p.msrp}, {p.grossMarginPct}% GM)
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block font-medium text-slate-600 mb-1">Region</label>
                <select
                  value={params.regionId}
                  onChange={(e) => update("regionId", e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-2 bg-white"
                >
                  {bootstrap.regions.map((r) => (
                    <option key={r.id} value={r.id}>{r.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-medium text-slate-600 mb-1">Customer Segment</label>
                <select
                  value={params.segmentId}
                  onChange={(e) => update("segmentId", e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-2 bg-white"
                >
                  {bootstrap.segments.map((s) => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block font-medium text-slate-600 mb-1">Offer Mechanism</label>
                <select
                  value={params.promoType}
                  onChange={(e) => update("promoType", e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-2 bg-white"
                >
                  {bootstrap.promoTypes.map((pt) => (
                    <option key={pt} value={pt}>{pt}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-medium text-slate-600 mb-1">Channel</label>
                <select
                  value={params.channel}
                  onChange={(e) => update("channel", e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-2 bg-white"
                >
                  {bootstrap.channels.map((ch) => (
                    <option key={ch} value={ch}>{ch}</option>
                  ))}
                </select>
              </div>
            </div>

            {params.promoType === "Bundle" && (
              <div>
                <label className="block font-medium text-slate-600 mb-1">Bundle Companion SKU (optional auto)</label>
                <select
                  value={params.companionSku || ""}
                  onChange={(e) => update("companionSku", e.target.value || undefined)}
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-2 bg-white"
                >
                  <option value="">Auto-pick highest affinity companion</option>
                  {bootstrap.products
                    .filter((p) => p.sku !== params.sku)
                    .map((p) => (
                      <option key={p.sku} value={p.sku}>{p.sku} · {p.name}</option>
                    ))}
                </select>
              </div>
            )}

            <div>
              <div className="flex justify-between mb-1">
                <label className="font-medium text-slate-600">
                  {params.promoType === "Loyalty Points" ? "Points Value Equiv. %" : "Discount Depth %"}
                </label>
                <span className="tabular-nums font-bold text-teal-700">{params.discountPct}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={45}
                step={1}
                disabled={params.promoType === "No Promo / Hold Price"}
                value={params.discountPct}
                onChange={(e) => update("discountPct", Number(e.target.value))}
                className="w-full accent-teal-700 disabled:opacity-40"
              />
              <div className="flex justify-between text-[10px] text-slate-400">
                <span>0% (Hold)</span><span>15%</span><span>30%</span><span>45%</span>
              </div>
            </div>

            <div>
              <div className="flex justify-between mb-1">
                <label className="font-medium text-slate-600">Campaign Duration</label>
                <span className="tabular-nums font-bold text-slate-800">{params.durationDays} days</span>
              </div>
              <input
                type="range"
                min={3}
                max={30}
                step={1}
                value={params.durationDays}
                onChange={(e) => update("durationDays", Number(e.target.value))}
                className="w-full accent-teal-700"
              />
            </div>

            <div>
              <div className="flex justify-between mb-1">
                <label className="font-medium text-slate-600">Marketing Spend</label>
                <span className="tabular-nums font-bold text-slate-800">{fmtCurrency(params.marketingSpend)}</span>
              </div>
              <input
                type="range"
                min={0}
                max={20000}
                step={200}
                value={params.marketingSpend}
                onChange={(e) => update("marketingSpend", Number(e.target.value))}
                className="w-full accent-teal-700"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <div className="flex justify-between mb-1">
                  <label className="font-medium text-slate-600">Safety Buffer</label>
                  <span className="tabular-nums font-bold text-slate-800">{params.safetyStockDays}d</span>
                </div>
                <input
                  type="range"
                  min={2}
                  max={16}
                  step={1}
                  value={params.safetyStockDays}
                  onChange={(e) => update("safetyStockDays", Number(e.target.value))}
                  className="w-full accent-teal-700"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-600 mb-1">Optimization Goal</label>
                <select
                  value={params.objective}
                  onChange={(e) => update("objective", e.target.value as Objective)}
                  className="w-full rounded-lg border border-slate-300 px-2 py-1.5 bg-white"
                >
                  <option value="balanced">Balanced</option>
                  <option value="margin">Margin</option>
                  <option value="clearance">Clearance</option>
                  <option value="loyalty">Loyalty</option>
                  <option value="growth">Growth</option>
                </select>
              </div>
            </div>
          </div>

          {/* Live AI Optimal One-Click */}
          {optimal && proposed && optimal.compositeScore >= proposed.compositeScore && (
            <div className="rounded-xl border border-teal-200 bg-teal-50/70 p-3.5 space-y-2">
              <div className="flex items-center justify-between text-xs font-semibold text-teal-900">
                <span className="flex items-center gap-1.5"><Sparkles className="h-3.5 w-3.5 text-teal-600" /> AI-Optimal Config</span>
                <span className="tabular-nums text-teal-700">Score {optimal.compositeScore}</span>
              </div>
              <p className="text-[11px] text-slate-700 leading-relaxed">
                <strong>{optimal.promoType}</strong>{optimal.discountPct > 0 ? ` (${optimal.discountPct}%)` : ""} via{" "}
                <strong>{optimal.channel}</strong> · Profit{" "}
                <strong className={optimal.metrics.incrementalGrossProfit >= 0 ? "text-emerald-700" : "text-rose-700"}>
                  {fmtSignedCurrency(optimal.metrics.incrementalGrossProfit, true)}
                </strong>{" "}
                · Risk <strong>{optimal.metrics.stockoutProb}%</strong>.
              </p>
              {optimal.compositeScore > proposed.compositeScore && (
                <button
                  onClick={applyOptimal}
                  className="w-full inline-flex items-center justify-center gap-1 rounded-lg bg-teal-700 text-white py-1.5 text-xs font-semibold hover:bg-teal-800 transition-colors"
                >
                  Apply AI-Optimal Settings <ArrowRight className="h-3 w-3" />
                </button>
              )}
            </div>
          )}
        </section>

        {/* Live Output Panel */}
        <div className="xl:col-span-8 space-y-5">
          {proposed && baseline && (
            <>
              {/* Outcome Summary Header */}
              <section className="card-surface p-5">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-4">
                    <ScoreRing score={proposed.compositeScore} size={66} stroke={6} />
                    <div>
                      <div className="flex flex-wrap items-center gap-2 mb-1">
                        <StatusBadge status={proposed.status} />
                        {proposed.inventoryContext.imputed && (
                          <span className="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-800 font-medium">
                            <Database className="h-3 w-3" /> Imputed stock warning
                          </span>
                        )}
                      </div>
                      <h2 className="text-base font-bold text-slate-900">{proposed.title}</h2>
                      <p className="text-xs text-slate-500">
                        Usable stock: <strong>{proposed.inventoryContext.usableUnits}u</strong> ({proposed.inventoryContext.daysOfSupply}d DoS) ·
                        Lead time: <strong>{proposed.inventoryContext.effectiveLeadTime}d</strong> ·
                        Ends at <strong>{proposed.metrics.endingDaysOfSupply}d DoS</strong>
                      </p>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-right tabular-nums">
                    <div>
                      <div className="text-[11px] text-slate-400">Net Profit</div>
                      <div className={`text-lg font-bold ${proposed.metrics.incrementalGrossProfit >= 0 ? "text-emerald-700" : "text-rose-700"}`}>
                        {fmtSignedCurrency(proposed.metrics.incrementalGrossProfit, true)}
                      </div>
                      <div className="text-[10px] text-slate-500">ROI {proposed.metrics.roi}×</div>
                    </div>
                    <div>
                      <div className="text-[11px] text-slate-400">Eff. Margin</div>
                      <div className={`text-lg font-bold ${proposed.metrics.effectiveGrossMarginPct >= proposed.metrics.marginFloorPct ? "text-slate-900" : "text-rose-700"}`}>
                        {proposed.metrics.effectiveGrossMarginPct}%
                      </div>
                      <div className="text-[10px] text-slate-500">floor {proposed.metrics.marginFloorPct}%</div>
                    </div>
                    <div>
                      <div className="text-[11px] text-slate-400">Stockout Risk</div>
                      <div className={`text-lg font-bold ${proposed.metrics.stockoutProb < 20 ? "text-emerald-700" : proposed.metrics.stockoutProb < 42 ? "text-amber-700" : "text-rose-700"}`}>
                        {proposed.metrics.stockoutProb}%
                      </div>
                      <div className="text-[10px] text-slate-500">
                        {proposed.metrics.stockoutDay ? `Out Day ${proposed.metrics.stockoutDay}` : "No stockout"}
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] text-slate-400">Volume Lift</div>
                      <div className="text-lg font-bold text-teal-700">+{proposed.metrics.effectiveLiftPct}%</div>
                      <div className="text-[10px] text-slate-500">{proposed.metrics.projectedUnits} units</div>
                    </div>
                  </div>
                </div>

                {/* Comparison Table: Baseline vs Proposed vs AI-Optimal */}
                <div className="mt-4 pt-4 border-t border-slate-100 overflow-x-auto">
                  <table className="w-full text-xs tabular-nums">
                    <thead>
                      <tr className="text-[11px] text-slate-400 text-left border-b border-slate-100">
                        <th className="py-1.5 font-medium">Scenario</th>
                        <th className="py-1.5 font-medium text-right">Revenue</th>
                        <th className="py-1.5 font-medium text-right">Incr. Profit</th>
                        <th className="py-1.5 font-medium text-right">Gross Margin</th>
                        <th className="py-1.5 font-medium text-right">Stockout Risk</th>
                        <th className="py-1.5 font-medium text-right">Excess Cleared</th>
                        <th className="py-1.5 font-medium text-right">Score</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      <tr className="text-slate-600">
                        <td className="py-2 font-medium">Baseline (Hold Price)</td>
                        <td className="py-2 text-right">{fmtCurrency(baseline.metrics.projectedRevenue)}</td>
                        <td className="py-2 text-right">{fmtSignedCurrency(baseline.metrics.incrementalGrossProfit)}</td>
                        <td className="py-2 text-right">{baseline.metrics.effectiveGrossMarginPct}%</td>
                        <td className="py-2 text-right">{baseline.metrics.stockoutProb}%</td>
                        <td className="py-2 text-right">{baseline.metrics.excessUnitsCleared} u</td>
                        <td className="py-2 text-right font-semibold">{baseline.compositeScore}</td>
                      </tr>
                      <tr className="bg-slate-50 font-semibold text-slate-900">
                        <td className="py-2">Proposed ({proposed.promoType}{proposed.discountPct > 0 ? ` ${proposed.discountPct}%` : ""})</td>
                        <td className="py-2 text-right">{fmtCurrency(proposed.metrics.projectedRevenue)}</td>
                        <td className={`py-2 text-right ${proposed.metrics.incrementalGrossProfit >= 0 ? "text-emerald-700" : "text-rose-700"}`}>
                          {fmtSignedCurrency(proposed.metrics.incrementalGrossProfit)}
                        </td>
                        <td className="py-2 text-right">{proposed.metrics.effectiveGrossMarginPct}%</td>
                        <td className={`py-2 text-right ${proposed.metrics.stockoutProb >= 42 ? "text-rose-700" : ""}`}>
                          {proposed.metrics.stockoutProb}%
                        </td>
                        <td className="py-2 text-right">{proposed.metrics.excessUnitsCleared} u</td>
                        <td className="py-2 text-right">{proposed.compositeScore}</td>
                      </tr>
                      {optimal && (
                        <tr className="text-teal-900 bg-teal-50/40 font-semibold">
                          <td className="py-2">AI-Optimal ({optimal.promoType}{optimal.discountPct > 0 ? ` ${optimal.discountPct}%` : ""})</td>
                          <td className="py-2 text-right">{fmtCurrency(optimal.metrics.projectedRevenue)}</td>
                          <td className="py-2 text-right text-emerald-700">{fmtSignedCurrency(optimal.metrics.incrementalGrossProfit)}</td>
                          <td className="py-2 text-right">{optimal.metrics.effectiveGrossMarginPct}%</td>
                          <td className="py-2 text-right">{optimal.metrics.stockoutProb}%</td>
                          <td className="py-2 text-right">{optimal.metrics.excessUnitsCleared} u</td>
                          <td className="py-2 text-right text-teal-700">{optimal.compositeScore}</td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </section>

              {/* Charts Row */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                <section className="card-surface p-5">
                  <SectionHeader
                    title="Day-by-Day Stock Burn vs. Safety Buffer"
                    subtitle={
                      proposed.metrics.stockoutDay
                        ? `Stockout hit on Day ${proposed.metrics.stockoutDay} — ${proposed.metrics.lostUnits} units unfulfilled!`
                        : `Inventory stays above zero across the ${proposed.durationDays}-day window.`
                    }
                  />
                  <div className="h-60">
                    <ResponsiveContainer width="100%" height="100%">
                      <ComposedChart data={proposed.dailyCurve} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                        <XAxis dataKey="day" tick={{ fontSize: 10, fill: "#64748B" }} />
                        <YAxis tick={{ fontSize: 10, fill: "#64748B" }} />
                        <Tooltip />
                        <Area
                          type="monotone"
                          dataKey="availableStock"
                          name="Remaining Stock"
                          fill="#CCFBF1"
                          stroke="#0D9488"
                          strokeWidth={2}
                        />
                        <Line
                          type="monotone"
                          dataKey="demandCumulative"
                          name="Cum. Demand"
                          stroke="#2563EB"
                          strokeWidth={2}
                          dot={false}
                        />
                        <Line
                          type="monotone"
                          dataKey="safetyLine"
                          name="Safety Buffer"
                          stroke="#D97706"
                          strokeWidth={1.5}
                          strokeDasharray="4 4"
                          dot={false}
                        />
                        {proposed.metrics.stockoutDay && (
                          <ReferenceLine
                            x={`D${proposed.metrics.stockoutDay}`}
                            stroke="#DC2626"
                            strokeWidth={2}
                            label={{ value: "Stockout", position: "top", fontSize: 10, fill: "#DC2626" }}
                          />
                        )}
                      </ComposedChart>
                    </ResponsiveContainer>
                  </div>
                </section>

                <section className="card-surface p-5">
                  <SectionHeader
                    title="Commercial P&L Profit Bridge"
                    subtitle="Connects volume lift, discount erosion, cannibalization & carrying-cost savings."
                  />
                  <div className="h-60">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={proposed.profitBridge}
                        margin={{ top: 8, right: 12, left: 0, bottom: 16 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" vertical={false} />
                        <XAxis dataKey="label" tick={{ fontSize: 9.5, fill: "#475569" }} interval={0} angle={-15} textAnchor="end" />
                        <YAxis tickFormatter={(v) => fmtCurrency(v, true)} tick={{ fontSize: 10, fill: "#64748B" }} />
                        <ReferenceLine y={0} stroke="#94A3B8" />
                        <Tooltip formatter={(v: number) => fmtSignedCurrency(v)} />
                        <Bar dataKey="value" radius={[4, 4, 0, 0]}>
                          {proposed.profitBridge.map((entry, idx) => (
                            <Cell
                              key={idx}
                              fill={
                                entry.type === "base"
                                  ? "#64748B"
                                  : entry.type === "total"
                                    ? "#0F766E"
                                    : entry.value >= 0
                                      ? "#059669"
                                      : "#E11D48"
                              }
                            />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </section>
              </div>

              {/* Risk Triggers */}
              <section className="card-surface p-5">
                <SectionHeader
                  title="Triggered Operational & Commercial Guardrails"
                  subtitle="Updates dynamically as you move discount depth, duration, or safety buffer sliders."
                />
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {proposed.risks.map((r, i) => (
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
                        <span className="text-[10px] font-semibold uppercase px-1.5 py-0.5 rounded bg-white/80 text-slate-600">
                          {r.team}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-600">{r.detail}</p>
                      <p className="text-[11px] text-slate-800 mt-1 font-medium">
                        → {r.mitigation}
                      </p>
                    </div>
                  ))}
                </div>
              </section>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
