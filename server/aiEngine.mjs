// Transparent, constraint-aware AI Alignment & Promotion Simulation Engine
// Evaluates candidate promotions across customer fit, inventory feasibility,
// margin integrity, product affinity, regional demand, and historical outcomes.

export const PROMO_TYPES = [
  "No Promo / Hold Price",
  "Loyalty Points",
  "Bundle",
  "Tiered % Off",
  "BOGO",
  "Web Flash",
  "Flash Clearance",
];

export const CHANNELS = ["Omnichannel", "App + Email", "Web Flash", "In-Store Only"];

export const OBJECTIVE_WEIGHTS = {
  balanced: { customerFit: 0.22, inventoryReadiness: 0.24, marginIntegrity: 0.24, affinitySynergy: 0.14, demandAlignment: 0.16 },
  margin: { customerFit: 0.16, inventoryReadiness: 0.18, marginIntegrity: 0.42, affinitySynergy: 0.12, demandAlignment: 0.12 },
  clearance: { customerFit: 0.14, inventoryReadiness: 0.44, marginIntegrity: 0.16, affinitySynergy: 0.10, demandAlignment: 0.16 },
  loyalty: { customerFit: 0.40, inventoryReadiness: 0.16, marginIntegrity: 0.20, affinitySynergy: 0.12, demandAlignment: 0.12 },
  growth: { customerFit: 0.24, inventoryReadiness: 0.18, marginIntegrity: 0.14, affinitySynergy: 0.16, demandAlignment: 0.28 },
};

const PROMO_TYPE_AFFINITY = {
  "SEG-VIP": { "No Promo / Hold Price": 1.25, "Loyalty Points": 1.48, "Bundle": 1.18, "Tiered % Off": 0.88, "BOGO": 0.82, "Web Flash": 0.96, "Flash Clearance": 0.65 },
  "SEG-VAL": { "No Promo / Hold Price": 0.62, "Loyalty Points": 0.92, "Bundle": 1.14, "Tiered % Off": 1.32, "BOGO": 1.26, "Web Flash": 1.12, "Flash Clearance": 1.38 },
  "SEG-URB": { "No Promo / Hold Price": 0.84, "Loyalty Points": 1.10, "Bundle": 1.28, "Tiered % Off": 1.04, "BOGO": 0.95, "Web Flash": 1.36, "Flash Clearance": 0.98 },
  "SEG-FAM": { "No Promo / Hold Price": 0.82, "Loyalty Points": 1.04, "Bundle": 1.32, "Tiered % Off": 1.18, "BOGO": 1.36, "Web Flash": 0.94, "Flash Clearance": 1.02 },
  "SEG-CHK": { "No Promo / Hold Price": 0.54, "Loyalty Points": 1.12, "Bundle": 1.08, "Tiered % Off": 1.28, "BOGO": 1.04, "Web Flash": 1.16, "Flash Clearance": 1.26 },
};

const CHANNEL_AFFINITY = {
  "SEG-VIP": { "App + Email": 1.18, "Omnichannel": 1.08, "Web Flash": 0.95, "In-Store Only": 0.98 },
  "SEG-VAL": { "Omnichannel": 1.15, "App + Email": 1.05, "Web Flash": 1.08, "In-Store Only": 1.02 },
  "SEG-URB": { "Web Flash": 1.22, "App + Email": 1.14, "Omnichannel": 1.06, "In-Store Only": 0.78 },
  "SEG-FAM": { "In-Store Only": 1.16, "Omnichannel": 1.14, "App + Email": 1.02, "Web Flash": 0.86 },
  "SEG-CHK": { "App + Email": 1.20, "Web Flash": 1.12, "Omnichannel": 1.02, "In-Store Only": 0.82 },
};

const PROMO_LABOR_LOAD = {
  "No Promo / Hold Price": 0.05,
  "Loyalty Points": 0.12,
  "Web Flash": 0.15,
  "Bundle": 0.42,
  "Tiered % Off": 0.46,
  "BOGO": 0.62,
  "Flash Clearance": 0.55,
};

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function round(v, d = 0) {
  const m = 10 ** d;
  return Math.round(v * m) / m;
}

export function buildIndex(dataset) {
  const products = new Map(dataset.products.map((p) => [p.sku, p]));
  const regions = new Map(dataset.regions.map((r) => [r.id, r]));
  const segments = new Map(dataset.segments.map((s) => [s.id, s]));
  const inventory = new Map(dataset.inventory.map((inv) => [`${inv.sku}::${inv.regionId}`, inv]));
  const webTraffic = new Map(dataset.webTrafficSummary.map((w) => [`${w.regionId}::${w.category}`, w]));
  return { products, regions, segments, inventory, webTraffic };
}

export function findBestCompanion(dataset, sku, regionId) {
  const idx = buildIndex(dataset);
  const rules = dataset.affinityRules.filter(
    (r) => r.anchorSku === sku || r.companionSku === sku
  );
  if (!rules.length) return null;
  let best = null;
  let bestScore = -1;
  for (const r of rules) {
    const compSku = r.anchorSku === sku ? r.companionSku : r.anchorSku;
    const inv = idx.inventory.get(`${compSku}::${regionId}`);
    if (!inv) continue;
    const prod = idx.products.get(compSku);
    const excessBonus = inv.stockHealth === "severe_excess" ? 28 : inv.stockHealth === "overstock" ? 18 : inv.stockHealth === "healthy" ? 8 : -20;
    const score = r.lift * 16 + (prod?.grossMarginPct || 40) * 0.4 + excessBonus;
    if (score > bestScore) {
      bestScore = score;
      best = { sku: compSku, rule: r, inv, product: prod };
    }
  }
  return best;
}

function findHistoricalComparables(dataset, { sku, category, regionId, segmentId, promoType }) {
  const scored = dataset.promoHistory.map((h) => {
    let sim = 0;
    if (h.sku === sku) sim += 42;
    if (h.category === category) sim += 18;
    if (h.regionId === regionId) sim += 16;
    if (h.segmentId === segmentId) sim += 14;
    if (h.promoType === promoType) sim += 20;
    return { ...h, similarity: sim };
  });
  scored.sort((a, b) => b.similarity - a.similarity);
  return scored.slice(0, 2);
}

