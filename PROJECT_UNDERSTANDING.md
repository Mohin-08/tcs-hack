# AlignIQ — Complete Project Understanding Document

**Project:** AlignIQ — AI-Driven Alignment Planner (Meridian Retail Group)  
**Purpose:** Cross-functional retail decision-support platform that aligns **customer preferences**, **inventory feasibility**, **product margins**, **basket affinity**, **historical campaign outcomes**, and **regional demand** across **Marketing**, **Merchandising**, and **Store Operations **.

---

## 1. Executive Summary & Problem Solved

| Siloed Retail Problem | Root Cause Today | How AlignIQ Solves It |
| --- | --- | --- |
| **Stockouts on promoted items** | Marketing pushes high-demand SKUs without checking regional Days of Supply or lead times | Day-by-day inventory burn simulation flags stockout day, unfulfilled units, and safety-buffer breaches before launch |
| **Margin erosion on peak products** | Blanket `% off` discounts subsidize organic full-price demand | Engine issues explicit **Hold Price** or **Loyalty Points** advisories and enforces category margin floors |
| **Excess seasonal inventory** | Warm regions receive cold-weather allocations with no targeted clearance plan | Regional SKU × DoS heatmap flags `overstock` / `severe_excess` and quantifies carrying/markdown cost saved |
| **Missed cross-sell & loyalty value** | Promotions target products in isolation with flat discounts | Mined market-basket rules (`Lift >= 1.35x`) power margin-safe bundles; Loyalty VIPs get points instead of deep cuts |
| **Team misalignment & slow approvals** | Marketing, Merchandising, and Store Ops read separate spreadsheets | Shared readiness score, unified workflow queue, mandatory high-risk override guardrails, and immutable audit trail |
| **Dirty or sensitive source data** | Raw feeds contain PII and missing/corrupted inventory rows | Automated preprocessing pseudonymizes PII and imputes missing stock transparently with downstream cycle-count flags |

### Verified Sample Snapshot (Balanced Objective)

- **28** evaluated promotion scenarios: **13 Aligned**, **9 Caution**, **6 Blocked**
- **\$808,054** projected revenue across aligned offers (`+\$78,271` incremental gross profit, `57.6%` avg margin, `7%` avg stockout risk)
- **1,339** excess units cleared (`\$41,797` carrying/markdown cost saved) and **\$107,409** in blocked losses avoided
- **80 / 100** tri-team readiness (`Marketing 74` · `Merchandising 83` · `Store Ops 84`)
- **Anti-pattern proof:** `SKU-101` *Alpine Down Parka Flash 30%* in *Mountain West* is **Blocked** (Day 5 stockout, `99%` risk, `-\$31,802`), while the AI-Optimal alternative **`No Promo / Hold Price (0%)`** yields **`+\$7,014`**
- **Data quality score:** `96.3 / 100` (`200` customers anonymized, `14` of `144` inventory cells imputed and flagged)

---

## 2. The One Super Workflow (End-to-End Architecture & Lifecycle)

