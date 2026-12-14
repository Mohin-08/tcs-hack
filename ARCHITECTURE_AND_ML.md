# AlignIQ — Technical Architecture, AI/ML Implementation & Workflow Guide

This document explains **what AI/analytics methods are implemented**, **how the end-to-end workflow operates**, **which tools/libraries/data structures are used**, and **how the system can be upgraded to trained ML models** in production.

> **Transparency Note (Prototype vs. Trained ML)**
> AlignIQ is built as an **explainable, constraint-aware decision-support system** using classical data-mining statistics, economic response modeling, stochastic-free discrete-event simulation, multi-objective scoring, and grid-search optimization — **not** a black-box neural network, gradient-boosted tree, or external LLM API. Every score, risk flag, and recommendation is 100% deterministic, reproducible, auditable, and runs offline with zero API keys.

---

## 1. End-to-End System Workflow

```mermaid
flowchart TD
    subgraph S1["Stage 1: Raw Data Layer (data/raw/)"]
        R1["customers_raw.csv (200 rows, raw PII)"]
        R2["products_raw.csv (24 SKUs, 16 sub-cats)"]
        R3["inventory_raw.csv (144 cells, 14 corrupt/missing)"]
        R4["transactions_raw.csv (2,309 lines / 1,150 baskets)"]
        R5["interaction_logs_raw.jsonl (1,650 web/app events)"]
        R6["web_traffic_raw.csv & regional_demand_raw.csv"]
        R7["promo_history_raw.csv (18 past campaigns)"]
    end

    subgraph S2["Stage 2: Python Preprocessing Pipeline (scripts/generate_and_preprocess.py)"]
        P1["PII Anonymization (Salted SHA-256 + Masking)"]
        P2["Category Taxonomy Grouping (16 -> 4 macro)"]
        P3["Tiered Missing Inventory Imputation + Audit Log"]
        P4["Feature Engineering: RFM, DoS, Velocity, Intent"]
        P5["Market-Basket Association Rule Mining (Support, Confidence, Lift)"]
    end

    subgraph S3["Stage 3: Processed Store (data/processed/)"]
        D1["retail_dataset.json & preprocessing_audit.json"]
        D2["Clean CSVs: customers_anonymized, inventory_clean, affinity_rules"]
    end

    subgraph S4["Stage 4: Backend API & AI Decision Engine (server/)"]
        E1["aiEngine.mjs: Elasticity, Stock Burn Sim, P&L Bridge, Multi-Objective Scorer"]
        E2["Grid-Search Optimizer + Budget Knapsack + Inter-Regional Stock Rebalance"]
        E3["Copilot Intent Router (Grounded Q&A)"]
        E4["store.mjs + state.json: Approvals, Transfers & Audit Trail"]
        E5["logger.mjs + activity.jsonl: Structured Telemetry & Audit Logs"]
    end

    subgraph S5["Stage 5: React + TypeScript Workspace (src/)"]
        U1["Alignment Hub, Budget Optimizer & Print Report"]
        U2["Recommendation Studio & Explain Drawer"]
        U3["Interactive What-If Simulator"]
        U4["Rebalance Optimizer, Merch Heatmap & Affinity"]
        U5["Audience, Regions & Promo History"]
        U6["Tri-Team Approvals, Timeline & CSV Export"]
        U7["Data Pipeline Hub, Activity Logs & Ask Planner"]
    end

    S1 --> S2 --> S3 --> S4 --> S5
    U6 -- "Approve / Request Changes / Reject + Override Rationale" --> E4
    U7 -- "Re-run Pipeline (POST /api/reprocess)" --> S2
```

### Operational User Workflow

