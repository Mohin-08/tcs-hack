import React, { useEffect, useState } from "react";
import {
  TrendingUp,
  ShieldCheck,
  AlertTriangle,
  Package,
  Users,
  ArrowRight,
  ShieldAlert,
  Sparkles,
  CheckCircle2,
  Database,
  DollarSign,
  Printer,
  Calculator,
} from "lucide-react";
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
  BarChart,
  Bar,
} from "recharts";
import { api } from "../api";
import type { Objective, TeamRole, ViewId } from "../types";
import { fmtCurrency, fmtSignedCurrency, statusMeta } from "../utils";
import { KpiCard, LoadingState, ScoreRing, SectionHeader, StatusBadge } from "../components/ui";

interface Props {
  objective: Objective;
  activeRole: TeamRole;
  onObjectiveChange: (o: Objective) => void;
  onOpenRecById: (id: string) => void;
  onOpenBudgetOptimizer: () => void;
  onNavigate: (view: ViewId, extra?: { regionId?: string; status?: string }) => void;
}

const OBJECTIVES: Array<{ id: Objective; label: string }> = [
  { id: "balanced", label: "Balanced" },
  { id: "margin", label: "Margin Protection" },
  { id: "clearance", label: "Clear Excess" },
  { id: "loyalty", label: "Loyalty Lift" },
  { id: "growth", label: "Revenue Growth" },
];

