import React, { useEffect, useState } from "react";
import {
  Search,
  SlidersHorizontal,
  Send,
  Eye,
  Database,
  Sparkles,
  AlertTriangle,
  RotateCcw,
} from "lucide-react";
import { api } from "../api";
import type { BootstrapData, Objective, Recommendation } from "../types";
import { fmtCurrency, fmtSignedCurrency } from "../utils";
import { LoadingState, ScoreRing, StatusBadge, TeamScoresStrip } from "../components/ui";

interface Props {
  bootstrap: BootstrapData;
  objective: Objective;
  initialRegion?: string;
  initialStatus?: string;
  onObjectiveChange: (o: Objective) => void;
  onInspect: (rec: Recommendation) => void;
  onSimulate: (rec: Recommendation) => void;
  onQueueApproval: (rec: Recommendation) => void;
}

export function RecommendationsView({
  bootstrap,
  objective,
  initialRegion = "ALL",
  initialStatus = "ALL",
  onObjectiveChange,
  onInspect,
  onSimulate,
  onQueueApproval,
}: Props) {
  const [regionId, setRegionId] = useState(initialRegion);
  const [segmentId, setSegmentId] = useState("ALL");
  const [category, setCategory] = useState("ALL");
  const [status, setStatus] = useState(initialStatus);
  const [maxRisk, setMaxRisk] = useState("all");
  const [sortBy, setSortBy] = useState("score");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [summary, setSummary] = useState<any>(null);
  const [recs, setRecs] = useState<Recommendation[]>([]);

  useEffect(() => {
    setRegionId(initialRegion || "ALL");
  }, [initialRegion]);

  useEffect(() => {
    setStatus(initialStatus || "ALL");
  }, [initialStatus]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    api
      .recommendations({ regionId, segmentId, category, status, maxRisk, objective, sortBy, search })
      .then((res) => {
        if (active) {
          setSummary(res.summary);
          setRecs(res.recommendations);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [regionId, segmentId, category, status, maxRisk, objective, sortBy, search]);

  function resetFilters() {
    setRegionId("ALL");
    setSegmentId("ALL");
    setCategory("ALL");
    setStatus("ALL");
    setMaxRisk("all");
    setSortBy("score");
    setSearch("");
  }

  return (
    <div className="space-y-5 animate-fade-up">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight">AI Recommendation Studio</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Constraint-aware promotion candidates scored across customer fit, stock feasibility, margin floors, and basket affinity.
          </p>
        </div>
        {summary && (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="rounded-lg bg-emerald-50 border border-emerald-200 px-2.5 py-1 text-emerald-700 font-semibold tabular-nums">
              {summary.recommended} Aligned
            </span>
            <span className="rounded-lg bg-amber-50 border border-amber-200 px-2.5 py-1 text-amber-700 font-semibold tabular-nums">
              {summary.caution} Caution
            </span>
            <span className="rounded-lg bg-rose-50 border border-rose-200 px-2.5 py-1 text-rose-700 font-semibold tabular-nums">
              {summary.blocked} Blocked
            </span>
            <span className="rounded-lg bg-slate-900 text-white px-2.5 py-1 font-semibold tabular-nums">
              {fmtSignedCurrency(summary.totalProfit, true)} feasible profit
            </span>
          </div>
        )}
      </div>

      {/* Filters Card */}
      <div className="card-surface p-4 space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-4 relative">
            <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search SKU, product, region, or promo type…"
              className="w-full rounded-lg border border-slate-300 pl-8 pr-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-500"
            />
          </div>
          <select value={regionId} onChange={(e) => setRegionId(e.target.value)} className="md:col-span-2 rounded-lg border border-slate-300 px-2.5 py-2 text-xs bg-white focus:border-teal-500 focus:outline-none">
            <option value="ALL">All Regions</option>
            {bootstrap.regions.map((r) => (
              <option key={r.id} value={r.id}>{r.name}</option>
            ))}
          </select>
          <select value={segmentId} onChange={(e) => setSegmentId(e.target.value)} className="md:col-span-2 rounded-lg border border-slate-300 px-2.5 py-2 text-xs bg-white focus:border-teal-500 focus:outline-none">
            <option value="ALL">All Segments</option>
            {bootstrap.segments.map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>
          <select value={category} onChange={(e) => setCategory(e.target.value)} className="md:col-span-2 rounded-lg border border-slate-300 px-2.5 py-2 text-xs bg-white focus:border-teal-500 focus:outline-none">
            <option value="ALL">All Categories</option>
            {bootstrap.categories.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
          <select value={sortBy} onChange={(e) => setSortBy(e.target.value)} className="md:col-span-2 rounded-lg border border-slate-300 px-2.5 py-2 text-xs bg-white focus:border-teal-500 focus:outline-none">
            <option value="score">Sort: AI Score</option>
            <option value="profit">Sort: Net Profit</option>
            <option value="revenue">Sort: Revenue</option>
            <option value="clearance">Sort: Excess Cleared</option>
            <option value="risk_asc">Sort: Lowest Risk</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1 border-t border-slate-100">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="text-slate-400 font-medium">Status:</span>
            {[
              { id: "ALL", label: "All" },
              { id: "recommended", label: "Aligned" },
              { id: "caution", label: "Caution" },
              { id: "blocked", label: "Blocked Traps" },
            ].map((s) => (
              <button
                key={s.id}
                onClick={() => setStatus(s.id)}
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium border transition-colors ${
                  status === s.id
                    ? "bg-slate-900 text-white border-slate-900"
                    : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
                }`}
              >
                {s.label}
              </button>
            ))}
            <span className="text-slate-300 mx-1">|</span>
            <span className="text-slate-400 font-medium">Risk cap:</span>
            <select value={maxRisk} onChange={(e) => setMaxRisk(e.target.value)} className="rounded-md border border-slate-200 px-2 py-0.5 text-[11px] bg-white">
              <option value="all">Any risk</option>
              <option value="low">&lt; 20% only</option>
              <option value="medium">&lt; 42%</option>
            </select>
            <span className="text-slate-300 mx-1">|</span>
            <span className="text-slate-400 font-medium">Objective:</span>
            <select value={objective} onChange={(e) => onObjectiveChange(e.target.value as Objective)} className="rounded-md border border-slate-200 px-2 py-0.5 text-[11px] bg-white">
              <option value="balanced">Balanced</option>
              <option value="margin">Margin Protection</option>
              <option value="clearance">Clear Excess</option>
              <option value="loyalty">Loyalty Lift</option>
              <option value="growth">Revenue Growth</option>
            </select>
          </div>
          <button
            onClick={resetFilters}
            className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 hover:text-slate-800"
          >
            <RotateCcw className="h-3 w-3" /> Reset filters
          </button>
        </div>
      </div>

      {/* Recommendations List */}
      {loading ? (
        <LoadingState message="Scoring promotion combinations…" />
      ) : recs.length === 0 ? (
        <div className="card-surface p-12 text-center">
          <p className="text-sm font-medium text-slate-700">No promotions match the current filters.</p>
          <button onClick={resetFilters} className="mt-3 text-xs font-semibold text-teal-700 hover:underline">
            Reset all filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3.5">
          {recs.map((rec) => (
            <article
              key={rec.id}
              className={`card-surface p-4 md:p-5 transition-all hover:shadow-md ${
                rec.status === "blocked" ? "border-rose-200/90 bg-rose-50/15" : "hover:border-teal-300"
              }`}
            >
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                {/* Left Core Info */}
                <div className="flex items-start gap-3.5 min-w-0 flex-1">
                  <div className="shrink-0 pt-0.5">
                    <ScoreRing score={rec.compositeScore} size={52} stroke={5} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5 mb-1">
                      <span className="font-mono text-[10px] font-semibold text-slate-400">{rec.id}</span>
                      <StatusBadge status={rec.status} compact />
                      <span className="text-[11px] px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 font-medium">
                        {rec.promoType}{rec.discountPct > 0 ? ` · ${rec.discountPct}%` : ""}
                      </span>
                      <span className="text-[11px] px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 font-medium">
                        {rec.channel}
                      </span>
                      {rec.inventoryContext.imputed && (
                        <span className="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-800 font-medium">
                          <Database className="h-2.5 w-2.5" /> Imputed stock
                        </span>
                      )}
                    </div>
                    <h3 className="text-sm md:text-[15px] font-bold text-slate-900 leading-snug">
                      {rec.title}
                    </h3>
                    <div className="text-xs text-slate-500 mt-0.5">
                      <span className="font-medium text-slate-700">{rec.productName}</span> ({rec.sku}) ·{" "}
                      <span>{rec.regionName}</span> · <span>{rec.segmentName}</span> · {rec.durationDays}d · DoS{" "}
                      <span className="tabular-nums font-medium text-slate-700">{rec.inventoryContext.daysOfSupply}d</span>
                    </div>

                    {/* Explanation & Top Risk line */}
                    <div className="mt-2.5 flex flex-col sm:flex-row sm:items-center gap-2 text-[11px]">
                      <div className="flex items-start gap-1.5 text-slate-600 flex-1">
                        <Sparkles className="h-3.5 w-3.5 text-teal-600 shrink-0 mt-0.5" />
                        <span className="line-clamp-2">{rec.whyRecommended[0]}</span>
                      </div>
                      {rec.risks[0] && rec.risks[0].severity !== "low" && (
                        <div className="inline-flex items-center gap-1 rounded-md bg-rose-50/80 border border-rose-200/80 px-2 py-1 text-rose-800 shrink-0">
                          <AlertTriangle className="h-3 w-3 shrink-0" />
                          <span className="font-medium">{rec.risks[0].title}</span>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Right Metrics & Team Readiness */}
                <div className="flex flex-wrap sm:flex-nowrap items-center justify-between lg:justify-end gap-5 pt-3 lg:pt-0 border-t lg:border-t-0 border-slate-100 shrink-0">
                  <div className="grid grid-cols-4 gap-3.5 text-right tabular-nums">
                    <div>
                      <div className="text-[10px] text-slate-400 uppercase tracking-wider">Revenue</div>
                      <div className="text-xs font-bold text-slate-900">{fmtCurrency(rec.metrics.projectedRevenue, true)}</div>
                      <div className="text-[10px] text-emerald-600">+{rec.metrics.effectiveLiftPct}% lift</div>
                    </div>
                    <div>
                      <div className="text-[10px] text-slate-400 uppercase tracking-wider">Net Profit</div>
                      <div className={`text-xs font-bold ${rec.metrics.incrementalGrossProfit >= 0 ? "text-emerald-700" : "text-rose-700"}`}>
                        {fmtSignedCurrency(rec.metrics.incrementalGrossProfit, true)}
                      </div>
                      <div className="text-[10px] text-slate-500">{rec.metrics.roi}× ROI</div>
                    </div>
                    <div>
                      <div className="text-[10px] text-slate-400 uppercase tracking-wider">Margin</div>
                      <div className={`text-xs font-bold ${rec.metrics.effectiveGrossMarginPct >= rec.metrics.marginFloorPct ? "text-slate-900" : "text-rose-700"}`}>
                        {rec.metrics.effectiveGrossMarginPct}%
                      </div>
                      <div className="text-[10px] text-slate-400">flr {rec.metrics.marginFloorPct}%</div>
                    </div>
                    <div>
                      <div className="text-[10px] text-slate-400 uppercase tracking-wider">Risk</div>
                      <div className={`text-xs font-bold ${rec.metrics.stockoutProb < 20 ? "text-emerald-700" : rec.metrics.stockoutProb < 42 ? "text-amber-700" : "text-rose-700"}`}>
                        {rec.metrics.stockoutProb}%
                      </div>
                      <div className="text-[10px] text-slate-400">{rec.metrics.endingDaysOfSupply}d end</div>
                    </div>
                  </div>

                  <div className="hidden xl:block border-l border-slate-200 pl-4">
                    <div className="text-[10px] text-slate-400 uppercase tracking-wider mb-1">Team Readiness</div>
                    <TeamScoresStrip scores={rec.teamScores} />
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      onClick={() => onInspect(rec)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
                      title="Inspect full AI explanation"
                    >
                      <Eye className="h-3.5 w-3.5" /> Explain
                    </button>
                    <button
                      onClick={() => onSimulate(rec)}
                      className="inline-flex items-center gap-1 rounded-lg border border-teal-200 bg-teal-50 px-2.5 py-1.5 text-xs font-semibold text-teal-800 hover:bg-teal-100 transition-colors"
                      title="Tune in What-If Simulator"
                    >
                      <SlidersHorizontal className="h-3.5 w-3.5" /> Sim
                    </button>
                    <button
                      onClick={() => onQueueApproval(rec)}
                      className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-teal-800 transition-colors"
                      title="Send to approval workflow"
                    >
                      <Send className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