export function simulatePromotion(dataset, rawParams, options = {}) {
  const idx = options.idx || buildIndex(dataset);
  const sku = rawParams.sku;
  const regionId = rawParams.regionId;
  const segmentId = rawParams.segmentId;
  const promoType = PROMO_TYPES.includes(rawParams.promoType) ? rawParams.promoType : "Tiered % Off";
  const channel = CHANNELS.includes(rawParams.channel) ? rawParams.channel : "Omnichannel";
  const objective = OBJECTIVE_WEIGHTS[rawParams.objective] ? rawParams.objective : "balanced";
  const durationDays = clamp(Number(rawParams.durationDays ?? 14), 3, 30);
  const safetyStockDays = clamp(Number(rawParams.safetyStockDays ?? 7), 2, 18);
  const requestedDiscount = clamp(Number(rawParams.discountPct ?? (promoType === "No Promo / Hold Price" ? 0 : promoType === "Loyalty Points" ? 6 : 15)), 0, 50);
  const discountPct = promoType === "No Promo / Hold Price" ? 0 : requestedDiscount;
  const marketingSpend = clamp(Number(rawParams.marketingSpend ?? (promoType === "No Promo / Hold Price" ? 1800 : 5200)), 0, 40000);

  const product = idx.products.get(sku);
  const region = idx.regions.get(regionId);
  const segment = idx.segments.get(segmentId);
  const inv = idx.inventory.get(`${sku}::${regionId}`);

  if (!product || !region || !segment || !inv) {
    throw new Error(`Invalid SKU (${sku}), region (${regionId}), or segment (${segmentId}).`);
  }

  // Companion SKU for bundle
  let companionSku = rawParams.companionSku || null;
  let affinityRule = null;
  let companionProduct = null;
  let companionInv = null;
  if (promoType === "Bundle") {
    const matchedRule = companionSku
      ? dataset.affinityRules.find(
          (r) =>
            (r.anchorSku === sku && r.companionSku === companionSku) ||
            (r.anchorSku === companionSku && r.companionSku === sku)
        )
      : null;
    if (!companionSku) {
      const auto = findBestCompanion(dataset, sku, regionId);
      if (auto) {
        companionSku = auto.sku;
        affinityRule = auto.rule;
        companionProduct = auto.product;
        companionInv = auto.inv;
      }
    } else {
      companionProduct = idx.products.get(companionSku) || null;
      companionInv = idx.inventory.get(`${companionSku}::${regionId}`) || null;
      affinityRule = matchedRule || null;
    }
  } else {
    // Still look up top affinity opportunity for explanation!
    const topAff = findBestCompanion(dataset, sku, regionId);
    if (topAff) affinityRule = topAff.rule;
  }

  const webStat = idx.webTraffic.get(`${regionId}::${product.category}`);
  const typeMult = PROMO_TYPE_AFFINITY[segmentId]?.[promoType] ?? 1.0;
  const chanMult = CHANNEL_AFFINITY[segmentId]?.[channel] ?? 1.0;
  const isExcess = inv.stockHealth === "severe_excess" || inv.stockHealth === "overstock";
  const isScarce = inv.stockHealth === "critical_low" || inv.stockHealth === "low_watch";

  // Unit economics (bundle merges anchor + 0.85 attach rate on companion)
  const bundleAttach = promoType === "Bundle" && companionProduct ? 0.85 : 0;
  const unitMsrp = product.msrp + (companionProduct ? companionProduct.msrp * bundleAttach : 0);
  const unitCost = product.cost + (companionProduct ? companionProduct.cost * bundleAttach : 0);
  const baselineUnitMargin = (unitMsrp - unitCost) / unitMsrp;

  // Effective discount cost (Loyalty points cost less cash margin directly; BOGO incurs effective markdown)
  const effectiveDiscountRate =
    promoType === "No Promo / Hold Price"
      ? 0
      : promoType === "Loyalty Points"
        ? (discountPct * 0.58) / 100
        : discountPct / 100;

  const effectiveUnitPrice = unitMsrp * (1 - effectiveDiscountRate);
  const effectiveUnitProfit = effectiveUnitPrice - unitCost;
  const effectiveGrossMarginPct = (effectiveUnitProfit / Math.max(0.01, effectiveUnitPrice)) * 100;

  // Baseline anchor demand over duration
  const baselineDailyUnits = inv.dailyVelocity;
  const baselineUnits = baselineDailyUnits * durationDays;
  const baselineRevenue = baselineUnits * product.msrp;
  const baselineGrossProfit = baselineUnits * (product.msrp - product.cost);

  // Demand Lift calculation (concave diminishing returns with elasticity & fit)
  const elasticity = Math.abs(segment.priceElasticity);
  let liftRatio = 0;
  if (promoType === "No Promo / Hold Price") {
    liftRatio = isScarce
      ? 0.02
      : 0.07 * typeMult * (marketingSpend > 0 ? clamp(Math.log10(1 + marketingSpend / 1500), 0.3, 1.1) : 0.3);
  } else if (promoType === "Loyalty Points") {
    liftRatio = (0.14 + (discountPct / 100) * 1.1) * typeMult * chanMult;
  } else if (promoType === "Bundle") {
    const liftBoost = affinityRule ? clamp((affinityRule.lift - 1) * 0.14, 0.05, 0.28) : 0.05;
    liftRatio = (0.12 + Math.pow(discountPct / 100, 0.85) * elasticity * 0.72 + liftBoost) * typeMult * chanMult;
  } else {
    liftRatio = (Math.pow(discountPct / 100, 0.86) * elasticity * 0.92 + 0.04) * typeMult * chanMult;
  }

  // Regional weather/intent/spend tuning
  const intentBoost = 0.88 + (inv.intentScore / 100) * 0.26;
  const compBoost = 0.92 + region.competitorIntensity * 0.14;
  const spendBoost = 0.82 + clamp(Math.sqrt(marketingSpend / 5500) * 0.22, 0, 0.36);
  // Scarce peak items already convert organically; discount generates less *incremental* lift
  const saturationAdj = isScarce && discountPct > 15 ? 0.88 : 1.0;

  liftRatio = clamp(liftRatio * intentBoost * compBoost * spendBoost * saturationAdj, 0.03, 1.45);
  const rawLiftPct = round(liftRatio * 100, 1);

  // Day-by-day inventory & stockout simulation
  const anchorInTransitArrivalDay = inv.inTransitUnits > 0 ? Math.max(3, Math.round(inv.effectiveLeadTime * 0.58)) : 999;
  let runningStock = inv.usableUnits;
  let compRunningStock = companionInv ? companionInv.usableUnits : 999999;
  let totalTargetDemand = 0;
  let fulfilledUnits = 0;
  let lostUnits = 0;
  let stockoutDay = null;
  let companionStockoutDay = null;
  const dailyCurve = [];

  // Weekend rhythm (Day 1 = Mon -> Days 5,6,7 elevated)
  for (let day = 1; day <= durationDays; day++) {
    const dow = day % 7;
    const dowFactor = dow === 6 || dow === 0 ? 1.24 : dow === 5 ? 1.12 : 0.88;
    const hypeFactor = promoType === "Web Flash" ? (day <= 2 ? 1.38 : 0.84) : 1.05 - (day / durationDays) * 0.1;
    const dayDemand = baselineDailyUnits * (1 + liftRatio) * dowFactor * hypeFactor;
    const arrival = day === anchorInTransitArrivalDay ? Math.round(inv.inTransitUnits * 0.85) : 0;
    runningStock += arrival;

    const compDemand = companionInv ? dayDemand * bundleAttach : 0;
    if (companionInv && day === Math.max(3, Math.round(companionInv.effectiveLeadTime * 0.58)) && companionInv.inTransitUnits > 0) {
      compRunningStock += Math.round(companionInv.inTransitUnits * 0.8);
    }

    const canFulfillAnchor = Math.min(dayDemand, runningStock);
    const canFulfillComp = companionInv ? Math.min(compDemand / bundleAttach, compRunningStock / bundleAttach) : dayDemand;
    const sold = Math.min(canFulfillAnchor, promoType === "Bundle" && companionInv ? Math.max(canFulfillAnchor * 0.35, canFulfillComp) : canFulfillAnchor);

    const missed = Math.max(0, dayDemand - sold);
    runningStock = Math.max(0, runningStock - sold);
    if (companionInv) {
      compRunningStock = Math.max(0, compRunningStock - sold * bundleAttach);
      if (compRunningStock <= 0.5 && companionStockoutDay === null) companionStockoutDay = day;
    }
    if (runningStock <= 0.5 && stockoutDay === null) stockoutDay = day;

    totalTargetDemand += dayDemand;
    fulfilledUnits += sold;
    lostUnits += missed;

    dailyCurve.push({
      day: `D${day}`,
      dayNum: day,
      demandCumulative: round(totalTargetDemand, 1),
      fulfilledCumulative: round(fulfilledUnits, 1),
      availableStock: round(runningStock, 1),
      safetyLine: round(baselineDailyUnits * safetyStockDays, 1),
      dailyDemand: round(dayDemand, 1),
      arrival,
    });
  }

  const effectiveLiftPct = round(((fulfilledUnits - baselineUnits) / Math.max(1, baselineUnits)) * 100, 1);
  const endingDoS = round(runningStock / Math.max(0.3, baselineDailyUnits), 1);
  const sellThroughPct = round((fulfilledUnits / Math.max(1, inv.usableUnits + (anchorInTransitArrivalDay <= durationDays ? inv.inTransitUnits * 0.85 : 0))) * 100, 1);

  // Stockout probability blends exact simulation breach + safety buffer breach + lead-time risk + missing-data uncertainty
  let stockoutProb = 4;
  if (stockoutDay !== null) {
    stockoutProb = clamp(62 + (lostUnits / Math.max(1, totalTargetDemand)) * 85, 60, 98);
  } else if (endingDoS < safetyStockDays) {
    stockoutProb = clamp(24 + (safetyStockDays - endingDoS) * 6.5, 22, 58);
  } else if (endingDoS < inv.effectiveLeadTime * 0.8) {
    stockoutProb = clamp(12 + (inv.effectiveLeadTime * 0.8 - endingDoS) * 2.4, 10, 34);
  }
  if (promoType === "No Promo / Hold Price" && isScarce) {
    stockoutProb = Math.min(stockoutProb, 18);
  } else if (inv.imputed) {
    stockoutProb = clamp(stockoutProb + 11, 5, 99);
  }
  if (companionStockoutDay !== null && promoType !== "No Promo / Hold Price") stockoutProb = clamp(stockoutProb + 14, 10, 99);
  stockoutProb = round(stockoutProb, 0);

  // Baseline revenue & profit respect actual usable + in-transit inventory
  const availableTotal = inv.usableUnits + (anchorInTransitArrivalDay <= durationDays ? Math.round(inv.inTransitUnits * 0.85) : 0);
  const fulfillableBaselineUnits = Math.min(baselineUnits, availableTotal);
  const effectiveBaselineRev = fulfillableBaselineUnits * product.msrp;
  const effectiveBaselineGP = fulfillableBaselineUnits * (product.msrp - product.cost);

  // Commercial P&L Bridge
  const promoRevenue = fulfilledUnits * effectiveUnitPrice;
  const promoCogs = fulfilledUnits * unitCost;
  const promoGrossProfit = promoRevenue - promoCogs;

  const volumeLiftGrossProfit = (fulfilledUnits - fulfillableBaselineUnits) * (unitMsrp - unitCost);
  const discountErosion = fulfilledUnits * (unitMsrp - effectiveUnitPrice);
  // Pull-forward / cannibalization higher on deep discounts of high-demand everyday/peak items
  const cannibalRate =
    promoType === "No Promo / Hold Price"
      ? 0.0
      : isScarce
        ? clamp(0.10 + effectiveDiscountRate * 0.35, 0.05, 0.28)
        : clamp(0.04 + effectiveDiscountRate * 0.16, 0.02, 0.14);
  const cannibalizationCost = Math.max(0, promoRevenue * cannibalRate * baselineUnitMargin * 0.45);

  // Carrying cost & end-of-season markdown avoided by clearing excess stock
  const excessUnitsCleared = isExcess
    ? Math.max(0, Math.min(fulfilledUnits - fulfillableBaselineUnits * 0.55, Math.max(0, inv.usableUnits - baselineDailyUnits * 28)))
    : 0;
  const carryingCostSaved = excessUnitsCleared * product.cost * (inv.stockHealth === "severe_excess" ? 0.22 : 0.13);

  // Hold-Price on scarce hero items earns avoided-markdown preservation value vs standard 20% promo mistake
  const marginPreservedBonus =
    promoType === "No Promo / Hold Price" && isScarce
      ? round(fulfillableBaselineUnits * product.msrp * 0.12, 0)
      : 0;

  const incrementalRevenue = promoRevenue - effectiveBaselineRev;
  const incrementalGrossProfit = promoGrossProfit - effectiveBaselineGP - cannibalizationCost + carryingCostSaved + marginPreservedBonus - marketingSpend;
  const roi = marketingSpend > 0 ? round(incrementalGrossProfit / marketingSpend, 2) : 0;

  // Loyalty retention lift score (0-25 pts projected repeat rate boost)
  const loyaltyLiftPct = round(
    clamp(
      (promoType === "Loyalty Points" ? 18.5 : promoType === "Bundle" ? 11.2 : promoType === "No Promo / Hold Price" ? 6.4 : 7.5) *
        (segment.loyaltyShare * 0.8 + 0.3) *
        (stockoutDay ? 0.55 : 1.0),
      2,
      26
    ),
    1
  );

  // -------------------------------------------------------------------------
  // TRANSPARENT SUB-SCORES (0-100)
  // -------------------------------------------------------------------------
  const customerFit = round(
    clamp(
      52 +
        (typeMult - 1.0) * 68 +
        (chanMult - 1.0) * 42 +
        (segment.categoryAffinity.includes(product.category) ? 11 : -4),
      18,
      98
    ),
    0
  );

  let inventoryReadiness = 74;
  if (promoType === "No Promo / Hold Price" && isScarce) {
    inventoryReadiness = 90;
  } else if (stockoutDay !== null) {
    inventoryReadiness = clamp(32 - (lostUnits / Math.max(1, totalTargetDemand)) * 45, 8, 36);
  } else if (isExcess) {
    // Clearing excess boosts inventory readiness enormously!
    const clearanceRatio = clamp((fulfilledUnits / Math.max(1, inv.usableUnits)) * 1.4, 0, 1);
    inventoryReadiness = clamp(72 + clearanceRatio * 26, 68, 98);
  } else if (endingDoS < safetyStockDays) {
    inventoryReadiness = clamp(44 + endingDoS * 3, 35, 64);
  } else {
    inventoryReadiness = clamp(74 + Math.min(18, (endingDoS - safetyStockDays) * 0.9), 64, 94);
  }
  if (inv.imputed) inventoryReadiness -= 10;
  if (companionInv && (companionInv.stockHealth === "critical_low" || companionStockoutDay !== null)) {
    inventoryReadiness -= 22;
  }
  inventoryReadiness = round(clamp(inventoryReadiness, 8, 98), 0);

  const marginDeltaFromFloor = effectiveGrossMarginPct - product.marginFloorPct;
  const marginIntegrity = round(
    clamp(
      62 +
        marginDeltaFromFloor * 2.2 +
        (incrementalGrossProfit >= 0 ? Math.min(20, incrementalGrossProfit / 1600) : Math.max(-36, incrementalGrossProfit / 550)) -
        (isScarce && discountPct >= 15 ? 18 : 0),
      10,
      99
    ),
    0
  );

  const affinitySynergy = round(
    clamp(
      promoType === "Bundle" && affinityRule
        ? 58 + affinityRule.lift * 11
        : promoType === "Bundle"
          ? 62
          : affinityRule && isExcess
            ? 54 + affinityRule.lift * 4
            : 58,
      28,
      98
    ),
    0
  );

  const demandAlignment = round(
    clamp(
      48 +
        (region.demandIndex - 0.9) * 58 +
        (inv.intentScore - 50) * 0.48 +
        (webStat ? (webStat.avgAbandonRatePct - 60) * 0.55 : 0) +
        (isExcess && promoType !== "No Promo / Hold Price" ? 12 : 0) +
        (isScarce && promoType === "No Promo / Hold Price" ? 18 : 0),
      20,
      98
    ),
    0
  );

  const w = OBJECTIVE_WEIGHTS[objective];
  const compositeScore = round(
    customerFit * w.customerFit +
      inventoryReadiness * w.inventoryReadiness +
      marginIntegrity * w.marginIntegrity +
      affinitySynergy * w.affinitySynergy +
      demandAlignment * w.demandAlignment,
    0
  );

  // Team Readiness Scores (Marketing / Merchandising / Store Ops)
  const marketingScore = round(clamp(customerFit * 0.48 + demandAlignment * 0.30 + (roi > 1.5 ? 20 : roi > 0 ? 12 : 2), 18, 98), 0);
  const merchandisingScore = round(clamp(marginIntegrity * 0.52 + affinitySynergy * 0.24 + (isExcess ? (fulfilledUnits / inv.usableUnits) * 24 : 18), 14, 98), 0);
  const laborLoad = PROMO_LABOR_LOAD[promoType] ?? 0.35;
  const staffingPenalty = region.staffingCapacity < 0.78 && laborLoad > 0.4 ? 16 : 0;
  const storeOpsScore = round(
    clamp(inventoryReadiness * 0.62 + inv.storeReadinessPct * 0.25 + region.dcFillRate * 14 - staffingPenalty - (inv.imputed ? 8 : 0), 12, 98),
    0
  );

  // -------------------------------------------------------------------------
  // EXPLICIT OPERATIONAL & COMMERCIAL RISKS
  // -------------------------------------------------------------------------
  const risks = [];
  if (stockoutDay !== null && !(promoType === "No Promo / Hold Price" && isScarce)) {
    risks.push({
      severity: "high",
      team: "Store Ops",
      title: `Projected stockout on Day ${stockoutDay}`,
      detail: `Fulfillment falls short by ${round(lostUnits, 0)} units (${round((lostUnits / Math.max(1, totalTargetDemand)) * 100, 0)}% unfulfilled demand) with ${inv.effectiveLeadTime}d regional lead time.`,
      mitigation: "Lower discount, shorten duration, switch to Hold Price / Loyalty Points, or reallocate stock from surplus region.",
    });
  } else if (endingDoS < safetyStockDays && !(promoType === "No Promo / Hold Price" && isScarce)) {
    risks.push({
      severity: "medium",
      team: "Store Ops",
      title: `Safety buffer breached (${endingDoS}d DoS remaining)`,
      detail: `Drops below the ${safetyStockDays}d safety threshold before replenishment arrives (${inv.effectiveLeadTime}d lead time).`,
      mitigation: "Cap promo redemptions or route fulfillment via Midwest Hub DC.",
    });
  }

  if (companionStockoutDay !== null && companionProduct) {
    risks.push({
      severity: "high",
      team: "Merchandising",
      title: `Bundle companion ${companionProduct.sku} runs dry Day ${companionStockoutDay}`,
      detail: `${companionProduct.name} lacks sufficient stock in ${region.name} to support an 85% attach rate.`,
      mitigation: "Swap bundle companion to an overstocked affinity item or limit bundle cap.",
    });
  }

  if (effectiveGrossMarginPct < product.marginFloorPct) {
    const gap = round(product.marginFloorPct - effectiveGrossMarginPct, 1);
    risks.push({
      severity: gap > 4 ? "high" : "medium",
      team: "Merchandising",
      title: `Gross margin ${gap} pts below floor`,
      detail: `Effective margin (${round(effectiveGrossMarginPct, 1)}%) breaches the ${product.marginFloorPct}% floor for ${product.name}.`,
      mitigation: `Reduce discount toward ${Math.max(5, Math.round(discountPct - gap - 2))}% or pivot to Bundle / Loyalty Points.`,
    });
  }

  if (incrementalGrossProfit < 0) {
    risks.push({
      severity: incrementalGrossProfit < -1500 ? "high" : "medium",
      team: "Merchandising",
      title: `Negative incremental profit (-$${Math.abs(round(incrementalGrossProfit, 0)).toLocaleString()})`,
      detail: `Discount erosion ($${round(discountErosion, 0).toLocaleString()}) and ad spend outweigh incremental volume lift.`,
      mitigation: "Re-target high-elasticity segments, lower spend, or hold full price.",
    });
  }

  if (inv.imputed) {
    risks.push({
      severity: "medium",
      team: "Data Quality",
      title: "Inventory record imputed during preprocessing",
      detail: `Source feed had missing/invalid stock for ${sku} in ${region.name}; imputed using ${inv.imputationMethod} (${Math.round(inv.dataConfidence * 100)}% confidence).`,
      mitigation: "Trigger regional cycle count before Store Ops gives final approval.",
    });
  }

  if (staffingPenalty > 0) {
    risks.push({
      severity: "medium",
      team: "Store Ops",
      title: `Tight store staffing capacity (${Math.round(region.staffingCapacity * 100)}%)`,
      detail: `${region.name} stores face peak execution load; ${promoType} requires heavy signage & floor reset.`,
      mitigation: "Shift to Web Flash or App + Email digital-only execution.",
    });
  }

  if (isScarce && discountPct >= 15 && promoType !== "No Promo / Hold Price") {
    risks.push({
      severity: "high",
      team: "Marketing",
      title: "Subsidizing full-price demand",
      detail: `Strong organic demand (${inv.daysOfSupply}d DoS) suggests customers would buy without a ${discountPct}% markdown.`,
      mitigation: "Preserve margin with Hold Price editorial push or 2x Loyalty Points.",
    });
  }

  if (risks.length === 0) {
    risks.push({
      severity: "low",
      team: "Store Ops",
      title: "No material operational blockers detected",
      detail: `Stock buffer (${endingDoS}d DoS), margin (${round(effectiveGrossMarginPct, 1)}%), and staffing (${Math.round(region.staffingCapacity * 100)}%) are aligned.`,
      mitigation: "Proceed to cross-functional approval and monitor Day-3 sell-through velocity.",
    });
  }

  // Governance status
  const highRisks = risks.filter((r) => r.severity === "high").length;
  let status = "recommended";
  if (stockoutProb >= 48 || effectiveGrossMarginPct < product.marginFloorPct - 4.5 || (highRisks >= 2) || (incrementalGrossProfit < -1200 && isScarce)) {
    status = "blocked";
  } else if (highRisks >= 1 || compositeScore < 66 || inv.imputed || stockoutProb >= 24 || incrementalGrossProfit < 0) {
    status = "caution";
  }

  // -------------------------------------------------------------------------
  // CLEAR EXPLANATIONS ("WHY RECOMMENDED / WHY FLAGGED")
  // -------------------------------------------------------------------------
  const whyRecommended = [];
  if (promoType === "No Promo / Hold Price" && isScarce) {
    whyRecommended.push(`Protects margin on scarce hero demand: only ${inv.daysOfSupply}d of supply remain vs. ${inv.effectiveLeadTime}d lead time in ${region.name}.`);
  } else if (isExcess) {
    whyRecommended.push(`Unlocks overstock clearance: ${inv.usableUnits} usable units (${inv.daysOfSupply}d DoS) — clears ~${round(excessUnitsCleared, 0)} excess units and saves ~$${round(carryingCostSaved, 0).toLocaleString()} in carrying/markdown risk.`);
  } else {
    whyRecommended.push(`Inventory-feasible window: ends at ${endingDoS}d of supply with ${stockoutProb}% estimated stockout probability.`);
  }

  if (promoType === "Bundle" && affinityRule && companionProduct) {
    whyRecommended.push(`Backed by ${affinityRule.lift}× basket affinity (${affinityRule.coPurchases} co-purchases, ${affinityRule.confidencePct}% confidence) with ${companionProduct.name}, lifting AOV while preserving ${round(effectiveGrossMarginPct, 1)}% blended margin.`);
  } else if (promoType === "Loyalty Points") {
    whyRecommended.push(`${segment.name} show low discount sensitivity (${Math.round(segment.discountSensitivity * 100)}%) and convert best on points multipliers, yielding +${loyaltyLiftPct}% repeat-retention lift.`);
  } else {
    whyRecommended.push(`Segment-channel alignment: ${segment.name} respond strongly to ${promoType} via ${channel} (elasticity ${segment.priceElasticity}).`);
  }

  if (webStat && webStat.avgAbandonRatePct >= 66) {
    whyRecommended.push(`Captures warm digital demand: ${region.name} shows ${webStat.avgAbandonRatePct}% cart abandonment and ${inv.intentScore}/100 SKU browse intent.`);
  } else {
    whyRecommended.push(`Regional demand index (${region.demandIndex}×) and weather signal (“${region.weatherSignal}”) align with this offer pacing.`);
  }

  const comparables = findHistoricalComparables(dataset, {
    sku,
    category: product.category,
    regionId,
    segmentId,
    promoType,
  });

  // Mini optimizer (only when requested, prevents recursion)
  let optimalAlternative = null;
  if (!options.skipOptimizer) {
    const candidates = [
      { promoType: "No Promo / Hold Price", discountPct: 0, channel: "App + Email", spend: 2000 },
      { promoType: "Loyalty Points", discountPct: 6, channel: "App + Email", spend: 3800 },
      { promoType: "Loyalty Points", discountPct: 10, channel: "App + Email", spend: 4400 },
      { promoType: "Bundle", discountPct: 12, channel: "Omnichannel", spend: 5500 },
      { promoType: "Bundle", discountPct: 18, channel: "Omnichannel", spend: 6000 },
      { promoType: "Tiered % Off", discountPct: 15, channel: "Omnichannel", spend: 5800 },
      { promoType: "Tiered % Off", discountPct: 22, channel: "Omnichannel", spend: 6500 },
      { promoType: "Web Flash", discountPct: 15, channel: "Web Flash", spend: 4200 },
      { promoType: "Web Flash", discountPct: 20, channel: "Web Flash", spend: 4800 },
      { promoType: "BOGO", discountPct: 22, channel: "In-Store Only", spend: 5200 },
      { promoType: "Flash Clearance", discountPct: 28, channel: "Omnichannel", spend: 6000 },
    ];
    let bestAlt = null;
    for (const c of candidates) {
      const sim = simulatePromotion(
        dataset,
        { sku, regionId, segmentId, promoType: c.promoType, discountPct: c.discountPct, channel: c.channel, durationDays, marketingSpend: c.spend, objective, safetyStockDays },
        { idx, skipOptimizer: true }
      );
      if (!bestAlt || sim.compositeScore > bestAlt.compositeScore) {
        bestAlt = {
          promoType: sim.promoType,
          discountPct: sim.discountPct,
          channel: sim.channel,
          marketingSpend: sim.marketingSpend,
          companionSku: sim.companionSku,
          companionName: sim.companionName,
          compositeScore: sim.compositeScore,
          incrementalGrossProfit: sim.metrics.incrementalGrossProfit,
          stockoutProb: sim.metrics.stockoutProb,
          effectiveGrossMarginPct: sim.metrics.effectiveGrossMarginPct,
          status: sim.status,
          profitDeltaVsCurrent: round(sim.metrics.incrementalGrossProfit - incrementalGrossProfit, 0),
          riskDeltaVsCurrent: round(sim.metrics.stockoutProb - stockoutProb, 0),
        };
      }
    }
    optimalAlternative = bestAlt;
  }

  return {
    id: rawParams.id || `SIM-${sku}-${regionId}-${segmentId}`,
    title: rawParams.title || (promoType === "Bundle" && companionProduct
      ? `${product.name} + ${companionProduct.name} Bundle`
      : promoType === "No Promo / Hold Price"
        ? `Hold Price: ${product.name}`
        : `${product.name} — ${promoType}${discountPct > 0 ? ` (${discountPct}%)` : ""}`),
    sku,
    productName: product.name,
    category: product.category,
    rawSubCategory: product.rawSubCategory,
    priceTier: product.priceTier,
    seasonTag: product.seasonTag,
    companionSku: companionProduct ? companionProduct.sku : null,
    companionName: companionProduct ? companionProduct.name : null,
    regionId,
    regionName: region.name,
    regionShort: region.short,
    stores: region.stores,
    segmentId,
    segmentName: segment.name,
    segmentShort: segment.short,
    segmentColor: segment.color,
    promoType,
    discountPct,
    effectiveDiscountPct: round(effectiveDiscountRate * 100, 1),
    durationDays,
    channel,
    marketingSpend,
    objective,
    safetyStockDays,
    status,
    compositeScore,
    teamScores: {
      marketing: marketingScore,
      merchandising: merchandisingScore,
      storeOps: storeOpsScore,
    },
    scoreBreakdown: {
      customerFit,
      inventoryReadiness,
      marginIntegrity,
      affinitySynergy,
      demandAlignment,
    },
    inventoryContext: {
      usableUnits: inv.usableUnits,
      inTransitUnits: inv.inTransitUnits,
      dailyVelocity: inv.dailyVelocity,
      daysOfSupply: inv.daysOfSupply,
      effectiveLeadTime: inv.effectiveLeadTime,
      stockHealth: inv.stockHealth,
      imputed: inv.imputed,
      imputationMethod: inv.imputationMethod,
      dataConfidence: inv.dataConfidence,
      storeReadinessPct: inv.storeReadinessPct,
      intentScore: inv.intentScore,
      cartAbandonCount: inv.cartAbandonCount,
    },
    metrics: {
      baselineUnits: round(baselineUnits, 0),
      projectedUnits: round(fulfilledUnits, 0),
      lostUnits: round(lostUnits, 0),
      rawLiftPct,
      effectiveLiftPct,
      baselineRevenue: round(effectiveBaselineRev, 0),
      projectedRevenue: round(promoRevenue, 0),
      incrementalRevenue: round(incrementalRevenue, 0),
      baselineGrossProfit: round(effectiveBaselineGP, 0),
      projectedGrossProfit: round(promoGrossProfit, 0),
      incrementalGrossProfit: round(incrementalGrossProfit, 0),
      volumeLiftGrossProfit: round(volumeLiftGrossProfit, 0),
      discountErosion: round(discountErosion, 0),
      cannibalizationCost: round(cannibalizationCost, 0),
      carryingCostSaved: round(carryingCostSaved + marginPreservedBonus, 0),
      effectiveGrossMarginPct: round(effectiveGrossMarginPct, 1),
      marginFloorPct: product.marginFloorPct,
      unitMsrp: round(unitMsrp, 2),
      effectiveUnitPrice: round(effectiveUnitPrice, 2),
      stockoutProb,
      stockoutDay,
      endingDaysOfSupply: endingDoS,
      sellThroughPct,
      loyaltyLiftPct,
      roi,
      excessUnitsCleared: round(excessUnitsCleared, 0),
    },
    profitBridge: [
      { label: "Base Profit", value: round(effectiveBaselineGP, 0), type: "base" },
      { label: "Volume Lift", value: round(volumeLiftGrossProfit, 0), type: volumeLiftGrossProfit >= 0 ? "positive" : "negative" },
      { label: "Discount Cost", value: -round(discountErosion, 0), type: "negative" },
      { label: "Cannibalization", value: -round(cannibalizationCost, 0), type: "negative" },
      { label: marginPreservedBonus > 0 ? "Margin Saved" : "Carry Cost Saved", value: round(carryingCostSaved + marginPreservedBonus, 0), type: "positive" },
      { label: "Mktg Spend", value: -round(marketingSpend, 0), type: "negative" },
      { label: "Net Profit", value: round(effectiveBaselineGP + incrementalGrossProfit, 0), type: "total" },
    ],
    dailyCurve,
    whyRecommended,
    risks,
    affinityContext: affinityRule,
    historicalComparables: comparables,
    optimalAlternative,
    regionalContext: {
      demandIndex: region.demandIndex,
      weatherSignal: region.weatherSignal,
      staffingCapacity: region.staffingCapacity,
      dcFillRate: region.dcFillRate,
      competitorIntensity: region.competitorIntensity,
      localNote: region.localNote,
    },
  };
}

