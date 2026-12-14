import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { execFile } from "node:child_process";
import express from "express";
import {
  PROMO_TYPES,
  CHANNELS,
  buildIndex,
  generateRecommendations,
  simulatePromotion,
  answerCopilot,
  applyInventoryTransfers,
  computeRebalanceSuggestions,
  optimizePortfolioBudget,
} from "./aiEngine.mjs";
import {
  TEAM_PERSONAS,
  loadState,
  saveState,
  createInitialState,
  computeCampaignStatusFromApprovals,
} from "./store.mjs";
import {
  initLogger,
  logEvent,
  queryLogs,
  logsToCsv,
  clearLogs,
} from "./logger.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const DATASET_PATH = path.join(ROOT, "data", "processed", "retail_dataset.json");
const DIST_DIR = path.join(ROOT, "dist");

function loadBaseDataset() {
  return JSON.parse(fs.readFileSync(DATASET_PATH, "utf-8"));
}

let baseDataset = loadBaseDataset();
let appState = loadState(baseDataset);
let dataset = applyInventoryTransfers(baseDataset, appState.transfers);
initLogger({ dataQualityScore: baseDataset.audit.dataQualityScore });

function refreshLiveDataset() {
  dataset = applyInventoryTransfers(baseDataset, appState.transfers);
}

const app = express();
app.use(express.json({ limit: "2mb" }));

// CORS headers for Vite dev server
app.use((req, res, next) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET,POST,PATCH,DELETE,OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  if (req.method === "OPTIONS") return res.sendStatus(204);
  next();
});

// Structured API telemetry middleware (skips polling /api/logs to avoid noise)
app.use((req, res, next) => {
  if (!req.path.startsWith("/api/") || req.path.startsWith("/api/logs")) {
    return next();
  }
  const started = Date.now();
  res.on("finish", () => {
    const latencyMs = Date.now() - started;
    if (req.path === "/api/health") return;
    const status = res.statusCode;
    logEvent({
      level: status >= 500 ? "error" : status >= 400 ? "warn" : "info",
      source: "api",
      actor: "HTTP Client",
      method: req.method,
      route: req.originalUrl.split("?")[0],
      statusCode: status,
      latencyMs,
      summary: `${req.method} ${req.originalUrl.split("?")[0]} → ${status} (${latencyMs}ms)`,
      meta: req.query && Object.keys(req.query).length ? { query: req.query } : null,
    });
  });
  next();
});

// ---------------------------------------------------------------------------
// HEALTH & METADATA
// ---------------------------------------------------------------------------

app.get("/api/health", (_req, res) => {
  res.json({
    ok: true,
    organization: dataset.meta.organization,
    generatedAt: dataset.meta.generatedAt,
    campaignCount: appState.campaigns.length,
    skuCount: dataset.products.length,
    regionCount: dataset.regions.length,
    dataQualityScore: dataset.audit.dataQualityScore,
  });
});

app.get("/api/bootstrap", (_req, res) => {
  res.json({
    meta: dataset.meta,
    regions: dataset.regions,
    segments: dataset.segments,
    products: dataset.products,
    promoTypes: PROMO_TYPES,
    channels: CHANNELS,
    personas: TEAM_PERSONAS,
    categories: [...new Set(dataset.products.map((p) => p.category))],
    dataQualityScore: dataset.audit.dataQualityScore,
    imputedCount: dataset.audit.imputationAudit.length,
  });
});

// ---------------------------------------------------------------------------
// EXECUTIVE ALIGNMENT DASHBOARD
// ---------------------------------------------------------------------------