```mermaid
flowchart TD
    subgraph L1["1. Multi-Source Raw Data Layer (data/raw/)"]
        D1["customers_raw.csv (200 profiles with PII)"]
        D2["products_raw.csv (24 SKUs, 16 sub-categories)"]
        D3["inventory_raw.csv (144 SKU x Region, 14 corrupt/null)"]
        D4["transactions_raw.csv (2,309 lines, 1,150 baskets)"]
        D5["interaction_logs_raw.jsonl (1,650 web/app events)"]
        D6["web_traffic_raw.csv (regional category traffic)"]
        D7["regional_demand_raw.csv (climate, fill rate, staffing)"]
        D8["promo_history_raw.csv (18 past campaigns)"]
    end

    subgraph L2["2. Python Preprocessing & Mining Pipeline (scripts/generate_and_preprocess.py)"]
        P1["PII Anonymization (drop names/cards, SHA-256 CUST-* tokens, mask email/phone)"]
        P2["Category Grouping (16 raw sub-categories into 4 macro categories + price tiers)"]
        P3["Tiered Inventory Imputation (velocity x DoS or store-scaled SKU median + confidence)"]
        P4["Feature Engineering (RFM cohorts, daily velocity, DoS, stock health, web intent)"]
        P5["Market-Basket Mining (Support, Confidence, Lift >= 1.35x -> 18 bundle rules)"]
    end

    subgraph L3["3. Processed Analytical Store (data/processed/)"]
        S1["retail_dataset.json (unified model input)"]
        S2["preprocessing_audit.json (lineage, PII proof, imputation log)"]
        S3["Clean CSV exports (customers_anonymized, inventory_clean, affinity_rules)"]
    end

    subgraph L4["4. Backend API & Explainable AI Engine (server/)"]
        A1["aiEngine.mjs: Elasticity Lift + Day-by-Day Stock Burn + P&L Bridge"]
        A2["Multi-Objective Scorer (5 factors + Mktg/Merch/Ops readiness + status gates)"]
        A3["11-Strategy Grid-Search Optimizer (finds AI-Optimal alternative)"]
        A4["Case-Based Retrieval (top 2 similar past campaigns) + Risk & Mitigation Rules"]
        A5["Stock Rebalance Optimizer + Portfolio Budget Knapsack Optimizer"]
        A6["Copilot Router (POST /api/copilot: entity + intent-routed grounded Q&A)"]
        A7["index.mjs (Express 5 REST API + logger.mjs JSONL Telemetry + CSV export)"]
    end

    subgraph L5["5. Interactive Decision Workspace (8 React Views + 3 Drawers/Modals)"]
        V1["Alignment Hub (KPIs, Frontier, Budget Optimizer, Print Report)"]
        V2["Recommendations Studio (28 scored cards + Explainability Drawer)"]
        V3["What-If Simulator (sliders, Baseline vs Proposed vs Optimal, Stock & P&L charts)"]
        V4["Merch & Inventory (Rebalance Transfers, Quadrant, 24x6 Heatmap, Bundles)"]
        V5["Audience & Regions (RFM Segments, Regional Skew, 18 Historical Campaigns)"]
        V6["Approvals & Calendar (Queue, Gantt Timeline, Comments, CSV Export)"]
        V7["Data Pipeline Hub (Stage Lineage, Imputation Audit, PII Proof, Re-run Button)"]
        V8["Activity Logs (Live 4s JSONL stream, latency, payload inspector, CSV)"]
        V9["Ask Planner Copilot Drawer (accessible from top bar on any view)"]
    end

    subgraph L6["6. Cross-Functional Governance & Persistence (server/store.mjs + data/state.json)"]
        G1["Create Draft or Submit for Review (from Recommendation, Drawer, or Simulator)"]
        G2["Role Lenses: Executive, Marketing, Merchandising, Store Ops"]
        G3{"High-Risk Guardrail (Blocked or Risk >= 35%?)"}
        G4["Require Override Checkbox + Written Rationale (HTTP 400 if missing)"]
        G5["Tri-Team Sign-Offs (Marketing + Merchandising + Store Ops)"]
        G6{"All 3 Teams Approved?"}
        G7["Status: Changes Requested / Rejected (loop back to Simulator)"]
        G8["Status: Approved -> Scheduled on Timeline + Immutable Audit Trail + CSV Export"]
    end

    L1 --> L2 --> L3 --> L4
    A7 <--> V1 & V2 & V3 & V4 & V5 & V6 & V7 & V8 & V9
    V7 -- "POST /api/reprocess" --> L2
    V2 & V3 -- "Send to Workflow" --> G1
    V1 -- "Budget Optimizer Slate" --> G1
    V4 -- "Execute Transfer (POST /api/rebalance/apply)" --> A5
    V4 -- "Click Heatmap Cell or Bundle" --> V3
    V1 & V5 -- "Click Region / Alert" --> V2
    V9 -- "Deep-link Action" --> V2 & V6 & V7
    G1 --> G2 --> G5
    G5 --> G3
    G3 -- "Yes (Approve)" --> G4 --> G6
    G3 -- "No" --> G6
    G6 -- "No" --> G7 --> V3
    G6 -- "Yes" --> G8 --> A7
```

