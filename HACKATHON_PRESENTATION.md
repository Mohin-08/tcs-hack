# AlignIQ — Hackathon Presentation Kit (Finalist Level)

**Project:** AlignIQ — AI-Driven Alignment Planner  
**Target Format:** 5–7 minute pitch + 90-second live demo + 2–3 minute judge Q&A  
**Palette for Slides (matches the live app):** Deep Slate `#0F172A` · Primary Teal `#0F766E` · Canvas `#F6F7F9` · Aligned Emerald `#059669` · Caution Amber `#D97706` · Blocked Rose `#DC2626`  
**Typography:** Inter / Plus Jakarta Sans (clean headings) + JetBrains Mono (tabular KPIs & SKUs)

---

## 0. 30-Second Elevator Pitch 

> "Retailers lose millions every season not because they lack promotions — but because they promote **blind**. Marketing runs 30% off to hit traffic targets, Merchandising fights margin erosion, and Store Ops gets hit with Day-4 stockouts on peak items while winter coats pile up in warm states.  
> **AlignIQ** is an explainable AI-Driven Alignment Planner that connects customer behavior, inventory reality, margin floors, basket affinity, and regional demand in one workspace — telling teams **which offer to run, why it works, what could break, and blocking unsafe launches until Marketing, Merchandising, and Store Ops all sign off.**"

---

## 1. Slide-by-Slide Deck Blueprint (12 Slides)

### Slide 1 — Title Slide (`0:00 – 0:20`)
- **Slide Title:** AlignIQ
- **Subtitle:** AI-Driven Alignment Planner — *Personalized, Operationally Feasible & Margin-Safe Retail Promotions*
- **On-Slide Elements:**
  - Tagline: *"Stop discounting blind. Align every offer across Customer, Stock, Margin & Teams."*
  - Subtle hero visual: screenshot of the live **Alignment Hub** (`http://127.0.0.1:3001`)
  - Team name / Event / Date footer
- **Speaker Script:**
  > "Good morning judges. Today we're presenting **AlignIQ** — an AI-Driven Alignment Planner built to solve one of retail's most expensive blind spots: disconnected promotion planning."

---

### Slide 2 — The Problem: Siloed Promotions Burn Profit (`0:20 – 0:55`)
- **Slide Title:** Retailers Don't Have a Promo Problem. They Have an Alignment Problem.
- **On-Slide Bullets (3 stark columns):**
  - **Marketing** chases clicks & lift → *"Run 30% off our best-selling parka!"*
  - **Merchandising** guards margin → *"Where did our gross profit go?"*
  - **Store Operations** fights fires → *"We stocked out on Day 4 — and we still have 60 days of fleece in warm states."*
- **Visual:** 3 disconnected spreadsheet icons colliding into a red warning strip: **Stockouts · Margin Erosion · Excess Carryover · Wasted Spend**
- **Speaker Script:**
  > "In most retail organizations, Marketing, Merchandising, and Store Ops each live in separate reports. Static dashboards don't capture regional weather, shifting customer elasticity, or live warehouse gaps. The result? Deep discounts on high-demand low-stock items that stock out in days, margin wipeouts on products customers would gladly buy at full price, and untouched excess inventory sitting in the wrong regions."

---

### Slide 3 — Our Solution: One Shared Decision Engine (`0:55 – 1:25`)
- **Slide Title:** Meet AlignIQ: Every Promotion Scored Across 5 Real-World Signals
- **On-Slide Pillars:**
  1. **Personalized** — RFM customer segments, price elasticity & digital cart-abandonment intent
  2. **Operationally Feasible** — Day-by-day stock burn, lead times, DC fill rates & store staffing
  3. **Commercially Effective** — Margin floors, cannibalization, carrying-cost savings & basket affinity
  4. **Explainable** — Every offer shows *Why Recommended*, *What Could Go Wrong*, and *Better Alternatives*
  5. **Governed** — Mandatory tri-team sign-off with high-risk override guardrails
- **Bottom Banner:** *"From static reporting → explainable, constraint-aware decision support."*
- **Speaker Script:**
  > "AlignIQ connects all five signals before a single campaign dollar is spent. Instead of spitting out a black-box number, it acts as a transparent decision-support studio — recommending offers that fit customers, respect stock and margin constraints, explain every risk plainly, and enforce alignment across all three teams before launch."