app.get("/api/dashboard", (req, res) => {
  const objective = String(req.query.objective || "balanced");
  const allRecs = generateRecommendations(dataset, { objective });
  const recommended = allRecs.filter((r) => r.status === "recommended");
  const caution = allRecs.filter((r) => r.status === "caution");
  const blocked = allRecs.filter((r) => r.status === "blocked");

  const sum = (arr, fn) => arr.reduce((acc, x) => acc + fn(x), 0);
  const avg = (arr, fn) => (arr.length ? sum(arr, fn) / arr.length : 0);

  const projectedRevenue = Math.round(sum(recommended, (r) => r.metrics.projectedRevenue));
  const incrementalProfit = Math.round(sum(recommended, (r) => r.metrics.incrementalGrossProfit));
  const clearanceUnits = Math.round(sum(recommended, (r) => r.metrics.excessUnitsCleared));
  const carryingSaved = Math.round(sum(recommended, (r) => r.metrics.carryingCostSaved));
  const avgStockoutRisk = Math.round(avg(recommended, (r) => r.metrics.stockoutProb));
  const avgMargin = Number(avg(recommended, (r) => r.metrics.effectiveGrossMarginPct).toFixed(1));
  const blockedRiskAvoided = Math.round(sum(blocked.filter((b) => b.metrics.incrementalGrossProfit < 0), (b) => Math.abs(b.metrics.incrementalGrossProfit)));

  const teamAlignment = {
    marketing: Math.round(avg(recommended, (r) => r.teamScores.marketing)),
    merchandising: Math.round(avg(recommended, (r) => r.teamScores.merchandising)),
    storeOps: Math.round(avg(recommended, (r) => r.teamScores.storeOps)),
  };
  const overallReadiness = Math.round((teamAlignment.marketing + teamAlignment.merchandising + teamAlignment.storeOps) / 3);

  // Regional readiness summary
  const regionalMatrix = dataset.regions.map((reg) => {
    const regInv = dataset.inventory.filter((i) => i.regionId === reg.id);
    const regRecs = allRecs.filter((r) => r.regionId === reg.id);
    const criticalSkus = regInv.filter((i) => i.stockHealth === "critical_low").length;
    const excessSkus = regInv.filter((i) => i.stockHealth === "severe_excess" || i.stockHealth === "overstock").length;
    const imputedSkus = regInv.filter((i) => i.imputed).length;
    return {
      id: reg.id,
      name: reg.name,
      short: reg.short,
      stores: reg.stores,
      demandIndex: reg.demandIndex,
      staffingCapacity: Math.round(reg.staffingCapacity * 100),
      dcFillRate: Math.round(reg.dcFillRate * 100),
      weatherSignal: reg.weatherSignal,
      criticalSkus,
      excessSkus,
      imputedSkus,
      recommendedCount: regRecs.filter((r) => r.status === "recommended").length,
      blockedCount: regRecs.filter((r) => r.status === "blocked").length,
      readinessScore: Math.round(
        (reg.dcFillRate * 38 + reg.staffingCapacity * 32 + (1 - criticalSkus / Math.max(1, regInv.length)) * 30)
      ),
      projectedProfit: Math.round(sum(regRecs.filter((r) => r.status !== "blocked"), (r) => r.metrics.incrementalGrossProfit)),
    };
  });

  // Scatter frontier points (Commercial Profit vs Operational Risk)
  const frontier = allRecs.map((r) => ({
    id: r.id,
    title: r.title,
    productName: r.productName,
    regionName: r.regionName,
    regionId: r.regionId,
    segmentName: r.segmentName,
    promoType: r.promoType,
    status: r.status,
    risk: r.metrics.stockoutProb,
    profit: r.metrics.incrementalGrossProfit,
    revenue: r.metrics.projectedRevenue,
    score: r.compositeScore,
  }));

  // Priority alerts (conflicts & opportunities)
  const alerts = [
    ...blocked.slice(0, 2).map((b) => ({
      id: `alert-${b.id}`,
      severity: "high",
      category: "Blocked Offer",
      team: b.risks[0]?.team || "Store Ops",
      title: b.title,
      detail: `${b.metrics.stockoutProb}% stockout risk · ${b.metrics.incrementalGrossProfit < 0 ? `-$${Math.abs(b.metrics.incrementalGrossProfit).toLocaleString()} margin impact` : `${b.metrics.effectiveGrossMarginPct}% margin`}`,
      recId: b.id,
      actionView: "recommendations",
      actionLabel: "Inspect & Mitigate",
    })),
    {
      id: "alert-imputed",
      severity: "medium",
      category: "Data Quality",
      team: "Store Ops",
      title: `${dataset.audit.imputationAudit.length} missing/invalid stock records imputed`,
      detail: `Offers touching imputed cells carry a cycle-count verification flag prior to final sign-off.`,
      actionView: "data",
      actionLabel: "Audit Imputations",
    },
    ...allRecs
      .filter((r) => r.status === "recommended" && r.metrics.excessUnitsCleared > 40)
      .slice(0, 1)
      .map((r) => ({
        id: `alert-opp-${r.id}`,
        severity: "opportunity",
        category: "Clearance Opportunity",
        team: "Merchandising",
        title: `${r.title} clears ${r.metrics.excessUnitsCleared} excess units`,
        detail: `Saves ~$${r.metrics.carryingCostSaved.toLocaleString()} carrying cost with ${r.metrics.effectiveGrossMarginPct}% margin.`,
        recId: r.id,
        actionView: "recommendations",
        actionLabel: "Queue Campaign",
      })),
  ];

  // Approval pipeline counts
  const pipelineCounts = {
    Draft: 0,
    "In Review": 0,
    "Changes Requested": 0,
    Approved: 0,
    Scheduled: 0,
    Rejected: 0,
  };
  for (const c of appState.campaigns) {
    pipelineCounts[c.status] = (pipelineCounts[c.status] || 0) + 1;
  }

  res.json({
    objective,
    kpis: {
      projectedRevenue,
      incrementalProfit,
      avgMargin,
      avgStockoutRisk,
      clearanceUnits,
      carryingSaved,
      overallReadiness,
      recommendedCount: recommended.length,
      cautionCount: caution.length,
      blockedCount: blocked.length,
      blockedRiskAvoided,
      totalEvaluated: allRecs.length,
    },
    teamAlignment,
    regionalMatrix,
    frontier,
    alerts,
    pipelineCounts,
    topRecommendations: recommended.slice(0, 4),
    holdPriceAdvisories: allRecs.filter((r) => r.promoType === "No Promo / Hold Price"),
  });
});