1. **Data Ingestion & Cleansing** — Raw retail feeds (including PII and corrupted stock records) are preprocessed by Python into `data/processed/retail_dataset.json`. Imputed stock rows are flagged downstream rather than silently filled.
2. **Executive Assessment (`Alignment Hub`)** — Leadership reviews portfolio KPIs, chooses a planning objective (`Balanced`, `Margin Protection`, `Clear Excess`, `Loyalty Lift`, `Revenue Growth`), and inspects the **Profit vs. Operational Risk Frontier** plus Hold-Price advisories.
3. **Offer Discovery (`Recommendations`)** — Teams filter 28 evaluated promotion scenarios across regions, segments, categories, and risk caps, and open the **Explainability Drawer** for factor breakdowns, risks, mitigations, basket affinity, and historical campaign evidence.
4. **Scenario Stress-Testing (`What-If Simulator`)** — Users tune SKU, bundle companion, region, segment, offer mechanism, discount %, duration, spend, and safety-stock buffer to inspect day-by-day stock depletion and compare **Baseline vs. Proposed vs. AI-Optimal**.
5. **Cross-Functional Governance (`Approvals & Calendar`)** — Candidate offers enter `data/state.json` and require independent sign-offs from **Marketing**, **Merchandising**, and **Store Operations**. High-risk offers (`blocked` or stockout risk ≥ 35%) trigger a mandatory override confirmation + written rationale guardrail.
6. **Schedule & Export** — Once all three teams approve, a campaign can transition to `Scheduled`, appear on the seasonal Gantt timeline, and export to CSV (`GET /api/campaigns/export`).

---

## 2. How AI / ML & Quantitative Methods Are Implemented