// Curated strategic portfolio of 28 realistic planning candidates spanning
// Winners, Bundles, Loyalty, Clearance, Hold-Price Advisories, Caution (imputed!),
// and Blocked anti-pattern traps so decision-makers see the FULL picture.
export const PORTFOLIO_SEEDS = [
  // Strategic Winners & Clearances
  { id: "REC-01", sku: "SKU-102", regionId: "SE-COAST", segmentId: "SEG-VAL", promoType: "Flash Clearance", discountPct: 20, durationDays: 14, channel: "Omnichannel", marketingSpend: 2100, title: "Warm-Coast Fleece Clearance (20% Off)" },
  { id: "REC-02", sku: "SKU-102", regionId: "SW-PLAINS", segmentId: "SEG-VAL", promoType: "Tiered % Off", discountPct: 16, durationDays: 14, channel: "Omnichannel", marketingSpend: 1800, title: "Southwest Knitwear Surplus Push" },
  { id: "REC-03", sku: "SKU-103", regionId: "W-COAST", segmentId: "SEG-CHK", promoType: "Tiered % Off", discountPct: 18, durationDays: 14, channel: "App + Email", marketingSpend: 2800, title: "Lapsed-Buyer Merino Win-Back" },
  { id: "REC-04", sku: "SKU-202", regionId: "MW-HUB", segmentId: "SEG-FAM", promoType: "Bundle", companionSku: "SKU-203", discountPct: 10, durationDays: 10, channel: "Omnichannel", marketingSpend: 3800, title: "Ceramic Mug + Burr Grinder Bundle" },
  { id: "REC-05", sku: "SKU-206", regionId: "SE-COAST", segmentId: "SEG-VAL", promoType: "Flash Clearance", discountPct: 22, durationDays: 14, channel: "Web Flash", marketingSpend: 1700, title: "Coastal Throw Overstock Flash" },
  { id: "REC-06", sku: "SKU-301", regionId: "W-COAST", segmentId: "SEG-VIP", promoType: "Loyalty Points", discountPct: 6, durationDays: 10, channel: "App + Email", marketingSpend: 3000, title: "VIP Glow Serum 3× Points Event" },
  { id: "REC-07", sku: "SKU-303", regionId: "SW-PLAINS", segmentId: "SEG-FAM", promoType: "Tiered % Off", discountPct: 12, durationDays: 8, channel: "In-Store Only", marketingSpend: 2100, title: "Hydration Pack Multi-Buy Stock-Up" },
  { id: "REC-08", sku: "SKU-306", regionId: "SW-PLAINS", segmentId: "SEG-URB", promoType: "Bundle", companionSku: "SKU-303", discountPct: 12, durationDays: 10, channel: "Web Flash", marketingSpend: 2900, title: "Hydrate + Flask Active Bundle" },
  { id: "REC-09", sku: "SKU-402", regionId: "W-COAST", segmentId: "SEG-URB", promoType: "Web Flash", discountPct: 14, durationDays: 7, channel: "Web Flash", marketingSpend: 2200, title: "GaN Travel Charger Mobile Drop" },
  { id: "REC-10", sku: "SKU-405", regionId: "NE-METRO", segmentId: "SEG-URB", promoType: "Bundle", companionSku: "SKU-402", discountPct: 14, durationDays: 10, channel: "Web Flash", marketingSpend: 3400, title: "MagDock + GaN Power Duo" },
  { id: "REC-11", sku: "SKU-204", regionId: "MW-HUB", segmentId: "SEG-FAM", promoType: "Bundle", companionSku: "SKU-206", discountPct: 10, durationDays: 8, channel: "In-Store Only", marketingSpend: 3400, title: "Cozy Kitchen Dutch Oven + Throw" },
  { id: "REC-12", sku: "SKU-305", regionId: "NE-METRO", segmentId: "SEG-VIP", promoType: "Loyalty Points", discountPct: 6, durationDays: 12, channel: "App + Email", marketingSpend: 2400, title: "VIP Winter Barrier Care Bonus" },
  { id: "REC-13", sku: "SKU-205", regionId: "MW-HUB", segmentId: "SEG-FAM", promoType: "Tiered % Off", discountPct: 14, durationDays: 12, channel: "Omnichannel", marketingSpend: 3600, title: "Clean-Air Purifier Tiered Save" },
  { id: "REC-14", sku: "SKU-304", regionId: "MW-HUB", segmentId: "SEG-FAM", promoType: "Bundle", companionSku: "SKU-105", discountPct: 12, durationDays: 7, channel: "Omnichannel", marketingSpend: 2600, title: "Runner Recovery Kit Bundle" },
  { id: "REC-15", sku: "SKU-403", regionId: "SE-COAST", segmentId: "SEG-URB", promoType: "Bundle", companionSku: "SKU-303", discountPct: 10, durationDays: 8, channel: "Web Flash", marketingSpend: 3200, title: "SmartFit New Year Starter Pack" },
  { id: "REC-16", sku: "SKU-106", regionId: "SE-COAST", segmentId: "SEG-VAL", promoType: "Tiered % Off", discountPct: 16, durationDays: 12, channel: "App + Email", marketingSpend: 1900, title: "StormGrip Boot Excess Move" },
  { id: "REC-17", sku: "SKU-302", regionId: "NE-METRO", segmentId: "SEG-VIP", promoType: "Bundle", companionSku: "SKU-301", discountPct: 10, durationDays: 7, channel: "App + Email", marketingSpend: 2100, title: "Winter UV Shield + Serum Set" },
  { id: "REC-18", sku: "SKU-404", regionId: "W-COAST", segmentId: "SEG-VIP", promoType: "Loyalty Points", discountPct: 7, durationDays: 10, channel: "App + Email", marketingSpend: 3000, title: "Commuter Pack Early-Access Points" },
  { id: "REC-19", sku: "SKU-105", regionId: "MW-HUB", segmentId: "SEG-CHK", promoType: "Tiered % Off", discountPct: 10, durationDays: 7, channel: "App + Email", marketingSpend: 1900, title: "CloudStride Lapsed Re-Engage" },
  { id: "REC-20", sku: "SKU-406", regionId: "SE-COAST", segmentId: "SEG-URB", promoType: "Web Flash", discountPct: 10, durationDays: 7, channel: "Web Flash", marketingSpend: 1200, title: "PocketSound Weekend Flash" },
  { id: "REC-21", sku: "SKU-203", regionId: "NE-METRO", segmentId: "SEG-VIP", promoType: "Loyalty Points", discountPct: 6, durationDays: 10, channel: "App + Email", marketingSpend: 2400, title: "Burr Grinder VIP Gift Guide" },
  { id: "REC-22", sku: "SKU-106", regionId: "SW-PLAINS", segmentId: "SEG-CHK", promoType: "Tiered % Off", discountPct: 16, durationDays: 12, channel: "App + Email", marketingSpend: 1800, title: "Chelsea Boot Win-Back (Imputed)" },

  // Smart Hold-Price / Margin Protection Advisories (AI recommends NOT discounting!)
  { id: "REC-23", sku: "SKU-101", regionId: "NE-METRO", segmentId: "SEG-VIP", promoType: "No Promo / Hold Price", discountPct: 0, durationDays: 14, channel: "App + Email", marketingSpend: 1800, title: "Hold Price: Alpine Down Parka (Peak)" },
  { id: "REC-24", sku: "SKU-201", regionId: "NE-METRO", segmentId: "SEG-VIP", promoType: "No Promo / Hold Price", discountPct: 0, durationDays: 14, channel: "App + Email", marketingSpend: 2100, title: "Hold Price: Espresso Maker (Scarce)" },

  // Explicit Anti-Pattern / Blocked Traps (Demonstrating what siloed teams miss!)
  { id: "REC-25", sku: "SKU-101", regionId: "MTN-WEST", segmentId: "SEG-VAL", promoType: "Flash Clearance", discountPct: 30, durationDays: 10, channel: "Omnichannel", marketingSpend: 6800, title: "BLOCKED: Parka Flash 30% (Alpine Peak)" },
  { id: "REC-26", sku: "SKU-401", regionId: "NE-METRO", segmentId: "SEG-URB", promoType: "Flash Clearance", discountPct: 26, durationDays: 7, channel: "Omnichannel", marketingSpend: 7900, title: "BLOCKED: ANC Headphones 26% Off" },
  { id: "REC-27", sku: "SKU-104", regionId: "W-COAST", segmentId: "SEG-VAL", promoType: "BOGO", discountPct: 25, durationDays: 10, channel: "In-Store Only", marketingSpend: 6200, title: "BLOCKED: AeroRun Jacket BOGO" },
  { id: "REC-28", sku: "SKU-401", regionId: "W-COAST", segmentId: "SEG-VAL", promoType: "Tiered % Off", discountPct: 24, durationDays: 10, channel: "Omnichannel", marketingSpend: 7200, title: "BLOCKED: ANC Headphones West 24%" },
];