// ---------------------------------------------------------------------------
// RECOMMENDATIONS & WHAT-IF SIMULATOR
// ---------------------------------------------------------------------------

app.get("/api/recommendations", (req, res) => {
  const filters = {
    regionId: req.query.regionId ? String(req.query.regionId) : "ALL",
    segmentId: req.query.segmentId ? String(req.query.segmentId) : "ALL",
    category: req.query.category ? String(req.query.category) : "ALL",
    status: req.query.status ? String(req.query.status) : "ALL",
    maxRisk: req.query.maxRisk ? String(req.query.maxRisk) : "all",
    objective: req.query.objective ? String(req.query.objective) : "balanced",
    sortBy: req.query.sortBy ? String(req.query.sortBy) : "score",
    search: req.query.search ? String(req.query.search) : "",
  };
  const recs = generateRecommendations(dataset, filters);
  res.json({
    filters,
    summary: {
      total: recs.length,
      recommended: recs.filter((r) => r.status === "recommended").length,
      caution: recs.filter((r) => r.status === "caution").length,
      blocked: recs.filter((r) => r.status === "blocked").length,
      totalProfit: recs.filter((r) => r.status !== "blocked").reduce((a, r) => a + r.metrics.incrementalGrossProfit, 0),
    },
    recommendations: recs,
  });
});

app.post("/api/recommendations/simulate", (req, res) => {
  try {
    const body = req.body || {};
    const result = simulatePromotion(dataset, body);
    const baselineNoPromo = simulatePromotion(
      dataset,
      {
        sku: body.sku,
        regionId: body.regionId,
        segmentId: body.segmentId,
        promoType: "No Promo / Hold Price",
        discountPct: 0,
        durationDays: body.durationDays ?? 14,
        channel: "App + Email",
        marketingSpend: 1500,
        objective: body.objective ?? "balanced",
        safetyStockDays: body.safetyStockDays ?? 7,
      },
      { skipOptimizer: true }
    );
    let optimalFull = null;
    if (result.optimalAlternative) {
      optimalFull = simulatePromotion(
        dataset,
        {
          sku: body.sku,
          companionSku: result.optimalAlternative.companionSku || undefined,
          regionId: body.regionId,
          segmentId: body.segmentId,
          promoType: result.optimalAlternative.promoType,
          discountPct: result.optimalAlternative.discountPct,
          durationDays: body.durationDays ?? 14,
          channel: result.optimalAlternative.channel,
          marketingSpend: result.optimalAlternative.marketingSpend,
          objective: body.objective ?? "balanced",
          safetyStockDays: body.safetyStockDays ?? 7,
        },
        { skipOptimizer: true }
      );
    }
    res.json({ proposed: result, baseline: baselineNoPromo, optimal: optimalFull });
    logEvent({
      level: result.status === "blocked" ? "warn" : "info",
      source: "simulator",
      actor: "Planner",
      summary: `Simulated ${result.sku} (${result.promoType} ${result.discountPct}%) in ${result.regionName} → ${result.status.toUpperCase()} (Profit ${result.metrics.incrementalGrossProfit >= 0 ? "+" : ""}$${result.metrics.incrementalGrossProfit}, Risk ${result.metrics.stockoutProb}%)`,
      meta: { sku: result.sku, regionId: result.regionId, segmentId: result.segmentId, discountPct: result.discountPct, status: result.status, stockoutDay: result.metrics.stockoutDay },
    });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : "Simulation failed" });
  }
});

// ---------------------------------------------------------------------------
// INTER-REGIONAL STOCK REBALANCE & PORTFOLIO BUDGET OPTIMIZER
// ---------------------------------------------------------------------------

app.get("/api/rebalance/suggestions", (_req, res) => {
  const suggestions = computeRebalanceSuggestions(dataset);
  const totalNetBenefit = suggestions.reduce((a, s) => a + s.netBenefit, 0);
  const totalUnits = suggestions.reduce((a, s) => a + s.units, 0);
  res.json({
    suggestions,
    appliedTransfers: appState.transfers || [],
    summary: {
      suggestionCount: suggestions.length,
      totalUnits,
      totalNetBenefit,
      appliedCount: (appState.transfers || []).length,
    },
  });
});

