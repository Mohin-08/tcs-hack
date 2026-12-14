import React, { useEffect, useState } from "react";
import {
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Clock,
  Calendar,
  List,
  Download,
  MessageSquare,
  ShieldAlert,
  Send,
  Database,
  SlidersHorizontal,
  Trash2,
} from "lucide-react";
import { api } from "../api";
import type { Campaign, ReviewTeam, SimParams, TeamRole } from "../types";
import { campaignStatusStyle, fmtDate, fmtSignedCurrency } from "../utils";
import { LoadingState, SectionHeader, StatusBadge } from "../components/ui";

interface Props {
  activeRole: TeamRole;
  initialCampaignId?: string | null;
  onSimulateParams: (params: SimParams) => void;
  onCampaignsChanged: () => void;
  refreshTick: number;
}

const TEAMS: ReviewTeam[] = ["Marketing", "Merchandising", "Store Ops"];

function DecisionIcon({ decision }: { decision: string }) {
  if (decision === "approved") return <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />;
  if (decision === "changes_requested") return <AlertTriangle className="h-3.5 w-3.5 text-amber-600" />;
  if (decision === "rejected") return <XCircle className="h-3.5 w-3.5 text-rose-600" />;
  return <Clock className="h-3.5 w-3.5 text-slate-400" />;
}

