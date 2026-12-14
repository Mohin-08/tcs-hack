import React, { useEffect, useState } from "react";
import { X, Sparkles, Send, CheckCircle2, Ban, Loader2 } from "lucide-react";
import { api } from "../api";
import type { Objective, PortfolioOptimization, TeamRole } from "../types";
import { fmtCurrency, fmtSignedCurrency } from "../utils";
import { StatusBadge } from "./ui";

interface Props {
  open: boolean;
  objective: Objective;
  activeRole: TeamRole;
  onClose: () => void;
  onQueued: (count: number) => void;
}

export function BudgetOptimizerModal({ open, objective, activeRole, onClose, onQueued }: Props) {
  const [budget, setBudget] = useState(28000);
  const [maxRiskPct, setMaxRiskPct] = useState(20);
  const [goal, setGoal] = useState<Objective>(objective);
  const [allowCaution, setAllowCaution] = useState(true);
  const [result, setResult] = useState<PortfolioOptimization | null>(null);
  const [loading, setLoading] = useState(false);
  const [queuing, setQueuing] = useState(false);

  useEffect(() => {
    setGoal(objective);
  }, [objective]);

  useEffect(() => {
    if (!open) return;
    const t = setTimeout(() => {
      setLoading(true);
      api
        .optimizePortfolio({ budget, maxRiskPct, objective: goal, allowCaution })
        .then(setResult)
        .finally(() => setLoading(false));
    }, 100);
    return () => clearTimeout(t);
  }, [open, budget, maxRiskPct, goal, allowCaution]);

  if (!open) return null;

  async function queueSelected() {
    if (!result || !result.selected.length) return;
    setQueuing(true);
    let created = 0;
    try {
      // Queue top 5 offers from the optimized slate as Drafts for review
      const slice = result.selected.slice(0, 5);
      for (const rec of slice) {
        await api.createCampaign({
          name: `${rec.title} [Budget Plan]`,
          recId: rec.id,
          ownerRole: activeRole,
          startDate: "2026-12-23",
          submitForReview: false,
          note: `Selected by AI Portfolio Budget Optimizer ($${budget.toLocaleString()} cap, max ${maxRiskPct}% risk).`,
          params: {
            sku: rec.sku,
            companionSku: rec.companionSku || undefined,
            regionId: rec.regionId,
            segmentId: rec.segmentId,
            promoType: rec.promoType,
            discountPct: rec.discountPct,
            durationDays: rec.durationDays,
            channel: rec.channel,
            marketingSpend: rec.marketingSpend,
            objective: rec.objective,
            safetyStockDays: rec.safetyStockDays,
          },
        });
        created++;
      }
      onQueued(created);
      onClose();
    } finally {
      setQueuing(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-[1px]" onClick={onClose} />
      <div className="relative z-10 w-full max-w-4xl max-h-[90vh] flex flex-col rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden animate-fade-up">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 bg-slate-900 text-white px-6 py-4">
          <div>
            <div className="flex items-center gap-2 text-teal-300 text-xs font-semibold mb-1">
              <Sparkles className="h-4 w-4" /> AI Portfolio Budget Optimizer
            </div>
            <h2 className="text-lg font-bold">Maximize Profit Under Budget & Risk Constraints</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Selects the highest-efficiency, non-conflicting slate while automatically excluding blocked offers.
            </p>
          </div>
          <button onClick={onClose} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white">
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Controls */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 border-b border-slate-200 bg-slate-50 px-6 py-4 text-xs">
          <div>
            <div className="flex justify-between mb-1">
              <label className="font-semibold text-slate-700">Total Budget</label>
              <span className="tabular-nums font-bold text-teal-700">{fmtCurrency(budget)}</span>
            </div>
            <input
              type="range"
              min={8000}
              max={65000}
              step={2000}
              value={budget}
              onChange={(e) => setBudget(Number(e.target.value))}
              className="w-full accent-teal-700"
            />
          </div>
          <div>
            <div className="flex justify-between mb-1">
              <label className="font-semibold text-slate-700">Max Stockout Risk</label>
              <span className="tabular-nums font-bold text-slate-800">{maxRiskPct}%</span>
            </div>
            <input
              type="range"
              min={10}
              max={45}
              step={5}
              value={maxRiskPct}
              onChange={(e) => setMaxRiskPct(Number(e.target.value))}
              className="w-full accent-teal-700"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Objective</label>
            <select
              value={goal}
              onChange={(e) => setGoal(e.target.value as Objective)}
              className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5"
            >
              <option value="balanced">Balanced</option>
              <option value="margin">Margin Protection</option>
              <option value="clearance">Clear Excess</option>
              <option value="loyalty">Loyalty Lift</option>
              <option value="growth">Revenue Growth</option>
            </select>
          </div>
          <label className="flex items-center gap-2 pt-4 cursor-pointer text-slate-700 font-medium">
            <input
              type="checkbox"
              checked={allowCaution}
              onChange={(e) => setAllowCaution(e.target.checked)}
              className="accent-teal-700"
            />
            Allow Caution offers (w/ cycle-count note)
          </label>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {loading && !result ? (
            <div className="flex items-center justify-center py-14 text-slate-500 gap-2 text-xs">
              <Loader2 className="h-4 w-4 animate-spin text-teal-600" /> Optimizing portfolio slate…
            </div>
          ) : result ? (
            <>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 tabular-nums">
                <div className="rounded-xl border border-slate-200 p-3.5 bg-white">
                  <div className="text-[11px] text-slate-500">Budget Used</div>
                  <div className="text-lg font-bold text-slate-900">{fmtCurrency(result.metrics.totalSpend, true)}</div>
                  <div className="text-[10px] text-slate-500">
                    {result.metrics.utilizationPct}% of {fmtCurrency(budget, true)} ({result.metrics.selectedCount} offers)
                  </div>
                </div>
                <div className="rounded-xl border border-emerald-200 p-3.5 bg-emerald-50/50">
                  <div className="text-[11px] text-emerald-700">Projected Profit</div>
                  <div className="text-lg font-bold text-emerald-800">{fmtSignedCurrency(result.metrics.totalProfit, true)}</div>
                  <div className="text-[10px] text-emerald-700">{result.metrics.blendedRoi}× blended ROI</div>
                </div>
                <div className="rounded-xl border border-teal-200 p-3.5 bg-teal-50/50">
                  <div className="text-[11px] text-teal-700">vs. Naive Full Push</div>
                  <div className="text-lg font-bold text-teal-800">{fmtSignedCurrency(result.metrics.profitGainVsNaive, true)}</div>
                  <div className="text-[10px] text-teal-700">Naive: {fmtSignedCurrency(result.metrics.naiveProfit, true)}</div>
                </div>
                <div className="rounded-xl border border-slate-200 p-3.5 bg-white">
                  <div className="text-[11px] text-slate-500">Avg Risk / Cleared</div>
                  <div className="text-lg font-bold text-slate-900">{result.metrics.avgRisk}%</div>
                  <div className="text-[10px] text-slate-500">{result.metrics.totalCleared} excess units cleared</div>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-700 mb-2 flex items-center gap-1.5">
                    <CheckCircle2 className="h-3.5 w-3.5" /> Selected Optimal Slate ({result.selected.length})
                  </h3>
                  <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                    {result.selected.map((r) => (
                      <div key={r.id} className="rounded-lg border border-emerald-200/80 bg-emerald-50/20 p-2.5 flex items-center justify-between gap-2 text-xs">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 mb-0.5">
                            <span className="font-mono text-[10px] text-slate-400">{r.id}</span>
                            <StatusBadge status={r.status} compact />
                          </div>
                          <div className="font-semibold text-slate-900 truncate">{r.title}</div>
                          <div className="text-[10px] text-slate-500">{r.regionName} · Spend {fmtCurrency(r.marketingSpend)} · Risk {r.metrics.stockoutProb}%</div>
                        </div>
                        <div className="text-right tabular-nums shrink-0">
                          <div className="font-bold text-emerald-700">{fmtSignedCurrency(r.metrics.incrementalGrossProfit, true)}</div>
                          <div className="text-[10px] text-slate-500">{r.metrics.roi}× ROI</div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2 flex items-center gap-1.5">
                    <Ban className="h-3.5 w-3.5" /> Excluded by Constraints ({result.skipped.length})
                  </h3>
                  <div className="space-y-1.5 max-h-72 overflow-y-auto pr-1">
                    {result.skipped.map((s) => (
                      <div key={s.id} className="rounded-lg border border-slate-200 bg-slate-50/70 p-2.5 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-slate-800 truncate">{s.title}</span>
                          <span className="tabular-nums text-[10px] text-slate-500 shrink-0">{fmtCurrency(s.marketingSpend)}</span>
                        </div>
                        <div className="text-[10px] text-rose-700 mt-0.5 font-medium">{s.skipReason}</div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </>
          ) : null}
        </div>

        {/* Footer */}
        <div className="border-t border-slate-200 bg-slate-50 px-6 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <span className="text-[11px] text-slate-500">
            Queues top {Math.min(5, result?.selected.length || 0)} optimal offers as Drafts into Approvals & Calendar.
          </span>
          <div className="flex items-center gap-2">
            <button onClick={onClose} className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50">
              Close
            </button>
            <button
              disabled={queuing || !result?.selected.length}
              onClick={queueSelected}
              className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
            >
              <Send className="h-3.5 w-3.5" />
              {queuing ? "Queuing Drafts…" : `Queue Top ${Math.min(5, result?.selected.length || 0)} as Drafts`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