app.post("/api/rebalance/apply", (req, res) => {
  const { sku, fromRegionId, toRegionId, units, role = "Store Ops" } = req.body || {};
  const qty = Math.round(Number(units) || 0);
  if (!sku || !fromRegionId || !toRegionId || qty <= 0 || fromRegionId === toRegionId) {
    return res.status(400).json({ error: "Provide valid sku, distinct fromRegionId/toRegionId, and positive units." });
  }
  const idx = buildIndex(dataset);
  const srcInv = idx.inventory.get(`${sku}::${fromRegionId}`);
  const dstInv = idx.inventory.get(`${sku}::${toRegionId}`);
  const prod = idx.products.get(sku);
  if (!srcInv || !dstInv || !prod) {
    return res.status(404).json({ error: "SKU or region inventory record not found." });
  }
  if (qty > srcInv.usableUnits - 15) {
    return res.status(400).json({ error: `Transfer exceeds safe donor stock (${Math.max(0, srcInv.usableUnits - 15)}u max available).` });
  }

  const now = new Date().toISOString();
  const actorName = TEAM_PERSONAS[role]?.name || TEAM_PERSONAS["Store Ops"].name;
  const transfer = {
    id: `TRF-${appState.nextTransferSeq++}`,
    at: now,
    actor: `${actorName} (${role})`,
    sku,
    productName: prod.name,
    fromRegionId,
    fromRegionName: idx.regions.get(fromRegionId)?.name || fromRegionId,
    toRegionId,
    toRegionName: idx.regions.get(toRegionId)?.name || toRegionId,
    units: qty,
    netBenefit: Number(req.body?.netBenefit || 0),
  };

  appState.transfers = appState.transfers || [];
  appState.transfers.unshift(transfer);
  saveState(appState);
  refreshLiveDataset();

  logEvent({
    level: "audit",
    source: "rebalance",
    actor: transfer.actor,
    summary: `Executed stock transfer ${transfer.id}: ${qty}u ${prod.name} (${transfer.fromRegionName} → ${transfer.toRegionName})`,
    meta: transfer,
  });

  res.status(201).json({
    transfer,
    suggestions: computeRebalanceSuggestions(dataset),
    appliedTransfers: appState.transfers,
  });
});

app.post("/api/rebalance/reset", (req, res) => {
  const count = (appState.transfers || []).length;
  appState.transfers = [];
  saveState(appState);
  refreshLiveDataset();
  logEvent({
    level: "audit",
    source: "rebalance",
    actor: req.body?.role ? `${TEAM_PERSONAS[req.body.role]?.name || "Operator"} (${req.body.role})` : "Operator",
    summary: `Reverted ${count} inter-regional inventory transfer(s) to preprocessed baseline`,
    meta: { revertedCount: count },
  });
  res.json({ ok: true, revertedCount: count });
});

app.post("/api/portfolio/optimize", (req, res) => {
  const result = optimizePortfolioBudget(dataset, req.body || {});
  logEvent({
    level: "info",
    source: "ai-engine",
    actor: "Budget Optimizer",
    summary: `Optimized slate for $${result.constraints.budget.toLocaleString()} budget (max risk ${result.constraints.maxRiskPct}%) → ${result.metrics.selectedCount} offers, +$${result.metrics.totalProfit.toLocaleString()} profit (${result.metrics.blendedRoi}x ROI)`,
    meta: { constraints: result.constraints, selectedCount: result.metrics.selectedCount, totalProfit: result.metrics.totalProfit, totalSpend: result.metrics.totalSpend },
  });
  res.json(result);
});

// ---------------------------------------------------------------------------
// CATALOG, INVENTORY HEATMAP & PRODUCT AFFINITY
// ---------------------------------------------------------------------------

