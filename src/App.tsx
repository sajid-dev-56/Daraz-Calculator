/**
 * App — top-level shell for the Daraz Seller Business Calculator.
 *
 * Owns three persisted state slices (config, products, investments), derives
 * per-product results + bulk summary with useMemo, and renders the three
 * tabs. All persistence is via localStorage; no backend.
 */

import { useMemo } from "react";
import { useLocalStorage } from "./hooks/useLocalStorage";
import {
  DEFAULT_CONFIG,
  SAMPLE_PRODUCTS,
  STORAGE_KEYS,
} from "./lib/defaults";
import { calculateProduct, summarize } from "./lib/calculate";
import { asPaisa } from "./lib/storage";
import { formatPKR } from "./lib/money";
import type {
  CalcConfig,
  ProductInput,
  InvestmentPeriod,
  ShippingPayer,
} from "./lib/types";
import { Tabs } from "./components/ui/Tabs";
import { SettingsPanel } from "./components/SettingsPanel";
import { ProductForm } from "./components/ProductForm";
import { BulkImport } from "./components/BulkImport";
import { ResultsTable } from "./components/ResultsTable";
import { BreakdownCard } from "./components/BreakdownCard";
import { InvestmentTracker } from "./components/InvestmentTracker";

/**
 * Validate rehydrated config from localStorage: coerce percentages to safe
 * numbers and money fields to integer paisa. Defaults cover missing keys.
 */
function validateConfig(raw: unknown): CalcConfig {
  const base = DEFAULT_CONFIG;
  if (typeof raw !== "object" || raw === null) return base;
  const r = raw as Record<string, unknown>;
  const fees = (r.fees ?? {}) as Record<string, unknown>;
  const tax = (r.tax ?? {}) as Record<string, unknown>;
  const shipping = (r.shipping ?? {}) as Record<string, unknown>;

  const numOr = (v: unknown, fallback: number): number =>
    typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : fallback;
  const payer: ShippingPayer =
    shipping.payer === "seller" || shipping.payer === "buyer"
      ? shipping.payer
      : base.shipping.payer;

  return {
    fees: {
      commissionPct: numOr(fees.commissionPct, base.fees.commissionPct),
      paymentFeePct: numOr(fees.paymentFeePct, base.fees.paymentFeePct),
      marketplaceFixedFee: asPaisa(fees.marketplaceFixedFee),
    },
    tax: {
      gstPct: numOr(tax.gstPct, base.tax.gstPct),
      whtPct: numOr(tax.whtPct, base.tax.whtPct),
    },
    shipping: {
      shippingCost: asPaisa(shipping.shippingCost),
      payer,
      freeShipping: Boolean(shipping.freeShipping),
    },
  };
}

/** Validate a single product rehydrated from storage. */
function validateProduct(raw: unknown): ProductInput | null {
  if (typeof raw !== "object" || raw === null) return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.id !== "string" || typeof r.name !== "string") return null;
  const qty = Math.max(1, Math.floor(Number(r.quantity) || 1));
  return {
    id: r.id,
    name: r.name,
    sellingPrice: asPaisa(r.sellingPrice),
    costPrice: asPaisa(r.costPrice),
    quantity: qty,
    packagingCost: asPaisa(r.packagingCost),
  };
}

function validateProducts(raw: unknown): ProductInput[] {
  if (!Array.isArray(raw)) return SAMPLE_PRODUCTS;
  const cleaned = raw
    .map(validateProduct)
    .filter((p): p is ProductInput => p !== null);
  return cleaned.length > 0 ? cleaned : SAMPLE_PRODUCTS;
}

/** Validate an investment period rehydrated from storage. */
function validatePeriod(raw: unknown): InvestmentPeriod | null {
  if (typeof raw !== "object" || raw === null) return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.id !== "string" || typeof r.label !== "string") return null;
  return {
    id: r.id,
    label: r.label,
    capitalInvested: asPaisa(r.capitalInvested),
    returns: asPaisa(r.returns),
    createdAt: typeof r.createdAt === "number" ? r.createdAt : Date.now(),
  };
}

function validatePeriods(raw: unknown): InvestmentPeriod[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map(validatePeriod)
    .filter((p): p is InvestmentPeriod => p !== null);
}

