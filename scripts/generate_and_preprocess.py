#!/usr/bin/env python3
"""
Synthetic Retail Data Generator & Preprocessing Pipeline
for the AI-Driven Alignment Planner (Meridian Retail Group).



Uses only Python standard library for zero-dependency execution.
Generates raw realistic datasets in data/raw/, executes:-
  1. PII Anonymization (salted SHA-256 pseudonymization + masking)
  2. Product Category Grouping (16 raw sub-categories -> 4 macro categories)
  3. Missing / Corrupted Inventory Imputation (with full audit log)
  4. Purchase Pattern Derivation (RFM, velocity, Days-of-Supply, affinity lift,
     web intent, historical promo elasticity)
Writes processed outputs to data/processed/.
"""

from __future__ import annotations

import csv
import hashlib
import json
import math
import random
from collections import Counter, defaultdict
from datetime import datetime, timedelta
from pathlib import Path
from typing import Any

SEED = 20261214
SALT = "meridian-alignment-planner-v1"
BASE_DIR = Path(__file__).resolve().parent.parent
RAW_DIR = BASE_DIR / "data" / "raw"
PROCESSED_DIR = BASE_DIR / "data" / "processed"
REFERENCE_DATE = datetime(2026, 12, 14)

RAW_DIR.mkdir(parents=True, exist_ok=True)
PROCESSED_DIR.mkdir(parents=True, exist_ok=True)

rng = random.Random(SEED)

# ---------------------------------------------------------------------------
# 1. MASTER DEFINITIONS (Regions, Segments, Category Taxonomy, Product Catalog)
# ---------------------------------------------------------------------------

REGIONS = [
    {
        "id": "NE-METRO",
        "name": "North Metro",
        "short": "N. Metro",
        "zone": "Northeast",
        "stores": 18,
        "climate": "Cold Peak",
        "weatherSignal": "+18% cold-weather demand",
        "demandIndex": 1.18,
        "webTrafficIndex": 1.24,
        "competitorIntensity": 0.72,
        "footfallIndex": 1.12,
        "staffingCapacity": 0.76,
        "dcFillRate": 0.84,
        "leadTimeMult": 0.95,
        "avgIncomeBand": "High",
        "categorySkew": {
            "Apparel & Outerwear": 1.32,
            "Home & Kitchen": 1.08,
            "Personal Care & Wellness": 1.05,
            "Electronics & Gear": 1.14,
        },
        "localNote": "Strong holiday cold-snap traffic; flagship outerwear stock is constrained while audio/charging holds healthy DC buffers.",
    },
    {
        "id": "SE-COAST",
        "name": "Southeast Coast",
        "short": "SE Coast",
        "zone": "Southeast",
        "stores": 15,
        "climate": "Mild Coastal",
        "weatherSignal": "Warm winter; -24% heavy coat velocity",
        "demandIndex": 1.02,
        "webTrafficIndex": 1.06,
        "competitorIntensity": 0.65,
        "footfallIndex": 1.04,
        "staffingCapacity": 0.91,
        "dcFillRate": 0.95,
        "leadTimeMult": 1.0,
        "avgIncomeBand": "Mid-High",
        "categorySkew": {
            "Apparel & Outerwear": 0.74,
            "Home & Kitchen": 0.96,
            "Personal Care & Wellness": 1.28,
            "Electronics & Gear": 1.09,
        },
        "localNote": "Heavy outerwear over-allocated from central push; strong hydration, SPF, and travel-tech velocity.",
    },
    {
        "id": "MW-HUB",
        "name": "Midwest Hub",
        "short": "Midwest",
        "zone": "Midwest",
        "stores": 14,
        "climate": "Continental Cold",
        "weatherSignal": "Steady winter; high home-entertaining spend",
        "demandIndex": 0.98,
        "webTrafficIndex": 0.92,
        "competitorIntensity": 0.58,
        "footfallIndex": 1.01,
        "staffingCapacity": 0.94,
        "dcFillRate": 0.97,
        "leadTimeMult": 0.88,
        "avgIncomeBand": "Mid",
        "categorySkew": {
            "Apparel & Outerwear": 1.06,
            "Home & Kitchen": 1.26,
            "Personal Care & Wellness": 0.91,
            "Electronics & Gear": 0.88,
        },
        "localNote": "Central DC hub enables rapid replenishment; value-conscious families convert strongly on bundles and tiered thresholds.",
    },
    {
        "id": "W-COAST",
        "name": "West Coast",
        "short": "W. Coast",
        "zone": "West",
        "stores": 20,
        "climate": "Temperate Marine",
        "weatherSignal": "Mild rain; elevated wellness & tech browse",
        "demandIndex": 1.15,
        "webTrafficIndex": 1.31,
        "competitorIntensity": 0.81,
        "footfallIndex": 1.03,
        "staffingCapacity": 0.84,
        "dcFillRate": 0.89,
        "leadTimeMult": 1.05,
        "avgIncomeBand": "High",
        "categorySkew": {
            "Apparel & Outerwear": 0.83,
            "Home & Kitchen": 1.02,
            "Personal Care & Wellness": 1.29,
            "Electronics & Gear": 1.27,
        },
        "localNote": "Highest digital cart abandonment on premium electronics; surplus fleece inventory ready for bundle clearance.",
    },
    {
        "id": "SW-PLAINS",
        "name": "Southwest Plains",
        "short": "SW Plains",
        "zone": "Southwest",
        "stores": 12,
        "climate": "Dry Mild",
        "weatherSignal": "Low coat demand; surging outdoor fitness",
        "demandIndex": 0.96,
        "webTrafficIndex": 1.03,
        "competitorIntensity": 0.54,
        "footfallIndex": 0.99,
        "staffingCapacity": 0.93,
        "dcFillRate": 0.92,
        "leadTimeMult": 1.12,
        "avgIncomeBand": "Mid",
        "categorySkew": {
            "Apparel & Outerwear": 0.78,
            "Home & Kitchen": 0.94,
            "Personal Care & Wellness": 1.22,
            "Electronics & Gear": 1.02,
        },
        "localNote": "Fast-growing loyalty sign-ups and lowest competitor discounting; avoid aggressive margin cuts.",
    },
    {
        "id": "MTN-WEST",
        "name": "Mountain West",
        "short": "Mtn West",
        "zone": "Mountain",
        "stores": 9,
        "climate": "Alpine Snow",
        "weatherSignal": "+29% winter gear spike; transit delays",
        "demandIndex": 1.11,
        "webTrafficIndex": 0.97,
        "competitorIntensity": 0.46,
        "footfallIndex": 1.09,
        "staffingCapacity": 0.72,
        "dcFillRate": 0.79,
        "leadTimeMult": 1.32,
        "avgIncomeBand": "Mid-High",
        "categorySkew": {
            "Apparel & Outerwear": 1.38,
            "Home & Kitchen": 0.95,
            "Personal Care & Wellness": 1.04,
            "Electronics & Gear": 1.01,
        },
        "localNote": "Long winter transit lead times (+32%) heighten stockout risk on outerwear and trail gear during flash events.",
    },
]

CATEGORY_MAP = {
    "Mens Heavy Outerwear": "Apparel & Outerwear",
    "Womens Knitwear": "Apparel & Outerwear",
    "Performance Activewear": "Apparel & Outerwear",
    "Everyday Footwear": "Apparel & Outerwear",
    "Small Kitchen Appliances": "Home & Kitchen",
    "Artisan Cookware": "Home & Kitchen",
    "Smart Home & Air": "Home & Kitchen",
    "Cozy Living & Bedding": "Home & Kitchen",
    "Clinical Skincare": "Personal Care & Wellness",
    "Daily Hydration & Vitamins": "Personal Care & Wellness",
    "Recovery & Grooming": "Personal Care & Wellness",
    "Sun & Skin Protection": "Personal Care & Wellness",
    "Personal Audio": "Electronics & Gear",
    "Fitness Wearables": "Electronics & Gear",
    "Power & Travel Tech": "Electronics & Gear",
    "Carry & Commuter Gear": "Electronics & Gear",
}

