import React from "react";
import { AlertTriangle, CheckCircle2, ShieldAlert, Loader2 } from "lucide-react";
import { statusMeta, scoreBarColor } from "../utils";

export function StatusBadge({
  status,
  compact = false,
}: {
  status: "recommended" | "caution" | "blocked";
  compact?: boolean;
}) {
  const m = statusMeta(status);
  const Icon = status === "recommended" ? CheckCircle2 : status === "caution" ? AlertTriangle : ShieldAlert;
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border font-medium ${m.bg} ${m.text} ${m.border} ${
        compact ? "px-2 py-0.5 text-[11px]" : "px-2.5 py-0.5 text-xs"
      }`}
    >
      <Icon className="h-3 w-3 shrink-0" />
      {m.label}
    </span>
  );
}

export function ScoreRing({
  score,
  size = 56,
  stroke = 5,
  label,
}: {
  score: number;
  size?: number;
  stroke?: number;
  label?: string;
}) {
  const clamped = Math.max(0, Math.min(100, score));
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const offset = circ * (1 - clamped / 100);
  const color = clamped >= 76 ? "#059669" : clamped >= 58 ? "#D97706" : "#DC2626";

  return (
    <div className="inline-flex flex-col items-center gap-1">
      <div className="relative" style={{ width: size, height: size }}>
        <svg width={size} height={size} className="-rotate-90">
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke="#E5E7EB"
            strokeWidth={stroke}
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke={color}
            strokeWidth={stroke}
            strokeDasharray={circ}
            strokeDashoffset={offset}
            strokeLinecap="round"
            className="transition-all duration-500"
          />
        </svg>
        <div className="absolute inset-0 flex items-center justify-center">
          <span className="tabular-nums text-xs font-bold text-slate-900">{Math.round(clamped)}</span>
        </div>
      </div>
      {label && <span className="text-[11px] font-medium text-slate-500">{label}</span>}
    </div>
  );
}

export function TeamScoresStrip({
  scores,
}: {
  scores: { marketing: number; merchandising: number; storeOps: number };
}) {
  const items = [
    { key: "Mktg", val: scores.marketing },
    { key: "Merch", val: scores.merchandising },
    { key: "Ops", val: scores.storeOps },
  ];
  return (
    <div className="flex items-center gap-2">
      {items.map((it) => (
        <div key={it.key} className="flex flex-col min-w-[50px]">
          <div className="flex items-center justify-between text-[10px] text-slate-500 mb-0.5">
            <span>{it.key}</span>
            <span className="tabular-nums font-semibold text-slate-700">{it.val}</span>
          </div>
          <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-300 ${scoreBarColor(it.val)}`}
              style={{ width: `${Math.max(6, Math.min(100, it.val))}%` }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}

export function KpiCard({
  label,
  value,
  sublabel,
  badge,
  badgeTone = "neutral",
  icon,
  onClick,
}: {
  label: string;
  value: string;
  sublabel?: string;
  badge?: string;
  badgeTone?: "emerald" | "amber" | "rose" | "teal" | "neutral";
  icon?: React.ReactNode;
  onClick?: () => void;
}) {
  const tones = {
    emerald: "bg-emerald-50 text-emerald-700 border-emerald-200",
    amber: "bg-amber-50 text-amber-700 border-amber-200",
    rose: "bg-rose-50 text-rose-700 border-rose-200",
    teal: "bg-teal-50 text-teal-700 border-teal-200",
    neutral: "bg-slate-100 text-slate-600 border-slate-200",
  };
  return (
    <div
      onClick={onClick}
      className={`card-surface p-4 flex flex-col justify-between gap-2 transition-all ${
        onClick ? "cursor-pointer hover:border-teal-300 hover:shadow-sm" : ""
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <span className="text-xs font-medium text-slate-500">{label}</span>
        {icon && <div className="text-slate-400 shrink-0">{icon}</div>}
      </div>
      <div className="flex items-baseline justify-between gap-2">
        <span className="tabular-nums text-2xl font-bold tracking-tight text-slate-900">
          {value}
        </span>
        {badge && (
          <span className={`text-[11px] font-medium px-2 py-0.5 rounded-full border whitespace-nowrap ${tones[badgeTone]}`}>
            {badge}
          </span>
        )}
      </div>
      {sublabel && <p className="text-[11px] text-slate-500 leading-snug">{sublabel}</p>}
    </div>
  );
}

export function LoadingState({ message = "Analyzing retail signals…" }: { message?: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-20 gap-3 text-slate-500">
      <Loader2 className="h-6 w-6 animate-spin text-teal-600" />
      <span className="text-sm font-medium">{message}</span>
    </div>
  );
}

export function SectionHeader({
  title,
  subtitle,
  right,
}: {
  title: string;
  subtitle?: string;
  right?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3 mb-4">
      <div>
        <h2 className="text-base font-semibold text-slate-900">{title}</h2>
        {subtitle && <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>}
      </div>
      {right}
    </div>
  );
}