---

### Slide 4 — End-to-End "Super Workflow" (`1:25 – 1:55`)
- **Slide Title:** From Raw Messy Feeds to Governed Campaign Launch
- **On-Slide Diagram (6 horizontal chevron stages — render from `PROJECT_UNDERSTANDING.md` Mermaid diagram):**
  1. **8 Raw Sources** (CSV/JSONL: customers w/ PII, products, corrupt stock, txns, logs, traffic, demand, history)
  2. **Python Preprocessing** (SHA-256 anonymize → 16→4 categories → impute 14 bad stock rows → RFM & Lift mining)
  3. **Unified Store** (`retail_dataset.json` + audit report, `96.3/100` data quality)
  4. **AI Decision Engine** (elasticity + stock-burn sim + P&L bridge + multi-objective scorer + grid-search optimizer)
  5. **8-View React Studio** (Hub + Budget Optimizer + Print Report, Recommendations, Simulator, Rebalance + Merch Heatmap, Audience, Approvals, Data Hub, Activity Logs + Copilot)
  6. **Tri-Team Governance** (Marketing + Merch + Store Ops sign-offs → Override guardrail → Schedule & CSV export)
- **Speaker Script:**
  > "Here's the complete workflow running live right now. We don't pretend retail data is clean: raw feeds enter with PII and corrupted inventory rows. Our Python pipeline anonymizes customers, normalizes categories, imputes missing stock with an audit trail, and mines real basket affinities. That feeds our real-time scoring and simulation engine, which powers seven connected planning views and a strict three-team approval workflow."

---

### Slide 5 — Responsible Data & Preprocessing (`1:55 – 2:25`)
- **Slide Title:** Dirty Data & PII Handled Honestly — Never Silently
- **On-Slide Stats (4 crisp cards):**
  - **`200` Profiles Anonymized** — Raw names & card digits dropped; salted SHA-256 `CUST-*` tokens; masked email/phone
  - **`16 → 4` Macro Categories** — Unified merchandising taxonomy across 24 SKUs & 3 price tiers
  - **`14 / 144` Stock Rows Imputed** — Blanks, `"N/A"`, `"UNKNOWN"`, `"ERR"`, and negative counts repaired via velocity×DoS (`0.82` conf) or store-scaled SKU median (`0.71` conf)
  - **`96.3 / 100` Data Quality Score** — *Downstream risk propagated directly into approvals!*
- **Visual:** Side-by-side screenshot of the **Data Pipeline Hub** (`PII Anonymization Proof` + `Imputation Audit Log`)
- **Speaker Script:**
  > "Most prototypes assume clean spreadsheets. We deliberately injected 14 broken stock records and raw customer PII. Our pipeline strips identifiers with salted SHA-256 hashing, imputes missing inventory using transparent two-tier rules, and — crucially — **doesn't hide the uncertainty**. Every offer touching an imputed cell carries a Store Ops cycle-count warning and a confidence penalty straight through to the approval screen."

---

### Slide 6 — How the AI / Analytics Engine Works (`2:25 – 3:05`)
- **Slide Title:** Transparent, Explainable Intelligence — Zero Black Box
- **On-Slide 2×2 Grid:**
  - **Pattern Mining & Intent:** Market-basket rules across `1,150` baskets (`18` rules, Lift ≥ `1.35×`); RFM cohort profiles across `2,309` txn lines; digital intent score from `1,650` web/app events.
  - **Demand & Stock Simulation:** Concave price-elasticity lift + weekend surges + flash front-loading + in-transit arrivals → exact `stockoutDay` & safety-buffer breach.
  - **P&L Profit Bridge:** Baseline capped at fulfillable stock + Volume Lift − Discount Erosion − Cannibalization + Carrying-Cost Saved / Margin Preserved − Marketing Spend.
  - **Optimization & Retrieval:** Weighted 5-factor score tailored by objective (`Balanced`, `Margin`, `Clearance`, `Loyalty`, `Growth`) + 11-strategy grid-search optimizer + top-2 historical campaign retrieval.