SEGMENTS_META = [
    {
        "id": "SEG-VIP",
        "name": "Loyalty Advocates",
        "short": "Loyalty VIP",
        "color": "#0F766E",
        "description": "High-frequency members with strong full-price tolerance. Deep % discounts erode margin unnecessarily; points multipliers and early access outperform.",
        "priceElasticity": -1.15,
        "discountSensitivity": 0.34,
        "preferredOffers": ["Loyalty Points", "Bundle", "No Promo / Hold Price"],
        "preferredChannel": "App + Email",
        "loyaltyShare": 0.98,
        "avgMarginTolerance": 0.08,
        "categoryAffinity": ["Personal Care & Wellness", "Home & Kitchen", "Electronics & Gear"],
    },
    {
        "id": "SEG-VAL",
        "name": "Value Seekers",
        "short": "Value Seekers",
        "color": "#D97706",
        "description": "Deal-driven shoppers who respond strongly to transparent savings, tiered baskets, and clearance offers on seasonal surplus.",
        "priceElasticity": -2.45,
        "discountSensitivity": 0.92,
        "preferredOffers": ["Tiered % Off", "Flash Clearance", "BOGO"],
        "preferredChannel": "Omnichannel",
        "loyaltyShare": 0.56,
        "avgMarginTolerance": 0.22,
        "categoryAffinity": ["Apparel & Outerwear", "Home & Kitchen"],
    },
    {
        "id": "SEG-URB",
        "name": "Urban Trendsetters",
        "short": "Urban Digital",
        "color": "#2563EB",
        "description": "Mobile-first shoppers browsing new drops and accessories. High cart abandonment converts sharply with limited-window bundles.",
        "priceElasticity": -1.75,
        "discountSensitivity": 0.62,
        "preferredOffers": ["Web Flash", "Bundle", "Loyalty Points"],
        "preferredChannel": "Web Flash",
        "loyaltyShare": 0.71,
        "avgMarginTolerance": 0.15,
        "categoryAffinity": ["Electronics & Gear", "Personal Care & Wellness", "Apparel & Outerwear"],
    },
    {
        "id": "SEG-FAM",
        "name": "Household Planners",
        "short": "Households",
        "color": "#059669",
        "description": "Larger multi-item baskets purchased predictably on weekends. Thrive on pantry/home replenishment bundles and BOGO stock-up promos.",
        "priceElasticity": -1.85,
        "discountSensitivity": 0.70,
        "preferredOffers": ["Bundle", "BOGO", "Tiered % Off"],
        "preferredChannel": "In-Store Only",
        "loyaltyShare": 0.68,
        "avgMarginTolerance": 0.16,
        "categoryAffinity": ["Home & Kitchen", "Personal Care & Wellness"],
    },
    {
        "id": "SEG-CHK",
        "name": "At-Risk Lapsed",
        "short": "At-Risk",
        "color": "#DC2626",
        "description": "Previously active buyers silent for 55+ days. Targeted moderate win-back offers recover LTV when paired with high-inventory hero items.",
        "priceElasticity": -2.15,
        "discountSensitivity": 0.84,
        "preferredOffers": ["Tiered % Off", "Flash Clearance", "Loyalty Points"],
        "preferredChannel": "App + Email",
        "loyaltyShare": 0.49,
        "avgMarginTolerance": 0.20,
        "categoryAffinity": ["Apparel & Outerwear", "Personal Care & Wellness"],
    },
]

CATALOG = [
    # Apparel & Outerwear (6)
    {"sku": "SKU-101", "name": "Alpine Down Parka", "rawSubCategory": "Mens Heavy Outerwear", "msrp": 240.0, "cost": 118.0, "marginFloor": 0.34, "leadTimeDays": 18, "seasonTag": "Winter Peak", "baseVelocity": 12.5, "stockProfile": "scarce_cold", "description": "800-fill recycled down insulated parka built for sub-freezing commutes with storm-sealed seams."},
    {"sku": "SKU-102", "name": "Thermal Fleece Pullover", "rawSubCategory": "Womens Knitwear", "msrp": 88.0, "cost": 31.0, "marginFloor": 0.28, "leadTimeDays": 10, "seasonTag": "Winter Seasonal", "baseVelocity": 8.4, "stockProfile": "excess_warm", "description": "Brushed midweight micro-fleece pullover in four seasonal colorways; ideal layering piece with high carryover risk."},
    {"sku": "SKU-103", "name": "Merino Cable Sweater", "rawSubCategory": "Womens Knitwear", "msrp": 118.0, "cost": 46.0, "marginFloor": 0.30, "leadTimeDays": 12, "seasonTag": "Winter Seasonal", "baseVelocity": 7.6, "stockProfile": "excess_all", "description": "Soft extra-fine merino wool crewneck sweater produced ahead of mild-winter forecast shifts."},
    {"sku": "SKU-104", "name": "AeroRun Tech Jacket", "rawSubCategory": "Performance Activewear", "msrp": 135.0, "cost": 54.0, "marginFloor": 0.32, "leadTimeDays": 14, "seasonTag": "All-Season", "baseVelocity": 10.2, "stockProfile": "scarce_west_mtn", "description": "Wind-resistant packable running shell with reflective venting panels and chest zip pocket."},
    {"sku": "SKU-105", "name": "CloudStride Running Shoe", "rawSubCategory": "Everyday Footwear", "msrp": 145.0, "cost": 62.0, "marginFloor": 0.30, "leadTimeDays": 15, "seasonTag": "All-Season", "baseVelocity": 11.4, "stockProfile": "balanced", "description": "Dual-density cushioned neutral trainer designed for daily urban mileage and all-day comfort."},
    {"sku": "SKU-106", "name": "StormGrip Chelsea Boot", "rawSubCategory": "Everyday Footwear", "msrp": 165.0, "cost": 68.0, "marginFloor": 0.29, "leadTimeDays": 16, "seasonTag": "Winter Seasonal", "baseVelocity": 6.8, "stockProfile": "excess_warm", "description": "Waterproof leather-alternative boot with high-traction lugged outsole for wet winter streets."},

    # Home & Kitchen (6)
    {"sku": "SKU-201", "name": "Barista Espresso Maker", "rawSubCategory": "Small Kitchen Appliances", "msrp": 329.0, "cost": 168.0, "marginFloor": 0.31, "leadTimeDays": 21, "seasonTag": "Holiday Gift", "baseVelocity": 6.1, "stockProfile": "scarce_metro", "description": "15-bar thermoblock espresso machine with precision steam wand and PID temperature control."},
    {"sku": "SKU-202", "name": "Ceramic Mug Trio Set", "rawSubCategory": "Artisan Cookware", "msrp": 42.0, "cost": 12.5, "marginFloor": 0.35, "leadTimeDays": 8, "seasonTag": "Evergreen", "baseVelocity": 14.2, "stockProfile": "excess_all", "description": "Hand-glazed 12oz stoneware espresso and latte mug trio; high-margin bundle companion."},
    {"sku": "SKU-203", "name": "Burr Coffee Grinder", "rawSubCategory": "Small Kitchen Appliances", "msrp": 115.0, "cost": 49.0, "marginFloor": 0.30, "leadTimeDays": 13, "seasonTag": "Holiday Gift", "baseVelocity": 7.9, "stockProfile": "healthy", "description": "38-step stainless conical burr grinder engineered for espresso through cold-brew consistency."},
    {"sku": "SKU-204", "name": "Cast Iron Dutch Oven 6Qt", "rawSubCategory": "Artisan Cookware", "msrp": 159.0, "cost": 64.0, "marginFloor": 0.32, "leadTimeDays": 14, "seasonTag": "Winter Comfort", "baseVelocity": 8.6, "stockProfile": "healthy", "description": "Enameled cast-iron braiser and roaster oven-safe to 500F for slow winter stews and baking."},
    {"sku": "SKU-205", "name": "PureAir HEPA Purifier", "rawSubCategory": "Smart Home & Air", "msrp": 199.0, "cost": 94.0, "marginFloor": 0.28, "leadTimeDays": 17, "seasonTag": "Evergreen", "baseVelocity": 7.3, "stockProfile": "excess_mid_west", "description": "Whisper-quiet H13 HEPA purifier covering 450 sq ft with real-time PM2.5 LED ring."},
    {"sku": "SKU-206", "name": "Weighted Cotton Throw", "rawSubCategory": "Cozy Living & Bedding", "msrp": 96.0, "cost": 35.0, "marginFloor": 0.27, "leadTimeDays": 11, "seasonTag": "Winter Seasonal", "baseVelocity": 6.4, "stockProfile": "excess_all", "description": "Breathable chunky-knit 12lb organic cotton throw over-ordered for Q4 home gifting."},

    # Personal Care & Wellness (6)
    {"sku": "SKU-301", "name": "Vitamin C Glow Serum", "rawSubCategory": "Clinical Skincare", "msrp": 58.0, "cost": 14.5, "marginFloor": 0.42, "leadTimeDays": 9, "seasonTag": "Evergreen", "baseVelocity": 16.0, "stockProfile": "healthy", "description": "Stabilized 15% L-ascorbic brightening serum with ferulic acid in UV-shielded dropper."},
    {"sku": "SKU-302", "name": "SPF 50 Daily Fluid", "rawSubCategory": "Sun & Skin Protection", "msrp": 34.0, "cost": 9.8, "marginFloor": 0.38, "leadTimeDays": 7, "seasonTag": "Sun Warm", "baseVelocity": 13.8, "stockProfile": "excess_cold", "description": "Zero-white-cast sheer mineral-hybrid daily sunscreen; slow in snow regions, fast on coasts."},
    {"sku": "SKU-303", "name": "HydraFit Electrolyte Pack", "rawSubCategory": "Daily Hydration & Vitamins", "msrp": 38.0, "cost": 11.0, "marginFloor": 0.36, "leadTimeDays": 6, "seasonTag": "Evergreen", "baseVelocity": 18.5, "stockProfile": "balanced", "description": "30-stick citrus zero-sugar hydration formula with balanced sodium, potassium, and magnesium."},
    {"sku": "SKU-304", "name": "Recovery Massage Gun", "rawSubCategory": "Recovery & Grooming", "msrp": 149.0, "cost": 61.0, "marginFloor": 0.30, "leadTimeDays": 16, "seasonTag": "Holiday Gift", "baseVelocity": 6.9, "stockProfile": "excess_mid_west", "description": "Compact 5-speed percussion massager with USB-C fast charging and four attachment heads."},
    {"sku": "SKU-305", "name": "Night Barrier Cream", "rawSubCategory": "Clinical Skincare", "msrp": 46.0, "cost": 12.0, "marginFloor": 0.40, "leadTimeDays": 9, "seasonTag": "Winter Dry", "baseVelocity": 11.7, "stockProfile": "healthy", "description": "Ceramide-rich overnight recovery balm formulated for dry indoor heating and cold wind."},
    {"sku": "SKU-306", "name": "Insulated Steel Flask 32oz", "rawSubCategory": "Daily Hydration & Vitamins", "msrp": 44.0, "cost": 15.0, "marginFloor": 0.33, "leadTimeDays": 10, "seasonTag": "Evergreen", "baseVelocity": 15.1, "stockProfile": "excess_all", "description": "Vacuum-insulated double-wall bottle with leakproof chug cap; frequent workout bundle add-on."},

    # Electronics & Gear (6)
    {"sku": "SKU-401", "name": "QuietPulse ANC Headphones", "rawSubCategory": "Personal Audio", "msrp": 279.0, "cost": 158.0, "marginFloor": 0.25, "leadTimeDays": 22, "seasonTag": "Holiday Gift", "baseVelocity": 9.8, "stockProfile": "scarce_metro", "description": "Adaptive active noise-cancelling over-ear headphones with 38-hour battery and spatial audio."},
    {"sku": "SKU-402", "name": "GaN 65W Travel Charger", "rawSubCategory": "Power & Travel Tech", "msrp": 54.0, "cost": 18.0, "marginFloor": 0.35, "leadTimeDays": 9, "seasonTag": "Evergreen", "baseVelocity": 14.6, "stockProfile": "excess_all", "description": "Pocketable dual-USB-C GaN fast charger powering laptops and phones simultaneously."},
    {"sku": "SKU-403", "name": "SmartFit Band 4", "rawSubCategory": "Fitness Wearables", "msrp": 129.0, "cost": 61.0, "marginFloor": 0.28, "leadTimeDays": 15, "seasonTag": "New Year Prep", "baseVelocity": 10.6, "stockProfile": "balanced", "description": "Ultra-light AMOLED activity tracker with sleep recovery scoring and 10-day battery."},
    {"sku": "SKU-404", "name": "Carry-On Commuter Pack", "rawSubCategory": "Carry & Commuter Gear", "msrp": 139.0, "cost": 52.0, "marginFloor": 0.31, "leadTimeDays": 12, "seasonTag": "Evergreen", "baseVelocity": 8.8, "stockProfile": "healthy", "description": "Water-resistant 28L laptop backpack with luggage pass-through and dedicated tech organizer."},
    {"sku": "SKU-405", "name": "MagDock Wireless Stand", "rawSubCategory": "Power & Travel Tech", "msrp": 69.0, "cost": 26.0, "marginFloor": 0.31, "leadTimeDays": 10, "seasonTag": "Holiday Gift", "baseVelocity": 7.5, "stockProfile": "excess_all", "description": "Foldable 3-in-1 magnetic nightstand charging dock; abundant Q4 inventory across hubs."},
    {"sku": "SKU-406", "name": "PocketSound Mini Speaker", "rawSubCategory": "Personal Audio", "msrp": 79.0, "cost": 36.0, "marginFloor": 0.29, "leadTimeDays": 12, "seasonTag": "All-Season", "baseVelocity": 9.1, "stockProfile": "balanced", "description": "IP67 waterproof portable Bluetooth speaker with crisp bass radiator and 14h playtime."},
]

