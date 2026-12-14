import type {
  BootstrapData,
  Campaign,
  CopilotResponse,
  Objective,
  Recommendation,
  ReviewTeam,
  SimParams,
  TeamRole,
} from "./types";

async function req<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: { "Content-Type": "application/json", ...(init?.headers || {}) },
    ...init,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error || `Request failed (${res.status})`);
  }
  return data as T;
}

export const api = {
  bootstrap: () => req<BootstrapData>("/api/bootstrap"),
  dashboard: (objective: Objective) => req<any>(`/api/dashboard?objective=${encodeURIComponent(objective)}`),
  recommendations: (params: Record<string, string>) => {
    const qs = new URLSearchParams(params).toString();
    return req<{ summary: any; recommendations: Recommendation[] }>(`/api/recommendations?${qs}`);
  },
  simulate: (params: SimParams) =>
    req<{ proposed: Recommendation; baseline: Recommendation; optimal: Recommendation | null }>(
      "/api/recommendations/simulate",
      { method: "POST", body: JSON.stringify(params) }
    ),
  catalogMatrix: (category = "ALL") =>
    req<any>(`/api/catalog-matrix?category=${encodeURIComponent(category)}`),
  segments: () => req<any>("/api/segments"),
  regions: () => req<any>("/api/regions"),
  history: () => req<any>("/api/history"),
  dataPipeline: () => req<any>("/api/data-pipeline"),
  reprocess: () => req<any>("/api/reprocess", { method: "POST" }),
  campaigns: () => req<{ campaigns: Campaign[]; personas: any }>("/api/campaigns"),
  createCampaign: (payload: {
    name?: string;
    recId?: string | null;
    ownerRole: TeamRole;
    startDate?: string;
    seasonLabel?: string;
    priority?: string;
    submitForReview?: boolean;
    note?: string;
    params: SimParams;
  }) => req<{ campaign: Campaign }>("/api/campaigns", { method: "POST", body: JSON.stringify(payload) }),
  reviewCampaign: (
    id: string,
    payload: { team: ReviewTeam; decision: "approved" | "changes_requested" | "rejected"; note: string; overrideConfirmed: boolean }
  ) => req<{ campaign: Campaign }>(`/api/campaigns/${id}/review`, { method: "POST", body: JSON.stringify(payload) }),
  updateCampaignStatus: (id: string, payload: { status: string; role: TeamRole; startDate?: string }) =>
    req<{ campaign: Campaign }>(`/api/campaigns/${id}/status`, { method: "PATCH", body: JSON.stringify(payload) }),
  addComment: (id: string, payload: { text: string; role: TeamRole }) =>
    req<{ campaign: Campaign }>(`/api/campaigns/${id}/comments`, { method: "POST", body: JSON.stringify(payload) }),
  deleteCampaign: (id: string) => req<{ ok: boolean }>(`/api/campaigns/${id}`, { method: "DELETE" }),
  copilot: (question: string) =>
    req<CopilotResponse>("/api/copilot", { method: "POST", body: JSON.stringify({ question }) }),
  resetState: () => req<{ ok: boolean }>("/api/reset-state", { method: "POST" }),
}; 