app.get("/api/catalog-matrix", (req, res) => {
  const category = req.query.category ? String(req.query.category) : "ALL";
  const products = category === "ALL"
    ? dataset.products
    : dataset.products.filter((p) => p.category === category);

  const invMap = new Map(dataset.inventory.map((i) => [`${i.sku}::${i.regionId}`, i]));

  const rows = products.map((p) => {
    const byRegion = {};
    let totalUsable = 0;
    let totalVelocity = 0;
    let imputedRegions = 0;
    let criticalRegions = 0;
    let excessRegions = 0;
    for (const r of dataset.regions) {
      const inv = invMap.get(`${p.sku}::${r.id}`);
      if (inv) {
        byRegion[r.id] = inv;
        totalUsable += inv.usableUnits;
        totalVelocity += inv.dailyVelocity;
        if (inv.imputed) imputedRegions++;
        if (inv.stockHealth === "critical_low") criticalRegions++;
        if (inv.stockHealth === "overstock" || inv.stockHealth === "severe_excess") excessRegions++;
      }
    }
    const avgDos = Number((totalUsable / Math.max(0.5, totalVelocity)).toFixed(1));
    const quadrant =
      avgDos < 15
        ? "Protect Margin"
        : avgDos > 42
          ? "Clear / Bundle"
          : p.grossMarginPct >= 58
            ? "Loyalty Star"
            : "Healthy Core";
    return {
      ...p,
      totalUsable,
      totalVelocity: Number(totalVelocity.toFixed(1)),
      avgDos,
      imputedRegions,
      criticalRegions,
      excessRegions,
      quadrant,
      byRegion,
    };
  });

  // Scatter points for SKU x Region stockout vs overstock
  const quadrantPoints = dataset.inventory.map((i) => {
    const p = dataset.products.find((x) => x.sku === i.sku);
    const r = dataset.regions.find((x) => x.id === i.regionId);
    return {
      sku: i.sku,
      productName: p?.name || i.sku,
      category: p?.category || "",
      regionId: i.regionId,
      regionName: r?.name || i.regionId,
      regionShort: r?.short || i.regionId,
      daysOfSupply: i.daysOfSupply,
      dailyVelocity: i.dailyVelocity,
      usableUnits: i.usableUnits,
      grossMarginPct: p?.grossMarginPct || 0,
      stockHealth: i.stockHealth,
      imputed: i.imputed,
      intentScore: i.intentScore,
    };
  });

  res.json({
    regions: dataset.regions.map((r) => ({ id: r.id, name: r.name, short: r.short })),
    rows,
    quadrantPoints,
    affinityRules: dataset.affinityRules,
  });
});

// ---------------------------------------------------------------------------
// AUDIENCE SEGMENTS, REGIONAL SIGNALS & HISTORICAL CAMPAIGNS
// ---------------------------------------------------------------------------

app.get("/api/segments", (_req, res) => {
  res.json({ segments: dataset.segments });
});

app.get("/api/regions", (_req, res) => {
  const enriched = dataset.regions.map((r) => {
    const traffic = dataset.webTrafficSummary.filter((w) => w.regionId === r.id);
    const inv = dataset.inventory.filter((i) => i.regionId === r.id);
    const avgConv = Number((traffic.reduce((a, t) => a + t.avgConvRatePct, 0) / Math.max(1, traffic.length)).toFixed(2));
    const avgAbandon = Number((traffic.reduce((a, t) => a + t.avgAbandonRatePct, 0) / Math.max(1, traffic.length)).toFixed(1));
    const totalSessions = traffic.reduce((a, t) => a + t.sessions4w, 0);
    return {
      ...r,
      sessions4w: totalSessions,
      avgConvRatePct: avgConv,
      avgAbandonRatePct: avgAbandon,
      criticalCount: inv.filter((i) => i.stockHealth === "critical_low").length,
      excessCount: inv.filter((i) => i.stockHealth === "overstock" || i.stockHealth === "severe_excess").length,
      imputedCount: inv.filter((i) => i.imputed).length,
      trafficByCategory: traffic,
    };
  });
  res.json({ regions: enriched });
});

app.get("/api/history", (_req, res) => {
  const h = dataset.promoHistory;
  const totalRev = h.reduce((a, x) => a + x.revenue, 0);
  const totalProfit = h.reduce((a, x) => a + x.incrementalProfit, 0);
  const stockouts = h.filter((x) => x.stockoutFlag).length;
  const strongCount = h.filter((x) => x.outcome === "Strong").length;
  res.json({
    summary: {
      totalCampaigns: h.length,
      totalRevenue: totalRev,
      totalIncrementalProfit: totalProfit,
      stockoutCount: stockouts,
      winRatePct: Math.round((strongCount / Math.max(1, h.length)) * 100),
    },
    campaigns: h,
  });
});

// ---------------------------------------------------------------------------
// DATA PIPELINE & PREPROCESSING TRANSPARENCY HUB
// ---------------------------------------------------------------------------

app.get("/api/data-pipeline", (_req, res) => {
  res.json(dataset.audit);
});