export function generateRecommendations(dataset, filters = {}) {
  const idx = buildIndex(dataset);
  const objective = filters.objective || "balanced";
  let recs = PORTFOLIO_SEEDS.map((seed) =>
    simulatePromotion(dataset, { ...seed, objective }, { idx })
  );

  if (filters.regionId && filters.regionId !== "ALL") {
    recs = recs.filter((r) => r.regionId === filters.regionId);
  }
  if (filters.segmentId && filters.segmentId !== "ALL") {
    recs = recs.filter((r) => r.segmentId === filters.segmentId);
  }
  if (filters.category && filters.category !== "ALL") {
    recs = recs.filter((r) => r.category === filters.category);
  }
  if (filters.status && filters.status !== "ALL") {
    recs = recs.filter((r) => r.status === filters.status);
  }
  if (filters.maxRisk === "low") {
    recs = recs.filter((r) => r.metrics.stockoutProb < 20);
  } else if (filters.maxRisk === "medium") {
    recs = recs.filter((r) => r.metrics.stockoutProb < 42);
  }
  if (filters.search) {
    const q = filters.search.toLowerCase();
    recs = recs.filter(
      (r) =>
        r.title.toLowerCase().includes(q) ||
        r.sku.toLowerCase().includes(q) ||
        r.productName.toLowerCase().includes(q) ||
        r.regionName.toLowerCase().includes(q) ||
        r.segmentName.toLowerCase().includes(q) ||
        r.promoType.toLowerCase().includes(q) ||
        r.category.toLowerCase().includes(q)
    );
  }

  const sortBy = filters.sortBy || "score";
  if (sortBy === "profit") {
    recs.sort((a, b) => b.metrics.incrementalGrossProfit - a.metrics.incrementalGrossProfit);
  } else if (sortBy === "risk_asc") {
    recs.sort((a, b) => a.metrics.stockoutProb - b.metrics.stockoutProb);
  } else if (sortBy === "clearance") {
    recs.sort((a, b) => b.metrics.excessUnitsCleared - a.metrics.excessUnitsCleared);
  } else if (sortBy === "revenue") {
    recs.sort((a, b) => b.metrics.projectedRevenue - a.metrics.projectedRevenue);
  } else {
    recs.sort((a, b) => b.compositeScore - a.compositeScore);
  }

  return recs;
}