- **Speaker Script:**
  > "To be 100% transparent with you technically: this prototype uses **explainable quantitative modeling and data mining** — not an opaque neural network or external LLM call. Every decision is mathematically reproducible offline. We combine real co-purchase lift mining, concave price elasticity, a discrete day-by-day inventory burn simulator, a realistic P&L bridge, multi-objective weighting, and a grid-search optimizer that actively searches for safer, higher-profit alternatives."

---

### Slide 7 — Proof It Works: The Portfolio Impact (`3:05 – 3:35`)
- **Slide Title:** Quantified Results Across 28 Evaluated Campaign Scenarios
- **On-Slide Big KPI Hero Row:**
  - **`\$808.1K`** Projected Revenue (`13` Aligned offers)
  - **`+\$78.3K`** Incremental Gross Profit (`57.6%` avg GM)
  - **`\$107.4K`** Losses Avoided (from `6` Blocked anti-patterns)
  - **`1,339 u`** Excess Stock Cleared (`\$41.8K` carry cost saved)
  - **`7%`** Avg Stockout Risk (`80/100` Tri-Team Readiness)
- **Hero Callout Box (The "Aha!" Contrast):**
  - *Bad Siloed Promo:* `SKU-101` Alpine Down Parka — Flash `30%` Off (Mountain West) → **Blocked · Day-5 Stockout · `99%` Risk · `-\$31,802`**
  - *AlignIQ Optimal Offer:* `SKU-101` Alpine Down Parka — **Hold Price (`0%`)** → **Aligned · `+\$7,014` Profit Preserved**
  - **Net Swing: `+\$38,816` saved on ONE SKU in ONE region!**
- **Speaker Script:**
  > "Look at what happens on a single SKU in Mountain West. Running a classic 30% flash sale on the high-demand Alpine Down Parka triggers a Day-5 stockout, 99% risk, and a \$31,800 net loss. AlignIQ blocks it and proves the optimal move is **Hold Price at 0%** — protecting \$7,000 in profit, a **\$38,800 swing on one decision**. Across 28 scenarios, we unlock \$78K in aligned profit while blocking \$107K in preventable losses."

---

### Slide 8 — Live Product Demo (`3:35 – 5:05`) *(90 Seconds — Exact Click Script Below!)*
- **Slide Title:** Live Walkthrough: From Conflict Detection to Cross-Team Sign-Off
- **On-Slide Cue:** *"Live Demo — Meridian Retail Group (`http://127.0.0.1:3001`)"*
- **Run the 90-second script in Section 2 right here.**

---

### Slide 9 — Built-In Governance & Collaboration (`5:05 – 5:30`)
- **Slide Title:** Turning Insights Into Accountable Execution
- **On-Slide Visual:** Screenshot of **Approvals & Calendar** showing Tri-Team Sign-Off Matrix + Override Guardrail
- **On-Slide Bullets:**
  - **4 Role Lenses:** Switch seamlessly between Executive, Marketing, Merchandising, and Store Ops
  - **Mandatory Tri-Team Gate:** Cannot transition to `Scheduled` until **all 3 teams** approve
  - **High-Risk Override Guardrail:** API enforces HTTP `400` if approving a `blocked` or ≥35% risk offer without acknowledgement + written rationale
  - **Full Auditability:** Timestamped team discussion, immutable audit trail, Gantt schedule, and 1-click **CSV Export**
- **Speaker Script:**
  > "A recommendation engine fails if teams ignore it. So we baked governance right into the workflow and API. Every campaign requires independent sign-offs from Marketing, Merchandising, and Store Ops. Even if someone tries to force-approve a high-risk promo, the backend rejects it until they acknowledge the risk and document a rationale in the immutable audit trail."

---

### Slide 10 — Technology Stack & Engineering Craft (`5:30 – 5:55`)
- **Slide Title:** Lean, Local-First, Production-Ready Architecture
- **On-Slide Stack Grid:**
  - **Data & Mining:** Python `3.15` (stdlib only — zero external dependencies, deterministic seed)
  - **API & Engine:** Node.js `22` ESM + Express `5` (`15+` verified REST routes + CSV export)
  - **Frontend:** React `19` + TypeScript (`strict: true`) + Vite `6` + Tailwind CSS `4`
  - **Visualization:** Recharts `2.15` (risk frontiers, stock-burn curves, P&L bridges, quadrants) + Lucide Icons
  - **Reliability:** Zero-API-key local execution, strict TypeScript build, automated API/guardrail/NaN verification
