export type ViewId =
  | "overview"
  | "recommendations"
  | "simulator"
  | "merch"
  | "audience"
  | "approvals"
  | "data"
  | "logs";

export type TeamRole = "Executive" | "Marketing" | "Merchandising" | "Store Ops";
export type ReviewTeam = "Marketing" | "Merchandising" | "Store Ops";
export type Objective = "balanced" | "margin" | "clearance" | "loyalty" | "growth";

export interface Persona {
  name: string;
  role: TeamRole;
  title: string;
  avatar: string;
}

export interface Region {
  id: string;
  name: string;
  short: string;
  zone: string;
  stores: number;
  climate: string;
  weatherSignal: string;
  demandIndex: number;
  webTrafficIndex: number;
  competitorIntensity: number;
  footfallIndex: number;
  staffingCapacity: number;
  dcFillRate: number;
  leadTimeMult: number;
  avgIncomeBand: string;
  categorySkew: Record<string, number>;
  localNote: string;
  sessions4w?: number;
  avgConvRatePct?: number;
  avgAbandonRatePct?: number;
  criticalCount?: number;
  excessCount?: number;
  imputedCount?: number;
  trafficByCategory?: Array<{
    regionId: string;
    category: string;
    sessions4w: number;
    wowGrowthPct: number;
    avgConvRatePct: number;
    avgAbandonRatePct: number;
    searchIndex: number;
  }>;
}

export interface Segment {
  id: string;
  name: string;
  short: string;
  color: string;
  description: string;
  priceElasticity: number;
  discountSensitivity: number;
  preferredOffers: string[];
  preferredChannel: string;
  loyaltyShare: number;
  categoryAffinity: string[];
  sampleCustomers: number;
  estimatedMembers: number;
  avgRecencyDays: number;
  avgFrequency90d: number;
  avgMonetary90d: number;
  avgAov: number;
  estLtv: number;
  observedPromoRatio: number;
  churnRiskPct: number;
  topRegions: string[];
}

export interface Product {
  sku: string;
  name: string;
  rawSubCategory: string;
  category: string;
  priceTier: string;
  msrp: number;
  cost: number;
  grossMarginPct: number;
  marginFloorPct: number;
  leadTimeDays: number;
  seasonTag: string;
  baseVelocity: number;
  description: string;
}

export interface BootstrapData {
  meta: {
    organization: string;
    generatedAt: string;
    currency: string;
    planningHorizon: string;
    totalEstimatedCustomers: number;
    totalStores: number;
  };
  regions: Region[];
  segments: Segment[];
  products: Product[];
  promoTypes: string[];
  channels: string[];
  personas: Record<TeamRole, Persona>;
  categories: string[];
  dataQualityScore: number;
  imputedCount: number;
}

export interface RiskItem {
  severity: "high" | "medium" | "low";
  team: string;
  title: string;
  detail: string;
  mitigation: string;
}

export interface HistoricalComp {
  id: string;
  name: string;
  season: string;
  sku: string;
  productName: string;
  category: string;
  regionId: string;
  regionName: string;
  segmentId: string;
  promoType: string;
  discountPct: number;
  durationDays: number;
  spend: number;
  revenue: number;
  incrementalProfit: number;
  liftPct: number;
  stockoutFlag: boolean;
  stockoutDays: number;
  roi: number;
  outcome: string;
  lesson: string;
  similarity?: number;
}

export interface AffinityRule {
  anchorSku: string;
  anchorName: string;
  companionSku: string;
  companionName: string;
  anchorCategory: string;
  companionCategory: string;
  coPurchases: number;
  supportPct: number;
  confidencePct: number;
  lift: number;
  bundleMsrp: number;
  blendedMarginPct: number;
}

export interface Recommendation {
  id: string;
  title: string;
  sku: string;
  productName: string;
  category: string;
  rawSubCategory: string;
  priceTier: string;
  seasonTag: string;
  companionSku: string | null;
  companionName: string | null;
  regionId: string;
  regionName: string;
  regionShort: string;
  stores: number;
  segmentId: string;
  segmentName: string;
  segmentShort: string;
  segmentColor: string;
  promoType: string;
  discountPct: number;
  effectiveDiscountPct: number;
  durationDays: number;
  channel: string;
  marketingSpend: number;
  objective: Objective;
  safetyStockDays: number;
  status: "recommended" | "caution" | "blocked";
  compositeScore: number;
  teamScores: { marketing: number; merchandising: number; storeOps: number };
  scoreBreakdown: {
    customerFit: number;
    inventoryReadiness: number;
    marginIntegrity: number;
    affinitySynergy: number;
    demandAlignment: number;
  };
  inventoryContext: {
    usableUnits: number;
    inTransitUnits: number;
    dailyVelocity: number;
    daysOfSupply: number;
    effectiveLeadTime: number;
    stockHealth: string;
    imputed: boolean;
    imputationMethod: string;
    dataConfidence: number;
    storeReadinessPct: number;
    intentScore: number;
    cartAbandonCount: number;
  };
  metrics: {
    baselineUnits: number;
    projectedUnits: number;
    lostUnits: number;
    rawLiftPct: number;
    effectiveLiftPct: number;
    baselineRevenue: number;
    projectedRevenue: number;
    incrementalRevenue: number;
    baselineGrossProfit: number;
    projectedGrossProfit: number;
    incrementalGrossProfit: number;
    volumeLiftGrossProfit: number;
    discountErosion: number;
    cannibalizationCost: number;
    carryingCostSaved: number;
    effectiveGrossMarginPct: number;
    marginFloorPct: number;
    unitMsrp: number;
    effectiveUnitPrice: number;
    stockoutProb: number;
    stockoutDay: number | null;
    endingDaysOfSupply: number;
    sellThroughPct: number;
    loyaltyLiftPct: number;
    roi: number;
    excessUnitsCleared: number;
  };
  profitBridge: Array<{ label: string; value: number; type: "base" | "positive" | "negative" | "total" }>;
  dailyCurve: Array<{
    day: string;
    dayNum: number;
    demandCumulative: number;
    fulfilledCumulative: number;
    availableStock: number;
    safetyLine: number;
    dailyDemand: number;
    arrival: number;
  }>;
  whyRecommended: string[];
  risks: RiskItem[];
  affinityContext: AffinityRule | null;
  historicalComparables: HistoricalComp[];
  optimalAlternative: {
    promoType: string;
    discountPct: number;
    channel: string;
    marketingSpend: number;
    companionSku: string | null;
    companionName: string | null;
    compositeScore: number;
    incrementalGrossProfit: number;
    stockoutProb: number;
    effectiveGrossMarginPct: number;
    status: string;
    profitDeltaVsCurrent: number;
    riskDeltaVsCurrent: number;
  } | null;
  regionalContext: {
    demandIndex: number;
    weatherSignal: string;
    staffingCapacity: number;
    dcFillRate: number;
    competitorIntensity: number;
    localNote: string;
  };
}