export function OverviewView({
  objective,
  activeRole,
  onObjectiveChange,
  onOpenRecById,
  onOpenBudgetOptimizer,
  onNavigate,
}: Props) {
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    api
      .dashboard(objective)
      .then((d) => {
        if (active) setData(d);
      })
      .catch((e) => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
    };
  }, [objective]);

  if (error) return <div className="p-6 text-sm text-rose-600">{error}</div>;
  if (!data) return <LoadingState message="Synthesizing cross-functional alignment view…" />;

  const { kpis, teamAlignment, regionalMatrix, frontier, alerts, pipelineCounts, topRecommendations, holdPriceAdvisories } = data;

  const roleFocusHint: Record<TeamRole, string> = {
    Executive: "Portfolio view across Marketing, Merchandising & Store Ops — balancing profit, risk, and readiness.",
    Marketing: "Focus on segment fit, digital cart-abandonment capture, loyalty ROI, and channel alignment.",
    Merchandising: "Focus on margin floors, overstock clearance velocity, and high-lift co-purchase bundles.",
    "Store Ops": "Focus on stockout prevention, DC fill rates, staffing capacity, and imputed-stock cycle counts.",
  };

  return (
    <div className="space-y-6 animate-fade-up">
      {/* Objective Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight">Executive Alignment Hub</h1>
          <p className="text-xs text-slate-500 mt-0.5">{roleFocusHint[activeRole]}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2 no-print">
          <button
            onClick={onOpenBudgetOptimizer}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-800 transition-colors shadow-xs"
          >
            <Calculator className="h-3.5 w-3.5" /> Optimize Budget
          </button>
          <button
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
          >
            <Printer className="h-3.5 w-3.5" /> Executive Report
          </button>
          <div className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-slate-200 bg-white p-1 shadow-xs">
            <span className="px-2 text-[11px] font-medium text-slate-400">Priority:</span>
            {OBJECTIVES.map((o) => (
              <button
                key={o.id}
                onClick={() => onObjectiveChange(o.id)}
                className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-all ${
                  objective === o.id
                    ? "bg-teal-700 text-white shadow-xs"
                    : "text-slate-600 hover:bg-slate-100"
                }`}
              >
                {o.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <KpiCard
          label="Projected Revenue"
          value={fmtCurrency(kpis.projectedRevenue, true)}
          sublabel={`Across ${kpis.recommendedCount} aligned offers`}
          badge={`${kpis.totalEvaluated} eval`}
          badgeTone="neutral"
          icon={<TrendingUp className="h-4 w-4 text-teal-600" />}
          onClick={() => onNavigate("recommendations", { status: "recommended" })}
        />
        <KpiCard
          label="Incremental Profit"
          value={fmtSignedCurrency(kpis.incrementalProfit, true)}
          sublabel={`Avoided ${fmtCurrency(kpis.blockedRiskAvoided, true)} in blocked losses`}
          badge={`${kpis.avgMargin}% avg GM`}
          badgeTone="emerald"
          icon={<DollarSign className="h-4 w-4 text-emerald-600" />}
          onClick={() => onNavigate("recommendations", { status: "recommended" })}
        />
        <KpiCard
          label="Portfolio Stockout Risk"
          value={`${kpis.avgStockoutRisk}%`}
          sublabel={`${kpis.blockedCount} risky promos blocked automatically`}
          badge={kpis.avgStockoutRisk < 18 ? "Feasible" : "Monitor"}
          badgeTone={kpis.avgStockoutRisk < 18 ? "emerald" : "amber"}
          icon={<ShieldCheck className="h-4 w-4 text-emerald-600" />}
          onClick={() => onNavigate("recommendations", { status: "blocked" })}
        />
        <KpiCard
          label="Excess Units Cleared"
          value={kpis.clearanceUnits.toLocaleString()}
          sublabel={`Saves ~${fmtCurrency(kpis.carryingSaved, true)} carrying cost`}
          badge="Overstock"
          badgeTone="teal"
          icon={<Package className="h-4 w-4 text-teal-600" />}
          onClick={() => onNavigate("merch")}
        />
        <KpiCard
          label="Tri-Team Readiness"
          value={`${kpis.overallReadiness}/100`}
          sublabel={`${pipelineCounts["In Review"] + pipelineCounts["Changes Requested"]} campaigns pending action`}
          badge={`${pipelineCounts.Scheduled} scheduled`}
          badgeTone="teal"
          icon={<Users className="h-4 w-4 text-slate-500" />}
          onClick={() => onNavigate("approvals")}
        />
      </div>

      {/* Main Row: Risk-Profit Frontier + Tri-Team Alignment & Alerts */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Frontier Chart */}
        <section className="card-surface p-5 xl:col-span-7 flex flex-col">
          <SectionHeader
            title="Commercial Profit vs. Operational Risk Frontier"
            subtitle="Every bubble is an evaluated promotion. Click any point to inspect AI reasoning & risks."
            right={
              <div className="flex items-center gap-3 text-[11px] text-slate-500">
                <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full bg-emerald-600" /> Aligned ({kpis.recommendedCount})</span>
                <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full bg-amber-500" /> Caution ({kpis.cautionCount})</span>
                <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full bg-rose-600" /> Blocked ({kpis.blockedCount})</span>
              </div>
            }
          />
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ScatterChart margin={{ top: 10, right: 20, bottom: 16, left: 6 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                <XAxis
                  type="number"
                  dataKey="risk"
                  name="Stockout Risk"
                  unit="%"
                  domain={[0, 100]}
                  tick={{ fontSize: 11, fill: "#64748B" }}
                  label={{ value: "Operational Stockout Risk (%)", position: "insideBottom", offset: -8, fontSize: 11, fill: "#64748B" }}
                />
                <YAxis
                  type="number"
                  dataKey="profit"
                  name="Incremental Profit"
                  tickFormatter={(v) => fmtCurrency(v, true)}
                  tick={{ fontSize: 11, fill: "#64748B" }}
                />
                <ZAxis type="number" dataKey="revenue" range={[70, 420]} name="Revenue" />
                <ReferenceLine y={0} stroke="#94A3B8" strokeDasharray="4 4" />
                <ReferenceLine x={25} stroke="#D97706" strokeDasharray="3 3" strokeOpacity={0.6} />
                <Tooltip
                  cursor={{ strokeDasharray: "3 3" }}
                  content={({ active, payload }) => {
                    if (!active || !payload?.length) return null;
                    const p = payload[0].payload;
                    const st = statusMeta(p.status);
                    return (
                      <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-lg text-xs max-w-xs">
                        <div className="font-bold text-slate-900 mb-0.5">{p.title}</div>
                        <div className="text-[11px] text-slate-500 mb-2">
                          {p.regionName} · {p.segmentName} · {p.promoType}
                        </div>
                        <div className="grid grid-cols-2 gap-x-4 gap-y-1 tabular-nums">
                          <span className="text-slate-500">Profit:</span>
                          <span className={`font-semibold text-right ${p.profit >= 0 ? "text-emerald-700" : "text-rose-700"}`}>
                            {fmtSignedCurrency(p.profit)}
                          </span>
                          <span className="text-slate-500">Stockout Risk:</span>
                          <span className="font-semibold text-right">{p.risk}%</span>
                          <span className="text-slate-500">AI Score:</span>
                          <span className="font-semibold text-right">{p.score}/100</span>
                          <span className="text-slate-500">Status:</span>
                          <span className={`font-semibold text-right ${st.text}`}>{st.label}</span>
                        </div>
                      </div>
                    );
                  }}
                />
                <Scatter
                  data={frontier}
                  onClick={(pt: any) => {
                    if (pt?.id) onOpenRecById(pt.id);
                  }}
                  className="cursor-pointer"
                >
                  {frontier.map((entry: any) => (
                    <Cell
                      key={entry.id}
                      fill={statusMeta(entry.status).hex}
                      fillOpacity={0.78}
                      stroke="#ffffff"
                      strokeWidth={1.5}
                    />
                  ))}
                </Scatter>
              </ScatterChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-2 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
            <span>Sweet spot: top-left quadrant (high incremental profit, low stockout risk &lt; 25%).</span>
            <button
              onClick={() => onNavigate("recommendations")}
              className="inline-flex items-center gap-1 font-semibold text-teal-700 hover:text-teal-900"
            >
              Explore all recommendations <ArrowRight className="h-3 w-3" />
            </button>
          </div>
        </section>

        {/* Right Column: Tri-Team Health + Priority Alerts */}
        <div className="xl:col-span-5 flex flex-col gap-5">
          <section className="card-surface p-5">
            <SectionHeader
              title="Cross-Functional Alignment Health"
              subtitle="Shared readiness score replacing siloed team reports."
            />
            <div className="grid grid-cols-3 gap-3 py-1">
              <div className="flex flex-col items-center rounded-xl bg-slate-50/80 border border-slate-100 py-3 px-2">
                <ScoreRing score={teamAlignment.marketing} size={60} stroke={5.5} />
                <div className="text-xs font-semibold text-slate-800 mt-2">Marketing</div>
                <div className="text-[10px] text-slate-500 text-center">Segment & ROI fit</div>
              </div>
              <div className="flex flex-col items-center rounded-xl bg-slate-50/80 border border-slate-100 py-3 px-2">
                <ScoreRing score={teamAlignment.merchandising} size={60} stroke={5.5} />
                <div className="text-xs font-semibold text-slate-800 mt-2">Merchandising</div>
                <div className="text-[10px] text-slate-500 text-center">Margin & affinity</div>
              </div>
              <div className="flex flex-col items-center rounded-xl bg-slate-50/80 border border-slate-100 py-3 px-2">
                <ScoreRing score={teamAlignment.storeOps} size={60} stroke={5.5} />
                <div className="text-xs font-semibold text-slate-800 mt-2">Store Ops</div>
                <div className="text-[10px] text-slate-500 text-center">Stock & labor</div>
              </div>
            </div>
            {/* Hold Price Advisory callout */}
            {holdPriceAdvisories?.length > 0 && (
              <div className="mt-3 rounded-xl border border-teal-200 bg-teal-50/60 px-3.5 py-2.5 flex items-center justify-between gap-2">
                <div className="text-xs text-teal-900">
                  <strong className="font-semibold">{holdPriceAdvisories.length} Hold-Price Advisories:</strong>{" "}
                  <span className="text-teal-800">Avoid discounting scarce peak items (Parka, Espresso).</span>
                </div>
                <button
                  onClick={() => onOpenRecById(holdPriceAdvisories[0].id)}
                  className="text-[11px] font-semibold text-teal-800 hover:underline whitespace-nowrap"
                >
                  View
                </button>
              </div>
            )}
          </section>

          <section className="card-surface p-5 flex-1">
            <SectionHeader
              title="Priority Conflicts & Opportunities"
              subtitle="Actionable flags surfaced before launch."
            />
            <div className="space-y-2.5">
              {alerts.map((a: any) => {
                const Icon =
                  a.severity === "high"
                    ? ShieldAlert
                    : a.severity === "opportunity"
                      ? Sparkles
                      : a.category === "Data Quality"
                        ? Database
                        : AlertTriangle;
                const tone =
                  a.severity === "high"
                    ? "bg-rose-50 border-rose-200 text-rose-700"
                    : a.severity === "opportunity"
                      ? "bg-emerald-50 border-emerald-200 text-emerald-700"
                      : "bg-amber-50 border-amber-200 text-amber-700";
                return (
                  <div
                    key={a.id}
                    className="flex items-start gap-3 rounded-xl border border-slate-200/90 bg-white p-3 hover:border-slate-300 transition-colors"
                  >
                    <div className={`h-8 w-8 rounded-lg border flex items-center justify-center shrink-0 ${tone}`}>
                      <Icon className="h-4 w-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                          {a.category} · {a.team}
                        </span>
                      </div>
                      <div className="text-xs font-semibold text-slate-900 truncate mt-0.5">{a.title}</div>
                      <div className="text-[11px] text-slate-500 mt-0.5">{a.detail}</div>
                      <button
                        onClick={() => {
                          if (a.recId) onOpenRecById(a.recId);
                          else onNavigate(a.actionView);
                        }}
                        className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-teal-700 hover:text-teal-900"
                      >
                        {a.actionLabel} <ArrowRight className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      </div>

      {/* Bottom Row: Regional Readiness + Top Recommended Offers */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <section className="card-surface p-5 xl:col-span-6">
          <SectionHeader
            title="Regional Readiness & Profit Outlook"
            subtitle="Click a region bar or row to filter the Recommendation Studio."
          />
          <div className="h-52 mb-3">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={regionalMatrix} margin={{ top: 6, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" vertical={false} />
                <XAxis dataKey="short" tick={{ fontSize: 11, fill: "#475569" }} />
                <YAxis tickFormatter={(v) => fmtCurrency(v, true)} tick={{ fontSize: 11, fill: "#64748B" }} />
                <Tooltip
                  formatter={(val: number) => [fmtSignedCurrency(val), "Projected Profit"]}
                  labelFormatter={(l) => `Region: ${l}`}
                />
                <Bar
                  dataKey="projectedProfit"
                  radius={[6, 6, 0, 0]}
                  className="cursor-pointer"
                  onClick={(d: any) => d?.id && onNavigate("recommendations", { regionId: d.id })}
                >
                  {regionalMatrix.map((r: any) => (
                    <Cell key={r.id} fill={r.readinessScore >= 80 ? "#0D9488" : r.readinessScore >= 72 ? "#0EA5E9" : "#D97706"} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-[11px] text-slate-500 text-left">
                  <th className="py-1.5 font-medium">Region</th>
                  <th className="py-1.5 font-medium text-right">Readiness</th>
                  <th className="py-1.5 font-medium text-right">Low SKUs</th>
                  <th className="py-1.5 font-medium text-right">Excess</th>
                  <th className="py-1.5 font-medium text-right">Imputed</th>
                  <th className="py-1.5 font-medium text-right">Offers</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {regionalMatrix.map((r: any) => (
                  <tr
                    key={r.id}
                    onClick={() => onNavigate("recommendations", { regionId: r.id })}
                    className="hover:bg-slate-50 cursor-pointer transition-colors"
                  >
                    <td className="py-2 font-medium text-slate-800">
                      {r.name}
                      <span className="ml-1.5 text-[10px] text-slate-400">{r.stores}s</span>
                    </td>
                    <td className="py-2 text-right tabular-nums font-semibold text-slate-700">{r.readinessScore}%</td>
                    <td className="py-2 text-right tabular-nums">
                      <span className={r.criticalSkus >= 3 ? "text-rose-600 font-semibold" : "text-slate-600"}>
                        {r.criticalSkus}
                      </span>
                    </td>
                    <td className="py-2 text-right tabular-nums text-teal-700 font-medium">{r.excessSkus}</td>
                    <td className="py-2 text-right tabular-nums">
                      {r.imputedSkus > 0 ? (
                        <span className="text-amber-700 font-medium">{r.imputedSkus}</span>
                      ) : (
                        <span className="text-slate-400">0</span>
                      )}
                    </td>
                    <td className="py-2 text-right tabular-nums text-slate-700">
                      {r.recommendedCount}
                      {r.blockedCount > 0 && <span className="text-rose-500 ml-1">({r.blockedCount} blk)</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Top Recommended + Workflow Snapshot */}
        <section className="card-surface p-5 xl:col-span-6 flex flex-col justify-between gap-4">
          <div>
            <SectionHeader
              title="Top AI-Recommended Promotions"
              subtitle={`Ranked for "${OBJECTIVES.find((o) => o.id === objective)?.label}"`}
              right={
                <button
                  onClick={() => onNavigate("recommendations")}
                  className="text-xs font-semibold text-teal-700 hover:text-teal-900"
                >
                  View all →
                </button>
              }
            />
            <div className="space-y-2.5">
              {topRecommendations.map((r: any) => (
                <div
                  key={r.id}
                  onClick={() => onOpenRecById(r.id)}
                  className="rounded-xl border border-slate-200 p-3.5 hover:border-teal-300 hover:bg-teal-50/20 cursor-pointer transition-all flex items-center justify-between gap-4"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 mb-0.5">
                      <StatusBadge status={r.status} compact />
                      <span className="text-[11px] font-medium text-slate-500">{r.promoType}</span>
                      <span className="text-[11px] text-slate-400">· {r.regionShort}</span>
                    </div>
                    <div className="text-sm font-semibold text-slate-900 truncate">{r.title}</div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      {r.segmentName} · {r.channel} · Stockout risk <strong className="tabular-nums text-slate-700">{r.metrics.stockoutProb}%</strong>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="tabular-nums text-sm font-bold text-emerald-700">
                      {fmtSignedCurrency(r.metrics.incrementalGrossProfit, true)}
                    </div>
                    <div className="text-[11px] text-slate-500 tabular-nums">
                      Score {r.compositeScore} · {r.metrics.roi}× ROI
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Pipeline mini-bar */}
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-slate-800 flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-teal-600" /> Campaign Approval Pipeline
              </span>
              <button
                onClick={() => onNavigate("approvals")}
                className="text-[11px] font-semibold text-teal-700 hover:underline"
              >
                Open Workflow →
              </button>
            </div>
            <div className="grid grid-cols-5 gap-2 text-center">
              {[
                { k: "Draft", color: "text-slate-700 bg-white border-slate-200" },
                { k: "In Review", color: "text-blue-700 bg-blue-50 border-blue-200" },
                { k: "Changes Requested", short: "Changes", color: "text-amber-700 bg-amber-50 border-amber-200" },
                { k: "Approved", color: "text-emerald-700 bg-emerald-50 border-emerald-200" },
                { k: "Scheduled", color: "text-teal-700 bg-teal-50 border-teal-200" },
              ].map((st) => (
                <div
                  key={st.k}
                  onClick={() => onNavigate("approvals")}
                  className={`rounded-lg border py-1.5 px-1 cursor-pointer hover:opacity-90 ${st.color}`}
                >
                  <div className="tabular-nums text-base font-bold">{pipelineCounts[st.k] || 0}</div>
                  <div className="text-[10px] font-medium truncate">{st.short || st.k}</div>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