export function ApprovalsView({
  activeRole,
  initialCampaignId,
  onSimulateParams,
  onCampaignsChanged,
  refreshTick,
}: Props) {
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [loading, setLoading] = useState(true);
  const [mode, setMode] = useState<"workflow" | "calendar">("workflow");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [selectedId, setSelectedId] = useState<string | null>(initialCampaignId || null);

  // Review form state
  const [reviewTeam, setReviewTeam] = useState<ReviewTeam>(
    activeRole === "Executive" ? "Store Ops" : activeRole
  );
  const [reviewNote, setReviewNote] = useState("");
  const [overrideConfirmed, setOverrideConfirmed] = useState(false);
  const [commentText, setCommentText] = useState("");
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: "ok" | "err"; text: string } | null>(null);

  useEffect(() => {
    if (activeRole !== "Executive") setReviewTeam(activeRole);
  }, [activeRole]);

  async function load() {
    setLoading(true);
    try {
      const res = await api.campaigns();
      setCampaigns(res.campaigns);
      if (initialCampaignId) setSelectedId(initialCampaignId);
      else if (!selectedId && res.campaigns.length) setSelectedId(res.campaigns[0].id);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, [refreshTick, initialCampaignId]);

  if (loading && !campaigns.length) {
    return <LoadingState message="Loading cross-functional approval pipeline…" />;
  }

  const filtered =
    statusFilter === "ALL"
      ? campaigns
      : campaigns.filter((c) => c.status === statusFilter);
  const selected = campaigns.find((c) => c.id === selectedId) || filtered[0] || null;
  const requiresOverride = selected
    ? selected.aiStatus === "blocked" || selected.metrics.stockoutProb >= 35
    : false;

  async function handleReview(decision: "approved" | "changes_requested" | "rejected") {
    if (!selected) return;
    setBusy(true);
    setFeedback(null);
    try {
      const res = await api.reviewCampaign(selected.id, {
        team: reviewTeam,
        decision,
        note: reviewNote,
        overrideConfirmed,
      });
      setCampaigns((prev) => prev.map((c) => (c.id === selected.id ? res.campaign : c)));
      setReviewNote("");
      setOverrideConfirmed(false);
      setFeedback({
        tone: "ok",
        text: `${reviewTeam} recorded "${decision.replace("_", " ")}" → Status is now ${res.campaign.status}.`,
      });
      onCampaignsChanged();
    } catch (e: any) {
      setFeedback({ tone: "err", text: e.message });
    } finally {
      setBusy(false);
    }
  }

  async function handleStatus(status: string) {
    if (!selected) return;
    setBusy(true);
    setFeedback(null);
    try {
      const res = await api.updateCampaignStatus(selected.id, { status, role: activeRole });
      setCampaigns((prev) => prev.map((c) => (c.id === selected.id ? res.campaign : c)));
      setFeedback({ tone: "ok", text: `Campaign status updated to ${status}.` });
      onCampaignsChanged();
    } catch (e: any) {
      setFeedback({ tone: "err", text: e.message });
    } finally {
      setBusy(false);
    }
  }

  async function handleComment(e: React.FormEvent) {
    e.preventDefault();
    if (!selected || !commentText.trim()) return;
    setBusy(true);
    try {
      const res = await api.addComment(selected.id, { text: commentText, role: activeRole });
      setCampaigns((prev) => prev.map((c) => (c.id === selected.id ? res.campaign : c)));
      setCommentText("");
    } catch (err: any) {
      setFeedback({ tone: "err", text: err.message });
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete(id: string) {
    setBusy(true);
    try {
      await api.deleteCampaign(id);
      const next = campaigns.filter((c) => c.id !== id);
      setCampaigns(next);
      setSelectedId(next[0]?.id || null);
      onCampaignsChanged();
    } finally {
      setBusy(false);
    }
  }

  // Calendar Timeline range: Dec 14, 2026 -> Jan 20, 2027 (38 days)
  const calStart = Date.UTC(2026, 11, 14);
  const calDays = 38;
  const calTicks = [0, 7, 14, 21, 28, 35].map((off) => {
    const d = new Date(calStart + off * 86400000);
    return { off, label: d.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" }) };
  });

  function barBounds(c: Campaign) {
    const s = new Date(`${c.startDate}T00:00:00Z`).getTime();
    const e = new Date(`${c.endDate}T00:00:00Z`).getTime();
    const startOff = Math.max(0, (s - calStart) / 86400000);
    const endOff = Math.min(calDays, (e - calStart) / 86400000 + 1);
    return { leftPct: (startOff / calDays) * 100, widthPct: Math.max(3, ((endOff - startOff) / calDays) * 100) };
  }

  return (
    <div className="space-y-5 animate-fade-up">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight">Campaign Approvals & Calendar</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Shared launch governance requiring explicit sign-off from Marketing, Merchandising, and Store Operations.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1">
            <button
              onClick={() => setMode("workflow")}
              className={`inline-flex items-center gap-1 rounded-lg px-3 py-1 text-xs font-medium ${
                mode === "workflow" ? "bg-teal-700 text-white" : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              <List className="h-3.5 w-3.5" /> Approval Queue
            </button>
            <button
              onClick={() => setMode("calendar")}
              className={`inline-flex items-center gap-1 rounded-lg px-3 py-1 text-xs font-medium ${
                mode === "calendar" ? "bg-teal-700 text-white" : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              <Calendar className="h-3.5 w-3.5" /> Timeline
            </button>
          </div>
          <a
            href="/api/campaigns/export"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5" /> Export CSV
          </a>
        </div>
      </div>

      {/* Status filter pills */}
      <div className="flex flex-wrap gap-1.5">
        {["ALL", "Draft", "In Review", "Changes Requested", "Approved", "Scheduled", "Rejected"].map((st) => {
          const count = st === "ALL" ? campaigns.length : campaigns.filter((c) => c.status === st).length;
          return (
            <button
              key={st}
              onClick={() => setStatusFilter(st)}
              className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                statusFilter === st
                  ? "bg-slate-900 text-white border-slate-900"
                  : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
              }`}
            >
              {st} <span className="opacity-70 tabular-nums ml-1">{count}</span>
            </button>
          );
        })}
      </div>

      {mode === "calendar" ? (
        <section className="card-surface p-5">
          <SectionHeader
            title="Seasonal Promotion Schedule (Dec 2026 – Jan 2027)"
            subtitle="Click any timeline bar to open its cross-functional approval & audit record."
          />
          <div className="overflow-x-auto">
            <div className="min-w-[700px] space-y-2.5">
              {/* Header ruler */}
              <div className="flex">
                <div className="w-60 shrink-0 text-[11px] font-semibold text-slate-500">Campaign / Region</div>
                <div className="flex-1 relative h-6 border-b border-slate-200">
                  {calTicks.map((t) => (
                    <div
                      key={t.off}
                      className="absolute top-0 text-[10px] font-medium text-slate-400"
                      style={{ left: `${(t.off / calDays) * 100}%` }}
                    >
                      {t.label}
                    </div>
                  ))}
                </div>
              </div>
              {filtered.map((c) => {
                const { leftPct, widthPct } = barBounds(c);
                const barColor =
                  c.status === "Scheduled"
                    ? "bg-teal-600"
                    : c.status === "Approved"
                      ? "bg-emerald-600"
                      : c.status === "Changes Requested"
                        ? "bg-amber-500"
                        : c.status === "Rejected"
                          ? "bg-rose-500"
                          : c.status === "In Review"
                            ? "bg-blue-600"
                            : "bg-slate-400";
                return (
                  <div key={c.id} className="flex items-center">
                    <div className="w-60 shrink-0 pr-3">
                      <div className="text-xs font-semibold text-slate-900 truncate">{c.name}</div>
                      <div className="text-[10px] text-slate-500">{c.regionName} · {fmtDate(c.startDate)}–{fmtDate(c.endDate)}</div>
                    </div>
                    <div className="flex-1 relative h-9 bg-slate-50 rounded-lg border border-slate-100">
                      <button
                        onClick={() => {
                          setSelectedId(c.id);
                          setMode("workflow");
                        }}
                        style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                        className={`absolute top-1.5 bottom-1.5 rounded-md ${barColor} text-white text-[10px] font-semibold px-2 truncate text-left hover:brightness-110 transition-all shadow-xs`}
                      >
                        {c.status} · {fmtSignedCurrency(c.metrics.incrementalGrossProfit, true)}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          {/* Left List */}
          <div className="xl:col-span-5 space-y-2.5">
            {filtered.map((c) => {
              const active = selected?.id === c.id;
              return (
                <button
                  key={c.id}
                  onClick={() => {
                    setSelectedId(c.id);
                    setFeedback(null);
                  }}
                  className={`w-full text-left card-surface p-4 transition-all ${
                    active ? "ring-2 ring-teal-600 border-teal-500" : "hover:border-slate-300"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="font-mono text-[10px] font-semibold text-slate-400">{c.id}</span>
                    <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${campaignStatusStyle(c.status)}`}>
                      {c.status}
                    </span>
                  </div>
                  <div className="text-sm font-bold text-slate-900 leading-snug">{c.name}</div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    {c.regionName} · {c.segmentName} · {fmtDate(c.startDate)}–{fmtDate(c.endDate)}
                  </div>
                  <div className="mt-2.5 pt-2.5 border-t border-slate-100 flex items-center justify-between">
                    <div className="flex items-center gap-2.5 text-[10px] text-slate-600">
                      {TEAMS.map((t) => (
                        <span key={t} className="inline-flex items-center gap-1 font-medium">
                          <DecisionIcon decision={c.approvals[t].decision} />
                          {t === "Store Ops" ? "Ops" : t === "Merchandising" ? "Merch" : "Mktg"}
                        </span>
                      ))}
                    </div>
                    <span className={`tabular-nums text-xs font-bold ${c.metrics.incrementalGrossProfit >= 0 ? "text-emerald-700" : "text-rose-700"}`}>
                      {fmtSignedCurrency(c.metrics.incrementalGrossProfit, true)}
                    </span>
                  </div>
                </button>
              );
            })}
            {!filtered.length && (
              <div className="card-surface p-8 text-center text-xs text-slate-500">
                No campaigns in this status.
              </div>
            )}
          </div>

          {/* Right Detail & Sign-Off Panel */}
          <div className="xl:col-span-7">
            {selected ? (
              <div className="card-surface p-5 space-y-5">
                {/* Header */}
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 mb-1">
                      <span className="font-mono text-[11px] font-semibold text-slate-400">{selected.id}</span>
                      <span className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full border ${campaignStatusStyle(selected.status)}`}>
                        {selected.status}
                      </span>
                      <StatusBadge status={selected.aiStatus} compact />
                      {selected.imputedFlag && (
                        <span className="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-800 font-semibold">
                          <Database className="h-3 w-3" /> Cycle Count Needed
                        </span>
                      )}
                    </div>
                    <h2 className="text-lg font-bold text-slate-900">{selected.name}</h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {selected.productName} ({selected.params.sku}) · {selected.regionName} · {selected.segmentName} ·{" "}
                      {selected.params.promoType} ({selected.params.discountPct}%) · {selected.params.channel} ·{" "}
                      {fmtDate(selected.startDate)}–{fmtDate(selected.endDate)}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => onSimulateParams(selected.params)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      <SlidersHorizontal className="h-3.5 w-3.5" /> Simulate
                    </button>
                    <button
                      onClick={() => handleDelete(selected.id)}
                      className="rounded-lg border border-slate-200 p-1.5 text-slate-400 hover:text-rose-600 hover:border-rose-200"
                      title="Delete campaign"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {/* Snapshot Metrics */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 tabular-nums">
                  <div className="rounded-xl bg-slate-50 border border-slate-100 p-3">
                    <div className="text-[10px] text-slate-500 uppercase">Net Profit</div>
                    <div className={`text-base font-bold ${selected.metrics.incrementalGrossProfit >= 0 ? "text-emerald-700" : "text-rose-700"}`}>
                      {fmtSignedCurrency(selected.metrics.incrementalGrossProfit, true)}
                    </div>
                  </div>
                  <div className="rounded-xl bg-slate-50 border border-slate-100 p-3">
                    <div className="text-[10px] text-slate-500 uppercase">Eff. Margin</div>
                    <div className={`text-base font-bold ${selected.metrics.effectiveGrossMarginPct >= selected.metrics.marginFloorPct ? "text-slate-900" : "text-rose-700"}`}>
                      {selected.metrics.effectiveGrossMarginPct}%
                    </div>
                    <div className="text-[10px] text-slate-400">flr {selected.metrics.marginFloorPct}%</div>
                  </div>
                  <div className="rounded-xl bg-slate-50 border border-slate-100 p-3">
                    <div className="text-[10px] text-slate-500 uppercase">Stockout Risk</div>
                    <div className={`text-base font-bold ${selected.metrics.stockoutProb < 20 ? "text-emerald-700" : selected.metrics.stockoutProb < 42 ? "text-amber-700" : "text-rose-700"}`}>
                      {selected.metrics.stockoutProb}%
                    </div>
                  </div>
                  <div className="rounded-xl bg-slate-50 border border-slate-100 p-3">
                    <div className="text-[10px] text-slate-500 uppercase">AI Score</div>
                    <div className="text-base font-bold text-slate-900">{selected.compositeScore}/100</div>
                  </div>
                </div>

                {/* Tri-Team Sign-Off Matrix */}
                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2.5">
                    Tri-Team Sign-Off Matrix
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    {TEAMS.map((t) => {
                      const ap = selected.approvals[t];
                      const roleScope =
                        t === "Marketing"
                          ? "Audience & Channel Fit"
                          : t === "Merchandising"
                            ? "Margin & Allocation"
                            : "Stock, Signage & Labor";
                      return (
                        <div
                          key={t}
                          className={`rounded-xl border p-3 ${
                            ap.decision === "approved"
                              ? "bg-emerald-50/50 border-emerald-200"
                              : ap.decision === "changes_requested"
                                ? "bg-amber-50/60 border-amber-200"
                                : ap.decision === "rejected"
                                  ? "bg-rose-50/60 border-rose-200"
                                  : "bg-slate-50/70 border-slate-200"
                          }`}
                        >
                          <div className="flex items-center justify-between mb-1">
                            <span className="text-xs font-bold text-slate-900">{t}</span>
                            <DecisionIcon decision={ap.decision} />
                          </div>
                          <div className="text-[10px] text-slate-500 mb-1.5">{roleScope}</div>
                          <div className="text-[11px] font-semibold capitalize text-slate-800">
                            {ap.decision.replace("_", " ")}
                          </div>
                          {ap.by && (
                            <div className="text-[10px] text-slate-500">{ap.by} · {fmtDate(ap.at)}</div>
                          )}
                          {ap.note && (
                            <p className="text-[11px] text-slate-600 mt-1.5 leading-snug italic">“{ap.note}”</p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Action Panel */}
                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-900">Record Team Decision</span>
                    <div className="flex items-center gap-1.5 text-xs">
                      <span className="text-slate-500">Reviewing as:</span>
                      <select
                        value={reviewTeam}
                        onChange={(e) => setReviewTeam(e.target.value as ReviewTeam)}
                        className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold"
                      >
                        {TEAMS.map((t) => (
                          <option key={t} value={t}>{t}</option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {requiresOverride && (
                    <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 flex items-start gap-2.5 text-xs text-rose-900">
                      <ShieldAlert className="h-4 w-4 text-rose-600 shrink-0 mt-0.5" />
                      <div className="space-y-1.5">
                        <div className="font-semibold">
                          High-Risk Governance Guardrail Active (AI status: {selected.aiStatus}, Risk: {selected.metrics.stockoutProb}%)
                        </div>
                        <label className="flex items-center gap-2 cursor-pointer text-[11px]">
                          <input
                            type="checkbox"
                            checked={overrideConfirmed}
                            onChange={(e) => setOverrideConfirmed(e.target.checked)}
                            className="accent-rose-600"
                          />
                          I acknowledge the operational/margin risk and am documenting a rationale to approve anyway.
                        </label>
                      </div>
                    </div>
                  )}

                  <textarea
                    value={reviewNote}
                    onChange={(e) => setReviewNote(e.target.value)}
                    rows={2}
                    placeholder="Add review note, cycle-count confirmation, or change request rationale…"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs focus:border-teal-500 focus:outline-none"
                  />

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap gap-2">
                      <button
                        disabled={busy}
                        onClick={() => handleReview("approved")}
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" /> Approve
                      </button>
                      <button
                        disabled={busy}
                        onClick={() => handleReview("changes_requested")}
                        className="inline-flex items-center gap-1 rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-600 disabled:opacity-50"
                      >
                        <AlertTriangle className="h-3.5 w-3.5" /> Request Changes
                      </button>
                      <button
                        disabled={busy}
                        onClick={() => handleReview("rejected")}
                        className="inline-flex items-center gap-1 rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
                      >
                        <XCircle className="h-3.5 w-3.5" /> Reject
                      </button>
                    </div>

                    <div className="flex gap-2">
                      {selected.status === "Draft" && (
                        <button
                          disabled={busy}
                          onClick={() => handleStatus("In Review")}
                          className="rounded-lg border border-blue-300 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-800 hover:bg-blue-100"
                        >
                          Submit for Review
                        </button>
                      )}
                      {selected.status === "Approved" && (
                        <button
                          disabled={busy}
                          onClick={() => handleStatus("Scheduled")}
                          className="rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-800"
                        >
                          Schedule Launch
                        </button>
                      )}
                    </div>
                  </div>

                  {feedback && (
                    <div
                      className={`rounded-lg px-3 py-2 text-xs font-medium border ${
                        feedback.tone === "ok"
                          ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                          : "bg-rose-50 border-rose-200 text-rose-800"
                      }`}
                    >
                      {feedback.text}
                    </div>
                  )}
                </div>

                {/* Comments & Audit Trail */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
                  <div className="space-y-2.5">
                    <h4 className="text-xs font-semibold text-slate-800 flex items-center gap-1.5">
                      <MessageSquare className="h-3.5 w-3.5 text-slate-500" /> Team Discussion ({selected.comments.length})
                    </h4>
                    <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                      {selected.comments.length === 0 ? (
                        <p className="text-[11px] text-slate-400">No comments yet.</p>
                      ) : (
                        selected.comments.map((cm) => (
                          <div key={cm.id} className="rounded-lg border border-slate-200 bg-white p-2.5 text-xs">
                            <div className="flex justify-between text-[10px] text-slate-500 mb-0.5">
                              <span className="font-semibold text-slate-700">{cm.author} · {cm.role}</span>
                              <span>{fmtDate(cm.at)}</span>
                            </div>
                            <p className="text-slate-700 leading-snug">{cm.text}</p>
                          </div>
                        ))
                      )}
                    </div>
                    <form onSubmit={handleComment} className="flex gap-1.5">
                      <input
                        value={commentText}
                        onChange={(e) => setCommentText(e.target.value)}
                        placeholder={`Comment as ${activeRole}…`}
                        className="flex-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs focus:outline-none focus:border-teal-500"
                      />
                      <button
                        type="submit"
                        disabled={busy || !commentText.trim()}
                        className="rounded-lg bg-slate-900 px-2.5 py-1.5 text-white hover:bg-teal-800 disabled:opacity-40"
                      >
                        <Send className="h-3.5 w-3.5" />
                      </button>
                    </form>
                  </div>

                  <div className="space-y-2.5">
                    <h4 className="text-xs font-semibold text-slate-800">Immutable Audit Trail</h4>
                    <ol className="space-y-2 max-h-56 overflow-y-auto pr-1 border-l-2 border-slate-200 pl-3 ml-1">
                      {selected.auditTrail.map((ev, i) => (
                        <li key={i} className="text-[11px] relative">
                          <span className="absolute -left-[17px] top-1 h-2 w-2 rounded-full bg-teal-600" />
                          <div className="font-medium text-slate-800">{ev.action}</div>
                          <div className="text-[10px] text-slate-400">
                            {ev.actor} · {fmtDate(ev.at)}
                          </div>
                        </li>
                      ))}
                    </ol>
                  </div>
                </div>
              </div>
            ) : (
              <div className="card-surface p-12 text-center text-sm text-slate-500">
                Select a campaign on the left to review approvals.
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
