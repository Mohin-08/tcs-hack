import React, { useEffect, useState } from "react";
import { Link2, SlidersHorizontal, Database, Layers, ArrowRightLeft, RotateCcw, CheckCircle2 } from "lucide-react";
import {
  ResponsiveContainer,
  ScatterChart,
  Scatter,
  XAxis,
  YAxis,
  ZAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
  Cell,
} from "recharts";
import { api } from "../api";
import type { AppliedTransfer, BootstrapData, RebalanceSuggestion, SimParams, TeamRole } from "../types";
import { fmtCurrency, fmtSignedCurrency, stockHealthMeta } from "../utils";
import { LoadingState, SectionHeader } from "../components/ui";

interface Props {
  bootstrap: BootstrapData;
  activeRole: TeamRole;
  onSimulateCustom: (params: Partial<SimParams>) => void;
  onInventoryRebalanced?: (msg: string) => void;
}

export function MerchMatrixView({ bootstrap, activeRole, onSimulateCustom, onInventoryRebalanced }: Props) {
  const [category, setCategory] = useState("ALL");
  const [data, setData] = useState<any>(null);
  const [rebalance, setRebalance] = useState<{
    suggestions: RebalanceSuggestion[];
    appliedTransfers: AppliedTransfer[];
    summary: { suggestionCount: number; totalUnits: number; totalNetBenefit: number; appliedCount: number };
  } | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  async function loadAll(cat: string) {
    const [mat, reb] = await Promise.all([api.catalogMatrix(cat), api.rebalanceSuggestions()]);
    setData(mat);
    setRebalance(reb);
  }

  useEffect(() => {
    loadAll(category).catch(() => {});
  }, [category]);

  async function executeTransfer(s: RebalanceSuggestion) {
    setBusyId(s.id);
    try {
      await api.applyRebalance({
        sku: s.sku,
        fromRegionId: s.fromRegionId,
        toRegionId: s.toRegionId,
        units: s.units,
        netBenefit: s.netBenefit,
        role: activeRole,
      });
      await loadAll(category);
      onInventoryRebalanced?.(
        `Transferred ${s.units}u ${s.productName} (${s.fromRegionName} → ${s.toRegionName})`
      );
    } finally {
      setBusyId(null);
    }
  }

  async function revertTransfers() {
    setBusyId("RESET");
    try {
      await api.resetRebalance(activeRole);
      await loadAll(category);
      onInventoryRebalanced?.("Reverted stock transfers to preprocessed baseline");
    } finally {
      setBusyId(null);
    }
  }

  if (!data) return <LoadingState message="Loading product catalog, stock heatmap & affinity pairs…" />;

  const { regions, rows, quadrantPoints, affinityRules } = data;

  return (
    <div className="space-y-6 animate-fade-up">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight">Inventory, Catalog & Affinity Matrix</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Spot stockout vs. overstock imbalances across regions and turn high-lift co-purchase pairs into margin-safe bundles.
          </p>
        </div>
        <div className="inline-flex flex-wrap gap-1 rounded-xl border border-slate-200 bg-white p-1">
          {["ALL", ...bootstrap.categories].map((c) => (
            <button
              key={c}
              onClick={() => setCategory(c)}
              className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
                category === c ? "bg-teal-700 text-white" : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              {c === "ALL" ? "All Categories" : c.split(" & ")[0]}
            </button>
          ))}
        </div>
      </div>

      {/* AI Inter-Regional Stock Rebalance Optimizer */}
      {rebalance && (rebalance.suggestions.length > 0 || rebalance.appliedTransfers.length > 0) && (
        <section className="card-surface p-5 border-teal-200 bg-gradient-to-br from-teal-50/40 via-white to-white">
          <SectionHeader
            title="AI Inter-Regional Stock Rebalance Optimizer"
            subtitle="Eliminates simultaneous stockouts & overstock by transferring surplus units from warm/slow hubs to constrained peak regions."
            right={
              <div className="flex items-center gap-2">
                {rebalance.summary.suggestionCount > 0 && (
                  <span className="rounded-full bg-teal-50 border border-teal-200 px-2.5 py-1 text-[11px] font-bold text-teal-800 tabular-nums">
                    +{fmtCurrency(rebalance.summary.totalNetBenefit, true)} net benefit available
                  </span>
                )}
                {rebalance.appliedTransfers.length > 0 && (
                  <button
                    disabled={busyId === "RESET"}
                    onClick={revertTransfers}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <RotateCcw className="h-3 w-3" /> Revert ({rebalance.appliedTransfers.length})
                  </button>
                )}
              </div>
            }
          />
          {rebalance.suggestions.length > 0 && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
              {rebalance.suggestions.slice(0, 6).map((s) => (
                <div
                  key={s.id}
                  className="rounded-xl border border-slate-200 bg-white p-3.5 flex flex-col justify-between gap-2.5 hover:border-teal-300 transition-colors"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-teal-700 bg-teal-50 border border-teal-200 px-2 py-0.5 rounded-full">
                        <ArrowRightLeft className="h-3 w-3" /> Move {s.units}u
                      </span>
                      <span className="tabular-nums text-xs font-bold text-emerald-700">
                        {fmtSignedCurrency(s.netBenefit, true)} · {s.roi}× ROI
                      </span>
                    </div>
                    <div className="text-xs font-bold text-slate-900">
                      {s.productName} <span className="font-mono text-[10px] text-slate-400 font-normal">({s.sku})</span>
                    </div>
                    <div className="text-[11px] text-slate-600 mt-1 tabular-nums">
                      <strong>{s.fromRegionName}</strong> ({s.fromDosBefore}d → {s.fromDosAfter}d) →{" "}
                      <strong className="text-teal-800">{s.toRegionName}</strong> ({s.toDosBefore}d →{" "}
                      <strong className="text-emerald-700">{s.toDosAfter}d</strong>) · Freight {fmtCurrency(s.transferCost)}
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
                    <span className="text-[10px] text-slate-500">
                      {s.imputedWarning ? "⚠ Touches imputed row — verify before dispatch" : `Protects ${fmtCurrency(s.marginProtected, true)} margin`}
                    </span>
                    <button
                      disabled={busyId === s.id}
                      onClick={() => executeTransfer(s)}
                      className="inline-flex items-center gap-1 rounded-lg bg-teal-700 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-teal-800 disabled:opacity-50 shrink-0"
                    >
                      <ArrowRightLeft className="h-3 w-3" />
                      {busyId === s.id ? "Applying…" : "Execute Transfer"}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
          {rebalance.appliedTransfers.length > 0 && (
            <div className="mt-3 pt-3 border-t border-slate-200/70 flex flex-wrap gap-2">
              {rebalance.appliedTransfers.slice(0, 4).map((t) => (
                <span key={t.id} className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-1 text-[10px] font-semibold text-emerald-800">
                  <CheckCircle2 className="h-3 w-3" /> {t.id}: {t.units}u {t.sku} ({t.fromRegionId} → {t.toRegionId})
                </span>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Quadrant Scatter */}
      <section className="card-surface p-5">
        <SectionHeader
          title="Stockout vs. Overstock Positioning Quadrant (All SKU × Region Cells)"
          subtitle="Days of Supply vs. Daily Velocity — bubble size shows gross margin %. Click a dot to launch in the Simulator."
          right={
            <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500">
              <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full bg-rose-600" /> Critical Low</span>
              <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full bg-amber-500" /> Low Watch</span>
              <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full bg-emerald-500" /> Healthy</span>
              <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full bg-teal-600" /> Overstock</span>
              <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full bg-blue-600" /> Severe Excess</span>
            </div>
          }
        />
        <div className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            <ScatterChart margin={{ top: 10, right: 20, bottom: 16, left: 6 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
              <XAxis
                type="number"
                dataKey="daysOfSupply"
                name="Days of Supply"
                unit="d"
                tick={{ fontSize: 11, fill: "#64748B" }}
                label={{ value: "Days of Supply (← Protect Margin | Clear / Bundle Excess →)", position: "insideBottom", offset: -8, fontSize: 11, fill: "#64748B" }}
              />
              <YAxis
                type="number"
                dataKey="dailyVelocity"
                name="Daily Velocity"
                unit=" u/d"
                tick={{ fontSize: 11, fill: "#64748B" }}
              />
              <ZAxis type="number" dataKey="grossMarginPct" range={[45, 220]} name="Gross Margin %" />
              <ReferenceLine x={14} stroke="#DC2626" strokeDasharray="4 4" label={{ value: "Stockout zone", position: "top", fontSize: 10, fill: "#DC2626" }} />
              <ReferenceLine x={42} stroke="#0D9488" strokeDasharray="4 4" label={{ value: "Overstock zone", position: "top", fontSize: 10, fill: "#0F766E" }} />
              <Tooltip
                content={({ active, payload }) => {
                  if (!active || !payload?.length) return null;
                  const p = payload[0].payload;
                  const sh = stockHealthMeta(p.stockHealth);
                  return (
                    <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-lg text-xs">
                      <div className="font-bold text-slate-900">{p.productName} ({p.sku})</div>
                      <div className="text-[11px] text-slate-500 mb-1.5">{p.regionName} · {p.category}</div>
                      <div className="grid grid-cols-2 gap-x-4 gap-y-0.5 tabular-nums">
                        <span className="text-slate-500">Days of Supply:</span><span className="font-semibold text-right">{p.daysOfSupply}d</span>
                        <span className="text-slate-500">Usable Stock:</span><span className="font-semibold text-right">{p.usableUnits} u</span>
                        <span className="text-slate-500">Velocity:</span><span className="font-semibold text-right">{p.dailyVelocity} u/d</span>
                        <span className="text-slate-500">Gross Margin:</span><span className="font-semibold text-right">{p.grossMarginPct}%</span>
                        <span className="text-slate-500">Health:</span><span className="font-semibold text-right">{sh.label}</span>
                      </div>
                      {p.imputed && (
                        <div className="mt-1.5 text-[10px] font-medium text-amber-700">⚠ Imputed during preprocessing</div>
                      )}
                    </div>
                  );
                }}
              />
              <Scatter
                data={category === "ALL" ? quadrantPoints : quadrantPoints.filter((q: any) => q.category === category)}
                onClick={(pt: any) => {
                  if (pt?.sku && pt?.regionId) {
                    onSimulateCustom({
                      sku: pt.sku,
                      regionId: pt.regionId,
                      promoType: pt.daysOfSupply < 15 ? "No Promo / Hold Price" : pt.daysOfSupply > 45 ? "Flash Clearance" : "Bundle",
                      discountPct: pt.daysOfSupply < 15 ? 0 : pt.daysOfSupply > 45 ? 24 : 12,
                    });
                  }
                }}
                className="cursor-pointer"
              >
                {(category === "ALL" ? quadrantPoints : quadrantPoints.filter((q: any) => q.category === category)).map((pt: any, i: number) => (
                  <Cell
                    key={i}
                    fill={
                      pt.stockHealth === "critical_low"
                        ? "#DC2626"
                        : pt.stockHealth === "low_watch"
                          ? "#F59E0B"
                          : pt.stockHealth === "severe_excess"
                            ? "#2563EB"
                            : pt.stockHealth === "overstock"
                              ? "#0D9488"
                              : "#10B981"
                    }
                    fillOpacity={0.78}
                    stroke={pt.imputed ? "#1E293B" : "#FFFFFF"}
                    strokeWidth={pt.imputed ? 2 : 1}
                  />
                ))}
              </Scatter>
            </ScatterChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* Catalog × Region Inventory Heatmap */}
      <section className="card-surface p-5">
        <SectionHeader
          title="Product Catalog × Region Days-of-Supply Heatmap"
          subtitle="Click any cell to simulate a tailored regional offer. Amber corner badge indicates an imputed inventory value."
          right={
            <span className="inline-flex items-center gap-1.5 text-[11px] text-amber-800 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-full">
              <Database className="h-3 w-3" /> Dashed/dot = Imputed stock
            </span>
          }
        />
        <div className="overflow-x-auto">
          <table className="w-full text-xs border-separate border-spacing-y-1.5">
            <thead>
              <tr className="text-[11px] text-slate-500 text-left">
                <th className="py-1.5 pr-3 font-medium">Product (Grouped Category)</th>
                <th className="py-1.5 px-2 font-medium text-right">MSRP</th>
                <th className="py-1.5 px-2 font-medium text-right">GM / Flr</th>
                <th className="py-1.5 px-2 font-medium text-center">Strategy</th>
                {regions.map((r: any) => (
                  <th key={r.id} className="py-1.5 px-1.5 font-medium text-center whitespace-nowrap">{r.short}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((p: any) => (
                <tr key={p.sku} className="hover:bg-slate-50/70 transition-colors">
                  <td className="py-2 pr-3 min-w-[210px]">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[10px] font-semibold text-slate-400">{p.sku}</span>
                      <span className="font-semibold text-slate-900">{p.name}</span>
                    </div>
                    <div className="text-[10px] text-slate-500 flex items-center gap-1 mt-0.5">
                      <Layers className="h-2.5 w-2.5" /> {p.category} · <span className="text-slate-400">{p.rawSubCategory}</span>
                    </div>
                  </td>
                  <td className="py-2 px-2 text-right tabular-nums font-medium text-slate-800">{fmtCurrency(p.msrp)}</td>
                  <td className="py-2 px-2 text-right tabular-nums">
                    <div className="font-semibold text-slate-800">{p.grossMarginPct}%</div>
                    <div className="text-[10px] text-slate-400">flr {p.marginFloorPct}%</div>
                  </td>
                  <td className="py-2 px-2 text-center">
                    <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border whitespace-nowrap ${
                      p.quadrant === "Protect Margin"
                        ? "bg-rose-50 text-rose-700 border-rose-200"
                        : p.quadrant === "Clear / Bundle"
                          ? "bg-sky-50 text-sky-700 border-sky-200"
                          : p.quadrant === "Loyalty Star"
                            ? "bg-teal-50 text-teal-700 border-teal-200"
                            : "bg-slate-100 text-slate-600 border-slate-200"
                    }`}>
                      {p.quadrant}
                    </span>
                  </td>
                  {regions.map((r: any) => {
                    const cell = p.byRegion[r.id];
                    if (!cell) return <td key={r.id} className="text-center">—</td>;
                    const sh = stockHealthMeta(cell.stockHealth);
                    return (
                      <td key={r.id} className="px-1">
                        <button
                          onClick={() =>
                            onSimulateCustom({
                              sku: p.sku,
                              regionId: r.id,
                              promoType: cell.daysOfSupply < 14 ? "No Promo / Hold Price" : cell.daysOfSupply > 45 ? "Tiered % Off" : "Bundle",
                              discountPct: cell.daysOfSupply < 14 ? 0 : cell.daysOfSupply > 45 ? 22 : 12,
                            })
                          }
                          title={`${p.name} in ${r.name}: ${cell.usableUnits} usable units, ${cell.daysOfSupply}d DoS${cell.imputed ? ` (Imputed via ${cell.imputationMethod})` : ""}`}
                          style={{ backgroundColor: sh.cellBg, color: sh.cellText }}
                          className={`relative w-full rounded-lg py-1.5 px-1.5 text-center transition-transform hover:scale-105 ${
                            cell.imputed ? "ring-1 ring-amber-500 ring-dashed" : ""
                          }`}
                        >
                          <div className="tabular-nums text-[11px] font-bold leading-none">{cell.daysOfSupply}d</div>
                          <div className="tabular-nums text-[9px] opacity-80 mt-0.5">{cell.usableUnits}u</div>
                          {cell.imputed && (
                            <span className="absolute -top-1 -right-1 h-2.5 w-2.5 rounded-full bg-amber-500 border border-white" />
                          )}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Market-Basket Affinity Network */}
      <section className="card-surface p-5">
        <SectionHeader
          title="Mined Product Affinity & Bundle Opportunities"
          subtitle="Real co-purchase lift, confidence, and blended margin computed from 1,150 multi-item synthetic order baskets."
        />
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
          {affinityRules.slice(0, 9).map((a: any, i: number) => (
            <div key={i} className="rounded-xl border border-slate-200 bg-white p-3.5 hover:border-teal-300 transition-colors flex flex-col justify-between gap-3">
              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-teal-700 bg-teal-50 border border-teal-200 px-2 py-0.5 rounded-full">
                    <Link2 className="h-3 w-3" /> {a.lift}× Lift
                  </span>
                  <span className="tabular-nums text-[11px] font-semibold text-slate-600">
                    {a.blendedMarginPct}% GM
                  </span>
                </div>
                <div className="text-xs font-bold text-slate-900">
                  {a.anchorName} <span className="text-slate-400 font-normal">+</span> {a.companionName}
                </div>
                <div className="text-[11px] text-slate-500 mt-1">
                  {a.coPurchases} co-purchases · {a.confidencePct}% confidence · Bundle MSRP {fmtCurrency(a.bundleMsrp)}
                </div>
              </div>
              <button
                onClick={() =>
                  onSimulateCustom({
                    sku: a.anchorSku,
                    companionSku: a.companionSku,
                    promoType: "Bundle",
                    discountPct: 12,
                    channel: "Omnichannel",
                  })
                }
                className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-slate-900 text-white py-1.5 text-xs font-semibold hover:bg-teal-800 transition-colors"
              >
                <SlidersHorizontal className="h-3 w-3" /> Simulate Bundle Offer
              </button>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
