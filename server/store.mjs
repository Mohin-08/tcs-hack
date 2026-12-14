import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { simulatePromotion, buildIndex } from "./aiEngine.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const STATE_PATH = path.join(ROOT, "data", "state.json");

export const TEAM_PERSONAS = {
  Executive: { name: "Elena Brooks", role: "Executive", title: "SVP Omnichannel Planning", avatar: "EB" },
  Marketing: { name: "Maya Chen", role: "Marketing", title: "VP Growth & Loyalty", avatar: "MC" },
  Merchandising: { name: "Priya Nair", role: "Merchandising", title: "Director Merchandising & Pricing", avatar: "PN" },
  "Store Ops": { name: "David Park", role: "Store Ops", title: "Director Regional Store Operations", avatar: "DP" },
};

function makeSeedCampaign(dataset, idx, spec) {
  const sim = simulatePromotion(dataset, spec.params, { idx });
  return {
    id: spec.id,
    recId: spec.params.id || null,
    name: spec.name,
    owner: spec.owner,
    ownerRole: spec.ownerRole,
    status: spec.status,
    startDate: spec.startDate,
    endDate: spec.endDate,
    seasonLabel: spec.seasonLabel,
    priority: spec.priority,
    createdAt: spec.createdAt,
    updatedAt: spec.updatedAt,
    // Snapshot of promotion parameters so team can re-simulate / compare
    params: {
      sku: sim.sku,
      companionSku: sim.companionSku,
      regionId: sim.regionId,
      segmentId: sim.segmentId,
      promoType: sim.promoType,
      discountPct: sim.discountPct,
      durationDays: sim.durationDays,
      channel: sim.channel,
      marketingSpend: sim.marketingSpend,
      objective: sim.objective,
      safetyStockDays: sim.safetyStockDays,
    },
    productName: sim.productName,
    companionName: sim.companionName,
    category: sim.category,
    regionName: sim.regionName,
    segmentName: sim.segmentName,
    aiStatus: sim.status,
    compositeScore: sim.compositeScore,
    teamScores: sim.teamScores,
    metrics: sim.metrics,
    risks: sim.risks,
    whyRecommended: sim.whyRecommended,
    imputedFlag: sim.inventoryContext.imputed,
    approvals: spec.approvals,
    comments: spec.comments,
    auditTrail: spec.auditTrail,
  };
}