All analytical logic lives in two files:
- Preprocessing & pattern mining: [scripts/generate_and_preprocess.py](file:///c:/tcs-bomma/scripts/generate_and_preprocess.py)
- Scoring, simulation, optimization & Q&A: [server/aiEngine.mjs](file:///c:/tcs-bomma/server/aiEngine.mjs)

### A. Preprocessing & Feature Engineering (`scripts/generate_and_preprocess.py`)

| Technique | Purpose | Exact Implementation |
| --- | --- | --- |
| **Salted SHA-256 Pseudonymization** | Strip PII before analytics | Drops `full_name` and `loyalty_card_last4`; hashes `SALT:raw_customer_id` into `CUST-<8 hex>`; masks email (`m***n@example.com`) and phone (`***-***-1234`). |
| **Taxonomy Normalization** | Align merchandising reports | Maps 16 raw sub-categories into 4 macro planning categories (`Apparel & Outerwear`, `Home & Kitchen`, `Personal Care & Wellness`, `Electronics & Gear`) and 3 price tiers (`Entry`, `Core`, `Premium`). |
| **Tiered Missing-Value Imputation** | Handle 14 corrupt/null/negative stock values (`""`, `"N/A"`, `"null"`, `"UNKNOWN"`, `"MISSING"`, `"ERR"`, negative integers) | **Tier 1** (when 90d regional sales ≥ 4 units): `regional_velocity × expected_seasonal_DoS × 0.96` (`0.82` confidence). **Tier 2** (fallback): cross-region SKU median scaled by `region.stores / 15` (`0.71` confidence). Emits `imputationAudit` entries and flags downstream offers for physical cycle counts. |
| **RFM Customer Aggregation** | Build segment behavioral profiles | Computes per-customer Recency (days since last order), Frequency (90d order count), Monetary spend, promo-order ratio, and aggregates into 5 segments (`Loyalty Advocates`, `Value Seekers`, `Urban Trendsetters`, `Household Planners`, `At-Risk Lapsed`). |
| **Market-Basket Association Rule Mining** | Discover bundle pairs | Computes pairwise **Support**, **Confidence**, and **Lift** across all `1,150` unique multi-item order baskets: `Lift(A,B) = P(A∩B) / (P(A)·P(B))`. Retains up to 18 rules with `coPurchases >= 10` and `Lift >= 1.35`, plus blended bundle MSRP and gross margin %. |
| **Digital Intent Scoring** | Measure browse & cart-abandonment heat | Aggregates `1,650` JSONL interaction events per `(SKU, Region)` weighted as `view × 0.5 + cart_add × 1.4 + cart_abandon × 1.8 + wishlist × 1.5`, normalized by regional store count to `[18, 99]`. |
| **Inventory Health Classification** | Separate scarce vs. excess stock | Computes `Days of Supply (DoS) = usableUnits / dailyVelocity` and compares against transit-adjusted `effectiveLeadTime = leadTimeDays × region.leadTimeMult`, classifying into `critical_low`, `low_watch`, `healthy`, `overstock`, and `severe_excess`. |

### B. Demand Response & Promotion Simulation (`server/aiEngine.mjs`)

1. **Concave Price-Elasticity Demand Lift**
   - Uses segment-level price elasticity (e.g., `-1.15` for `Loyalty Advocates`, `-2.45` for `Value Seekers`), offer-type affinity multipliers, channel affinity multipliers, web intent boost, competitor intensity, diminishing-return marketing spend (`√(spend / 5500)`), and scarce-item saturation dampening.
   - For **Bundles**, adds a lift bonus driven directly by the mined association rule (`(lift - 1) × 0.14`) and evaluates **both** the anchor SKU and companion SKU inventory at an `85%` attach rate.
   - For **Loyalty Points**, uses reduced direct cash-margin cost (`discountPct × 0.58`) to model points liability vs. straight markdowns.
   - For **Hold Price (`No Promo / Hold Price`)** on scarce hero items, recognizes avoided markdown erosion instead of penalizing organic scarcity.

2. **Discrete Day-by-Day Inventory Burn Simulation**
   - Iterates `Day 1 .. durationDays` with weekend surge factors (`Fri × 1.12`, `Sat–Sun × 1.24`, `Mon–Thu × 0.88`), flash-event front-loading (`Web Flash`: `1.38×` on Days 1–2), and scheduled in-transit stock arrivals (`~58%` through effective lead time).
   - Tracks cumulative demand, fulfilled units, lost/unfulfilled units, exact `stockoutDay`, companion stockout day, remaining DoS, safety-buffer breaches, and sell-through %.
   - Computes `stockoutProb` (`4%–99%`) combining simulation breach, safety-buffer gap, lead-time risk, and a `+11 pt` uncertainty penalty when inventory was imputed.

3. **Commercial P&L Profit Bridge**
   - Caps baseline revenue/profit at **fulfillable stock** so comparisons stay physically realistic.
   - Breaks net incremental profit into:
     - `Volume Lift GP` = `(fulfilledUnits - fulfillableBaselineUnits) × (unitMsrp - unitCost)`
     - `Discount Erosion` = `fulfilledUnits × (unitMsrp - effectiveUnitPrice)`
     - `Cannibalization / Pull-Forward` (higher on deep discounts of scarce peak items)
     - `Carrying / Markdown Cost Saved` (when clearing `overstock` / `severe_excess` units) or `Margin Preserved` (on scarce `Hold Price` advisories)
     - `Marketing Spend`

4. **Multi-Objective Weighted Alignment Scoring (`0–100`)**
   - Computes 5 interpretable sub-scores (`customerFit`, `inventoryReadiness`, `marginIntegrity`, `affinitySynergy`, `demandAlignment`) and combines them with objective-specific weights:

| Objective | Customer Fit | Inventory | Margin | Affinity | Demand |
| --- | :---: | :---: | :---: | :---: | :---: |
| `balanced` | 22% | 24% | 24% | 14% | 16% |
| `margin` | 16% | 18% | **42%** | 12% | 12% |
| `clearance` | 14% | **44%** | 16% | 10% | 16% |
| `loyalty` | **40%** | 16% | 20% | 12% | 12% |
| `growth` | 24% | 18% | 14% | 16% | **28%** |

   - Separately derives **Tri-Team Readiness Scores** (`Marketing`, `Merchandising`, `Store Ops`) accounting for promo labor load and regional store staffing capacity.
   - Classifies each offer into governance status: **`recommended` (Aligned)**, **`caution`**, or **`blocked`**.

5. **Constrained Optimization (Grid Search)**
   - Inside `simulatePromotion()`, evaluates 11 preset candidate strategies (`Hold Price`, `Loyalty Points 6%/10%`, `Bundle 12%/18%`, `Tiered % Off 15%/22%`, `Web Flash 15%/20%`, `BOGO 22%`, `Flash Clearance 28%`) across the same `(SKU, region, segment, duration, objective)` to surface the **AI-Optimal Alternative** and exact profit/risk deltas.

6. **Case-Based Historical Retrieval (`findHistoricalComparables`)**
   - Similarity-scores the 18 past campaigns (`+42` same SKU, `+20` same promo type, `+18` same category, `+16` same region, `+14` same segment) and returns the top 2 closest historical campaigns with ROI, stockout events, and lessons learned.

7. **Explainable Risk Rules & Mitigations**
   - Generates structured risk cards tagged by owner (`Store Ops`, `Merchandising`, `Marketing`, `Data Quality`) with severity (`high`, `medium`, `low`) and concrete mitigations (e.g., cycle count before approval, lower discount, swap bundle companion, shift to digital-only channel).

8. **Inter-Regional Stock Rebalance Engine (`computeRebalanceSuggestions`, `applyInventoryTransfers`)**
   - Scans every SKU across all 6 regions to pair surplus hubs (`>34d DoS`, keeping ≥`24d` at donor) with `critical_low`/`low_watch` destinations.
   - Estimates zone-pair freight cost (`$2.60–$5.60/unit`), full-price margin protected, carrying cost saved, net transfer benefit, and ROI.
   - Executed transfers persist as an auditable overlay in `data/state.json` (`transfers[]`) so the heatmap, simulator, and recommendation risks update live and remain cleanly reversible.

9. **Portfolio Budget & Risk Knapsack Optimizer (`optimizePortfolioBudget`)**
   - Ranks eligible non-blocked offers by objective-aware profit-per-dollar efficiency under user constraints (`budget`, `maxRiskPct`, `objective`, `allowCaution`).
   - Prevents conflicting double-promotions on the same `(sku, regionId)` cell, records exact exclusion reasons for every skipped offer, and benchmarks total profit against a naive unaligned full-catalog push.

10. **Structured Telemetry & Decision Logging (`server/logger.mjs` → `data/logs/activity.jsonl`)**
    - Writes newline-delimited JSON entries (ring-buffered in memory up to `600` events) for every API call (with real `latencyMs` & HTTP status), pipeline run, simulation, stock transfer, budget optimization, workflow decision, HTTP `400` guardrail block, and Copilot query.

11. **Grounded Decision Assistant (`answerCopilot`)**
   - Lightweight deterministic NLP **keyword + entity extraction router** (detects SKU, region, segment, and prioritized intents: `imputed/data/anonym` → `blocked/stockout/risk` → `bundle/affinity` → `approval/pending` → `excess/overstock` → `hold/margin/VIP` → general best offers).
   - Grounds every answer directly in live computed recommendations, audit records, affinity rules, and `state.json` campaigns, returning clickable deep-link actions.

---

## 3. Technologies, Libraries & Things Used

### Runtime & Stack

| Layer | Technology / Package | Version (`package.json` / Env) | Role |
| --- | --- | --- | --- |
| **Data Pipeline** | Python (stdlib only: `csv`, `hashlib`, `json`, `math`, `random`, `collections`, `datetime`, `pathlib`) | Python `3.15.2` | Synthetic data generation, anonymization, imputation, RFM, affinity mining (zero `pip` dependencies). |
| **Backend Runtime** | Node.js (ESM `.mjs`) | Node `v22.19.0` | Runs API server, AI scoring/simulation engine, and JSON persistence. |
| **HTTP API** | `express` | `^5.1.0` | REST endpoints, CSV export, static SPA serving (`dist/`). |
| **Frontend Framework** | `react`, `react-dom` | `^19.1.0` | Interactive single-page application. |
| **Language** | `typescript` | `^5.8.3` | Strict static typing across UI (`tsc --noEmit`). |
| **Build Tool** | `vite`, `@vitejs/plugin-react` | `^6.3.5` / `^4.5.2` | Dev proxy (`/api` → `3001`), HMR, and production bundling. |
| **Styling** | `tailwindcss`, `@tailwindcss/vite` | `^4.1.7` | Design tokens, layout, responsive UI, tabular numerals. |
| **Charts** | `recharts` | `^2.15.3` | Scatter frontiers, composed stock-burn/area curves, P&L bar bridges, regional/history charts. |
| **Icons** | `lucide-react` | `^0.511.0` | Clean monochrome UI iconography. |
| **Persistence** | Local JSON & CSV files (`data/raw/`, `data/processed/`, `data/state.json`) | Built-in `node:fs` | Reproducible synthetic data + persistent approval workflow state. |

### REST API Surface (`server/index.mjs`)

| Method & Endpoint | Purpose |
| --- | --- |
| `GET /api/health` | Health check, dataset counts, data quality score |
| `GET /api/bootstrap` | Master metadata (regions, segments, products, promo types, channels, personas) |
| `GET /api/dashboard?objective=...` | Portfolio KPIs, tri-team scores, regional matrix, frontier points, alerts, pipeline counts |
| `GET /api/recommendations` | Filtered & sorted AI-scored recommendations with summary totals |
| `POST /api/recommendations/simulate` | Live What-If simulation returning `baseline`, `proposed`, and `optimal` |
| `GET /api/catalog-matrix` | SKU × Region DoS heatmap, quadrant scatter, mined affinity rules |
| `GET /api/segments`, `/api/regions`, `/api/history` | Segment RFM profiles, regional demand/traffic signals, 18 historical outcomes |
| `GET /api/data-pipeline` | Stage lineage, imputation log, anonymization samples, category map, raw previews |
| `POST /api/reprocess` | Re-runs `scripts/generate_and_preprocess.py` and reloads dataset in memory |
| `GET / POST / DELETE /api/campaigns` | List, create (draft or submit for review), and delete campaigns |
| `POST /api/campaigns/:id/review` | Cast `Marketing` / `Merchandising` / `Store Ops` decision (enforces high-risk override guardrail) |
| `PATCH /api/campaigns/:id/status` | Transition status (`In Review`, `Scheduled`, etc.; blocks `Scheduled` until all 3 approve) |
| `POST /api/campaigns/:id/comments` | Append review discussion comment + audit entry |
| `GET /api/campaigns/export` | Download current campaign portfolio as CSV |
| `POST /api/copilot` | Grounded natural-language Q&A over live data & approvals |
| `GET /api/rebalance/suggestions` | Rank surplus→deficit regional transfers by net benefit & ROI |
| `POST /api/rebalance/apply` | Execute & persist an inventory transfer overlay into `state.json` |
| `POST /api/rebalance/reset` | Revert applied inventory transfers back to preprocessed baseline |
| `POST /api/portfolio/optimize` | Knapsack-style campaign slate optimizer under budget & risk caps |
| `GET /api/logs` | Query structured activity/telemetry logs (`level`, `source`, `search`, `limit`) |
| `GET /api/logs/export` | Download structured activity logs as CSV |
| `POST /api/logs/clear` | Rotate & clear `data/logs/activity.jsonl` (records audit event) |
| `POST /api/reset-state` | Reset persisted `data/state.json` back to seed campaigns & baseline stock |

### Key Project Files

- [README.md](file:///c:/tcs-bomma/README.md) — Setup & quick start
- [scripts/generate_and_preprocess.py](file:///c:/tcs-bomma/scripts/generate_and_preprocess.py) — Synthetic data generator & preprocessing pipeline
- [scripts/dev.mjs](file:///c:/tcs-bomma/scripts/dev.mjs) — Combined dev runner (API + Vite)
- [server/aiEngine.mjs](file:///c:/tcs-bomma/server/aiEngine.mjs) — Scoring, simulation, optimization, risk rules & copilot engine
- [server/store.mjs](file:///c:/tcs-bomma/server/store.mjs) — Approval workflow state, personas & seed campaigns
- [server/index.mjs](file:///c:/tcs-bomma/server/index.mjs) — Express 5 server & REST API
- [src/App.tsx](file:///c:/tcs-bomma/src/App.tsx) — App shell, navigation, team lens switcher, queue modal
- [src/views/](file:///c:/tcs-bomma/src/views) — `OverviewView`, `RecommendationsView`, `SimulatorView`, `MerchMatrixView`, `AudienceRegionsView`, `ApprovalsView`, `DataHubView`
- [src/components/](file:///c:/tcs-bomma/src/components) — `ui.tsx`, `RecommendationDrawer.tsx`, `CopilotDrawer.tsx`

---

## 4. Roadmap: Upgrading Heuristics to Trained ML in Production

| Current Component | Production ML Upgrade | Typical Data / Library |
| --- | --- | --- |
| Segment price-elasticity constants | Causal uplift / heterogeneous treatment-effect model (e.g., T-Learner / Causal Forest) | Historical POS promos + `scikit-learn` / `econml` / `lightgbm` |
| Static daily demand velocity & weekend multipliers | Hierarchical probabilistic demand forecasting | Multi-year SKU×Store sales + weather/holidays (`prophet` / `statsforecast` / `lightgbm`) |
| Rule-based `stockoutProb` | Calibrated classification / quantile lead-time risk model | Warehouse stockouts + supplier delay logs (`xgboost` / `scikit-learn`) |
| Tiered inventory imputation | Temporal k-NN / iterative matrix completion + anomaly detection | Continuous ERP stock snapshots (`scikit-learn`) |
| Hard-coded 5 customer segments | Unsupervised behavioral clustering (K-Means / GMM on RFM + embeddings) | Transaction & clickstream warehouse |
| Grid search over 11 fixed promo presets | Constrained Mixed-Integer / Bayesian optimization | `scipy.optimize` / `ortools` / `optuna` |
| Intent-routed `answerCopilot` | Retrieval-Augmented Generation (RAG) with tool-calling over the live API | Internal LLM endpoint + structured function calling |