export interface CampaignApproval {
  decision: "pending" | "approved" | "changes_requested" | "rejected";
  by: string | null;
  at: string | null;
  note: string;
}

export interface Campaign {
  id: string;
  recId: string | null;
  name: string;
  owner: string;
  ownerRole: TeamRole;
  status: "Draft" | "In Review" | "Changes Requested" | "Approved" | "Scheduled" | "Rejected";
  startDate: string;
  endDate: string;
  seasonLabel: string;
  priority: "High" | "Medium" | "Low";
  createdAt: string;
  updatedAt: string;
  params: {
    sku: string;
    companionSku: string | null;
    regionId: string;
    segmentId: string;
    promoType: string;
    discountPct: number;
    durationDays: number;
    channel: string;
    marketingSpend: number;
    objective: Objective;
    safetyStockDays: number;
  };
  productName: string;
  companionName: string | null;
  category: string;
  regionName: string;
  segmentName: string;
  aiStatus: "recommended" | "caution" | "blocked";
  compositeScore: number;
  teamScores: { marketing: number; merchandising: number; storeOps: number };
  metrics: Recommendation["metrics"];
  risks: RiskItem[];
  whyRecommended: string[];
  imputedFlag: boolean;
  approvals: Record<ReviewTeam, CampaignApproval>;
  comments: Array<{ id: string; author: string; role: string; at: string; text: string }>;
  auditTrail: Array<{ at: string; actor: string; action: string }>;
}

export interface SimParams {
  sku: string;
  companionSku?: string | null;
  regionId: string;
  segmentId: string;
  promoType: string;
  discountPct: number;
  durationDays: number;
  channel: string;
  marketingSpend: number;
  objective: Objective;
  safetyStockDays: number;
}

export interface CopilotResponse {
  headline: string;
  summary: string;
  highlights: Array<{
    label: string;
    value: string;
    detail: string;
    action?: { view: ViewId; recId?: string; campaignId?: string; label: string };
  }>;
  followUps: string[];
}

export interface LogEntry {
  id: string;
  timestamp: string;
  level: "info" | "warn" | "audit" | "error";
  source: string;
  actor: string;
  summary: string;
  method: string | null;
  route: string | null;
  statusCode: number | null;
  latencyMs: number | null;
  meta: Record<string, any> | null;
}

export interface RebalanceSuggestion {
  id: string;
  sku: string;
  productName: string;
  category: string;
  fromRegionId: string;
  fromRegionName: string;
  toRegionId: string;
  toRegionName: string;
  units: number;
  fromDosBefore: number;
  fromDosAfter: number;
  toDosBefore: number;
  toDosAfter: number;
  toHealthBefore: string;
  toHealthAfter: string;
  unitFreight: number;
  transferCost: number;
  marginProtected: number;
  carryingSaved: number;
  netBenefit: number;
  roi: number;
  imputedWarning: boolean;
  rationale: string;
}

export interface AppliedTransfer {
  id: string;
  at: string;
  actor: string;
  sku: string;
  productName: string;
  fromRegionId: string;
  fromRegionName: string;
  toRegionId: string;
  toRegionName: string;
  units: number;
  netBenefit: number;
}

export interface PortfolioOptimization {
  constraints: {
    budget: number;
    maxRiskPct: number;
    objective: Objective;
    allowCaution: boolean;
  };
  metrics: {
    selectedCount: number;
    skippedCount: number;
    totalSpend: number;
    remainingBudget: number;
    utilizationPct: number;
    totalRevenue: number;
    totalProfit: number;
    totalCleared: number;
    totalCarryingSaved: number;
    avgRisk: number;
    blendedRoi: number;
    naiveSpend: number;
    naiveProfit: number;
    profitGainVsNaive: number;
  };
  selected: Recommendation[];
  skipped: Array<{
    id: string;
    title: string;
    regionName: string;
    status: string;
    marketingSpend: number;
    incrementalGrossProfit: number;
    stockoutProb: number;
    skipReason: string;
  }>;
}