app.post("/api/reprocess", (_req, res) => {
  const scriptPath = path.join(ROOT, "scripts", "generate_and_preprocess.py");
  execFile("python", [scriptPath], { cwd: ROOT }, (err, stdout, stderr) => {
    if (err) {
      logEvent({ level: "error", source: "pipeline", actor: "System", summary: `Preprocessing pipeline failed: ${err.message}` });
      return res.status(500).json({ error: stderr || err.message });
    }
    baseDataset = loadBaseDataset();
    refreshLiveDataset();
    logEvent({
      level: "audit",
      source: "pipeline",
      actor: "Operator",
      summary: `Re-ran Python preprocessing pipeline — Data Quality ${dataset.audit.dataQualityScore}/100 (${dataset.audit.imputationAudit.length} imputed rows)`,
      meta: { dataQualityScore: dataset.audit.dataQualityScore, imputedCount: dataset.audit.imputationAudit.length },
    });
    res.json({
      ok: true,
      log: stdout.trim(),
      dataQualityScore: dataset.audit.dataQualityScore,
      runTimestamp: new Date().toISOString(),
      audit: dataset.audit,
    });
  });
});

// ---------------------------------------------------------------------------
// CAMPAIGN APPROVAL WORKFLOW (PERSISTED)
// ---------------------------------------------------------------------------

app.get("/api/campaigns", (_req, res) => {
  res.json({
    campaigns: appState.campaigns,
    personas: TEAM_PERSONAS,
  });
});

app.post("/api/campaigns", (req, res) => {
  try {
    const body = req.body || {};
    const role = body.ownerRole && TEAM_PERSONAS[body.ownerRole] ? body.ownerRole : "Marketing";
    const owner = TEAM_PERSONAS[role].name;
    const sim = simulatePromotion(dataset, body.params || body);
    const id = `CMP-${appState.nextCampaignSeq++}`;
    const now = new Date().toISOString();
    const startDate = body.startDate || "2026-12-22";
    const endDt = new Date(`${startDate}T00:00:00Z`);
    endDt.setUTCDate(endDt.getUTCDate() + (sim.durationDays - 1));
    const endDate = endDt.toISOString().slice(0, 10);

    const submitNow = Boolean(body.submitForReview);
    const approvals = {
      Marketing: { decision: submitNow && role === "Marketing" ? "approved" : "pending", by: submitNow && role === "Marketing" ? owner : null, at: submitNow && role === "Marketing" ? now : null, note: submitNow && role === "Marketing" ? "Submitted by Marketing" : "" },
      Merchandising: { decision: submitNow && role === "Merchandising" ? "approved" : "pending", by: submitNow && role === "Merchandising" ? owner : null, at: submitNow && role === "Merchandising" ? now : null, note: submitNow && role === "Merchandising" ? "Submitted by Merchandising" : "" },
      "Store Ops": { decision: submitNow && role === "Store Ops" ? "approved" : "pending", by: submitNow && role === "Store Ops" ? owner : null, at: submitNow && role === "Store Ops" ? now : null, note: submitNow && role === "Store Ops" ? "Submitted by Store Ops" : "" },
    };

    const newCampaign = {
      id,
      recId: body.recId || null,
      name: String(body.name || sim.title).trim(),
      owner,
      ownerRole: role,
      status: submitNow ? "In Review" : "Draft",
      startDate,
      endDate,
      seasonLabel: body.seasonLabel || "Winter Alignment Wave",
      priority: body.priority || (sim.metrics.incrementalGrossProfit > 8000 ? "High" : "Medium"),
      createdAt: now,
      updatedAt: now,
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
      approvals,
      comments: body.note
        ? [{ id: `c-${Date.now()}`, author: owner, role, at: now, text: String(body.note) }]
        : [],
      auditTrail: [
        {
          at: now,
          actor: `${owner} (${role})`,
          action: submitNow
            ? `Created & submitted campaign for cross-team review (AI status: ${sim.status})`
            : `Saved campaign draft (AI status: ${sim.status})`,
        },
      ],
    };

    appState.campaigns.unshift(newCampaign);
    saveState(appState);
    logEvent({
      level: sim.status === "blocked" ? "warn" : "audit",
      source: "workflow",
      actor: `${owner} (${role})`,
      summary: `Created campaign ${newCampaign.id} (${newCampaign.name}) as ${newCampaign.status} [AI: ${sim.status}]`,
      meta: { campaignId: newCampaign.id, status: newCampaign.status, aiStatus: sim.status, profit: sim.metrics.incrementalGrossProfit },
    });
    res.status(201).json({ campaign: newCampaign });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : "Unable to create campaign" });
  }
});