export function createInitialState(dataset) {
  const idx = buildIndex(dataset);
  const campaigns = [
    makeSeedCampaign(dataset, idx, {
      id: "CMP-2041",
      name: "Ceramic Mug + Burr Grinder Holiday Bundle",
      owner: "Maya Chen",
      ownerRole: "Marketing",
      status: "Scheduled",
      startDate: "2026-12-16",
      endDate: "2026-12-25",
      seasonLabel: "Holiday Peak",
      priority: "High",
      createdAt: "2026-12-08T10:15:00Z",
      updatedAt: "2026-12-12T16:40:00Z",
      params: { id: "REC-04", sku: "SKU-202", companionSku: "SKU-203", regionId: "MW-HUB", segmentId: "SEG-FAM", promoType: "Bundle", discountPct: 10, durationDays: 10, channel: "Omnichannel", marketingSpend: 3800, objective: "balanced" },
      approvals: {
        Marketing: { decision: "approved", by: "Maya Chen", at: "2026-12-09T11:20:00Z", note: "Strong weekend household lift aligned with holiday gift messaging." },
        Merchandising: { decision: "approved", by: "Priya Nair", at: "2026-12-10T15:05:00Z", note: "Clears surplus Mug Trio units while holding blended margin well above floor." },
        "Store Ops": { decision: "approved", by: "David Park", at: "2026-12-11T09:42:00Z", note: "Midwest Hub DC at 97% fill rate; end-cap signage kits confirmed." },
      },
      comments: [
        { id: "c-1", author: "Priya Nair", role: "Merchandising", at: "2026-12-10T15:06:00Z", text: "Verified Mug Trio overstock — bundle strategy avoids standalone markdown on Espresso Maker." },
      ],
      auditTrail: [
        { at: "2026-12-08T10:15:00Z", actor: "Maya Chen (Marketing)", action: "Created draft from AI Recommendation REC-04" },
        { at: "2026-12-09T11:20:00Z", actor: "Maya Chen (Marketing)", action: "Marketing approved campaign" },
        { at: "2026-12-10T15:05:00Z", actor: "Priya Nair (Merchandising)", action: "Merchandising approved campaign" },
        { at: "2026-12-11T09:42:00Z", actor: "David Park (Store Ops)", action: "Store Ops approved campaign" },
        { at: "2026-12-12T16:40:00Z", actor: "Elena Brooks (Executive)", action: "Status transitioned Approved → Scheduled (Dec 16–29)" },
      ],
    }),
    makeSeedCampaign(dataset, idx, {
      id: "CMP-2042",
      name: "VIP Glow Serum 3× Points Event",
      owner: "Maya Chen",
      ownerRole: "Marketing",
      status: "Approved",
      startDate: "2026-12-18",
      endDate: "2026-12-27",
      seasonLabel: "Holiday Loyalty",
      priority: "Medium",
      createdAt: "2026-12-09T14:00:00Z",
      updatedAt: "2026-12-13T11:15:00Z",
      params: { id: "REC-06", sku: "SKU-301", regionId: "W-COAST", segmentId: "SEG-VIP", promoType: "Loyalty Points", discountPct: 6, durationDays: 10, channel: "App + Email", marketingSpend: 3200, objective: "loyalty" },
      approvals: {
        Marketing: { decision: "approved", by: "Maya Chen", at: "2026-12-10T09:00:00Z", note: "Highest historical ROI segment; push + email copy ready." },
        Merchandising: { decision: "approved", by: "Priya Nair", at: "2026-12-11T13:30:00Z", note: "Minimal cash margin dilution; preserves clinical skincare positioning." },
        "Store Ops": { decision: "approved", by: "David Park", at: "2026-12-13T11:15:00Z", note: "Digital-only execution requires zero store floor labor." },
      },
      comments: [],
      auditTrail: [
        { at: "2026-12-09T14:00:00Z", actor: "Maya Chen (Marketing)", action: "Created draft from AI Recommendation REC-06" },
        { at: "2026-12-10T09:00:00Z", actor: "Maya Chen (Marketing)", action: "Marketing approved campaign" },
        { at: "2026-12-11T13:30:00Z", actor: "Priya Nair (Merchandising)", action: "Merchandising approved campaign" },
        { at: "2026-12-13T11:15:00Z", actor: "David Park (Store Ops)", action: "Store Ops approved campaign — All teams aligned" },
      ],
    }),
    makeSeedCampaign(dataset, idx, {
      id: "CMP-2043",
      name: "Warm-Coast Fleece Clearance (20% Off)",
      owner: "Priya Nair",
      ownerRole: "Merchandising",
      status: "In Review",
      startDate: "2026-12-20",
      endDate: "2027-01-02",
      seasonLabel: "Winter Overstock",
      priority: "High",
      createdAt: "2026-12-11T08:50:00Z",
      updatedAt: "2026-12-13T14:20:00Z",
      params: { id: "REC-01", sku: "SKU-102", regionId: "SE-COAST", segmentId: "SEG-VAL", promoType: "Flash Clearance", discountPct: 20, durationDays: 14, channel: "Omnichannel", marketingSpend: 2100, objective: "clearance" },
      approvals: {
        Marketing: { decision: "approved", by: "Maya Chen", at: "2026-12-12T10:15:00Z", note: "Value Seekers audience sized and email creative approved." },
        Merchandising: { decision: "approved", by: "Priya Nair", at: "2026-12-12T16:00:00Z", note: "Urgent seasonal clearance before Jan carryover markdowns." },
        "Store Ops": { decision: "pending", by: null, at: null, note: "Pending physical cycle count confirmation for imputed SE Coast stock record." },
      },
      comments: [
        { id: "c-2", author: "David Park", role: "Store Ops", at: "2026-12-13T14:20:00Z", text: "Flagged by Data Quality pipeline: raw SE Coast inventory feed was 'N/A'. Requesting rapid shelf count across top 6 coastal stores before signing off." },
      ],
      auditTrail: [
        { at: "2026-12-11T08:50:00Z", actor: "Priya Nair (Merchandising)", action: "Submitted AI Recommendation REC-01 for cross-team review" },
        { at: "2026-12-12T10:15:00Z", actor: "Maya Chen (Marketing)", action: "Marketing approved campaign" },
        { at: "2026-12-12T16:00:00Z", actor: "Priya Nair (Merchandising)", action: "Merchandising approved campaign" },
      ],
    }),
    makeSeedCampaign(dataset, idx, {
      id: "CMP-2044",
      name: "GaN Travel Charger Mobile Flash Drop",
      owner: "Maya Chen",
      ownerRole: "Marketing",
      status: "In Review",
      startDate: "2026-12-22",
      endDate: "2026-12-28",
      seasonLabel: "Last-Minute Gifting",
      priority: "Medium",
      createdAt: "2026-12-12T09:10:00Z",
      updatedAt: "2026-12-13T17:05:00Z",
      params: { id: "REC-09", sku: "SKU-402", regionId: "W-COAST", segmentId: "SEG-URB", promoType: "Web Flash", discountPct: 16, durationDays: 7, channel: "Web Flash", marketingSpend: 3600, objective: "growth" },
      approvals: {
        Marketing: { decision: "approved", by: "Maya Chen", at: "2026-12-12T14:00:00Z", note: "Targets high West Coast cart abandonment right before travel week." },
        Merchandising: { decision: "pending", by: null, at: null, note: "" },
        "Store Ops": { decision: "approved", by: "David Park", at: "2026-12-13T17:05:00Z", note: "Healthy regional stock + Web Flash avoids store congestion." },
      },
      comments: [],
      auditTrail: [
        { at: "2026-12-12T09:10:00Z", actor: "Maya Chen (Marketing)", action: "Created & submitted for review" },
        { at: "2026-12-12T14:00:00Z", actor: "Maya Chen (Marketing)", action: "Marketing approved campaign" },
        { at: "2026-12-13T17:05:00Z", actor: "David Park (Store Ops)", action: "Store Ops approved campaign" },
      ],
    }),
    makeSeedCampaign(dataset, idx, {
      id: "CMP-2045",
      name: "ANC Headphones West Coast Promo (Review)",
      owner: "Maya Chen",
      ownerRole: "Marketing",
      status: "Changes Requested",
      startDate: "2026-12-27",
      endDate: "2027-01-05",
      seasonLabel: "Post-Holiday Push",
      priority: "High",
      createdAt: "2026-12-10T11:30:00Z",
      updatedAt: "2026-12-13T09:50:00Z",
      params: { id: "REC-28", sku: "SKU-401", regionId: "W-COAST", segmentId: "SEG-VAL", promoType: "Tiered % Off", discountPct: 24, durationDays: 10, channel: "Omnichannel", marketingSpend: 7200, objective: "growth" },
      approvals: {
        Marketing: { decision: "approved", by: "Maya Chen", at: "2026-12-10T15:20:00Z", note: "Competitor running 20% off; wanted to match traffic." },
        Merchandising: { decision: "changes_requested", by: "Priya Nair", at: "2026-12-11T17:10:00Z", note: "24% cut pushes margin below 25% hardware floor. Recommend switching to GaN Charger bundle at 10–12%." },
        "Store Ops": { decision: "changes_requested", by: "David Park", at: "2026-12-13T09:50:00Z", note: "Imputed W. Coast feed + high stockout probability. Cannot sign off without discount reduction & count check." },
      },
      comments: [
        { id: "c-3", author: "Priya Nair", role: "Merchandising", at: "2026-12-11T17:11:00Z", text: "Remember HIST-04 last Black Friday — 25% off ANC Headphones lost $18.9K and stocked out before Sunday." },
      ],
      auditTrail: [
        { at: "2026-12-10T11:30:00Z", actor: "Maya Chen (Marketing)", action: "Submitted candidate despite AI blocked warning" },
        { at: "2026-12-11T17:10:00Z", actor: "Priya Nair (Merchandising)", action: "Requested changes: margin below floor" },
        { at: "2026-12-13T09:50:00Z", actor: "David Park (Store Ops)", action: "Requested changes: stockout & imputed stock risk" },
      ],
    }),
    makeSeedCampaign(dataset, idx, {
      id: "CMP-2046",
      name: "Hydrate + Flask Active Bundle",
      owner: "Priya Nair",
      ownerRole: "Merchandising",
      status: "Draft",
      startDate: "2027-01-03",
      endDate: "2027-01-14",
      seasonLabel: "New Year Wellness",
      priority: "Medium",
      createdAt: "2026-12-13T15:00:00Z",
      updatedAt: "2026-12-13T15:00:00Z",
      params: { id: "REC-08", sku: "SKU-306", companionSku: "SKU-303", regionId: "SW-PLAINS", segmentId: "SEG-URB", promoType: "Bundle", discountPct: 14, durationDays: 12, channel: "Web Flash", marketingSpend: 3400, objective: "balanced" },
      approvals: {
        Marketing: { decision: "pending", by: null, at: null, note: "" },
        Merchandising: { decision: "pending", by: null, at: null, note: "" },
        "Store Ops": { decision: "pending", by: null, at: null, note: "" },
      },
      comments: [],
      auditTrail: [
        { at: "2026-12-13T15:00:00Z", actor: "Priya Nair (Merchandising)", action: "Saved draft for Q1 New Year Wellness wave" },
      ],
    }),
  ];

  return {
    version: "1.0.0",
    lastUpdated: new Date().toISOString(),
    nextCampaignSeq: 2047,
    nextTransferSeq: 101,
    campaigns,
    transfers: [],
  };
}

export function loadState(dataset) {
  try {
    if (fs.existsSync(STATE_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(STATE_PATH, "utf-8"));
      if (Array.isArray(parsed.campaigns)) {
        if (!Array.isArray(parsed.transfers)) parsed.transfers = [];
        if (!parsed.nextTransferSeq) parsed.nextTransferSeq = 101;
        return parsed;
      }
    }
  } catch {
    // Fallback to initial seed
  }
  const initial = createInitialState(dataset);
  saveState(initial);
  return initial;
}

export function saveState(state) {
  state.lastUpdated = new Date().toISOString();
  fs.mkdirSync(path.dirname(STATE_PATH), { recursive: true });
  fs.writeFileSync(STATE_PATH, JSON.stringify(state, null, 2), "utf-8");
}

export function computeCampaignStatusFromApprovals(approvals, currentStatus) {
  const vals = Object.values(approvals).map((a) => a.decision);
  if (vals.includes("rejected")) return "Rejected";
  if (vals.includes("changes_requested")) return "Changes Requested";
  if (vals.every((d) => d === "approved")) {
    return currentStatus === "Scheduled" ? "Scheduled" : "Approved";
  }
  return currentStatus === "Draft" ? "Draft" : "In Review";
  
}
