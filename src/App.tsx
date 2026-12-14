import React, { useEffect, useState } from "react";
import {
  LayoutDashboard,
  Sparkles,
  SlidersHorizontal,
  Grid3X3,
  Users,
  CheckSquare,
  Database,
  ScrollText,
  Menu,
  X,
  Compass,
  Send,
} from "lucide-react";
import { api } from "./api";
import type {
  BootstrapData,
  Objective,
  Recommendation,
  SimParams,
  TeamRole,
  ViewId,
} from "./types";
import { fmtSignedCurrency } from "./utils";
import { LoadingState, StatusBadge } from "./components/ui";
import { RecommendationDrawer } from "./components/RecommendationDrawer";
import { CopilotDrawer } from "./components/CopilotDrawer";
import { BudgetOptimizerModal } from "./components/BudgetOptimizerModal";
import { OverviewView } from "./views/OverviewView";
import { RecommendationsView } from "./views/RecommendationsView";
import { SimulatorView } from "./views/SimulatorView";
import { MerchMatrixView } from "./views/MerchMatrixView";
import { AudienceRegionsView } from "./views/AudienceRegionsView";
import { ApprovalsView } from "./views/ApprovalsView";
import { DataHubView } from "./views/DataHubView";
import { LogsView } from "./views/LogsView";

const NAV_ITEMS: Array<{ id: ViewId; label: string; icon: React.ComponentType<{ className?: string }>; section: string }> = [
  { id: "overview", label: "Alignment Hub", icon: LayoutDashboard, section: "Plan" },
  { id: "recommendations", label: "Recommendations", icon: Sparkles, section: "Plan" },
  { id: "simulator", label: "What-If Simulator", icon: SlidersHorizontal, section: "Plan" },
  { id: "merch", label: "Merch & Inventory", icon: Grid3X3, section: "Analyze" },
  { id: "audience", label: "Audience & Regions", icon: Users, section: "Analyze" },
  { id: "approvals", label: "Approvals & Calendar", icon: CheckSquare, section: "Govern" },
  { id: "data", label: "Data Pipeline Hub", icon: Database, section: "Govern" },
  { id: "logs", label: "Activity Logs", icon: ScrollText, section: "Govern" },
];

const DEFAULT_SIM: SimParams = {
  sku: "SKU-102",
  regionId: "SE-COAST",
  segmentId: "SEG-VAL",
  promoType: "Flash Clearance",
  discountPct: 20,
  durationDays: 14,
  channel: "Omnichannel",
  marketingSpend: 2100,
  objective: "balanced",
  safetyStockDays: 7,
};