app.post("/api/campaigns/:id/review", (req, res) => {
  const c = appState.campaigns.find((x) => x.id === req.params.id);
  if (!c) return res.status(404).json({ error: "Campaign not found" });

  const { team, decision, note = "", overrideConfirmed = false } = req.body || {};
  if (!["Marketing", "Merchandising", "Store Ops"].includes(team)) {
    return res.status(400).json({ error: "Team must be Marketing, Merchandising, or Store Ops" });
  }
  if (!["approved", "changes_requested", "rejected"].includes(decision)) {
    return res.status(400).json({ error: "Invalid decision" });
  }

  // Governance guardrail for high-risk offers
  const isHighRisk = c.aiStatus === "blocked" || c.metrics.stockoutProb >= 35;
  if (decision === "approved" && isHighRisk && (!String(note).trim() || !overrideConfirmed)) {
    logEvent({
      level: "warn",
      source: "workflow",
      actor: `${TEAM_PERSONAS[team].name} (${team})`,
      summary: `Guardrail blocked unacknowledged approval on ${c.id} (AI: ${c.aiStatus}, Risk: ${c.metrics.stockoutProb}%)`,
      meta: { campaignId: c.id, team, aiStatus: c.aiStatus, stockoutProb: c.metrics.stockoutProb },
    });
    return res.status(400).json({
      error: "High-risk guardrail: please check the risk override confirmation and include a written rationale.",
      requiresOverride: true,
    });
  }

  const now = new Date().toISOString();
  const actor = TEAM_PERSONAS[team].name;
  c.approvals[team] = {
    decision,
    by: actor,
    at: now,
    note: String(note).trim(),
  };

  if (String(note).trim()) {
    c.comments.push({
      id: `c-${Date.now()}`,
      author: actor,
      role: team,
      at: now,
      text: `[${decision.replace("_", " ").toUpperCase()}] ${String(note).trim()}`,
    });
  }

  const nextStatus = computeCampaignStatusFromApprovals(c.approvals, c.status === "Draft" ? "In Review" : c.status);
  c.status = nextStatus;
  c.updatedAt = now;
  c.auditTrail.push({
    at: now,
    actor: `${actor} (${team})`,
    action: `${team} marked ${decision.replace("_", " ")}${overrideConfirmed ? " (risk override acknowledged)" : ""} → Status: ${nextStatus}`,
  });

  saveState(appState);
  logEvent({
    level: overrideConfirmed || decision === "changes_requested" || decision === "rejected" ? "warn" : "audit",
    source: "workflow",
    actor: `${actor} (${team})`,
    summary: `${team} reviewed ${c.id}: ${decision.replace("_", " ")}${overrideConfirmed ? " (override acknowledged)" : ""} → ${nextStatus}`,
    meta: { campaignId: c.id, team, decision, overrideConfirmed, nextStatus },
  });
  res.json({ campaign: c });
});

app.patch("/api/campaigns/:id/status", (req, res) => {
  const c = appState.campaigns.find((x) => x.id === req.params.id);
  if (!c) return res.status(404).json({ error: "Campaign not found" });

  const { status, role = "Executive", startDate } = req.body || {};
  const allowed = ["Draft", "In Review", "Scheduled", "Approved", "Changes Requested", "Rejected"];
  if (!allowed.includes(status)) return res.status(400).json({ error: "Invalid status" });

  if (status === "Scheduled") {
    const allOk = Object.values(c.approvals).every((a) => a.decision === "approved");
    if (!allOk) {
      return res.status(400).json({ error: "Cannot schedule until Marketing, Merchandising, and Store Ops all approve." });
    }
  }

  const now = new Date().toISOString();
  const prev = c.status;
  c.status = status;
  if (startDate) {
    c.startDate = startDate;
    const endDt = new Date(`${startDate}T00:00:00Z`);
    endDt.setUTCDate(endDt.getUTCDate() + ((c.params.durationDays || 14) - 1));
    c.endDate = endDt.toISOString().slice(0, 10);
  }
  c.updatedAt = now;
  const actor = TEAM_PERSONAS[role]?.name || TEAM_PERSONAS.Executive.name;
  c.auditTrail.push({
    at: now,
    actor: `${actor} (${role})`,
    action: `Status transitioned ${prev} → ${status}`,
  });

  saveState(appState);
  logEvent({
    level: overrideConfirmed || decision === "changes_requested" || decision === "rejected" ? "warn" : "audit",
    source: "workflow",
    actor: `${actor} (${team})`,
    summary: `${team} reviewed ${c.id}: ${decision.replace("_", " ")}${overrideConfirmed ? " (override acknowledged)" : ""} → ${nextStatus}`,
    meta: { campaignId: c.id, team, decision, overrideConfirmed, nextStatus },
  });
  res.json({ campaign: c });
});