export function answerCopilot(dataset, appState, rawQuestion) {
  const q = String(rawQuestion || "").trim();
  const ql = q.toLowerCase();
  const allRecs = generateRecommendations(dataset, { objective: "balanced" });
  const recommended = allRecs.filter((r) => r.status === "recommended");
  const blocked = allRecs.filter((r) => r.status === "blocked");
  const caution = allRecs.filter((r) => r.status === "caution");

  // Detect entity mentions
  const matchedRegion = dataset.regions.find(
    (r) => ql.includes(r.name.toLowerCase()) || ql.includes(r.short.toLowerCase()) || ql.includes(r.id.toLowerCase())
  );
  const matchedSegment = dataset.segments.find(
    (s) => ql.includes(s.name.toLowerCase()) || ql.includes(s.short.toLowerCase()) || ql.includes(s.id.toLowerCase())
  );
  const matchedSku = dataset.products.find(
    (p) => ql.includes(p.sku.toLowerCase()) || ql.includes(p.name.toLowerCase().split(" ")[0].toLowerCase()) && p.name.toLowerCase().split(" ")[0].length > 4
  );

  // Intent: Imputed / missing data / preprocessing / anonymization (check BEFORE generic 'risk'!)
  if (ql.includes("imput") || ql.includes("missing") || ql.includes("data") || ql.includes("anonym")) {
    const imp = dataset.audit.imputationAudit;
    const affectedRecs = allRecs.filter((r) => r.inventoryContext.imputed);
    return {
      headline: `${imp.length} inventory records were imputed (${dataset.audit.dataQualityScore}/100 data quality)`,
      summary: `All ${dataset.audit.sourceCounts.customers} customer profiles were anonymized via salted SHA-256 tokens (raw names & card digits dropped). ${imp.length} missing/invalid/negative stock rows were imputed using velocity-based DoS or cross-region SKU medians, automatically flagging ${affectedRecs.length} downstream offers for cycle-count verification before launch.`,
      highlights: imp.slice(0, 3).map((x) => ({
        label: `${x.productName} · ${x.regionName}`,
        value: `Imputed ${x.imputedUnits} u (${Math.round(x.confidence * 100)}% conf)`,
        detail: `Raw: ${x.rawValue} → ${x.method}`,
        action: { view: "data", label: "Open Data Hub" },
      })),
      followUps: ["Which offers need Store Ops approval?", "What are our strongest bundle pairs?", "Which promotions are blocked?"],
    };
  }

  // Intent: Blocked / risky / why avoided
  if (ql.includes("block") || ql.includes("stockout") || ql.includes("avoid") || ql.includes("risk")) {
    const target = matchedSku ? blocked.filter((r) => r.sku === matchedSku.sku) : blocked;
    const list = (target.length ? target : blocked).slice(0, 3);
    return {
      headline: `${blocked.length} promotions are currently blocked by AI guardrails`,
      summary: `Deep discounts on peak-demand or low-stock SKUs would trigger Day 3–6 stockouts or push gross margin below category floors. Shifting those budgets to Hold Price or excess-stock bundles saves substantial margin.`,
      highlights: list.map((r) => ({
        label: r.title,
        value: `Risk ${r.metrics.stockoutProb}% · Profit ${r.metrics.incrementalGrossProfit >= 0 ? "+" : "-"}$${Math.abs(r.metrics.incrementalGrossProfit).toLocaleString()}`,
        detail: r.risks[0]?.title || "Margin / stock conflict",
        action: { view: "recommendations", recId: r.id, label: "Inspect Risk" },
      })),
      followUps: ["What is the best promo for North Metro?", "Which SKUs have excess stock to clear?", "Show imputed inventory risks"],
    };
  }

  // Intent: Bundles / affinity / co-purchase
  if (ql.includes("bundle") || ql.includes("affinity") || ql.includes("pair")) {
    const topRules = dataset.affinityRules.slice(0, 3);
    return {
      headline: `Top co-purchase affinities from ${dataset.audit.sourceCounts.uniqueBaskets.toLocaleString()} baskets`,
      summary: `Bundling high-affinity pairs lifts average order value while protecting gross margin and clearing overstocked companions without resorting to sitewide markdowns.`,
      highlights: topRules.map((a) => ({
        label: `${a.anchorName} + ${a.companionName}`,
        value: `${a.lift}× Lift · ${a.blendedMarginPct}% margin`,
        detail: `${a.coPurchases} co-purchases (${a.confidencePct}% confidence) — bundle MSRP $${a.bundleMsrp}`,
        action: { view: "merch", label: "View Affinity Matrix" },
      })),
      followUps: ["Best bundle for Midwest Hub?", "Which promotions are blocked?", "Show pending campaign approvals"],
    };
  }

  // Intent: Approvals / workflow / pending
  if (ql.includes("approv") || ql.includes("pending") || ql.includes("review") || ql.includes("sign")) {
    const pending = appState.campaigns.filter((c) => c.status === "In Review" || c.status === "Changes Requested");
    return {
      headline: `${pending.length} campaigns awaiting cross-functional action`,
      summary: `Every campaign requires aligned sign-off from Marketing (audience fit), Merchandising (margin & allocation), and Store Operations (stock readiness & labor).`,
      highlights: pending.slice(0, 3).map((c) => {
        const waiting = Object.entries(c.approvals)
          .filter(([, v]) => v.decision !== "approved")
          .map(([k]) => k)
          .join(", ");
        return {
          label: c.name,
          value: c.status,
          detail: `Waiting on: ${waiting || "None"} · Profit ${c.metrics.incrementalGrossProfit >= 0 ? "+" : "-"}$${Math.abs(c.metrics.incrementalGrossProfit).toLocaleString()}`,
          action: { view: "approvals", campaignId: c.id, label: "Review Campaign" },
        };
      }),
      followUps: ["Which promotions are blocked?", "Best promo for Loyalty Advocates?", "Show imputed inventory risks"],
    };
  }

  // Intent: Excess / overstock / clearance
  if (ql.includes("excess") || ql.includes("overstock") || ql.includes("clear")) {
    const cleared = [...recommended].sort((a, b) => b.metrics.excessUnitsCleared - a.metrics.excessUnitsCleared).slice(0, 3);
    return {
      headline: `Highest-impact overstock clearance opportunities`,
      summary: `Targeting mild-climate regions where winter apparel and seasonal throws carry >52 days of supply unlocks working capital while avoiding negative margin markdowns.`,
      highlights: cleared.map((r) => ({
        label: r.title,
        value: `Clears ${r.metrics.excessUnitsCleared} u · +$${r.metrics.carryingCostSaved.toLocaleString()} saved`,
        detail: `${r.regionName} (${r.inventoryContext.daysOfSupply}d DoS) · Margin ${r.metrics.effectiveGrossMarginPct}%`,
        action: { view: "recommendations", recId: r.id, label: "Open Offer" },
      })),
      followUps: ["Which SKUs should hold full price?", "Show strongest bundle pairs", "Simulate fleece discount at 25%"],
    };
  }

  // Intent: Hold price / margin / VIP
  if (ql.includes("hold") || ql.includes("margin") || (matchedSegment && matchedSegment.id === "SEG-VIP")) {
    const pool = matchedSegment
      ? allRecs.filter((r) => r.segmentId === matchedSegment.id && r.status !== "blocked")
      : allRecs.filter((r) => r.promoType === "No Promo / Hold Price" || r.promoType === "Loyalty Points");
    const top = [...pool].sort((a, b) => b.teamScores.merchandising - a.teamScores.merchandising).slice(0, 3);
    return {
      headline: `Margin-preserving offers lead for ${matchedSegment ? matchedSegment.name : "high-demand & VIP lines"}`,
      summary: `High-velocity hero products and loyal members require almost zero % markdown. Loyalty points multipliers and editorial full-price reminders deliver the highest ROI.`,
      highlights: top.map((r) => ({
        label: r.title,
        value: `${r.metrics.effectiveGrossMarginPct}% margin · ${r.metrics.roi}× ROI`,
        detail: `${r.regionName} · ${r.segmentName} · Stockout risk ${r.metrics.stockoutProb}%`,
        action: { view: "recommendations", recId: r.id, label: "Inspect Offer" },
      })),
      followUps: ["Which promotions are blocked?", "Show pending campaign approvals", "What are our best bundle pairs?"],
    };
  }

  // Filtered best recommendation query (region / segment / SKU / general)
  let pool = recommended;
  if (matchedRegion) pool = pool.filter((r) => r.regionId === matchedRegion.id);
  if (matchedSegment) pool = pool.filter((r) => r.segmentId === matchedSegment.id);
  if (matchedSku) pool = allRecs.filter((r) => r.sku === matchedSku.sku);
  if (!pool.length) pool = recommended;
  const top = [...pool].sort((a, b) => b.compositeScore - a.compositeScore).slice(0, 3);
  const scopeLabel = [matchedSku?.name, matchedSegment?.name, matchedRegion?.name].filter(Boolean).join(" · ") || "All Regions & Segments";

  return {
    headline: `Top AI-aligned offers for ${scopeLabel}`,
    summary: `Across ${allRecs.length} evaluated scenarios (${recommended.length} recommended, ${caution.length} caution, ${blocked.length} blocked), these offers maximize combined customer fit, margin integrity, and stock feasibility.`,
    highlights: top.map((r) => ({
      label: r.title,
      value: `Score ${r.compositeScore}/100 · +$${r.metrics.incrementalGrossProfit.toLocaleString()}`,
      detail: `${r.regionName} · ${r.segmentName} · ${r.metrics.stockoutProb}% risk · ${r.status}`,
      action: { view: "recommendations", recId: r.id, label: "Inspect & Simulate" },
    })),
    followUps: [
      "Which promotions are blocked and why?",
      "Which SKUs have excess stock to clear?",
      "Show imputed inventory risks",
      "What campaigns need approval?",
    ],
  };
}

