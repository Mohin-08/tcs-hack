# AlignIQ — AI-Driven Alignment Planner

A full-stack decision-support application for **Meridian Retail Group** that aligns **customer preferences, inventory availability, product margins, basket affinity, historical campaign outcomes, and regional demand** across **Marketing, Merchandising, and Store Operations** .

## Key Capabilities

1. **Executive Alignment Hub (`Overview`)**
   - Portfolio KPIs (Projected Revenue, Incremental Profit, Blended Margin, Stockout Risk, Excess Units Cleared, Tri-Team Readiness)
   - Interactive **Profit vs. Operational Risk Frontier** scatter chart
   - Priority conflict & opportunity alerts plus **Hold-Price Advisories** for scarce high-demand hero items
   - Objective switcher (`Balanced`, `Margin Protection`, `Clear Excess`, `Loyalty Lift`, `Revenue Growth`), **AI Portfolio Budget Optimizer**, and printable **Executive Report** (`window.print()`)

2. **AI Recommendation Studio (`Recommendations`)**
   - Multi-facet filtering by region, customer segment, macro category, status (`Aligned`, `Caution`, `Blocked`), risk cap, objective, and search
   - Deep **Explainability Drawer** showing scoring factor breakdown, profit drivers, operational risks & mitigations, basket affinity, historical campaign comparables, and higher-alignment alternatives

3. **Interactive What-If Simulator (`Simulator`)**
   - Adjust SKU, bundle companion, region, segment, offer mechanism, discount depth, duration, channel, marketing spend, and safety-stock buffer in real time
   - Compares **Baseline (Hold Price)** vs. **Proposed Offer** vs. **AI-Optimal Config**
   - Plots **Day-by-Day Stock Burn vs. Safety Buffer** and **Commercial P&L Profit Bridge**

4. **Merch & Inventory Matrix (`Merch & Inventory`)**
   - **AI Inter-Regional Stock Rebalance Optimizer** (matches surplus hubs to deficit regions, computes freight cost & net margin protected, executes persistent transfers live, and allows revert)
   - Stockout vs. Overstock positioning quadrant across all 144 SKU × Region cells
   - Interactive Days-of-Supply heatmap (flagging imputed inventory records)
   - Mined market-basket affinity rules for margin-preserving bundles

5. **Audience & Regions (`Audience & Regions`)**
   - Anonymized RFM customer segments, elasticity, discount sensitivity, and LTV
   - Regional demand indicators, weather signals, web traffic, staffing capacity, and DC fill rates
   - Searchable archive of 18 historical campaigns with ROI and lessons learned

6. **Campaign Approvals & Calendar (`Approvals & Calendar`)**
   - Cross-functional sign-off workflow requiring **Marketing**, **Merchandising**, and **Store Ops** alignment
   - High-risk governance guardrail requiring override acknowledgement and written rationale
   - Discussion thread, immutable audit trail, seasonal Gantt timeline, and CSV export

7. **Data & Preprocessing Pipeline Hub (`Data Pipeline Hub`)**
   - Full auditability over 8 raw CSV/JSONL sources generated in `data/raw/`
   - PII anonymization proof (salted SHA-256 tokenization + masked contact fields)
   - Category taxonomy grouping (16 raw sub-categories → 4 planning categories)
   - Missing/invalid/negative inventory imputation audit table with confidence scores and downstream cycle-count flags
   - One-click pipeline re-execution (`scripts/generate_and_preprocess.py`)

8. **Activity & Telemetry Logs (`Activity Logs`)**
   - Structured newline-delimited JSON audit stream (`data/logs/activity.jsonl`) capturing HTTP latency, pipeline runs, simulations, stock rebalances, budget optimizations, approval decisions, guardrail HTTP `400` blocks, and Copilot queries
   - Live 4-second polling toggle, level/source/search filters, expandable JSON payload inspector, CSV export, and log rotation

9. **Ask Alignment Planner (AI Decision Assistant)**
   - Grounded Q&A drawer over live inventory, constraints, affinities, imputed flags, and pending approvals

## Documentation

- [PROJECT_UNDERSTANDING.md](PROJECT_UNDERSTANDING.md) — Complete master guide with one end-to-end Super Workflow & tech stack
- [ARCHITECTURE_AND_ML.md](ARCHITECTURE_AND_ML.md) — AI/ML implementation details, REST API table & production ML roadmap
- [HACKATHON_PRESENTATION.md](HACKATHON_PRESENTATION.md) — 12-slide deck blueprint, 90s demo script & judge Q&A sheet

## Quick Start

```bash
# 1. Generate & preprocess synthetic retail datasets (Python stdlib only)
npm run pipeline

# 2. Install dependencies
npm install

# 3. Start API server (3001) + Vite dev client (5173)
npm run dev
```

For production build & single-port serving:

```bash
npm run build
npm start
```

Open `http://localhost:3001` (production) or `http://localhost:5173` (development).