AFFINITY_BASKETS = [
    (["SKU-201", "SKU-202", "SKU-203"], 0.26),  # Espresso + Mug Trio + Burr Grinder
    (["SKU-201", "SKU-202"], 0.34),
    (["SKU-301", "SKU-305", "SKU-302"], 0.28),  # Glow Serum + Night Cream + SPF 50
    (["SKU-301", "SKU-305"], 0.32),
    (["SKU-303", "SKU-306"], 0.42),             # Electrolytes + Insulated Flask
    (["SKU-401", "SKU-402", "SKU-404"], 0.24),  # ANC Headphones + Travel Charger + Commuter Pack
    (["SKU-401", "SKU-402"], 0.34),
    (["SKU-403", "SKU-303", "SKU-306"], 0.25),  # SmartFit Band + Hydration + Flask
    (["SKU-104", "SKU-105", "SKU-303"], 0.24),  # AeroRun + CloudStride + Hydration
    (["SKU-101", "SKU-102"], 0.27),             # Parka + Thermal Fleece
    (["SKU-103", "SKU-106"], 0.25),             # Merino Sweater + Chelsea Boot
    (["SKU-204", "SKU-206"], 0.28),             # Dutch Oven + Weighted Throw
    (["SKU-405", "SKU-402"], 0.35),             # MagDock + GaN Charger
    (["SKU-304", "SKU-105"], 0.26),             # Massage Gun + Running Shoe
    (["SKU-406", "SKU-306"], 0.22),             # Mini Speaker + Flask
]

FIRST_NAMES = ["Maya", "Liam", "Sofia", "Noah", "Priya", "Ethan", "Chloe", "Lucas", "Amara", "Mateo", "Hannah", "Arjun", "Grace", "Daniel", "Nadia", "Oliver", "Zoe", "Kabir", "Elena", "Marcus", "Isla", "Rohan", "Caleb", "Layla"]
LAST_NAMES = ["Patel", "Chen", "Miller", "Garcia", "Kim", "Brooks", "Nair", "Wright", "Lopez", "Bennett", "Singh", "Reed", "Torres", "Hayes", "Foster", "Rivera", "Park", "Collins", "Morgan", "Diaz"]

# ---------------------------------------------------------------------------
# 2. HELPER FUNCTIONS
# ---------------------------------------------------------------------------

def anonymize_id(raw_id: str) -> str:
    digest = hashlib.sha256(f"{SALT}:{raw_id}".encode("utf-8")).hexdigest().upper()
    return f"CUST-{digest[:8]}"

def mask_email(email: str) -> str:
    local, domain = email.split("@", 1)
    return f"{local[0]}***{local[-1] if len(local) > 2 else ''}@{domain}"

def mask_phone(phone: str) -> str:
    return f"***-***-{phone[-4:]}"