// ---------------------------------------------------------------------------
// INTER-REGIONAL STOCK REBALANCE ENGINE
// ---------------------------------------------------------------------------

const ZONE_DISTANCE_COST = {
  "NE-METRO::SE-COAST": 3.2,
  "NE-METRO::MW-HUB": 2.6,
  "NE-METRO::SW-PLAINS": 4.4,
  "NE-METRO::W-COAST": 5.4,
  "NE-METRO::MTN-WEST": 4.6,
  "MTN-WEST::W-COAST": 3.1,
  "MTN-WEST::SW-PLAINS": 3.4,
  "MTN-WEST::MW-HUB": 3.5,
  "MTN-WEST::SE-COAST": 4.9,
  "W-COAST::SW-PLAINS": 3.6,
  "W-COAST::MW-HUB": 4.5,
  "W-COAST::SE-COAST": 5.6,
  "SE-COAST::SW-PLAINS": 3.3,
  "SE-COAST::MW-HUB": 2.9,
  "MW-HUB::SW-PLAINS": 2.8,
};

function freightPerUnit(a, b) {
  return ZONE_DISTANCE_COST[`${a}::${b}`] ?? ZONE_DISTANCE_COST[`${b}::${a}`] ?? 3.8;
}

function classifyHealth(dos, effectiveLead) {
  if (dos < Math.max(9.5, effectiveLead * 0.65)) return "critical_low";
  if (dos < Math.max(16.0, effectiveLead * 1.0)) return "low_watch";
  if (dos > 52.0) return "severe_excess";
  if (dos > 36.0) return "overstock";
  return "healthy";
}

