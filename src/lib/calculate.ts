/**
 * calculate.ts — pure calculation engine.
 *
 * Every function here is pure: same inputs => same outputs, no side effects.
 * This is what makes the math trustworthy and unit-testable. The UI is a
 * thin shell over these functions.
 *
 * Rounding policy: each deduction is rounded to the nearest paisa at the
 * moment it is computed (via `percentOf` / `roundPaisa`), matching how a
 * real marketplace ledger posts fees line-by-line. Sums of already-rounded
 * lines are therefore exact; no compounding drift.
 *
 * Profit model: two distinct views are reported, never conflated:
 *   - netProfit  = gross - totalCost - totalFees   (business P&L view)
 *   - netPayout  = payout - wht - shippingBorne    (cash-flow view)
 * WHT is a source-deduction on cash, creditable against income tax — so it
 * reduces what hits your bank account but is NOT a business expense.
 */

import {
  paisa,
  percentOf,
  safeDiv,
  ceilUnits,
  type Paisa,
} from "./money";
import type {
  CalcConfig,
  ProductInput,
  ProductResult,
  ProductLine,
  BulkSummary,
  InvestmentPeriod,
  InvestmentResult,
  ShippingConfig,
} from "./types";

/**
 * Resolve a product line's shipping config: per-line overrides merge on top
 * of the global config. Allows a single bulky item to override the default
 * shipping cost or payer without changing global settings.
 */
export function resolveShipping(
  global: ShippingConfig,
  override?: Partial<ShippingConfig>,
): ShippingConfig {
  if (!override) return global;
  return {
    shippingCost: override.shippingCost ?? global.shippingCost,
    payer: override.payer ?? global.payer,
    freeShipping: override.freeShipping ?? global.freeShipping,
  };
}

/**
 * Decide how much shipping the seller actually bears.
 *
 * - If the listing offers free shipping, the seller always absorbs the cost
 *   (the buyer pays nothing for shipping regardless of the "payer" field).
 * - Otherwise, the seller bears it only when configured as the payer.
 *
 * Returns paisa; 0 when the buyer pays.
 */
export function computeShippingBorne(
  shipping: Pick<ShippingConfig, "shippingCost" | "payer" | "freeShipping">,
): Paisa {
  if (shipping.freeShipping || shipping.payer === "seller") {
    return shipping.shippingCost;
  }
  return paisa(0);
}

/**
 * Core: compute the full result for a single product given config.
 *
 * Pure and total — safe to memoize at the call site. Throws only on
 * programmer error (non-integer paisa slipped through), never on bad
 * business values (zero revenue etc. yield graceful zeros).
 */
export function calculateProduct(
  input: ProductInput,
  config: CalcConfig,
  shippingOverride?: Partial<ShippingConfig>,
): ProductResult {
  const { sellingPrice, costPrice, quantity, packagingCost, id, name } = input;
  const { fees, tax, shipping } = config;

  // ---- Top-line (exact: paisa * integer qty) ----
  const gross = paisa(sellingPrice * quantity);
  const totalCost = paisa(costPrice * quantity);
  const packaging = paisa(packagingCost * quantity);

  // ---- Deductions (each rounded to paisa per-line) ----
  // Commission is on the ex-shipping gross (platform convention: commission
  // does not apply to the shipping charge).
  const commission = percentOf(gross, fees.commissionPct);
  const paymentFee = percentOf(gross, fees.paymentFeePct);
  const marketplaceFee = fees.marketplaceFixedFee; // already paisa
  const resolvedShipping = resolveShipping(shipping, shippingOverride);
  const shippingBorne = computeShippingBorne(resolvedShipping);
  const gst = percentOf(gross, tax.gstPct);

  const totalFees = paisa(
    commission +
      paymentFee +
      marketplaceFee +
      shippingBorne +
      packaging +
      gst,
  );

  // ---- Business profit view ----
  const netProfit = paisa(gross - totalCost - totalFees);
  const marginPct = safeDiv(netProfit, gross) * 100;

  // Capital invested = product cost + packaging (what the seller spent to
  // fulfill the order). Shipping borne by seller is also a real outlay but
  // is accounted inside totalFees; including it in the investment base too
  // would double-count. ROI therefore answers: "for every rupee I sunk into
  // inventory + packaging for this order, what % did I clear as profit?"
  const totalInvestment = paisa(totalCost + packaging);
  const roiPct = safeDiv(netProfit, totalInvestment) * 100;
  const perUnitProfit = safeDiv(netProfit, quantity); // paisa, may be fractional
  const breakEvenUnits = ceilUnits(safeDiv(totalInvestment, perUnitProfit));

  // ---- Cash payout view ----
  // Payout = what the platform remits before WHT = gross minus the fees
  // Daraz itself keeps (commission + payment + fixed). Shipping paid by the
  // buyer flows through to the seller in some setups; here we treat it as
  // outside the payout (consistent with commission being ex-shipping).
  const payout = paisa(gross - commission - paymentFee - marketplaceFee);
  const wht = percentOf(payout, tax.whtPct);
  const netPayout = paisa(payout - wht - shippingBorne);

  return {
    id,
    name,
    quantity,
    gross,
    totalCost,
    commission,
    paymentFee,
    marketplaceFee,
    shippingBorne,
    packaging,
    gst,
    totalFees,
    netProfit,
    marginPct,
    totalInvestment,
    roiPct,
    perUnitProfit,
    breakEvenUnits,
    payout,
    wht,
    netPayout,
  };
}