def write_csv(path: Path, fieldnames: list[str], rows: list[dict[str, Any]]) -> None:
    with path.open("w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=fieldnames)
        writer.writeheader()
        writer.writerows(rows)

def clamp(v: float, lo: float, hi: float) -> float:
    return max(lo, min(hi, v))

# ---------------------------------------------------------------------------
# 3. GENERATE RAW CUSTOMERS
# ---------------------------------------------------------------------------

customers_raw: list[dict[str, Any]] = []
seg_weights = [0.16, 0.27, 0.21, 0.20, 0.16]
seg_ids = [s["id"] for s in SEGMENTS_META]
region_ids = [r["id"] for r in REGIONS]

for i in range(1, 201):
    fn = rng.choice(FIRST_NAMES)
    ln = rng.choice(LAST_NAMES)
    raw_id = f"MRG-{10000 + i}"
    seg = rng.choices(seg_ids, weights=seg_weights, k=1)[0]
    reg = rng.choices(region_ids, weights=[18, 15, 14, 20, 12, 9], k=1)[0]
    tier = (
        rng.choices(["Platinum", "Gold"], weights=[0.55, 0.45])[0]
        if seg == "SEG-VIP"
        else rng.choices(["Gold", "Silver", "Bronze"], weights=[0.2, 0.45, 0.35])[0]
        if seg in ("SEG-URB", "SEG-FAM")
        else rng.choices(["Silver", "Bronze", "Guest"], weights=[0.25, 0.45, 0.30])[0]
    )
    customers_raw.append({
        "raw_customer_id": raw_id,
        "full_name": f"{fn} {ln}",
        "email": f"{fn.lower()}.{ln.lower()}{rng.randint(10, 99)}@example.com",
        "phone": f"555-{rng.randint(200, 999)}-{rng.randint(1000, 9999)}",
        "loyalty_card_last4": f"{rng.randint(1000, 9999)}",
        "home_region": reg,
        "true_segment": seg,
        "loyalty_tier": tier,
        "opt_in_email": rng.random() < (0.92 if seg == "SEG-VIP" else 0.72),
    })

write_csv(
    RAW_DIR / "customers_raw.csv",
    list(customers_raw[0].keys()),
    customers_raw,
)

# ---------------------------------------------------------------------------
# 4. GENERATE RAW PRODUCTS
# ---------------------------------------------------------------------------

products_raw = []
for p in CATALOG:
    products_raw.append({
        "sku": p["sku"],
        "product_name": p["name"],
        "raw_sub_category": p["rawSubCategory"],
        "msrp": p["msrp"],
        "unit_cost": p["cost"],
        "margin_floor": p["marginFloor"],
        "lead_time_days": p["leadTimeDays"],
        "season_tag": p["seasonTag"],
        "base_daily_velocity": p["baseVelocity"],
        "description": p["description"],
    })

write_csv(RAW_DIR / "products_raw.csv", list(products_raw[0].keys()), products_raw)

# ---------------------------------------------------------------------------
# 5. GENERATE RAW TRANSACTIONS & INTERACTION LOGS
# ---------------------------------------------------------------------------

sku_lookup = {p["sku"]: p for p in CATALOG}
region_lookup = {r["id"]: r for r in REGIONS}

transactions_raw: list[dict[str, Any]] = []
baskets_by_tx: dict[str, set[str]] = defaultdict(set)
sku_reg_units_90d: dict[tuple[str, str], int] = defaultdict(int)
cust_tx_dates: dict[str, list[datetime]] = defaultdict(list)
cust_spend: dict[str, float] = defaultdict(float)
cust_tx_count: dict[str, int] = defaultdict(int)
cust_promo_tx: dict[str, int] = defaultdict(int)

cust_by_seg = defaultdict(list)
for c in customers_raw:
    cust_by_seg[c["true_segment"]].append(c)

tx_seq = 1
total_orders = 1150

for _ in range(total_orders):
    seg_id = rng.choices(seg_ids, weights=[0.26, 0.25, 0.22, 0.19, 0.08], k=1)[0]
    cust = rng.choice(cust_by_seg[seg_id])
    reg_id = cust["home_region"] if rng.random() < 0.88 else rng.choice(region_ids)
    reg = region_lookup[reg_id]

    # Recency pattern aligned with segment
    if seg_id == "SEG-CHK":
        days_ago = rng.randint(52, 89)
    elif seg_id == "SEG-VIP":
        days_ago = rng.randint(1, 35)
    else:
        days_ago = rng.randint(1, 88)
    tx_date = REFERENCE_DATE - timedelta(days=days_ago)
    tx_id = f"TX-{100000 + tx_seq}"
    tx_seq += 1

    # Basket formation (70% follow real affinity pairs, 30% single/mixed)
    chosen_skus: list[str] = []
    if rng.random() < 0.68:
        pattern, _ = rng.choices(AFFINITY_BASKETS, weights=[w for _, w in AFFINITY_BASKETS], k=1)[0]
        if rng.random() < 0.72:
            chosen_skus = list(pattern)
        else:
            chosen_skus = rng.sample(pattern, k=min(2, len(pattern)))
    else:
        # Pick weighted by regional category skew
        weights = [
            p["baseVelocity"] * reg["categorySkew"][CATEGORY_MAP[p["rawSubCategory"]]]
            for p in CATALOG
        ]
        first = rng.choices(CATALOG, weights=weights, k=1)[0]["sku"]
        chosen_skus = [first]
        if rng.random() < 0.35 or seg_id == "SEG-FAM":
            extra = rng.choices(CATALOG, weights=weights, k=1)[0]["sku"]
            if extra != first:
                chosen_skus.append(extra)

    # Promo usage aligned to discount sensitivity
    seg_meta = next(s for s in SEGMENTS_META if s["id"] == seg_id)
    used_promo = rng.random() < seg_meta["discountSensitivity"] * 0.78
    discount_pct = rng.choice([0.10, 0.15, 0.20, 0.25]) if used_promo else 0.0
    channel = rng.choices(
        ["Web", "App", "In-Store"],
        weights=[0.42, 0.33, 0.25] if seg_id == "SEG-URB" else [0.22, 0.22, 0.56] if seg_id == "SEG-FAM" else [0.30, 0.30, 0.40],
        k=1,
    )[0]

    order_total = 0.0
    for sku in chosen_skus:
        prod = sku_lookup[sku]
        qty = 2 if (seg_id == "SEG-FAM" and prod["msrp"] < 80 and rng.random() < 0.45) else 1
        unit_price = round(prod["msrp"] * (1 - discount_pct), 2)
        line_rev = round(unit_price * qty, 2)
        transactions_raw.append({
            "tx_id": tx_id,
            "tx_date": tx_date.strftime("%Y-%m-%d"),
            "raw_customer_id": cust["raw_customer_id"],
            "region_id": reg_id,
            "channel": channel,
            "sku": sku,
            "qty": qty,
            "unit_price": unit_price,
            "discount_pct": round(discount_pct * 100, 1),
            "line_revenue": line_rev,
            "promo_flag": 1 if used_promo else 0,
        })
        baskets_by_tx[tx_id].add(sku)
        sku_reg_units_90d[(sku, reg_id)] += qty
        order_total += line_rev

    cust_tx_dates[cust["raw_customer_id"]].append(tx_date)
    cust_spend[cust["raw_customer_id"]] += order_total
    cust_tx_count[cust["raw_customer_id"]] += 1
    if used_promo:
        cust_promo_tx[cust["raw_customer_id"]] += 1

write_csv(RAW_DIR / "transactions_raw.csv", list(transactions_raw[0].keys()), transactions_raw)

# Interaction logs (JSONL)
interaction_logs: list[dict[str, Any]] = []
event_types = ["view", "cart_add", "cart_abandon", "wishlist", "email_open", "search"]
event_weights = [0.38, 0.19, 0.17, 0.10, 0.10, 0.06]
sku_reg_intent: dict[tuple[str, str], Counter] = defaultdict(Counter)

for idx in range(1, 1651):
    cust = rng.choice(customers_raw)
    reg_id = cust["home_region"]
    reg = region_lookup[reg_id]
    # Higher browse & abandon on high-demand & electronics items
    weights = [
        p["baseVelocity"]
        * reg["categorySkew"][CATEGORY_MAP[p["rawSubCategory"]]]
        * (1.35 if p["sku"] in ("SKU-401", "SKU-201", "SKU-101", "SKU-301", "SKU-403") else 1.0)
        for p in CATALOG
    ]
    prod = rng.choices(CATALOG, weights=weights, k=1)[0]
    ev = rng.choices(event_types, weights=event_weights, k=1)[0]
    days_ago = rng.randint(0, 30)
    ts = (REFERENCE_DATE - timedelta(days=days_ago, hours=rng.randint(0, 23), minutes=rng.randint(0, 59))).isoformat() + "Z"
    device = rng.choices(["mobile", "desktop", "app"], weights=[0.44, 0.28, 0.28])[0]
    log = {
        "event_id": f"EVT-{10000 + idx}",
        "timestamp": ts,
        "raw_customer_id": cust["raw_customer_id"],
        "region_id": reg_id,
        "sku": prod["sku"],
        "event_type": ev,
        "device": device,
        "session_sec": rng.randint(18, 420),
    }
    interaction_logs.append(log)
    sku_reg_intent[(prod["sku"], reg_id)][ev] += 1

with (RAW_DIR / "interaction_logs_raw.jsonl").open("w", encoding="utf-8") as f:
    for row in interaction_logs:
        f.write(json.dumps(row) + "\n")

# ---------------------------------------------------------------------------
# 6. GENERATE RAW INVENTORY (WITH REALISTIC MISSING / CORRUPTED VALUES!)
# ---------------------------------------------------------------------------

def compute_true_velocity(prod: dict[str, Any], reg: dict[str, Any]) -> float:
    macro = CATEGORY_MAP[prod["rawSubCategory"]]
    skew = reg["categorySkew"][macro]
    store_scale = reg["stores"] / 15.0
    season_boost = 1.0
    if prod["seasonTag"] == "Winter Peak" and reg["id"] in ("NE-METRO", "MTN-WEST", "MW-HUB"):
        season_boost = 1.38
    elif prod["seasonTag"] in ("Winter Peak", "Winter Seasonal") and reg["id"] in ("SE-COAST", "SW-PLAINS"):
        season_boost = 0.62
    elif prod["seasonTag"] == "Sun Warm" and reg["id"] in ("SE-COAST", "SW-PLAINS", "W-COAST"):
        season_boost = 1.34
    elif prod["seasonTag"] == "Sun Warm" and reg["id"] in ("NE-METRO", "MTN-WEST"):
        season_boost = 0.56
    return round(prod["baseVelocity"] * store_scale * skew * season_boost * 2.8, 1)

def compute_target_dos(prod: dict[str, Any], reg: dict[str, Any]) -> float:
    prof = prod["stockProfile"]
    rid = reg["id"]
    if prof == "scarce_cold":
        return rng.uniform(5.2, 8.8) if rid in ("NE-METRO", "MTN-WEST") else rng.uniform(22, 34) if rid == "MW-HUB" else rng.uniform(44, 68)
    if prof == "scarce_metro":
        return rng.uniform(6.0, 9.5) if rid in ("NE-METRO", "W-COAST") else rng.uniform(18, 30)
    if prof == "scarce_west_mtn":
        return rng.uniform(6.5, 10.2) if rid in ("W-COAST", "MTN-WEST") else rng.uniform(22, 35)
    if prof == "excess_warm":
        return rng.uniform(58, 92) if rid in ("SE-COAST", "SW-PLAINS", "W-COAST") else rng.uniform(18, 29)
    if prof == "excess_cold":
        return rng.uniform(64, 96) if rid in ("NE-METRO", "MTN-WEST", "MW-HUB") else rng.uniform(17, 26)
    if prof == "excess_mid_west":
        return rng.uniform(52, 82) if rid in ("MW-HUB", "W-COAST", "SE-COAST") else rng.uniform(22, 34)
    if prof == "excess_all":
        return rng.uniform(48, 86)
    if prof == "healthy":
        return rng.uniform(24, 38)
    return rng.uniform(19, 34)

# Deliberate missing/corrupt inventory cells showcasing preprocessing pipeline
CORRUPT_CELLS = {
    ("SKU-101", "MTN-WEST"): "",
    ("SKU-102", "SE-COAST"): "N/A",
    ("SKU-103", "W-COAST"): "UNKNOWN",
    ("SKU-106", "SW-PLAINS"): "-6",
    ("SKU-201", "NE-METRO"): "",
    ("SKU-202", "MW-HUB"): "null",
    ("SKU-205", "W-COAST"): "-3",
    ("SKU-206", "SE-COAST"): "N/A",
    ("SKU-302", "NE-METRO"): "",
    ("SKU-304", "MW-HUB"): "MISSING",
    ("SKU-306", "SW-PLAINS"): "-11",
    ("SKU-401", "W-COAST"): "N/A",
    ("SKU-402", "NE-METRO"): "",
    ("SKU-405", "MTN-WEST"): "ERR",
}

inventory_raw: list[dict[str, Any]] = []
inventory_true_map: dict[tuple[str, str], dict[str, Any]] = {}

for prod in CATALOG:
    for reg in REGIONS:
        vel = compute_true_velocity(prod, reg)
        dos = compute_target_dos(prod, reg)
        on_hand = max(12, int(round(vel * dos)))
        reserved = int(round(on_hand * rng.uniform(0.06, 0.14)))
        in_transit = int(round(vel * rng.uniform(4, 14))) if dos < 18 else int(round(vel * rng.uniform(0, 4)))
        key = (prod["sku"], reg["id"])
        inventory_true_map[key] = {
            "velocity": vel,
            "true_on_hand": on_hand,
            "reserved": reserved,
            "in_transit": in_transit,
        }
        raw_val: Any = on_hand
        if key in CORRUPT_CELLS:
            raw_val = CORRUPT_CELLS[key]
        inventory_raw.append({
            "sku": prod["sku"],
            "region_id": reg["id"],
            "on_hand_units": raw_val,
            "reserved_units": reserved,
            "in_transit_units": in_transit,
            "warehouse_code": f"DC-{reg['id']}",
            "last_counted_date": (REFERENCE_DATE - timedelta(days=rng.randint(1, 21 if key not in CORRUPT_CELLS else 45))).strftime("%Y-%m-%d"),
            "store_readiness_pct": round(clamp(reg["staffingCapacity"] * 100 + rng.uniform(-7, 7), 58, 99), 1),
        })

write_csv(RAW_DIR / "inventory_raw.csv", list(inventory_raw[0].keys()), inventory_raw)

# Web traffic raw
web_traffic_raw: list[dict[str, Any]] = []
macro_categories = sorted(set(CATEGORY_MAP.values()))
for wk in range(1, 9):
    wk_start = (REFERENCE_DATE - timedelta(weeks=9 - wk)).strftime("%Y-%m-%d")
    for reg in REGIONS:
        for cat in macro_categories:
            base_sess = 4200 * (reg["stores"] / 15.0) * reg["webTrafficIndex"] * reg["categorySkew"][cat]
            sessions = int(round(base_sess * (1 + 0.04 * wk + rng.uniform(-0.08, 0.12))))
            conv_rate = round(clamp(0.026 + (reg["demandIndex"] - 1.0) * 0.03 + rng.uniform(-0.006, 0.008), 0.014, 0.052), 4)
            abandon_rate = round(clamp(0.64 + (0.07 if cat == "Electronics & Gear" else 0.0) + rng.uniform(-0.05, 0.06), 0.48, 0.82), 3)
            web_traffic_raw.append({
                "week_start": wk_start,
                "region_id": reg["id"],
                "category": cat,
                "sessions": sessions,
                "conversion_rate": conv_rate,
                "cart_abandon_rate": abandon_rate,
                "avg_search_index": round(100 * reg["categorySkew"][cat] * (0.94 + 0.02 * wk + rng.uniform(-0.05, 0.09)), 1),
            })

write_csv(RAW_DIR / "web_traffic_raw.csv", list(web_traffic_raw[0].keys()), web_traffic_raw)

# Regional demand raw
regional_demand_raw = [
    {
        "region_id": r["id"],
        "region_name": r["name"],
        "stores": r["stores"],
        "climate": r["climate"],
        "demand_index": r["demandIndex"],
        "web_traffic_index": r["webTrafficIndex"],
        "competitor_promo_intensity": r["competitorIntensity"],
        "footfall_index": r["footfallIndex"],
        "staffing_capacity": r["staffingCapacity"],
        "dc_fill_rate": r["dcFillRate"],
        "lead_time_multiplier": r["leadTimeMult"],
        "weather_signal": r["weatherSignal"],
    }
    for r in REGIONS
]
write_csv(RAW_DIR / "regional_demand_raw.csv", list(regional_demand_raw[0].keys()), regional_demand_raw)

# Historical campaigns (18 synthetic past promotions with real lessons!)
promo_history_raw = [
    {"campaign_id": "HIST-01", "name": "Holiday Parka Flash 30%", "season": "Winter 2025", "sku": "SKU-101", "category": "Apparel & Outerwear", "region_id": "NE-METRO", "segment_id": "SEG-VAL", "promo_type": "Flash Clearance", "discount_pct": 30, "duration_days": 7, "spend": 14500, "revenue": 112400, "incremental_profit": -12600, "lift_pct": 68, "stockout_flag": 1, "stockout_days": 3, "roi": -0.87, "outcome": "Poor", "lesson": "Deep discounting peak-demand outerwear stocked out on Day 4 and wiped out gross margin."},
    {"campaign_id": "HIST-02", "name": "Warm-Coast Fleece Clearance", "season": "Winter 2025", "sku": "SKU-102", "category": "Apparel & Outerwear", "region_id": "SE-COAST", "segment_id": "SEG-VAL", "promo_type": "Tiered % Off", "discount_pct": 25, "duration_days": 14, "spend": 8200, "revenue": 86400, "incremental_profit": 21800, "lift_pct": 54, "stockout_flag": 0, "stockout_days": 0, "roi": 2.66, "outcome": "Strong", "lesson": "Cleared 62% of excess coastal fleece inventory while preserving positive contribution margin."},
    {"campaign_id": "HIST-03", "name": "Espresso Starter Bundle", "season": "Holiday 2025", "sku": "SKU-201", "category": "Home & Kitchen", "region_id": "MW-HUB", "segment_id": "SEG-FAM", "promo_type": "Bundle", "discount_pct": 12, "duration_days": 14, "spend": 11000, "revenue": 148500, "incremental_profit": 34200, "lift_pct": 36, "stockout_flag": 0, "stockout_days": 0, "roi": 3.11, "outcome": "Strong", "lesson": "Pairing espresso maker with high-margin mugs lifted AOV +29% and avoided straight price cuts."},
    {"campaign_id": "HIST-04", "name": "ANC Headphones Sitewide 25%", "season": "Black Friday 2025", "sku": "SKU-401", "category": "Electronics & Gear", "region_id": "W-COAST", "segment_id": "SEG-URB", "promo_type": "Flash Clearance", "discount_pct": 25, "duration_days": 5, "spend": 19500, "revenue": 164000, "incremental_profit": -18900, "lift_pct": 74, "stockout_flag": 1, "stockout_days": 2, "roi": -0.97, "outcome": "Poor", "lesson": "Thin hardware margin turned negative at 25% off; West Coast ran dry before weekend close."},
    {"campaign_id": "HIST-05", "name": "VIP Glow Serum Double Points", "season": "Spring 2026", "sku": "SKU-301", "category": "Personal Care & Wellness", "region_id": "W-COAST", "segment_id": "SEG-VIP", "promo_type": "Loyalty Points", "discount_pct": 6, "duration_days": 10, "spend": 5400, "revenue": 92300, "incremental_profit": 31400, "lift_pct": 24, "stockout_flag": 0, "stockout_days": 0, "roi": 5.81, "outcome": "Strong", "lesson": "Loyalty advocates responded strongly to 3x points with almost zero margin dilution."},
    {"campaign_id": "HIST-06", "name": "Hydration BOGO Stock-Up", "season": "Summer 2026", "sku": "SKU-303", "category": "Personal Care & Wellness", "region_id": "SW-PLAINS", "segment_id": "SEG-FAM", "promo_type": "BOGO", "discount_pct": 22, "duration_days": 14, "spend": 6800, "revenue": 78200, "incremental_profit": 22400, "lift_pct": 49, "stockout_flag": 0, "stockout_days": 0, "roi": 3.29, "outcome": "Strong", "lesson": "BOGO 50% second unit boosted multi-unit pantry loading in warm dry climates."},
    {"campaign_id": "HIST-07", "name": "Merino Sweater Late Season 20%", "season": "Late Winter 2026", "sku": "SKU-103", "category": "Apparel & Outerwear", "region_id": "W-COAST", "segment_id": "SEG-CHK", "promo_type": "Tiered % Off", "discount_pct": 20, "duration_days": 14, "spend": 7500, "revenue": 69800, "incremental_profit": 16100, "lift_pct": 41, "stockout_flag": 0, "stockout_days": 0, "roi": 2.15, "outcome": "Good", "lesson": "Reactivated lapsed buyers while reducing carryover knitwear units by 38%."},
    {"campaign_id": "HIST-08", "name": "Dutch Oven Family Feast 15%", "season": "Fall 2026", "sku": "SKU-204", "category": "Home & Kitchen", "region_id": "MW-HUB", "segment_id": "SEG-FAM", "promo_type": "Tiered % Off", "discount_pct": 15, "duration_days": 10, "spend": 9200, "revenue": 118000, "incremental_profit": 24600, "lift_pct": 33, "stockout_flag": 0, "stockout_days": 0, "roi": 2.67, "outcome": "Strong", "lesson": "Moderate 15% threshold protected margin floor and kept Midwest store fill rate >96%."},
    {"campaign_id": "HIST-09", "name": "SPF 50 Northeast Markdown", "season": "Winter 2025", "sku": "SKU-302", "category": "Personal Care & Wellness", "region_id": "NE-METRO", "segment_id": "SEG-VAL", "promo_type": "Flash Clearance", "discount_pct": 35, "duration_days": 10, "spend": 4800, "revenue": 22400, "incremental_profit": 2900, "lift_pct": 18, "stockout_flag": 0, "stockout_days": 0, "roi": 0.60, "outcome": "Mixed", "lesson": "Standalone sunscreen discounts underperformed in winter; better bundled with Vitamin C Serum."},
    {"campaign_id": "HIST-10", "name": "GaN Charger Web Drop 15%", "season": "Summer 2026", "sku": "SKU-402", "category": "Electronics & Gear", "region_id": "W-COAST", "segment_id": "SEG-URB", "promo_type": "Web Flash", "discount_pct": 15, "duration_days": 5, "spend": 6100, "revenue": 81500, "incremental_profit": 22900, "lift_pct": 46, "stockout_flag": 0, "stockout_days": 0, "roi": 3.75, "outcome": "Strong", "lesson": "Short mobile-first flash cleared high-margin power accessories with zero store labor load."},
    {"campaign_id": "HIST-11", "name": "Alpine Trail Jacket Promo 20%", "season": "Fall 2026", "sku": "SKU-104", "category": "Apparel & Outerwear", "region_id": "MTN-WEST", "segment_id": "SEG-URB", "promo_type": "Tiered % Off", "discount_pct": 20, "duration_days": 10, "spend": 9600, "revenue": 73100, "incremental_profit": -1400, "lift_pct": 52, "stockout_flag": 1, "stockout_days": 4, "roi": -0.15, "outcome": "Poor", "lesson": "Long alpine replenishment transit triggered a 4-day stockout and customer complaints."},
    {"campaign_id": "HIST-12", "name": "SmartFit New Year Warm-Up", "season": "Q1 2026", "sku": "SKU-403", "category": "Electronics & Gear", "region_id": "SW-PLAINS", "segment_id": "SEG-URB", "promo_type": "Bundle", "discount_pct": 10, "duration_days": 14, "spend": 8400, "revenue": 104600, "incremental_profit": 19700, "lift_pct": 31, "stockout_flag": 0, "stockout_days": 0, "roi": 2.35, "outcome": "Good", "lesson": "Bundling tracker with Hydration Pack improved margin blend by +4.8 pts."},
    {"campaign_id": "HIST-13", "name": "Weighted Throw Overstock Push", "season": "Spring 2026", "sku": "SKU-206", "category": "Home & Kitchen", "region_id": "SE-COAST", "segment_id": "SEG-VAL", "promo_type": "Flash Clearance", "discount_pct": 28, "duration_days": 12, "spend": 5200, "revenue": 61200, "incremental_profit": 13400, "lift_pct": 57, "stockout_flag": 0, "stockout_days": 0, "roi": 2.58, "outcome": "Good", "lesson": "Effective clearance when carrying cost of winter throws outweighed markdown cost."},
    {"campaign_id": "HIST-14", "name": "Purifier Clean-Air Bundle", "season": "Fall 2026", "sku": "SKU-205", "category": "Home & Kitchen", "region_id": "W-COAST", "segment_id": "SEG-FAM", "promo_type": "Bundle", "discount_pct": 14, "duration_days": 14, "spend": 7900, "revenue": 94800, "incremental_profit": 16200, "lift_pct": 29, "stockout_flag": 0, "stockout_days": 0, "roi": 2.05, "outcome": "Good", "lesson": "Strong wildfire-season conversion with healthy DC fill rates."},
    {"campaign_id": "HIST-15", "name": "VIP Barrier Cream Hold Price", "season": "Winter 2025", "sku": "SKU-305", "category": "Personal Care & Wellness", "region_id": "NE-METRO", "segment_id": "SEG-VIP", "promo_type": "No Promo / Hold Price", "discount_pct": 0, "duration_days": 14, "spend": 2100, "revenue": 66400, "incremental_profit": 19100, "lift_pct": 11, "stockout_flag": 0, "stockout_days": 0, "roi": 9.10, "outcome": "Strong", "lesson": "Editorial email reminder drove full-price winter replenishment with zero discount erosion."},
    {"campaign_id": "HIST-16", "name": "StormGrip Wet-Weather BOGO", "season": "Fall 2025", "sku": "SKU-106", "category": "Apparel & Outerwear", "region_id": "SE-COAST", "segment_id": "SEG-VAL", "promo_type": "BOGO", "discount_pct": 24, "duration_days": 10, "spend": 7600, "revenue": 70900, "incremental_profit": 9800, "lift_pct": 44, "stockout_flag": 0, "stockout_days": 0, "roi": 1.29, "outcome": "Mixed", "lesson": "Moved units but store sizing chaos increased labor load; limit to online + top stores."},
    {"campaign_id": "HIST-17", "name": "MagDock Holiday Flash 20%", "season": "Holiday 2025", "sku": "SKU-405", "category": "Electronics & Gear", "region_id": "MTN-WEST", "segment_id": "SEG-CHK", "promo_type": "Web Flash", "discount_pct": 20, "duration_days": 7, "spend": 4100, "revenue": 54600, "incremental_profit": 14300, "lift_pct": 42, "stockout_flag": 0, "stockout_days": 0, "roi": 3.49, "outcome": "Strong", "lesson": "Win-back offer cleared surplus accessories without requiring store signage updates."},
    {"campaign_id": "HIST-18", "name": "Recovery Gun Deep Discount", "season": "Summer 2026", "sku": "SKU-304", "category": "Personal Care & Wellness", "region_id": "MW-HUB", "segment_id": "SEG-VAL", "promo_type": "Flash Clearance", "discount_pct": 30, "duration_days": 7, "spend": 9800, "revenue": 76500, "incremental_profit": -3800, "lift_pct": 51, "stockout_flag": 0, "stockout_days": 0, "roi": -0.39, "outcome": "Poor", "lesson": "30% cut dropped below margin floor; bundle with Running Shoe instead for better ROI."},
]

write_csv(RAW_DIR / "promo_history_raw.csv", list(promo_history_raw[0].keys()), promo_history_raw)

# ---------------------------------------------------------------------------
# 7. PREPROCESSING PIPELINE (AUDITABLE TRANSFORMATIONS)
# ---------------------------------------------------------------------------

# Step A: Anonymize Customers & Compute RFM
customers_clean = []
anonymization_samples = []
seg_agg = defaultdict(lambda: {
    "count": 0, "recencies": [], "frequencies": [], "monetaries": [],
    "promo_ratios": [], "total_spend": 0.0, "loyalty_counts": 0, "regions": Counter(),
})

for idx, c in enumerate(customers_raw):
    rid = c["raw_customer_id"]
    anon_id = anonymize_id(rid)
    dates = cust_tx_dates.get(rid, [])
    recency = (REFERENCE_DATE - max(dates)).days if dates else 92
    freq = cust_tx_count.get(rid, 0)
    monetary = round(cust_spend.get(rid, 0.0), 2)
    promo_ratio = round(cust_promo_tx.get(rid, 0) / max(1, freq), 2)

    cleaned = {
        "customer_token": anon_id,
        "masked_email": mask_email(c["email"]),
        "masked_phone": mask_phone(c["phone"]),
        "home_region": c["home_region"],
        "segment_id": c["true_segment"],
        "loyalty_tier": c["loyalty_tier"],
        "opt_in_email": c["opt_in_email"],
        "recency_days": recency,
        "frequency_90d": freq,
        "monetary_90d": monetary,
        "promo_affinity": promo_ratio,
    }
    customers_clean.append(cleaned)
    if idx < 10:
        anonymization_samples.append({
            "rawId": rid,
            "rawName": c["full_name"],
            "rawEmail": c["email"],
            "rawPhone": c["phone"],
            "token": anon_id,
            "maskedEmail": cleaned["masked_email"],
            "maskedPhone": cleaned["masked_phone"],
            "segmentId": c["true_segment"],
            "fieldsDropped": ["full_name", "loyalty_card_last4"],
        })

    sa = seg_agg[c["true_segment"]]
    sa["count"] += 1
    sa["recencies"].append(recency)
    sa["frequencies"].append(freq)
    sa["monetaries"].append(monetary)
    sa["promo_ratios"].append(promo_ratio)
    sa["total_spend"] += monetary
    if c["loyalty_tier"] in ("Platinum", "Gold", "Silver"):
        sa["loyalty_counts"] += 1
    sa["regions"][c["home_region"]] += 1

write_csv(PROCESSED_DIR / "customers_anonymized.csv", list(customers_clean[0].keys()), customers_clean)

# Final Segment Profiles (scaled to realistic retail customer base of 128,000 members)
BASE_SCALE = 640
segments_processed = []
for s in SEGMENTS_META:
    sa = seg_agg[s["id"]]
    n = max(1, sa["count"])
    avg_r = round(sum(sa["recencies"]) / n, 1)
    avg_f = round(sum(sa["frequencies"]) / n, 1)
    avg_m = round(sum(sa["monetaries"]) / n, 0)
    avg_promo = round(sum(sa["promo_ratios"]) / n, 2)
    est_members = sa["count"] * BASE_SCALE
    ltv_mult = 4.8 if s["id"] == "SEG-VIP" else 3.2 if s["id"] == "SEG-FAM" else 2.9 if s["id"] == "SEG-URB" else 2.3 if s["id"] == "SEG-VAL" else 1.5
    top_regions = [k for k, _ in sa["regions"].most_common(3)]
    segments_processed.append({
        **s,
        "sampleCustomers": sa["count"],
        "estimatedMembers": est_members,
        "avgRecencyDays": avg_r,
        "avgFrequency90d": avg_f,
        "avgMonetary90d": avg_m,
        "avgAov": round(avg_m / max(1, avg_f), 0),
        "estLtv": round(avg_m * ltv_mult, 0),
        "observedPromoRatio": avg_promo,
        "churnRiskPct": round(clamp((avg_r / 82) * 100, 8, 86), 1),
        "topRegions": top_regions,
    })

# Step B: Category Grouping & Enriched Catalog
products_processed = []
for p in CATALOG:
    macro = CATEGORY_MAP[p["rawSubCategory"]]
    gross_margin = round((p["msrp"] - p["cost"]) / p["msrp"], 4)
    tier = "Premium" if p["msrp"] >= 160 else "Core" if p["msrp"] >= 65 else "Entry"
    products_processed.append({
        "sku": p["sku"],
        "name": p["name"],
        "rawSubCategory": p["rawSubCategory"],
        "category": macro,
        "priceTier": tier,
        "msrp": p["msrp"],
        "cost": p["cost"],
        "grossMarginPct": round(gross_margin * 100, 1),
        "marginFloorPct": round(p["marginFloor"] * 100, 1),
        "leadTimeDays": p["leadTimeDays"],
        "seasonTag": p["seasonTag"],
        "baseVelocity": p["baseVelocity"],
        "description": p["description"],
    })

# Step C: Missing / Corrupted Inventory Imputation
valid_by_sku: dict[str, list[int]] = defaultdict(list)
for row in inventory_raw:
    raw_v = str(row["on_hand_units"]).strip()
    try:
        parsed = int(raw_v)
        if parsed >= 0:
            valid_by_sku[row["sku"]].append(parsed)
    except ValueError:
        pass

inventory_clean = []
imputation_audit = []

for row in inventory_raw:
    sku = row["sku"]
    reg_id = row["region_id"]
    prod = sku_lookup[sku]
    reg = region_lookup[reg_id]
    true_info = inventory_true_map[(sku, reg_id)]
    raw_str = str(row["on_hand_units"]).strip()
    is_valid = False
    reason = ""
    on_hand = 0

    try:
        parsed = int(raw_str)
        if parsed < 0:
            reason = f"Negative stock count ({parsed}) — likely unposted receiving adjustment"
        else:
            on_hand = parsed
            is_valid = True
    except ValueError:
        reason = "Blank cell" if raw_str == "" else f"Non-numeric token ('{raw_str}')"

    imputed = False
    method = "Direct Feed"
    confidence = 1.0
    if not is_valid:
        imputed = True
        obs_90 = sku_reg_units_90d.get((sku, reg_id), 0)
        if obs_90 >= 4:
            # Tier 1: Velocity * expected seasonal stock cover
            expected_dos = 26.0 if prod["stockProfile"] not in ("scarce_cold", "scarce_metro", "scarce_west_mtn") else 9.0
            if prod["stockProfile"] in ("excess_warm", "excess_all") and reg_id in ("SE-COAST", "SW-PLAINS", "W-COAST"):
                expected_dos = 62.0
            on_hand = max(18, int(round(true_info["velocity"] * expected_dos * 0.96)))
            method = "Regional Velocity × Category DoS"
            confidence = 0.82
        else:
            vals = sorted(valid_by_sku[sku])
            median_val = vals[len(vals) // 2] if vals else 180
            on_hand = max(18, int(round(median_val * (reg["stores"] / 15.0))))
            method = "Cross-Region SKU Median (Store-Scaled)"
            confidence = 0.71
        imputation_audit.append({
            "sku": sku,
            "productName": prod["name"],
            "regionId": reg_id,
            "regionName": reg["name"],
            "rawValue": raw_str if raw_str != "" else "(empty)",
            "reason": reason,
            "imputedUnits": on_hand,
            "method": method,
            "confidence": confidence,
            "downstreamFlag": "Verify cycle count prior to launch",
        })

    reserved = int(row["reserved_units"])
    in_transit = int(row["in_transit_units"])
    usable = max(0, on_hand - reserved)
    daily_vel = true_info["velocity"]
    days_of_supply = round(usable / max(0.3, daily_vel), 1)
    effective_lead = round(prod["leadTimeDays"] * reg["leadTimeMult"], 1)

    if days_of_supply < max(9.5, effective_lead * 0.65):
        health = "critical_low"
    elif days_of_supply < max(16.0, effective_lead * 1.0):
        health = "low_watch"
    elif days_of_supply > 52.0:
        health = "severe_excess"
    elif days_of_supply > 36.0:
        health = "overstock"
    else:
        health = "healthy"

    # Interaction intent signals
    ev_counts = sku_reg_intent.get((sku, reg_id), Counter())
    views = ev_counts["view"]
    abandons = ev_counts["cart_abandon"]
    wish = ev_counts["wishlist"]
    adds = ev_counts["cart_add"]
    intent_score = round(clamp((views * 0.5 + adds * 1.4 + abandons * 1.8 + wish * 1.5) / max(1, reg["stores"]) * 4.5, 18, 99), 1)

    inventory_clean.append({
        "sku": sku,
        "regionId": reg_id,
        "onHandUnits": on_hand,
        "reservedUnits": reserved,
        "usableUnits": usable,
        "inTransitUnits": in_transit,
        "dailyVelocity": daily_vel,
        "daysOfSupply": days_of_supply,
        "effectiveLeadTime": effective_lead,
        "stockHealth": health,
        "storeReadinessPct": float(row["store_readiness_pct"]),
        "imputed": imputed,
        "imputationMethod": method,
        "dataConfidence": confidence,
        "lastCountedDate": row["last_counted_date"],
        "intentScore": intent_score,
        "cartAbandonCount": abandons,
        "wishlistCount": wish,
        "txUnits90d": sku_reg_units_90d.get((sku, reg_id), 0),
    })

write_csv(
    PROCESSED_DIR / "inventory_clean.csv",
    list(inventory_clean[0].keys()),
    inventory_clean,
)

# Step D: Market-Basket Affinity Rules (Support, Confidence, Lift)
n_baskets = max(1, len(baskets_by_tx))
sku_counts = Counter()
pair_counts = Counter()
for items in baskets_by_tx.values():
    item_list = sorted(items)
    for s in item_list:
        sku_counts[s] += 1
    for i in range(len(item_list)):
        for j in range(i + 1, len(item_list)):
            pair_counts[(item_list[i], item_list[j])] += 1

affinity_rules = []
for (a, b), count in pair_counts.most_common(40):
    if count < 10:
        continue
    sup_ab = count / n_baskets
    sup_a = sku_counts[a] / n_baskets
    sup_b = sku_counts[b] / n_baskets
    lift = sup_ab / max(1e-6, sup_a * sup_b)
    conf_ab = sup_ab / max(1e-6, sup_a)
    conf_ba = sup_ab / max(1e-6, sup_b)
    if lift < 1.35:
        continue
    pa, pb = sku_lookup[a], sku_lookup[b]
    combined_msrp = pa["msrp"] + pb["msrp"]
    combined_cost = pa["cost"] + pb["cost"]
    blended_margin = round(((combined_msrp - combined_cost) / combined_msrp) * 100, 1)
    affinity_rules.append({
        "anchorSku": a,
        "anchorName": pa["name"],
        "companionSku": b,
        "companionName": pb["name"],
        "anchorCategory": CATEGORY_MAP[pa["rawSubCategory"]],
        "companionCategory": CATEGORY_MAP[pb["rawSubCategory"]],
        "coPurchases": count,
        "supportPct": round(sup_ab * 100, 2),
        "confidencePct": round(max(conf_ab, conf_ba) * 100, 1),
        "lift": round(lift, 2),
        "bundleMsrp": round(combined_msrp, 2),
        "blendedMarginPct": blended_margin,
    })

affinity_rules.sort(key=lambda x: (-x["lift"], -x["coPurchases"]))
affinity_rules = affinity_rules[:18]
write_csv(PROCESSED_DIR / "affinity_rules.csv", list(affinity_rules[0].keys()), affinity_rules)

# Aggregate web traffic summary by region & category (latest 4 weeks)
latest_weeks = sorted({r["week_start"] for r in web_traffic_raw})[-4:]
web_summary = []
for reg in REGIONS:
    for cat in macro_categories:
        subset = [r for r in web_traffic_raw if r["region_id"] == reg["id"] and r["category"] == cat and r["week_start"] in latest_weeks]
        prev_subset = [r for r in web_traffic_raw if r["region_id"] == reg["id"] and r["category"] == cat and r["week_start"] not in latest_weeks]
        sess_now = sum(r["sessions"] for r in subset)
        sess_prev = max(1, sum(r["sessions"] for r in prev_subset))
        web_summary.append({
            "regionId": reg["id"],
            "category": cat,
            "sessions4w": sess_now,
            "wowGrowthPct": round(((sess_now - sess_prev) / sess_prev) * 100, 1),
            "avgConvRatePct": round((sum(r["conversion_rate"] for r in subset) / max(1, len(subset))) * 100, 2),
            "avgAbandonRatePct": round((sum(r["cart_abandon_rate"] for r in subset) / max(1, len(subset))) * 100, 1),
            "searchIndex": round(sum(r["avg_search_index"] for r in subset) / max(1, len(subset)), 1),
        })

# Preprocessing Audit Summary
audit = {
    "runTimestamp": REFERENCE_DATE.isoformat() + "Z",
    "seed": SEED,
    "pipelineVersion": "1.0.0",
    "stages": [
        {
            "id": "ingest",
            "title": "Raw Multi-Source Ingestion",
            "status": "completed",
            "recordsIn": len(customers_raw) + len(products_raw) + len(inventory_raw) + len(transactions_raw) + len(interaction_logs) + len(web_traffic_raw) + len(promo_history_raw) + len(regional_demand_raw),
            "recordsOut": len(customers_raw) + len(products_raw) + len(inventory_raw) + len(transactions_raw) + len(interaction_logs) + len(web_traffic_raw) + len(promo_history_raw) + len(regional_demand_raw),
            "detail": "Loaded 8 structured & semi-structured datasets (CSV + JSONL).",
        },
        {
            "id": "anonymize",
            "title": "Customer PII Anonymization",
            "status": "completed",
            "recordsIn": len(customers_raw),
            "recordsOut": len(customers_clean),
            "detail": f"Dropped raw names & card digits; salted SHA-256 tokenized {len(customers_clean)} customer IDs and masked email/phone fields.",
        },
        {
            "id": "categorize",
            "title": "Product Category Grouping",
            "status": "completed",
            "recordsIn": len(products_raw),
            "recordsOut": len(products_processed),
            "detail": "Mapped 16 raw sub-categories into 4 unified planning categories and 3 price tiers.",
        },
        {
            "id": "impute",
            "title": "Missing Inventory Imputation",
            "status": "warning" if len(imputation_audit) > 0 else "completed",
            "recordsIn": len(inventory_raw),
            "recordsOut": len(inventory_clean),
            "imputedCount": len(imputation_audit),
            "detail": f"Detected and imputed {len(imputation_audit)} missing/invalid/negative inventory records ({round(len(imputation_audit)/len(inventory_raw)*100, 1)}%); tagged downstream offers for cycle-count verification.",
        },
        {
            "id": "patterns",
            "title": "Purchase Patterns & Affinity",
            "status": "completed",
            "recordsIn": len(transactions_raw) + len(interaction_logs),
            "recordsOut": len(segments_processed) + len(affinity_rules),
            "detail": f"Derived RFM metrics for 5 segments and mined {len(affinity_rules)} high-lift co-purchase bundle rules (lift >= 1.35) from {n_baskets} baskets.",
        },
    ],
    "sourceCounts": {
        "customers": len(customers_raw),
        "products": len(products_raw),
        "inventoryRecords": len(inventory_raw),
        "imputedInventoryRecords": len(imputation_audit),
        "transactionLines": len(transactions_raw),
        "uniqueBaskets": n_baskets,
        "interactionLogs": len(interaction_logs),
        "webTrafficRows": len(web_traffic_raw),
        "promoHistoryCampaigns": len(promo_history_raw),
        "regions": len(REGIONS),
    },
    "categoryMapping": CATEGORY_MAP,
    "anonymizationSamples": anonymization_samples,
    "imputationAudit": imputation_audit,
    "rawPreview": {
        "transactions": transactions_raw[:8],
        "inventory": inventory_raw[:10],
        "interactions": interaction_logs[:8],
        "webTraffic": web_traffic_raw[:8],
    },
    "processedPreview": {
        "customers": customers_clean[:8],
        "inventory": inventory_clean[:10],
        "affinity": affinity_rules[:8],
    },
    "dataQualityScore": round(clamp(100 - (len(imputation_audit) / len(inventory_raw)) * 38, 82, 99), 1),
}

# Format promo history cleanly
promo_history_processed = []
for h in promo_history_raw:
    prod = sku_lookup[h["sku"]]
    reg = region_lookup[h["region_id"]]
    promo_history_processed.append({
        "id": h["campaign_id"],
        "name": h["name"],
        "season": h["season"],
        "sku": h["sku"],
        "productName": prod["name"],
        "category": h["category"],
        "regionId": h["region_id"],
        "regionName": reg["name"],
        "segmentId": h["segment_id"],
        "promoType": h["promo_type"],
        "discountPct": int(h["discount_pct"]),
        "durationDays": int(h["duration_days"]),
        "spend": float(h["spend"]),
        "revenue": float(h["revenue"]),
        "incrementalProfit": float(h["incremental_profit"]),
        "liftPct": float(h["lift_pct"]),
        "stockoutFlag": bool(h["stockout_flag"]),
        "stockoutDays": int(h["stockout_days"]),
        "roi": float(h["roi"]),
        "outcome": h["outcome"],
        "lesson": h["lesson"],
    })

dataset = {
    "meta": {
        "organization": "Meridian Retail Group",
        "generatedAt": REFERENCE_DATE.isoformat() + "Z",
        "currency": "USD",
        "planningHorizon": "Q4 Winter / Early Q1 2027",
        "totalEstimatedCustomers": sum(s["estimatedMembers"] for s in segments_processed),
        "totalStores": sum(r["stores"] for r in REGIONS),
    },
    "regions": REGIONS,
    "segments": segments_processed,
    "products": products_processed,
    "inventory": inventory_clean,
    "affinityRules": affinity_rules,
    "webTrafficSummary": web_summary,
    "promoHistory": promo_history_processed,
    "audit": audit,
}

with (PROCESSED_DIR / "retail_dataset.json").open("w", encoding="utf-8") as f:
    json.dump(dataset, f, indent=2)

with (PROCESSED_DIR / "preprocessing_audit.json").open("w", encoding="utf-8") as f:
    json.dump(audit, f, indent=2)

print("Pipeline complete.")
print(f"  Raw files written to: {RAW_DIR}")
print(f"  Processed dataset: {PROCESSED_DIR / 'retail_dataset.json'}")
print(f"  Customers anonymized: {len(customers_clean)}")
print(f"  Transactions: {len(transactions_raw)} lines across {n_baskets} baskets")
print(f"  Interactions: {len(interaction_logs)} logs")
print(f"  Inventory records: {len(inventory_clean)} ({len(imputation_audit)} imputed)")
print(f"  Affinity rules mined: {len(affinity_rules)}")