export function applyInventoryTransfers(baseDataset, transfers = []) {
  if (!transfers || !transfers.length) return baseDataset;
  const deltaMap = new Map();
  for (const t of transfers) {
    const qty = Math.max(0, Math.round(Number(t.units) || 0));
    if (!qty) continue;
    const fk = `${t.sku}::${t.fromRegionId}`;
    const tk = `${t.sku}::${t.toRegionId}`;
    deltaMap.set(fk, (deltaMap.get(fk) || 0) - qty);
    deltaMap.set(tk, (deltaMap.get(tk) || 0) + qty);
  }
  const newInventory = baseDataset.inventory.map((inv) => {
    const delta = deltaMap.get(`${inv.sku}::${inv.regionId}`) || 0;
    if (!delta) return inv;
    const usableUnits = Math.max(0, inv.usableUnits + delta);
    const onHandUnits = Math.max(inv.reservedUnits, inv.onHandUnits + delta);
    const daysOfSupply = round(usableUnits / Math.max(0.3, inv.dailyVelocity), 1);
    const stockHealth = classifyHealth(daysOfSupply, inv.effectiveLeadTime);
    return {
      ...inv,
      onHandUnits,
      usableUnits,
      daysOfSupply,
      stockHealth,
      rebalancedDelta: delta,
    };
  });
  return { ...baseDataset, inventory: newInventory };
}