### How to Read This Workflow in 30 Seconds
1. **Ingest & Clean (`L1 -> L2 -> L3`)**: Raw, messy retail feeds are anonymized, normalized, imputed, and mined into structured features with zero silent edits.
2. **Score, Simulate & Explain (`L4`)**: Every candidate offer runs through elasticity lift, day-by-day stock depletion, P&L profit bridge, risk guardrails, historical comparison, and optimal-alternative search.
3. **Plan & Collaborate (`L5`)**: Teams share one interactive workspace (switching between Executive, Marketing, Merchandising, and Store Ops lenses) instead of conflicting reports.
4. **Govern & Execute (`L6`)**: No campaign can schedule without all three teams signing off; risky overrides require explicit acknowledgement and rationale, logged permanently to `data/state.json`.

---

## 3. Domain Model & Synthetic Dataset Scope

- **Retailer Persona:** *Meridian Retail Group* (88 stores across 6 regions, ~128,000 modeled members, Q4 Winter / Early Q1 2027 horizon).
- **4 Macro Categories (mapped from 16 raw sub-categories, 24 SKUs total):**
  - `Apparel & Outerwear` (`SKU-101` to `SKU-106`) — includes scarce peak *Alpine Down Parka* and excess warm-coast *Thermal Fleece Pullover*
  - `Home & Kitchen` (`SKU-201` to `SKU-206`) — includes *Barista Espresso Maker*, *Ceramic Mug Trio Set*, *Burr Coffee Grinder*
  - `Personal Care & Wellness` (`SKU-301` to `SKU-306`) — includes high-margin *Vitamin C Glow Serum* and *HydraFit Electrolyte Pack*
  - `Electronics & Gear` (`SKU-401` to `SKU-406`) — includes thin-margin scarce *QuietPulse ANC Headphones* and high-margin *GaN 65W Travel Charger*
- **6 Regions:** `North Metro` (cold peak, tight stock), `Southeast Coast` (warm, coat surplus), `Midwest Hub` (central DC, high fill rate), `West Coast` (digital-first, high cart abandon), `Southwest Plains` (loyalty growth, low competition), `Mountain West` (alpine snow, +32% transit lead time).
- **5 Customer Segments (RFM-derived):** `Loyalty Advocates` (VIP, low discount sensitivity), `Value Seekers` (deal-driven), `Urban Trendsetters` (mobile flash/bundle buyers), `Household Planners` (weekend multi-unit baskets), `At-Risk Lapsed` (win-back targets).
- **7 Offer Mechanisms:** `No Promo / Hold Price`, `Loyalty Points`, `Bundle`, `Tiered % Off`, `BOGO`, `Web Flash`, `Flash Clearance`.
- **4 Channels:** `Omnichannel`, `App + Email`, `Web Flash`, `In-Store Only`.
- **4 Team Personas:** `Elena Brooks` (Executive), `Maya Chen` (Marketing), `Priya Nair` (Merchandising), `David Park` (Store Ops).

---

## 4. AI / Analytics Engine Summary

> **Honest Classification:** AlignIQ uses **deterministic, explainable quantitative modeling** (association rule mining, RFM aggregation, price-elasticity response modeling, discrete inventory simulation, weighted multi-objective scoring, grid-search optimization, similarity retrieval, and intent-routed Q&A) — **not** trained neural/GBDT weights or external LLM APIs. Everything runs locally and reproducibly.

1. **Preprocessing & Mining** (`scripts/generate_and_preprocess.py`):
   - Salted SHA-256 tokenization + email/phone masking
   - 16 → 4 category taxonomy mapping
   - Two-tier missing inventory imputation (velocity × seasonal DoS at `0.82` confidence, or store-scaled SKU median at `0.71` confidence)
   - Pairwise market-basket rule mining (`Support`, `Confidence`, `Lift >= 1.35x`)
   - Digital intent scoring from weighted web/app logs (`view`, `cart_add`, `cart_abandon`, `wishlist`)
