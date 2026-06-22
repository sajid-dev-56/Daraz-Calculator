# Daraz Seller Business Calculator

A production-grade web app for Daraz Pakistan sellers to compute the **real net profit** of every product/order after all platform deductions — commission, payment fees, fixed marketplace fees, shipping, GST, and withholding tax — plus margin %, ROI %, break-even units, and a period-level investment tracker.

Currency: **PKR**. All math uses **integer paisa** internally (1 PKR = 100 paisa), so there is zero floating-point drift.

---

## Quick start

```bash
npm install
npm run dev        # start the Vite dev server (http://localhost:5173)
npm run test       # run the unit test suite (Vitest)
npm run build      # type-check + production build to dist/
npm run preview    # preview the production build locally
```

Requirements: Node 18+ (uses native `crypto.randomUUID`).

---

## What it computes

For every product (and rolled up across all products):

| Field            | Definition                                                          |
| ---------------- | ------------------------------------------------------------------- |
| **Gross**        | `sellingPrice × quantity`                                           |
| **Total cost**   | `costPrice × quantity`                                              |
| **Commission**   | `commissionPct%` of gross (ex-shipping), rounded per line to paisa  |
| **Payment fee**  | `paymentFeePct%` of gross                                           |
| **Marketplace**  | flat per-order fee (0 if none)                                      |
| **Shipping borne** | full shipping cost when seller pays **or** listing is free-shipping |
| **Packaging**    | `packagingCost × quantity`                                          |
| **GST**          | `gstPct%` of gross                                                  |
| **Net profit**   | `gross − totalCost − allFees` (the business P&L view)               |
| **Margin %**     | `netProfit / gross × 100` (divide-by-zero safe)                     |
| **ROI %**        | `netProfit / totalInvestment × 100`, investment = cost + packaging  |
| **Break-even**   | `ceil(totalInvestment / perUnitProfit)` (0 on a loss)               |
| **Payout**       | `gross − commission − paymentFee − marketplaceFee`                  |
| **WHT**          | `whtPct%` of payout                                                  |
| **Net payout**   | `payout − wht − shippingBorne` (the cash-flow view)                 |

### Two profit views, deliberately separate

- **Net profit** is your business P&L (margin, ROI).
- **Net payout** is what hits your bank account. **Withholding tax reduces cash but is creditable against income tax**, so it is *not* subtracted from business profit. The app shows both numbers so you never conflate them.

---

## Features

- **Editable everything** — commission %, payment %, fixed fee, GST %, WHT %, shipping cost, packaging, who pays shipping, free-shipping toggle. Defaults are pre-filled but nothing is hardcoded into the math.
- **Bulk import** — paste TSV (from Sheets/Excel) or CSV. Columns: `name, sellingPrice, costPrice, quantity, packagingCost`. Malformed rows are skipped with a count.
- **Live breakdown card** — gross → minus each deduction → net profit, with margin/ROI/break-even stats and the cash-payout waterfall.
- **Investment tracker** — add periods (e.g. "June 2026") with capital invested and returns; see per-period P&L, ROI%, break-even, and a portfolio roll-up.
- **Persistence** — config, products, and periods save to `localStorage`. No server, works offline, no data leaves the browser.
- **Validation** — non-negative guards on every input, divide-by-zero safe on all ratios, paisa integers validated on rehydration.

---

## Project structure

```
daraz-seller-calculator/
├─ index.html
├─ package.json
├─ vite.config.ts           # Vite + Vitest config
├─ tsconfig.json
├─ tailwind.config.js
├─ postcss.config.js
├─ README.md
└─ src/
   ├─ main.tsx              # React entry
   ├─ App.tsx               # Shell: state, persistence, tab layout
   ├─ index.css             # Tailwind base
   ├─ vite-env.d.ts
   ├─ lib/                  # pure, framework-agnostic core
   │  ├─ money.ts           # Paisa type, parsePaisa, formatPKR, safeDiv, percentOf
   │  ├─ money.test.ts
   │  ├─ types.ts           # FeeConfig, TaxConfig, ShippingConfig, ProductInput/Result, ...
   │  ├─ defaults.ts        # editable Daraz PK defaults + storage keys
   │  ├─ calculate.ts       # calculateProduct, summarize, calculateInvestment
   │  ├─ calculate.test.ts  # the math proof: fees, tax, ROI, rounding, /0 safety
   │  └─ storage.ts         # typed localStorage load/save
   ├─ hooks/
   │  └─ useLocalStorage.ts # state synced to localStorage, cross-tab sync
   └─ components/
      ├─ SettingsPanel.tsx
      ├─ ProductForm.tsx
      ├─ BulkImport.tsx
      ├─ ResultsTable.tsx
      ├─ BreakdownCard.tsx
      ├─ InvestmentTracker.tsx
      └─ ui/
         ├─ Tabs.tsx
         ├─ Card.tsx
         ├─ MoneyInput.tsx
         └─ PercentInput.tsx
```

---

## Why paisa integers (not JS numbers in rupees)?

Floating-point can't represent decimals like `0.1 + 0.2` exactly, and `2.005 * 100 === 200.4999...`. Storing money as integer paisa makes every operation exact and trivially testable. Rounding happens only at well-defined posting points (each fee line, via `percentOf` / `roundPaisa`) and at display — never mid-calculation. See `src/lib/money.ts`.

The unit tests in `src/lib/calculate.test.ts` prove the math with hand-computed known values, including: per-line paisa rounding on commission, WHT affecting payout but not profit, divide-by-zero safety at zero revenue / zero capital / zero quantity, blended margin and ROI aggregation, and break-even ceil behavior.

---

## Run the tests

```bash
npm run test
```

Expected: all suites in `money.test.ts` and `calculate.test.ts` pass. The suite is the authoritative proof that the calculation engine is correct.

---

## Notes & assumptions

- **Default rates are illustrative**, in the right order of magnitude for a typical Daraz Pakistan seller. Adjust them in the **Settings** tab to match your actual category commission, current platform fee schedule, and tax status. They are never hardcoded into the calculation engine.
- **Break-even definition**: units to recoup the capital invested in the order = `ceil(totalInvestment / perUnitNetProfit)`. Reported as 0 on a loss-making product.
- **No backend / no telemetry**. Everything runs client-side and persists only in your browser.