export default function App() {
  const [config, setConfig, resetConfig] = useLocalStorage<CalcConfig>(
    STORAGE_KEYS.config,
    DEFAULT_CONFIG,
    validateConfig,
  );
  const [products, setProducts] = useLocalStorage<ProductInput[]>(
    STORAGE_KEYS.products,
    SAMPLE_PRODUCTS,
    validateProducts,
  );
  const [periods, setPeriods] = useLocalStorage<InvestmentPeriod[]>(
    STORAGE_KEYS.investments,
    [],
    validatePeriods,
  );

  // Derive results from products + config. Memoized so changing a single
  // input only recomputes when needed.
  const results = useMemo(
    () => products.map((p) => calculateProduct(p, config)),
    [products, config],
  );
  const summary = useMemo(() => summarize(results), [results]);

  // Breakdown card shows the most recently added product, or the totals
  // row when none is selected.
  const breakdownTarget = results.length > 0 ? results[results.length - 1]! : null;

  function addProduct(p: ProductInput) {
    setProducts((prev) => [...prev, p]);
  }
  function removeProduct(id: string) {
    setProducts((prev) => prev.filter((p) => p.id !== id));
  }
  function importProducts(incoming: ProductInput[]) {
    if (incoming.length === 0) return;
    setProducts((prev) => [...prev, ...incoming]);
  }
  function clearProducts() {
    if (confirm("Remove all products from the list?")) setProducts([]);
  }

  function addPeriod(p: InvestmentPeriod) {
    setPeriods((prev) => [...prev, p]);
  }
  function removePeriod(id: string) {
    setPeriods((prev) => prev.filter((p) => p.id !== id));
  }

  return (
    <div className="min-h-full bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-500 font-bold text-white shadow-sm">
              D
            </div>
            <div>
              <h1 className="text-base font-bold text-slate-900 sm:text-lg">
                Daraz Seller Business Calculator
              </h1>
              <p className="text-[11px] text-slate-500 sm:text-xs">
                Real net profit, fees, tax &amp; ROI for your store — in PKR.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-4 text-right">
            <SummaryPill
              label="Net profit"
              value={formatPKR(summary.netProfit)}
              tone={summary.netProfit < 0 ? "neg" : "pos"}
            />
            <SummaryPill
              label="Blended ROI"
              value={`${summary.roiPct.toFixed(1)}%`}
              tone={summary.netProfit < 0 ? "neg" : "pos"}
            />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
        <Tabs
          items={[
            {
              id: "calculator",
              label: "Calculator",
              content: (
                <div className="grid gap-4">
                  <div className="grid gap-4 lg:grid-cols-2">
                    <ProductForm onAdd={addProduct} />
                    <BulkImport onImport={importProducts} />
                  </div>

                  <div className="grid gap-4 lg:grid-cols-3">
                    <div className="lg:col-span-2">
                      <ResultsTable
                        results={results}
                        summary={summary}
                        onRemove={removeProduct}
                      />
                    </div>
                    <BreakdownCard result={breakdownTarget} />
                  </div>

                  {products.length > 0 && (
                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={clearProducts}
                        className="rounded-md px-3 py-1.5 text-xs font-medium text-slate-500 hover:bg-red-50 hover:text-red-600"
                      >
                        Clear all products
                      </button>
                    </div>
                  )}
                </div>
              ),
            },
            {
              id: "settings",
              label: "Settings",
              content: (
                <SettingsPanel
                  config={config}
                  onChange={setConfig}
                  onReset={resetConfig}
                />
              ),
            },
            {
              id: "tracker",
              label: "Investments",
              content: (
                <InvestmentTracker
                  periods={periods}
                  onAdd={addPeriod}
                  onRemove={removePeriod}
                />
              ),
            },
          ]}
        />
      </main>

      <footer className="mx-auto max-w-6xl px-4 py-6 text-center text-[11px] text-slate-400 sm:px-6">
        All rates are editable in Settings · saved locally in your browser ·
        no data leaves your device.
      </footer>
    </div>
  );
}

function SummaryPill({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone: "pos" | "neg";
}) {
  const toneClass =
    tone === "pos"
      ? "bg-emerald-50 text-emerald-700"
      : "bg-red-50 text-red-700";
  return (
    <div className={`rounded-lg px-3 py-1.5 ${toneClass}`}>
      <div className="text-[10px] font-medium uppercase tracking-wide opacity-70">
        {label}
      </div>
      <div className="text-sm font-bold tabular-nums">{value}</div>
    </div>
  );
}
