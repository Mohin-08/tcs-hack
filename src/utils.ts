export function fmtCurrency(val: number, compact = false): string {
  const abs = Math.abs(val);
  const sign = val < 0 ? "-" : "";
  if (compact && abs >= 1_000_000) return `${sign}$${(abs / 1_000_000).toFixed(2)}M`;
  if (compact && abs >= 1_000) return `${sign}$${(abs / 1_000).toFixed(abs >= 100_000 ? 0 : 1)}K`;
  return `${sign}$${Math.round(abs).toLocaleString("en-US")}`;
}

export function fmtSignedCurrency(val: number, compact = false): string {
  return val > 0 ? `+${fmtCurrency(val, compact)}` : fmtCurrency(val, compact);
}

export function fmtDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso.length === 10 ? `${iso}T00:00:00Z` : iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
}

export function statusMeta(status: "recommended" | "caution" | "blocked") {
  if (status === "recommended") {
    return {
      label: "Aligned",
      bg: "bg-emerald-50",
      text: "text-emerald-700",
      border: "border-emerald-200",
      dot: "bg-emerald-500",
      hex: "#059669",
    };
  }
  if (status === "caution") {
    return {
      label: "Caution",
      bg: "bg-amber-50",
      text: "text-amber-700",
      border: "border-amber-200",
      dot: "bg-amber-500",
      hex: "#D97706",
    };
  }
  return {
    label: "Blocked",
    bg: "bg-rose-50",
    text: "text-rose-700",
    border: "border-rose-200",
    dot: "bg-rose-500",
    hex: "#DC2626",
  };
}

export function campaignStatusStyle(status: string) {
  switch (status) {
    case "Scheduled":
      return "bg-teal-50 text-teal-700 border-teal-200";
    case "Approved":
      return "bg-emerald-50 text-emerald-700 border-emerald-200";
    case "In Review":
      return "bg-blue-50 text-blue-700 border-blue-200";
    case "Changes Requested":
      return "bg-amber-50 text-amber-700 border-amber-200";
    case "Rejected":
      return "bg-rose-50 text-rose-700 border-rose-200";
    default:
      return "bg-slate-100 text-slate-600 border-slate-200";
  }
}

export function stockHealthMeta(health: string) {
  switch (health) {
    case "critical_low":
      return { label: "Critical Low", bg: "bg-rose-100 text-rose-800 border-rose-200", cellBg: "#FEE2E2", cellText: "#991B1B" };
    case "low_watch":
      return { label: "Low Watch", bg: "bg-amber-100 text-amber-800 border-amber-200", cellBg: "#FEF3C7", cellText: "#92400E" };
    case "severe_excess":
      return { label: "Severe Excess", bg: "bg-sky-100 text-sky-900 border-sky-300", cellBg: "#DBEAFE", cellText: "#1E40AF" };
    case "overstock":
      return { label: "Overstock", bg: "bg-teal-50 text-teal-800 border-teal-200", cellBg: "#CCFBF1", cellText: "#115E59" };
    default:
      return { label: "Healthy", bg: "bg-emerald-50 text-emerald-800 border-emerald-200", cellBg: "#DCFCE7", cellText: "#166534" };
  }
}

export function scoreColor(score: number): string {
  if (score >= 76) return "text-emerald-700";
  if (score >= 58) return "text-amber-700";
  return "text-rose-700";
}

export function scoreBarColor(score: number): string {
  if (score >= 76) return "bg-emerald-500";
  if (score >= 58) return "bg-amber-500";
  return "bg-rose-500";
}
