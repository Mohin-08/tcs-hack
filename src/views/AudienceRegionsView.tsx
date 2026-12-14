import React, { useEffect, useState } from "react";
import { Users, MapPin, History, TrendingUp, AlertTriangle, CloudSnow, Globe } from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Cell,
  ReferenceLine,
} from "recharts";
import { api } from "../api";
import type { Region, Segment, HistoricalComp, ViewId } from "../types";
import { fmtCurrency, fmtSignedCurrency } from "../utils";
import { LoadingState, SectionHeader } from "../components/ui";

interface Props {
  onNavigate: (view: ViewId, extra?: { regionId?: string }) => void;
}

export function AudienceRegionsView({ onNavigate }: Props) {
  const [tab, setTab] = useState<"segments" | "regions" | "history">("segments");
  const [segments, setSegments] = useState<Segment[]>([]);
  const [regions, setRegions] = useState<Region[]>([]);
  const [history, setHistory] = useState<{ summary: any; campaigns: HistoricalComp[] } | null>(null);
  const [outcomeFilter, setOutcomeFilter] = useState("ALL");

  useEffect(() => {
    Promise.all([api.segments(), api.regions(), api.history()]).then(([s, r, h]) => {
      setSegments(s.segments);
      setRegions(r.regions);
      setHistory(h);
    });
  }, []);

  if (!segments.length || !regions.length || !history) {
    return <LoadingState message="Loading customer segments, regional demand & campaign history…" />;
  }

  const filteredHistory =
    outcomeFilter === "ALL"
      ? history.campaigns
      : history.campaigns.filter((c) => c.outcome === outcomeFilter);

  return (
    <div className="space-y-5 animate-fade-up">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight">Segments, Regional Signals & History</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Behavioral cohorts derived from anonymized RFM transactions, local demand shifts, and 18 historical promotion outcomes.
          </p>
        </div>
        <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 gap-1">
          {[
            { id: "segments", label: "Customer Segments", icon: Users },
            { id: "regions", label: "Regional Signals", icon: MapPin },
            { id: "history", label: "Campaign History", icon: History },
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                onClick={() => setTab(t.id as any)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                  tab === t.id ? "bg-teal-700 text-white" : "text-slate-600 hover:bg-slate-100"
                }`}
              >
                <Icon className="h-3.5 w-3.5" /> {t.label}
              </button>
            );
          })}
        </div>
      </div>

      {tab === "segments" && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {segments.map((s) => (
              <div key={s.id} className="card-surface p-5 flex flex-col justify-between gap-4">
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <span className="h-3 w-3 rounded-full" style={{ backgroundColor: s.color }} />
                      <h3 className="text-sm font-bold text-slate-900">{s.name}</h3>
                    </div>
                    <span className="font-mono text-[10px] text-slate-400">{s.id}</span>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed mb-3">{s.description}</p>
                  <div className="grid grid-cols-3 gap-2 text-center bg-slate-50 rounded-xl p-2.5 border border-slate-100 tabular-nums">
                    <div>
                      <div className="text-xs font-bold text-slate-900">{s.estimatedMembers.toLocaleString()}</div>
                      <div className="text-[10px] text-slate-500">Est. Members</div>
                    </div>
                    <div>
                      <div className="text-xs font-bold text-slate-900">{fmtCurrency(s.estLtv)}</div>
                      <div className="text-[10px] text-slate-500">Est. LTV</div>
                    </div>
                    <div>
                      <div className="text-xs font-bold text-slate-900">{s.priceElasticity}</div>
                      <div className="text-[10px] text-slate-500">Elasticity</div>
                    </div>
                  </div>
                </div>
                <div className="space-y-2 text-xs">
                  <div className="flex justify-between">
                    <span className="text-slate-500">RFM Avg (R / F / M)</span>
                    <span className="tabular-nums font-semibold text-slate-800">
                      {s.avgRecencyDays}d / {s.avgFrequency90d}× / {fmtCurrency(s.avgMonetary90d)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Discount Sensitivity</span>
                    <span className="tabular-nums font-semibold text-slate-800">{Math.round(s.discountSensitivity * 100)}%</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Churn Risk</span>
                    <span className={`tabular-nums font-semibold ${s.churnRiskPct > 55 ? "text-rose-600" : s.churnRiskPct > 30 ? "text-amber-600" : "text-emerald-600"}`}>
                      {s.churnRiskPct}%
                    </span>
                  </div>
                  <div className="pt-2 border-t border-slate-100 flex flex-wrap gap-1.5">
                    {s.preferredOffers.map((o) => (
                      <span key={o} className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-teal-50 text-teal-800 border border-teal-100">
                        {o}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            ))}
          </div>

          <section className="card-surface p-5">
            <SectionHeader
              title="Segment Discount Sensitivity vs. Estimated LTV"
              subtitle="Why Loyalty Advocates should get points multipliers while Value Seekers drive overstock clearance."
            />
            <div className="h-60">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={segments} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" vertical={false} />
                  <XAxis dataKey="short" tick={{ fontSize: 11, fill: "#475569" }} />
                  <YAxis tickFormatter={(v) => fmtCurrency(v)} tick={{ fontSize: 11, fill: "#64748B" }} />
                  <Tooltip formatter={(val: number) => [fmtCurrency(val), "Estimated LTV"]} />
                  <Bar dataKey="estLtv" radius={[6, 6, 0, 0]}>
                    {segments.map((s) => (
                      <Cell key={s.id} fill={s.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>
        </div>
      )}

      {tab === "regions" && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {regions.map((r) => (
            <div key={r.id} className="card-surface p-5 flex flex-col justify-between gap-3">
              <div>
                <div className="flex items-start justify-between gap-2 mb-2">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">{r.name}</h3>
                    <div className="text-[11px] text-slate-500">{r.zone} · {r.stores} stores · {r.climate}</div>
                  </div>
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold tabular-nums text-slate-800">
                    {r.demandIndex}× Demand
                  </span>
                </div>
                <div className="rounded-lg bg-slate-50 border border-slate-200/80 px-3 py-2 text-[11px] text-slate-700 flex items-center gap-2 mb-3">
                  <CloudSnow className="h-3.5 w-3.5 text-teal-600 shrink-0" />
                  <span>{r.weatherSignal}</span>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed mb-3">{r.localNote}</p>

                <div className="grid grid-cols-2 gap-2 text-xs tabular-nums mb-3">
                  <div className="rounded-lg bg-slate-50 p-2 border border-slate-100">
                    <div className="text-[10px] text-slate-500">Web Sessions (4w)</div>
                    <div className="font-bold text-slate-900 flex items-center gap-1">
                      <Globe className="h-3 w-3 text-blue-500" /> {(r.sessions4w || 0).toLocaleString()}
                    </div>
                  </div>
                  <div className="rounded-lg bg-slate-50 p-2 border border-slate-100">
                    <div className="text-[10px] text-slate-500">Cart Abandon / Conv</div>
                    <div className="font-bold text-slate-900">{r.avgAbandonRatePct}% / {r.avgConvRatePct}%</div>
                  </div>
                  <div className="rounded-lg bg-slate-50 p-2 border border-slate-100">
                    <div className="text-[10px] text-slate-500">Staffing Capacity</div>
                    <div className={`font-bold ${r.staffingCapacity < 0.78 ? "text-amber-700" : "text-emerald-700"}`}>
                      {Math.round(r.staffingCapacity * 100)}%
                    </div>
                  </div>
                  <div className="rounded-lg bg-slate-50 p-2 border border-slate-100">
                    <div className="text-[10px] text-slate-500">DC Fill Rate</div>
                    <div className={`font-bold ${r.dcFillRate < 0.85 ? "text-rose-700" : "text-emerald-700"}`}>
                      {Math.round(r.dcFillRate * 100)}%
                    </div>
                  </div>
                </div>

                {/* Category Skew Bars */}
                <div className="space-y-1.5">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Category Demand Skew</div>
                  {Object.entries(r.categorySkew).map(([cat, skew]) => (
                    <div key={cat} className="flex items-center gap-2 text-[11px]">
                      <span className="w-24 truncate text-slate-600">{cat.split(" & ")[0]}</span>
                      <div className="flex-1 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full ${skew >= 1.15 ? "bg-teal-600" : skew < 0.9 ? "bg-amber-500" : "bg-slate-400"}`}
                          style={{ width: `${Math.min(100, (skew / 1.45) * 100)}%` }}
                        />
                      </div>
                      <span className="w-8 text-right tabular-nums font-semibold text-slate-700">{skew}×</span>
                    </div>
                  ))}
                </div>
              </div>

              <button
                onClick={() => onNavigate("recommendations", { regionId: r.id })}
                className="w-full rounded-lg border border-teal-200 bg-teal-50 py-1.5 text-xs font-semibold text-teal-800 hover:bg-teal-100 transition-colors"
              >
                View {r.name} Recommendations ({r.excessCount} excess · {r.criticalCount} low)
              </button>
            </div>
          ))}
        </div>
      )}

      {tab === "history" && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="card-surface p-4">
              <div className="text-xs text-slate-500">Historical Campaigns</div>
              <div className="tabular-nums text-2xl font-bold text-slate-900 mt-1">{history.summary.totalCampaigns}</div>
            </div>
            <div className="card-surface p-4">
              <div className="text-xs text-slate-500">Total Revenue</div>
              <div className="tabular-nums text-2xl font-bold text-slate-900 mt-1">{fmtCurrency(history.summary.totalRevenue, true)}</div>
            </div>
            <div className="card-surface p-4">
              <div className="text-xs text-slate-500">Incremental Profit</div>
              <div className="tabular-nums text-2xl font-bold text-emerald-700 mt-1">{fmtSignedCurrency(history.summary.totalIncrementalProfit, true)}</div>
            </div>
            <div className="card-surface p-4">
              <div className="text-xs text-slate-500">Past Stockout Failures</div>
              <div className="tabular-nums text-2xl font-bold text-rose-700 mt-1 flex items-center gap-2">
                {history.summary.stockoutCount}
                <span className="text-xs font-medium text-slate-500">({history.summary.winRatePct}% strong win rate)</span>
              </div>
            </div>
          </div>

          <section className="card-surface p-5">
            <SectionHeader
              title="Incremental Profit Across Past Campaigns"
              subtitle="Highlights why deep discounts on scarce items drove past losses (red bars)."
              right={
                <div className="flex gap-1.5">
                  {["ALL", "Strong", "Good", "Mixed", "Poor"].map((o) => (
                    <button
                      key={o}
                      onClick={() => setOutcomeFilter(o)}
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium border ${
                        outcomeFilter === o ? "bg-slate-900 text-white border-slate-900" : "bg-white text-slate-600 border-slate-200"
                      }`}
                    >
                      {o}
                    </button>
                  ))}
                </div>
              }
            />
            <div className="h-60 mb-4">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={filteredHistory} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" vertical={false} />
                  <XAxis dataKey="id" tick={{ fontSize: 10, fill: "#64748B" }} />
                  <YAxis tickFormatter={(v) => fmtCurrency(v, true)} tick={{ fontSize: 10, fill: "#64748B" }} />
                  <ReferenceLine y={0} stroke="#94A3B8" />
                  <Tooltip
                    formatter={(v: number) => [fmtSignedCurrency(v), "Incremental Profit"]}
                    labelFormatter={(_, p) => p?.[0]?.payload?.name || ""}
                  />
                  <Bar dataKey="incrementalProfit" radius={[4, 4, 0, 0]}>
                    {filteredHistory.map((h) => (
                      <Cell key={h.id} fill={h.incrementalProfit >= 0 ? "#059669" : "#DC2626"} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] text-slate-500 text-left">
                    <th className="py-2 font-medium">Campaign</th>
                    <th className="py-2 font-medium">Region</th>
                    <th className="py-2 font-medium">Offer</th>
                    <th className="py-2 font-medium text-right">Lift</th>
                    <th className="py-2 font-medium text-right">Profit</th>
                    <th className="py-2 font-medium text-right">ROI</th>
                    <th className="py-2 font-medium">Outcome & Lesson</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredHistory.map((h) => (
                    <tr key={h.id} className="hover:bg-slate-50">
                      <td className="py-2.5 pr-3">
                        <div className="font-semibold text-slate-900">{h.name}</div>
                        <div className="text-[10px] text-slate-400">{h.id} · {h.season} · {h.productName}</div>
                      </td>
                      <td className="py-2.5 pr-2 text-slate-600">{h.regionName}</td>
                      <td className="py-2.5 pr-2 text-slate-600 whitespace-nowrap">{h.promoType} ({h.discountPct}%)</td>
                      <td className="py-2.5 pr-2 text-right tabular-nums text-slate-700">+{h.liftPct}%</td>
                      <td className={`py-2.5 pr-2 text-right tabular-nums font-semibold ${h.incrementalProfit >= 0 ? "text-emerald-700" : "text-rose-700"}`}>
                        {fmtSignedCurrency(h.incrementalProfit, true)}
                      </td>
                      <td className="py-2.5 pr-2 text-right tabular-nums text-slate-700">{h.roi}×</td>
                      <td className="py-2.5 max-w-sm">
                        <div className="flex items-center gap-1.5 mb-0.5">
                          <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-full border ${
                            h.outcome === "Strong" ? "bg-emerald-50 text-emerald-700 border-emerald-200" :
                            h.outcome === "Poor" ? "bg-rose-50 text-rose-700 border-rose-200" :
                            "bg-slate-100 text-slate-600 border-slate-200"
                          }`}>{h.outcome}</span>
                          {h.stockoutFlag && (
                            <span className="inline-flex items-center gap-0.5 text-[10px] text-rose-600 font-semibold">
                              <AlertTriangle className="h-3 w-3" /> Stockout {h.stockoutDays}d
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-500">{h.lesson}</div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