app.post("/api/campaigns/:id/comments", (req, res) => {
  const c = appState.campaigns.find((x) => x.id === req.params.id);
  if (!c) return res.status(404).json({ error: "Campaign not found" });
  const text = String(req.body?.text || "").trim();
  const role = req.body?.role && TEAM_PERSONAS[req.body.role] ? req.body.role : "Executive";
  if (!text) return res.status(400).json({ error: "Comment cannot be empty" });

  const now = new Date().toISOString();
  const actor = TEAM_PERSONAS[role].name;
  c.comments.push({ id: `c-${Date.now()}`, author: actor, role, at: now, text });
  c.updatedAt = now;
  c.auditTrail.push({ at: now, actor: `${actor} (${role})`, action: `Added review comment` });
  saveState(appState);
  logEvent({
    level: overrideConfirmed || decision === "changes_requested" || decision === "rejected" ? "warn" : "audit",
    source: "workflow",
    actor: `${actor} (${team})`,
    summary: `${team} reviewed ${c.id}: ${decision.replace("_", " ")}${overrideConfirmed ? " (override acknowledged)" : ""} → ${nextStatus}`,
    meta: { campaignId: c.id, team, decision, overrideConfirmed, nextStatus },
  });
  res.json({ campaign: c });
});

app.delete("/api/campaigns/:id", (req, res) => {
  const i = appState.campaigns.findIndex((x) => x.id === req.params.id);
  if (i === -1) return res.status(404).json({ error: "Campaign not found" });
  appState.campaigns.splice(i, 1);
  saveState(appState);
  res.json({ ok: true });
});

app.get("/api/campaigns/export", (_req, res) => {
  const headers = [
    "id", "name", "status", "aiStatus", "sku", "productName", "regionName",
    "segmentName", "promoType", "discountPct", "channel", "startDate", "endDate",
    "projectedRevenue", "incrementalGrossProfit", "effectiveGrossMarginPct",
    "stockoutProb", "marketingApproval", "merchApproval", "storeOpsApproval",
  ];
  const esc = (v) => `"${String(v ?? "").replaceAll('"', '""')}"`;
  const lines = [
    headers.join(","),
    ...appState.campaigns.map((c) =>
      [
        c.id, c.name, c.status, c.aiStatus, c.params.sku, c.productName, c.regionName,
        c.segmentName, c.params.promoType, c.params.discountPct, c.params.channel, c.startDate, c.endDate,
        c.metrics.projectedRevenue, c.metrics.incrementalGrossProfit, c.metrics.effectiveGrossMarginPct,
        c.metrics.stockoutProb, c.approvals.Marketing.decision, c.approvals.Merchandising.decision, c.approvals["Store Ops"].decision,
      ].map(esc).join(",")
    ),
  ];
  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader("Content-Disposition", 'attachment; filename="alignment_campaigns_plan.csv"');
  res.send(lines.join("\n"));
});

app.post("/api/reset-state", (_req, res) => {
  appState = createInitialState(baseDataset);
  saveState(appState);
  refreshLiveDataset();
  logEvent({
    level: "audit",
    source: "workflow",
    actor: "Operator",
    summary: "Reset campaign approvals and inventory transfers back to initial demo seed",
  });
  res.json({ ok: true, campaignCount: appState.campaigns.length });
});

// ---------------------------------------------------------------------------
// STRUCTURED ACTIVITY & TELEMETRY LOGS
// ---------------------------------------------------------------------------

app.get("/api/logs", (req, res) => {
  res.json(
    queryLogs({
      level: req.query.level ? String(req.query.level) : "ALL",
      source: req.query.source ? String(req.query.source) : "ALL",
      search: req.query.search ? String(req.query.search) : "",
      limit: req.query.limit ? Number(req.query.limit) : 150,
    })
  );
});

app.get("/api/logs/export", (_req, res) => {
  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader("Content-Disposition", 'attachment; filename="aligniq_activity_logs.csv"');
  res.send(logsToCsv());
});

app.post("/api/logs/clear", (_req, res) => {
  const entry = clearLogs();
  res.json({ ok: true, entry });
});

// ---------------------------------------------------------------------------
// AI DECISION COPILOT
// ---------------------------------------------------------------------------

app.post("/api/copilot", (req, res) => {
  const question = String(req.body?.question || "").trim();
  if (!question) return res.status(400).json({ error: "Please enter a question." });
  const response = answerCopilot(dataset, appState, question);
  logEvent({
    level: "info",
    source: "copilot",
    actor: "Planner",
    summary: `Ask Planner query: "${question.slice(0, 80)}" → ${response.headline}`,
    meta: { question, headline: response.headline },
  });
  res.json(response);
});

// ---------------------------------------------------------------------------
// PRODUCTION STATIC SERVING
// ---------------------------------------------------------------------------

if (fs.existsSync(DIST_DIR)) {
  app.use(express.static(DIST_DIR));
  app.get("/{*splat}", (req, res, next) => {
    if (req.path.startsWith("/api/")) return next();
    res.sendFile(path.join(DIST_DIR, "index.html"));
  });
}

const PORT  =  Number(process.env.PORT || 3001);
app.listen(PORT, "127.0.0.1", () => {
  console.log(`AI-Driven Alignment Planner API listening on http://127.0.0.1:${PORT}`);
});