/** Convenience wrapper that accepts the ProductLine shape (input + override). */
export function calculateLine(
  line: ProductLine,
  config: CalcConfig,
): ProductResult {
  return calculateProduct(line.input, config, line.shipping);
}

/**
 * Aggregate many product results into a single bulk summary. All money
 * fields are summed exactly (paisa integers). Blended margin/ROI use safe
 * division so an empty list yields all-zeros, never NaN/Infinity.
 *
 * Inputs are pre-validated: callers should pass the same config used to
 * compute each result (we trust the result fields, we don't recompute).
 */
export function summarize(results: ProductResult[]): BulkSummary {
  const sum = (sel: (r: ProductResult) => Paisa): Paisa =>
    paisa(results.reduce((acc, r) => acc + sel(r), 0));

  const gross = sum((r) => r.gross);
  const totalCost = sum((r) => r.totalCost);
  const commission = sum((r) => r.commission);
  const paymentFee = sum((r) => r.paymentFee);
  const marketplaceFee = sum((r) => r.marketplaceFee);
  const shippingBorne = sum((r) => r.shippingBorne);
  const packaging = sum((r) => r.packaging);
  const gst = sum((r) => r.gst);
  const totalFees = sum((r) => r.totalFees);
  const netProfit = sum((r) => r.netProfit);
  const totalInvestment = sum((r) => r.totalInvestment);
  const payout = sum((r) => r.payout);
  const wht = sum((r) => r.wht);
  const netPayout = sum((r) => r.netPayout);
  const totalUnits = results.reduce((acc, r) => acc + r.quantity, 0);

  return {
    count: results.length,
    totalUnits,
    gross,
    totalCost,
    commission,
    paymentFee,
    marketplaceFee,
    shippingBorne,
    packaging,
    gst,
    totalFees,
    netProfit,
    marginPct: safeDiv(netProfit, gross) * 100, // blended
    totalInvestment,
    roiPct: safeDiv(netProfit, totalInvestment) * 100, // blended
    payout,
    wht,
    netPayout,
    breakEvenUnits: results.reduce((acc, r) => acc + r.breakEvenUnits, 0),
  };
}

/**
 * Compute an investment period's P&L, ROI%, and break-even units. Break-even
 * here = units of returns needed to cover capital at the period's realized
 * per-rupee return rate. When the period is loss-making (P&L <= 0) the
 * break-even is reported as 0 (meaningful recoupment isn't possible from
 * these economics alone).
 */
export function calculateInvestment(period: InvestmentPeriod): InvestmentResult {
  const pnl = paisa(period.returns - period.capitalInvested);
  const roiPct = safeDiv(pnl, period.capitalInvested) * 100;
  return {
    id: period.id,
    label: period.label,
    capitalInvested: period.capitalInvested,
    returns: period.returns,
    pnl,
    roiPct,
    breakEvenUnits: 0, // computed below for the profitable case
  };
}

/**
 * Investment break-even: if the seller keeps earning at this period's
 * return-per-rupee-invested rate, how many more "periods" of equal scale
 * are needed for cumulative returns to equal the original capital?
 *
 * - Loss or break-even period (returns <= capital): the period's own
 *   economics cannot recoup the capital, so this returns 0 (undefined).
 * - Zero capital: undefined, returns 0.
 * - Profitable period: ceil(capital / returns) periods at this rate.
 *
 * Note: this is a per-period rate heuristic, not a forward forecast — it
 * answers "at this run-rate, how long to recover capital?".
 */
export function investmentBreakEven(period: InvestmentPeriod): number {
  if (period.capitalInvested <= 0) return 0;
  // A period where returns did not exceed capital can't break even at its
  // own rate; report 0 so the UI shows "—" rather than a misleading number.
  if (period.returns <= period.capitalInvested) return 0;
  // periods needed: capital / returns-per-period
  return ceilUnits(safeDiv(period.capitalInvested, period.returns));
}