- **Speaker Script:**
  > "We engineered AlignIQ to be lean, fast, and reliable — zero flaky API dependencies during a live pitch, strict TypeScript typing across seven views, pure Python preprocessing, and Express 5 APIs backing persistent state and CSV exports. Every single endpoint is verified free of NaN/Infinity errors."

---

### Slide 11 — Path to Enterprise Production & Real ML (`5:55 – 6:25`)
- **Slide Title:** Built Today. Architected to Scale With Trained ML Tomorrow.
- **On-Slide Upgrade Table (Compact 4 rows):**
  - **Elasticity Constants** → Causal Uplift Models (`LightGBM` / `EconML` Causal Forest on live POS)
  - **Rule-Based Stock Burn** → Probabilistic Demand Forecasting (`StatsForecast` / `Prophet` + live weather/ERP)
  - **Preset Grid Search** → Constrained Mixed-Integer / Bayesian Optimization (`OR-Tools` / `Optuna`)
  - **Intent-Routed Copilot** → Enterprise RAG + Tool-Calling LLM over warehouse & API
- **Plus Enterprise Readiness:** Replace `state.json` with PostgreSQL/Supabase + SSO RBAC + ERP/WMS/CRM connectors (SAP, Snowflake, Salesforce)
- **Speaker Script:**
  > "Because every component behind our API is cleanly decoupled, upgrading from calibrated heuristics to trained ML requires **zero UI rewrites**. Point the demand module at historical POS data for Causal Uplift, swap stock burn to probabilistic forecasting, plug in OR-Tools optimization, and wire the approval state to Postgres with enterprise SSO."

---

### Slide 12 — Closing / Call to Action (`6:25 – 6:45`)
- **Slide Title:** Align Customers. Protect Stock. Defend Margin. Move as One Team.
- **On-Slide Summary Strip:**
  - **Live App:** `http://127.0.0.1:3001`
  - **3 Core Wins:** **Explainable AI** · **Responsible Data** · **Cross-Team Governance**
  - **Contact / Repo:** Team Name · `PROJECT_UNDERSTANDING.md` · `ARCHITECTURE_AND_ML.md`
- **Speaker Script:**
  > "AlignIQ proves retailers don't have to choose between higher sales, healthy margins, and happy stores. By connecting customer insight, operational reality, and accountable approvals in one explainable workspace, teams stop reacting to stockouts and start launching aligned promotions with confidence. Thank you — we're happy to take your questions!"

---

## 2. Exact 90-Second Live Demo Script (Zero Flubs!)

Open **`http://127.0.0.1:3001`** at full desktop width before stepping on stage.