2. **Scoring & Simulation** (`server/aiEngine.mjs`):
   - Concave elasticity demand lift tuned by segment, offer type, channel, intent, competition, spend, and scarcity saturation
   - Day-by-day stock burn with weekend surges, in-transit arrivals, and companion SKU tracking for bundles
   - P&L profit bridge capped at fulfillable stock (avoiding phantom baseline sales)
   - Objective-weighted composite score (`0–100`) + independent **Marketing / Merchandising / Store Ops** readiness scores
   - Grid search over 11 preset strategies to compute **AI-Optimal Alternative** and deltas
   - Case-based historical matching against 18 past campaigns
   - Priority-ordered grounded Q&A router (`imputed/data/anonym` → `blocked/stockout/risk` → `bundle/affinity` → `approval/pending` → `excess/overstock` → `hold/margin/VIP` → general recommendations)

For exact formulas, weights, and the trained-ML upgrade roadmap, see [ARCHITECTURE_AND_ML.md](file:///c:/tcs-bomma/ARCHITECTURE_AND_ML.md).

---

## 5. Complete Technology Stack

| Category | Technology | Version | Why It Was Chosen |
| --- | --- | --- | --- |
| **Data & Analytics** | Python (`stdlib` only) | `3.15.2` | Zero external `pip` installs; fast reproducible CSV/JSONL generation, hashing, imputation, and basket mining |
| **Backend Runtime** | Node.js (ESM) | `v22.19.0` | Runs API server and scoring engine directly with zero transpilation step |
| **Web API Framework** | Express | `^5.1.0` | Lightweight REST routing, JSON parsing, CSV download stream, and SPA static serving |
| **UI Library** | React + React DOM | `^19.1.0` | Responsive component architecture across 7 views and interactive drawers/modals |
| **Type Safety** | TypeScript (`strict: true`) | `^5.8.3` | Strong contracts between API responses, simulation parameters, and charts |
| **Build & Dev Tool** | Vite + `@vitejs/plugin-react` | `^6.3.5` / `^4.5.2` | Fast HMR dev server with `/api` proxy and compact production bundling |
| **Styling** | Tailwind CSS v4 (`@tailwindcss/vite`) | `^4.1.7` | Clean slate/teal enterprise design system with tabular numerals and zero PostCSS boilerplate |
| **Data Visualization** | Recharts | `^2.15.3` | Interactive scatter frontiers, composed stock-burn/area curves, P&L profit bridges, and bar charts |
| **Iconography** | Lucide React | `^0.511.0` | Crisp, consistent UI icons |
| **Persistence** | Local JSON & CSV (`node:fs`) | Built-in | Transparent auditable files (`data/raw/`, `data/processed/`, `data/state.json`); zero DB setup needed |

---

## 6. Repository Map

```text
c:\tcs-bomma\
├── README.md                        # Quick start & feature overview
├── ARCHITECTURE_AND_ML.md           # Deep dive on AI/ML formulas, API table & ML upgrade roadmap
├── PROJECT_UNDERSTANDING.md         # This master guide (problem, super workflow, stack, demo flow)
├── package.json                     # Scripts & dependency manifest
├── vite.config.ts                   # Vite + Tailwind v4 + /api dev proxy
├── tsconfig.json                    # Strict TypeScript config
├── index.html                       # SPA entry HTML
├── scripts/
│   ├── generate_and_preprocess.py   # Raw data generator + anonymize + impute + RFM + affinity
│   └── dev.mjs                      # Launches Express API (3001) + Vite dev client (5173) together
├── server/
│   ├── index.mjs                    # Express 5 REST API, rebalance/budget/log routes, static dist/
│   ├── aiEngine.mjs                 # Elasticity, sim, scoring, optimizer, rebalance, copilot
│   ├── store.mjs                    # Personas, seeded campaigns, transfers overlay & state.json
│   └── logger.mjs                   # Structured JSONL telemetry & decision logger
├── data/
│   ├── raw/                         # 8 raw CSV/JSONL source files (incl. PII & corrupt stock)
│   ├── processed/                   # retail_dataset.json, preprocessing_audit.json, 3 clean CSVs
│   ├── logs/activity.jsonl          # Runtime structured activity, audit & API telemetry logs
│   └── state.json                   # Persisted campaign approvals, transfers & audit trail
└── src/
    ├── main.tsx & index.css         # React bootstrap, Tailwind v4 tokens & @media print styles
    ├── types.ts, utils.ts, api.ts   # Shared TypeScript interfaces, formatters & fetch client
    ├── App.tsx                      # Dark-rail shell, role lens switcher, modals & routing
    ├── components/
    │   ├── ui.tsx                   # StatusBadge, ScoreRing, TeamScoresStrip, KpiCard, headers
    │   ├── RecommendationDrawer.tsx # Deep explainability slide-over (scores, risks, history)
    │   ├── CopilotDrawer.tsx        # Grounded Q&A assistant drawer with deep links
    │   └── BudgetOptimizerModal.tsx # Knapsack budget/risk optimizer & draft slate queuer
    └── views/
        ├── OverviewView.tsx         # Alignment Hub, Frontier, Optimize Budget & Print Report
        ├── RecommendationsView.tsx  # Filterable AI Recommendation Studio
        ├── SimulatorView.tsx        # Real-time What-If Simulator + Stock Burn + P&L Bridge
        ├── MerchMatrixView.tsx      # Rebalance Optimizer + Quadrant + Heatmap + Affinity
        ├── AudienceRegionsView.tsx  # RFM Segments, Regional Signals & 18 Past Campaigns
        ├── ApprovalsView.tsx        # Tri-team Sign-off Queue, Override Guardrail, Gantt & CSV
        ├── DataHubView.tsx          # Preprocessing Lineage, Imputation Audit & PII Proof
        └── LogsView.tsx             # Live Activity & Telemetry Logs, JSON inspector & CSV
```

---

## 7. Quick Start & Demo Walkthrough

### Run Locally

```bash
# 1. Regenerate & preprocess synthetic retail datasets
npm run pipeline

# 2. Install packages (once)
npm install

# 3. Development (API on 3001 + Vite HMR on 5173)
npm run dev

# 4. Production build & single-port server (3001)
npm run build
npm start
```

### Recommended 3-Minute Demo Flow

1. **Alignment Hub** (`http://127.0.0.1:3001`) — Switch Priority from *Balanced* to *Clear Excess*, note the tri-team gauges and Hold-Price advisories, then click a **red Blocked bubble** on the Profit vs. Risk Frontier to open its explanation.
2. **Explainability Drawer → What-If Simulator** — Click *Tune in What-If Simulator* on `SKU-101` (*Alpine Down Parka*, Mountain West, 30% off) to see Day 5 stockout and `-\$31.8K` loss; click **Apply AI-Optimal Settings** to watch it flip to `No Promo / Hold Price (0%)` with `+\$7.0K` profit preserved.
3. **Merch & Inventory** — Spot the amber-dotted **imputed** cells on the 24×6 heatmap and click any co-purchase **Bundle** card (`Lift >= 1.35x`) to simulate pairing overstocked items with anchors.
4. **Approvals & Calendar** — Select `CMP-2043` (*Warm-Coast Fleece Clearance*, awaiting Store Ops cycle-count sign-off), switch to **Timeline**, and try approving a blocked campaign to show the **High-Risk Override Guardrail** requiring written rationale.
5. **Data Pipeline Hub & Ask Planner** — Show the PII SHA-256 anonymization proof and the 14-row imputation audit log, then ask **Ask Planner**: *"Show imputed inventory risks"*.

---

## 8. Key Constraints, Guardrails & Limitations

- **Synthetic Data Scope:** All customer, product, inventory, transaction, and campaign records are synthetically generated (`SEED = 20261214`) for demonstration and decision-workflow validation; real production deployment should plug into ERP, POS, WMS, and CRM warehouses.
- **Model Type:** Demand elasticity and risk scoring use transparent calibrated formulas rather than trained ML weights. Upgrading to Causal Uplift (`econml`/`lightgbm`), probabilistic forecasting, stockout classifiers, and RAG-based tool calling is detailed in [ARCHITECTURE_AND_ML.md](file:///c:/tcs-bomma/ARCHITECTURE_AND_ML.md).
- **Single-Node Storage:** Approval state persists in `data/state.json` (resettable via `POST /api/reset-state`), suitable for demos/prototypes; multi-user production should back this with PostgreSQL/Supabase and SSO authentication.