export default function App() {
  const [bootstrap, setBootstrap] = useState<BootstrapData | null>(null);
  const [bootError, setBootError] = useState("");
  const [view, setView] = useState<ViewId>("overview");
  const [objective, setObjective] = useState<Objective>("balanced");
  const [activeRole, setActiveRole] = useState<TeamRole>("Executive");
  const [mobileMenu, setMobileMenu] = useState(false);
  const [copilotOpen, setCopilotOpen] = useState(false);
  const [optimizerOpen, setOptimizerOpen] = useState(false);

  // Deep-link states
  const [recFilterRegion, setRecFilterRegion] = useState("ALL");
  const [recFilterStatus, setRecFilterStatus] = useState("ALL");
  const [selectedRec, setSelectedRec] = useState<Recommendation | null>(null);
  const [simParams, setSimParams] = useState<SimParams>(DEFAULT_SIM);
  const [selectedCampaignId, setSelectedCampaignId] = useState<string | null>(null);
  const [pendingApprovalCount, setPendingApprovalCount] = useState(0);
  const [campaignTick, setCampaignTick] = useState(0);

  // Queue-to-Approval Modal state
  const [queueRec, setQueueRec] = useState<Recommendation | null>(null);
  const [queueName, setQueueName] = useState("");
  const [queueStartDate, setQueueStartDate] = useState("2026-12-22");
  const [queueNote, setQueueNote] = useState("");
  const [queueSubmitNow, setQueueSubmitNow] = useState(true);
  const [queueBusy, setQueueBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    api
      .bootstrap()
      .then((b) => setBootstrap(b))
      .catch((e) => setBootError(e.message));
    refreshPendingCount();
  }, []);

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 3400);
  }

  function refreshPendingCount() {
    api
      .campaigns()
      .then((res) => {
        const pending = res.campaigns.filter(
          (c) => c.status === "In Review" || c.status === "Changes Requested"
        ).length;
        setPendingApprovalCount(pending);
      })
      .catch(() => {});
  }

  async function openRecById(id: string) {
    const res = await api.recommendations({ objective });
    const found = res.recommendations.find((r) => r.id === id);
    if (found) setSelectedRec(found);
  }

  function handleNavigate(
    target: ViewId,
    extra?: { regionId?: string; status?: string; recId?: string; campaignId?: string }
  ) {
    if (extra?.regionId) setRecFilterRegion(extra.regionId);
    else if (target === "recommendations" && !extra?.status) setRecFilterRegion("ALL");
    if (extra?.status) setRecFilterStatus(extra.status);
    else if (target === "recommendations" && !extra?.regionId) setRecFilterStatus("ALL");
    if (extra?.campaignId) setSelectedCampaignId(extra.campaignId);
    if (extra?.recId) {
      openRecById(extra.recId);
    }
    setView(target);
    setMobileMenu(false);
  }

  function handleSimulateRec(rec: Recommendation) {
    setSimParams({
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
    });
    setSelectedRec(null);
    setView("simulator");
  }

  function handleSimulateCustom(partial: Partial<SimParams>) {
    setSimParams((prev) => ({
      ...prev,
      ...partial,
      objective,
    }));
    setView("simulator");
  }

  function openQueueModal(rec: Recommendation) {
    setSelectedRec(null);
    setQueueRec(rec);
    setQueueName(rec.title);
    setQueueStartDate("2026-12-22");
    setQueueNote(
      rec.inventoryContext.imputed
        ? "Note: Inventory record was imputed — please confirm cycle count prior to launch."
        : rec.status === "blocked"
          ? "Submitted for cross-team risk review despite AI blocked flag."
          : ""
    );
    setQueueSubmitNow(true);
  }

  async function confirmQueueCampaign(e: React.FormEvent) {
    e.preventDefault();
    if (!queueRec) return;
    setQueueBusy(true);
    try {
      const res = await api.createCampaign({
        name: queueName.trim() || queueRec.title,
        recId: queueRec.id.startsWith("REC-") ? queueRec.id : null,
        ownerRole: activeRole,
        startDate: queueStartDate,
        submitForReview: queueSubmitNow,
        note: queueNote,
        params: {
          sku: queueRec.sku,
          companionSku: queueRec.companionSku || undefined,
          regionId: queueRec.regionId,
          segmentId: queueRec.segmentId,
          promoType: queueRec.promoType,
          discountPct: queueRec.discountPct,
          durationDays: queueRec.durationDays,
          channel: queueRec.channel,
          marketingSpend: queueRec.marketingSpend,
          objective: queueRec.objective,
          safetyStockDays: queueRec.safetyStockDays,
        },
      });
      setQueueRec(null);
      setSelectedCampaignId(res.campaign.id);
      setCampaignTick((t) => t + 1);
      refreshPendingCount();
      setView("approvals");
      showToast(`Created ${res.campaign.id} (${res.campaign.status})`);
    } catch (err: any) {
      showToast(`Error: ${err.message}`);
    } finally {
      setQueueBusy(false);
    }
  }

  if (bootError) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <div className="card-surface max-w-md p-6 text-center space-y-2">
          <h1 className="text-base font-bold text-rose-700">Backend API Unavailable</h1>
          <p className="text-xs text-slate-600">{bootError}</p>
          <p className="text-[11px] text-slate-400">Ensure the server is running via <code>npm run dev</code> or <code>npm start</code>.</p>
        </div>
      </div>
    );
  }

  if (!bootstrap) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F6F7F9]">
        <LoadingState message="Initializing Meridian Alignment Planner…" />
      </div>
    );
  }

  const persona = bootstrap.personas[activeRole];

  return (
    <div className="min-h-screen flex bg-[#F6F7F9]">
      {/* Mobile Sidebar Overlay */}
      {mobileMenu && (
        <div className="fixed inset-0 z-40 lg:hidden bg-slate-900/40" onClick={() => setMobileMenu(false)} />
      )}

      {/* Left Dark Slate Navigation Rail */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-60 bg-[#0F172A] text-slate-200 flex flex-col transition-transform duration-200 lg:static lg:translate-x-0 ${
          mobileMenu ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800/80">
          <div className="flex items-center gap-2.5">
            <div className="h-8 w-8 rounded-lg bg-teal-500/20 border border-teal-400/40 flex items-center justify-center">
              <Compass className="h-4.5 w-4.5 text-teal-300" />
            </div>
            <div>
              <div className="text-sm font-bold tracking-tight text-white">AlignIQ</div>
              <div className="text-[10px] text-slate-400 leading-none mt-0.5">Alignment Planner</div>
            </div>
          </div>
          <button
            onClick={() => setMobileMenu(false)}
            className="lg:hidden text-slate-400 hover:text-white"
            aria-label="Close navigation"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
          {["Plan", "Analyze", "Govern"].map((section) => (
            <div key={section}>
              <div className="px-3 mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                {section}
              </div>
              <div className="space-y-0.5">
                {NAV_ITEMS.filter((n) => n.section === section).map((item) => {
                  const Icon = item.icon;
                  const active = view === item.id;
                  return (
                    <button
                      key={item.id}
                      onClick={() => handleNavigate(item.id)}
                      className={`w-full flex items-center justify-between gap-2 rounded-lg px-3 py-2 text-xs font-medium transition-colors ${
                        active
                          ? "bg-teal-600/20 text-teal-200 border border-teal-500/30"
                          : "text-slate-300 hover:bg-slate-800/80 hover:text-white border border-transparent"
                      }`}
                    >
                      <span className="flex items-center gap-2.5">
                        <Icon className={`h-4 w-4 ${active ? "text-teal-300" : "text-slate-400"}`} />
                        {item.label}
                      </span>
                      {item.id === "approvals" && pendingApprovalCount > 0 && (
                        <span className="tabular-nums rounded-full bg-amber-500/20 border border-amber-400/30 text-amber-300 px-1.5 py-0.5 text-[10px] font-bold">
                          {pendingApprovalCount}
                        </span>
                      )}
                      {item.id === "data" && bootstrap.imputedCount > 0 && (
                        <span className="tabular-nums rounded-full bg-slate-800 text-slate-400 px-1.5 py-0.5 text-[10px]">
                          {bootstrap.imputedCount} imp
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="p-4 border-t border-slate-800/80 space-y-2 text-[11px]">
          <div className="rounded-lg bg-slate-800/60 border border-slate-700/60 p-2.5">
            <div className="font-semibold text-slate-200">{bootstrap.meta.organization}</div>
            <div className="text-[10px] text-slate-400 mt-0.5">
              {bootstrap.meta.totalStores} stores · {(bootstrap.meta.totalEstimatedCustomers / 1000).toFixed(0)}K members
            </div>
            <div className="mt-1.5 flex items-center justify-between text-[10px]">
              <span className="text-slate-400">Data Quality</span>
              <span className="tabular-nums font-bold text-emerald-400">{bootstrap.dataQualityScore}/100</span>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 h-14 border-b border-slate-200 bg-white/95 backdrop-blur px-4 lg:px-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setMobileMenu(true)}
              className="lg:hidden rounded-lg p-1.5 text-slate-600 hover:bg-slate-100"
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="hidden sm:flex items-center gap-2 text-xs text-slate-500">
              <span className="font-semibold text-slate-800">{bootstrap.meta.planningHorizon}</span>
              <span>·</span>
              <span className="truncate">AI-Driven Alignment Planner</span>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {/* Team Lens Switcher */}
            <div className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1">
              <span className="hidden md:inline text-[11px] font-medium text-slate-500">Team Lens:</span>
              <select
                value={activeRole}
                onChange={(e) => setActiveRole(e.target.value as TeamRole)}
                className="bg-transparent text-xs font-semibold text-slate-800 focus:outline-none cursor-pointer"
                aria-label="Switch team persona"
              >
                <option value="Executive">Executive (All Teams)</option>
                <option value="Marketing">Marketing</option>
                <option value="Merchandising">Merchandising</option>
                <option value="Store Ops">Store Ops</option>
              </select>
              <div
                title={`${persona.name} — ${persona.title}`}
                className="h-6 w-6 rounded-full bg-slate-900 text-white text-[10px] font-bold flex items-center justify-center shrink-0"
              >
                {persona.avatar}
              </div>
            </div>

            <button
              onClick={() => setCopilotOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-800 transition-colors shadow-xs"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Ask Planner</span>
            </button>
          </div>
        </header>

        {/* Scrollable Workspace */}
        <main className="flex-1 overflow-y-auto px-4 py-5 lg:px-6 lg:py-6 max-w-[1440px] w-full mx-auto">
          {view === "overview" && (
            <OverviewView
              objective={objective}
              activeRole={activeRole}
              onObjectiveChange={setObjective}
              onOpenRecById={openRecById}
              onOpenBudgetOptimizer={() => setOptimizerOpen(true)}
              onNavigate={handleNavigate}
            />
          )}
          {view === "recommendations" && (
            <RecommendationsView
              bootstrap={bootstrap}
              objective={objective}
              initialRegion={recFilterRegion}
              initialStatus={recFilterStatus}
              onObjectiveChange={setObjective}
              onInspect={(r) => setSelectedRec(r)}
              onSimulate={handleSimulateRec}
              onQueueApproval={openQueueModal}
            />
          )}
          {view === "simulator" && (
            <SimulatorView
              bootstrap={bootstrap}
              initialParams={simParams}
              onCreateCampaign={openQueueModal}
            />
          )}
          {view === "merch" && (
            <MerchMatrixView
              bootstrap={bootstrap}
              activeRole={activeRole}
              onSimulateCustom={handleSimulateCustom}
              onInventoryRebalanced={(msg) => {
                showToast(msg);
                setCampaignTick((t) => t + 1);
              }}
            />
          )}
          {view === "audience" && <AudienceRegionsView onNavigate={handleNavigate} />}
          {view === "approvals" && (
            <ApprovalsView
              activeRole={activeRole}
              initialCampaignId={selectedCampaignId}
              onSimulateParams={(p) => {
                setSimParams(p);
                setView("simulator");
              }}
              onCampaignsChanged={refreshPendingCount}
              refreshTick={campaignTick}
            />
          )}
          {view === "data" && <DataHubView />}
          {view === "logs" && <LogsView />}
        </main>
      </div>

      {/* Explainable Recommendation Drawer */}
      <RecommendationDrawer
        rec={selectedRec}
        onClose={() => setSelectedRec(null)}
        onSimulate={handleSimulateRec}
        onQueueApproval={openQueueModal}
      />

      {/* AI Copilot Drawer */}
      <CopilotDrawer
        open={copilotOpen}
        onClose={() => setCopilotOpen(false)}
        onNavigate={handleNavigate}
      />

      {/* AI Portfolio Budget Optimizer Modal */}
      <BudgetOptimizerModal
        open={optimizerOpen}
        objective={objective}
        activeRole={activeRole}
        onClose={() => setOptimizerOpen(false)}
        onQueued={(count) => {
          setCampaignTick((t) => t + 1);
          refreshPendingCount();
          setView("approvals");
          showToast(`Queued ${count} optimal draft campaign(s) for review`);
        }}
      />

      {/* Queue Campaign to Approval Modal */}
      {queueRec && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-[1px]" onClick={() => setQueueRec(null)} />
          <form
            onSubmit={confirmQueueCampaign}
            className="relative z-10 w-full max-w-lg rounded-2xl bg-white border border-slate-200 shadow-2xl p-5 space-y-4 animate-fade-up"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <StatusBadge status={queueRec.status} compact />
                  <span className="text-[11px] font-mono text-slate-400">
                    Profit {fmtSignedCurrency(queueRec.metrics.incrementalGrossProfit, true)} · Risk {queueRec.metrics.stockoutProb}%
                  </span>
                </div>
                <h3 className="text-base font-bold text-slate-900">Send to Campaign Approval Workflow</h3>
              </div>
              <button type="button" onClick={() => setQueueRec(null)} className="text-slate-400 hover:text-slate-700">
                <X className="h-4.5 w-4.5" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-medium text-slate-600 mb-1">Campaign Name</label>
                <input
                  required
                  value={queueName}
                  onChange={(e) => setQueueName(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 focus:border-teal-500 focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-600 mb-1">Planned Start Date</label>
                  <input
                    type="date"
                    required
                    value={queueStartDate}
                    onChange={(e) => setQueueStartDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 focus:border-teal-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-600 mb-1">Submitting As</label>
                  <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-semibold text-slate-700">
                    {persona.name} ({activeRole})
                  </div>
                </div>
              </div>
              <div>
                <label className="block font-medium text-slate-600 mb-1">Kickoff Note for Reviewers</label>
                <textarea
                  rows={2}
                  value={queueNote}
                  onChange={(e) => setQueueNote(e.target.value)}
                  placeholder="Share context for Marketing, Merchandising & Store Ops…"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 focus:border-teal-500 focus:outline-none"
                />
              </div>
              <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={queueSubmitNow}
                  onChange={(e) => setQueueSubmitNow(e.target.checked)}
                  className="accent-teal-700"
                />
                Submit immediately for cross-functional review (otherwise save as Draft)
              </label>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setQueueRec(null)}
                className="rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={queueBusy}
                className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
              >
                <Send className="h-3.5 w-3.5" />
                {queueBusy ? "Saving…" : queueSubmitNow ? "Submit for Review" : "Save Draft"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Subtle Toast */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 rounded-xl bg-slate-900 text-white px-4 py-2.5 text-xs font-medium shadow-xl border border-slate-700 animate-fade-up">
          {toast}
        </div>
      )}
    </div>
  );
}