| Time | Action on Screen | What You Say |
| :---: | :--- | :--- |
| **0:00–0:15** | Start on **Alignment Hub**. Toggle Priority from `Balanced` → `Clear Excess` → back to `Balanced`. | *"One shared view replaces three siloed spreadsheets: \$808K revenue, +\$78K profit, 7% risk, and \$107K in blocked losses avoided — and priorities dynamically re-weight all scores."* |
| **0:15–0:30** | Click a **red Blocked bubble** on the Profit vs. Risk Frontier to open the **Explainability Drawer**. | *"Every dot is explainable. Here's why this offer is blocked: exact risk severity, responsible team, margin floor breach, and matching past campaign lessons."* |
| **0:30–0:55** | Click **Tune in What-If Simulator** (or pick `SKU-101` Alpine Down Parka, `Mountain West`, `Flash Clearance`, `30%`). Show Day-5 stockout red line + `-\$31.8K` profit. Then click **Apply AI-Optimal Settings**. | *"Watch the Day-by-Day Stock Burn crash into a Day-5 stockout and lose \$31.8K. One click applies the AI-Optimal offer — Hold Price at 0% — instantly flipping it to +\$7K preserved."* |
| **0:55–1:10** | Click **Merch & Inventory**. Execute the top **Stock Rebalance Transfer** (`SKU-101`, `SE-COAST → NE-METRO`, `420u`, `+\$42.5K` net benefit — DoS `6.4d → 11.9d`), point to amber-dotted **imputed** cells, and click a **Bundle** card (`Lift >= 1.35×`). | *"Instead of just warning about stockouts, AlignIQ moves surplus stock from warm/slow hubs to peak regions with freight cost and ROI math — updating the heatmap live and logging the audit trail."* |
| **1:10–1:22** | Click **Approvals & Calendar** → select `CMP-2043` (*Warm-Coast Fleece Clearance*), click **Timeline**, then flash **Activity Logs** (`Live 4s` JSONL stream showing the exact transfer & API latencies!). | *"Nothing launches without all three teams signing off. High-risk overrides require written rationale, and **Activity Logs** tracks every API call, guardrail block, and transfer with expandable JSON and CSV export."* |
| **1:22–1:30** | Jump back to **Alignment Hub** → click **Optimize Budget** (`\$28K` cap → `10` offers, `+\$100.9K` profit, **`+\$45.1K` better than naive `\$87.3K` push!**) or **Ask Planner** → *"Show imputed inventory risks"*. | *"Give leadership one \$28K budget cap and our optimizer earns \$45K more profit than spending \$87K blindly — cutting ad spend by 68%. Plus **Executive Report** prints a board-ready brief in one click."* |

---

## 3. Tough Judge Q&A Cheat Sheet (Honest, Confident, Technical)

**Q1: Is this real Machine Learning, or rule-based?**
> *"We want to be 100% transparent: this hackathon build uses **deterministic, explainable quantitative modeling and data mining** — specifically association rule mining (Support/Confidence/Lift), RFM behavioral segmentation, concave price-elasticity curves, discrete stock-burn simulation, multi-objective scoring, and grid-search optimization — rather than trained black-box neural weights. Why? For a cold-start retail demo with synthetic data, explainable models prevent hallucinated numbers and make every constraint auditable. And our backend API contracts are cleanly designed to swap in trained Causal Uplift (`LightGBM`/`EconML`) and probabilistic forecasting models with zero UI changes."*

**Q2: Why recommend "No Promo / Hold Price"? Isn't that boring?**
> *"Actually, that's the single biggest profit lever in retail. When a hero item like the Alpine Down Parka has only ~7 days of supply in peak cold weather, discounting it subsidizes customers who were already buying full price — losing \$31.8K and causing angry stockouts. Knowing **when NOT to discount** is what separates commercial intelligence from a promo calendar."*

**Q3: How do you handle missing or corrupted data in the real world?**
> *"We never silently fill nulls with zero or average blindly. In our pipeline, 14 corrupted inventory cells (`""`, `"N/A"`, `"UNKNOWN"`, negative counts) are repaired using velocity × seasonal DoS (`0.82` confidence) or store-scaled SKU medians (`0.71` confidence), recorded in `preprocessing_audit.json`, visually marked with amber dots on the heatmap, penalized in readiness scores, and flagged for a physical Store Ops cycle count before launch."*

**Q4: How do you protect customer privacy (PII)?**
> *"Direct identifiers (`full_name`, `loyalty_card_last4`) are dropped during preprocessing. Raw customer IDs are replaced with salted SHA-256 `CUST-*` pseudonymous tokens, and emails/phones are masked. The AI engine and UI never see raw PII — you can verify the exact Before→After proof in the Data Pipeline Hub."*

**Q5: Why not just connect ChatGPT / an external LLM for Ask Planner?**
> *"An ungrounded LLM can hallucinate SKUs, stock counts, or profit numbers — dangerous for merchandising decisions. Our Copilot routes intents deterministically to the live scoring engine and audit store so every cited metric matches the UI to the dollar and works offline. In production, we'd add an enterprise LLM layer using **RAG + tool calling** strictly constrained to those same verified APIs."*