export function computeRebalanceSuggestions(dataset) {
  const idx = buildIndex(dataset);
  const suggestions = [];

  for (const p of dataset.products) {
    const invRows = dataset.regions
      .map((r) => ({ region: r, inv: idx.inventory.get(`${p.sku}::${r.id}`) }))
      .filter((x) => x.inv);

    const deficits = invRows
      .filter((x) => x.inv.stockHealth === "critical_low" || x.inv.stockHealth === "low_watch")
      .sort((a, b) => a.inv.daysOfSupply - b.inv.daysOfSupply);

    const surpluses = invRows
      .filter((x) => x.inv.daysOfSupply > 34)
      .sort((a, b) => b.inv.daysOfSupply - a.inv.daysOfSupply);

    if (!deficits.length || !surpluses.length) continue;

    // Pair top deficit with highest viable donor (keeping donor >= 24d DoS)
    for (const def of deficits) {
      const targetDefDos = Math.max(19, Math.round(def.inv.effectiveLeadTime * 1.15));
      const needed = Math.max(0, Math.round((targetDefDos - def.inv.daysOfSupply) * def.inv.dailyVelocity));
      if (needed < 15) continue;

      const donor = surpluses.find((s) => {
        if (s.region.id === def.region.id) return false;
        const spare = Math.round((s.inv.daysOfSupply - 24) * s.inv.dailyVelocity);
        return spare >= 20;
      });
      if (!donor) continue;

      const spareUnits = Math.round((donor.inv.daysOfSupply - 24) * donor.inv.dailyVelocity);
      const transferUnits = Math.max(15, Math.min(needed, spareUnits, 420));
      const unitFreight = freightPerUnit(donor.region.id, def.region.id);
      const transferCost = round(transferUnits * unitFreight, 0);
      const unitMargin = p.msrp - p.cost;
      // Protected full-price gross margin from avoiding peak stockout (conservative 72% sell-through)
      const marginProtected = round(transferUnits * unitMargin * 0.72, 0);
      const carryingSaved = round(transferUnits * p.cost * 0.14, 0);
      const netBenefit = round(marginProtected + carryingSaved - transferCost, 0);
      if (netBenefit <= 0) continue;

      const fromDosAfter = round((donor.inv.usableUnits - transferUnits) / Math.max(0.3, donor.inv.dailyVelocity), 1);
      const toDosAfter = round((def.inv.usableUnits + transferUnits) / Math.max(0.3, def.inv.dailyVelocity), 1);

      suggestions.push({
        id: `REB-${p.sku}-${donor.region.id}-${def.region.id}`,
        sku: p.sku,
        productName: p.name,
        category: p.category,
        fromRegionId: donor.region.id,
        fromRegionName: donor.region.name,
        toRegionId: def.region.id,
        toRegionName: def.region.name,
        units: transferUnits,
        fromDosBefore: def.inv.daysOfSupply ? donor.inv.daysOfSupply : 0,
        fromDosAfter,
        toDosBefore: def.inv.daysOfSupply,
        toDosAfter,
        toHealthBefore: def.inv.stockHealth,
        toHealthAfter: classifyHealth(toDosAfter, def.inv.effectiveLeadTime),
        unitFreight,
        transferCost,
        marginProtected,
        carryingSaved,
        netBenefit,
        roi: round(netBenefit / Math.max(1, transferCost), 2),
        imputedWarning: Boolean(donor.inv.imputed || def.inv.imputed),
        rationale: `${donor.region.name} holds ${donor.inv.daysOfSupply}d DoS surplus while ${def.region.name} sits at ${def.inv.daysOfSupply}d DoS (${def.inv.stockHealth.replace("_", " ")}). Moving ${transferUnits}u restores destination cover to ${toDosAfter}d while keeping donor healthy at ${fromDosAfter}d.`,
      });
    }
  }

  suggestions.sort((a, b) => b.netBenefit - a.netBenefit);
  return suggestions.slice(0, 10);
}

// ---------------------------------------------------------------------------
// PORTFOLIO BUDGET & RISK KNAPSACK OPTIMIZER
// ---------------------------------------------------------------------------

export function optimizePortfolioBudget(dataset, opts = {}) {
  const budget = clamp(Number(opts.budget ?? 32000), 2000, 150000);
  const maxRiskPct = clamp(Number(opts.maxRiskPct ?? 25), 5, 60);
  const objective = OBJECTIVE_WEIGHTS[opts.objective] ? opts.objective : "balanced";
  const allowCaution = opts.allowCaution !== false;

  const all = generateRecommendations(dataset, { objective });
  const selected = [];
  const skipped = [];
  const usedKeys = new Set();
  let remaining = budget;

  // Rank eligible offers by objective-aware profit-per-dollar efficiency
  const eligible = all
    .map((r) => {
      const efficiency =
        objective === "clearance"
          ? (r.metrics.excessUnitsCleared * 18 + Math.max(0, r.metrics.incrementalGrossProfit)) / Math.max(500, r.marketingSpend)
          : objective === "loyalty"
            ? (r.metrics.loyaltyLiftPct * 420 + Math.max(0, r.metrics.incrementalGrossProfit)) / Math.max(500, r.marketingSpend)
            : r.metrics.incrementalGrossProfit / Math.max(500, r.marketingSpend);
      return { rec: r, efficiency };
    })
    .sort((a, b) => b.efficiency - a.efficiency || b.rec.compositeScore - a.rec.compositeScore);

  for (const { rec } of eligible) {
    const cellKey = `${rec.sku}::${rec.regionId}`;
    let skipReason = null;
    if (rec.status === "blocked") skipReason = "Blocked by AI stock/margin guardrail";
    else if (!allowCaution && rec.status === "caution") skipReason = "Excluded: Caution status (strict mode)";
    else if (rec.metrics.stockoutProb > maxRiskPct) skipReason = `Exceeds ${maxRiskPct}% risk cap (${rec.metrics.stockoutProb}%)`;
    else if (rec.metrics.incrementalGrossProfit <= 0) skipReason = "Non-positive incremental profit";
    else if (usedKeys.has(cellKey)) skipReason = `Conflicts with higher-ROI offer on ${rec.sku} in ${rec.regionShort}`;
    else if (rec.marketingSpend > remaining) skipReason = `Exceeds remaining budget (${Math.round(remaining).toLocaleString()} left)`;

    if (skipReason) {
      skipped.push({
        id: rec.id,
        title: rec.title,
        regionName: rec.regionName,
        status: rec.status,
        marketingSpend: rec.marketingSpend,
        incrementalGrossProfit: rec.metrics.incrementalGrossProfit,
        stockoutProb: rec.metrics.stockoutProb,
        skipReason,
      });
    } else {
      usedKeys.add(cellKey);
      remaining -= rec.marketingSpend;
      selected.push(rec);
    }
  }

  const sum = (arr, fn) => arr.reduce((a, x) => a + fn(x), 0);
  const totalSpend = Math.round(sum(selected, (r) => r.marketingSpend));
  const totalRevenue = Math.round(sum(selected, (r) => r.metrics.projectedRevenue));
  const totalProfit = Math.round(sum(selected, (r) => r.metrics.incrementalGrossProfit));
  const totalCleared = Math.round(sum(selected, (r) => r.metrics.excessUnitsCleared));
  const totalCarryingSaved = Math.round(sum(selected, (r) => r.metrics.carryingCostSaved));
  const avgRisk = selected.length ? Math.round(sum(selected, (r) => r.metrics.stockoutProb) / selected.length) : 0;
  const blendedRoi = totalSpend > 0 ? round(totalProfit / totalSpend, 2) : 0;

  // Baseline comparison: what if someone blindly ran ALL 28 offers without AlignIQ filtering?
  const naiveSpend = Math.round(sum(all, (r) => r.marketingSpend));
  const naiveProfit = Math.round(sum(all, (r) => r.metrics.incrementalGrossProfit));

  return {
    constraints: { budget, maxRiskPct, objective, allowCaution },
    metrics: {
      selectedCount: selected.length,
      skippedCount: skipped.length,
      totalSpend,
      remainingBudget: Math.round(remaining),
      utilizationPct: round((totalSpend / budget) * 100, 1),
      totalRevenue,
      totalProfit,
      totalCleared,
      totalCarryingSaved,
      avgRisk,
      blendedRoi,
      naiveSpend,
      naiveProfit,
      profitGainVsNaive: totalProfit - naiveProfit,
    },
    selected,
    skipped,
  };
}