**Q6: How does the approval workflow actually prevent bad promotions?**
> *"Two ways: (1) At the API level (`PATCH /api/campaigns/:id/status`), a campaign **cannot** move to `Scheduled` unless all three teams approve. (2) At the review endpoint (`POST /api/campaigns/:id/review`), approving any `blocked` or ≥35%-stockout-risk offer without checking the override confirmation and entering a written rationale returns HTTP `400`. Every override is permanently written to the audit trail."*

**Q7: How does cannibalization factor into profit?**
> *"Our P&L bridge explicitly subtracts pull-forward/cannibalization cost — scaled higher for deep discounts on scarce peak items — and also deducts discount erosion across baseline buyers who would have converted anyway, plus marketing spend. On overstock SKUs, it credits carrying/markdown cost avoided so clearance economics reflect real retail cash flow."*

**Q8: Can this scale to 50,000 SKUs and 1,000 stores?**
> *"Yes with clear architecture swaps: move the Python batch preprocessing into Spark/dbt on Snowflake or BigQuery, persist workflow state in PostgreSQL with SSO/RBAC instead of `state.json`, pre-score candidate offers asynchronously via worker queues, and replace preset grid search with batch MILP/Bayesian optimization (`OR-Tools`/`Optuna`)."*

**Q9: How did you validate your numbers and code?**
> *"We built automated verification across all 15 GET endpoints, built JS/CSS assets, CSV export, copilot intent routing, and the high-risk approval guardrail (`400` without override, `200` with rationale), confirming zero `NaN`/`Infinity` values and strict TypeScript compilation (`tsc --noEmit`). Note: automated visual Chrome testing wasn't run because Chrome remote debugging wasn't enabled in our dev environment — we verified the app directly in-browser."*

**Q10: What happens if two teams disagree on a campaign?**
> *"Any team can click **Request Changes** with a rationale — for example, Merchandising flagging a margin-floor breach or Store Ops requesting a stock transfer. The campaign automatically transitions to `Changes Requested`, notifies the queue, links straight back to the **What-If Simulator** to adjust discount/duration/channel, and preserves the entire debate in the immutable audit trail."*

---

## 4. Quick Numbers Reference Card (Keep Beside Your Laptop)

| Metric | Exact Verified Value |
| --- | --- |
| Retailer / Horizon | Meridian Retail Group · 88 stores · 6 regions · ~128K members · Q4 2026 / Q1 2027 |
| Dataset Volume | 24 SKUs (16→4 categories) · 144 stock cells (`14` imputed) · 200 anonymized customers · 2,309 txn lines (`1,150` baskets) · 1,650 interaction logs · 18 past campaigns |
| Data Quality Score | `96.3 / 100` · `18` affinity rules (Lift ≥ `1.35×`) |
| Portfolio (Balanced) | `28` evaluated → `13` Aligned · `9` Caution · `6` Blocked |
| Projected Revenue / Profit | `\$808,054` revenue · `+\$78,271` incremental profit · `57.6%` avg GM |
| Risk & Clearance | `7%` avg stockout risk · `1,339` excess units cleared (`\$41,797` saved) · `\$107,409` blocked losses avoided |
| Tri-Team Readiness | `80 / 100` overall (`Marketing 74` · `Merchandising 83` · `Store Ops 84`) |
| Flagship Demo Contrast | `SKU-101` Parka Flash 30% (Mtn West): **Blocked · Day 5 · `99%` risk · `-\$31,802`** vs. **Hold Price (`0%`): `+\$7,014`** (`+\$38,816` swing) |

---

## 5. Pre-Pitch Checklist (5 Minutes Before Stage)

- [ ] Server running via `node server/index.mjs` (or `npm start`) at `http://127.0.0.1:3001`
- [ ] Optional: reset demo approvals cleanly via `POST /api/reset-state` if you clicked through approvals in rehearsal
- [ ] Browser zoom at `100%` (1440×900 or 1920×1080 looks sharpest), bookmarks/notifications hidden
- [ ] Slides pre-loaded with 3 screenshots from the live app (**Alignment Hub**, **Simulator Stock Burn**, **Data Hub / Approvals**) in case venue Wi-Fi or display flickers
- [ ] Know the 30-second pitch cold — and keep Q1 ("explainable quantitative modeling today, trained ML roadmap tomorrow") ready with confidence!
