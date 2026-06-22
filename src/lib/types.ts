/**
 * types.ts — domain types for the Daraz Seller Business Calculator.
 *
 * Two logical layers:
 *   1. Configuration (FeeConfig, TaxConfig, ShippingConfig) — editable in
 *      the Settings tab, persisted, applied to every product uniformly.
 *   2. Per-product inputs (ProductInput) and computed outputs
 *      (ProductResult). Inputs are raw user data; results are pure
 *      derivations from inputs + config.
 *
 * Money fields are always `Paisa` (integer paisa). Percent fields are
 * plain JS numbers (a percentage like 4 means 4%).
 */

import type { Paisa } from "./money";

/** Who bears the shipping cost for an order. */
export type ShippingPayer = "seller" | "buyer";

/**
 * Daraz marketplace fees. All percentages are in "percent" units
 * (e.g. `4` === 4%). Fixed fees are paisa.
 */
export interface FeeConfig {
  /** Category-based commission, percent of the (ex-shipping) gross. */
  commissionPct: number;
  /** Payment / settlement fee on gross, percent. (Daraz ~1.5% historically.) */
  paymentFeePct: number;
  /** Fixed per-order marketplace fee, in paisa. 0 disables it. */
  marketplaceFixedFee: Paisa;
}

/**
 * Tax configuration. Separates consumption tax (GST, applied to gross like
 * a sales tax) from the withholding tax deducted at payout by the platform.
 */
export interface TaxConfig {
  /** GST / sales tax on gross, percent. 0 disables it. */
  gstPct: number;
  /**
   * Withholding tax on the *payout* (gross minus Daraz-side fees), percent.
   * Daraz withholds this at source on seller payouts. It is a cash-flow
   * deduction, NOT a business-profit loss — WHT is creditable against
   * income tax. The engine therefore reports both netProfit (business view)
   * and netPayout (cash view) explicitly.
   */
  whtPct: number;
}

/**
 * Shipping configuration. `shippingCost` is the weight-based rate the
 * platform charges; who pays depends on `payer` and whether the listing
 * offers free shipping (in which case the seller always absorbs it).
 */
export interface ShippingConfig {
  /** Per-order shipping cost charged by the platform, in paisa. */
  shippingCost: Paisa;
  /** Default payer when the listing is not "free shipping". */
  payer: ShippingPayer;
  /** Whether the listing advertises free shipping (seller then bears cost). */
  freeShipping: boolean;
}

/**
 * Aggregate configuration passed to the calculation engine. Plain object
 * so it serializes cleanly to localStorage.
 */
export interface CalcConfig {
  fees: FeeConfig;
  tax: TaxConfig;
  shipping: ShippingConfig;
}

/**
 * Raw user-entered data for a single product/order. All money fields are
 * paisa; `name` is purely for display in the results table.
 */
export interface ProductInput {
  id: string;
  name: string;
  /** Unit selling price (what the buyer pays per item), paisa. */
  sellingPrice: Paisa;
  /** Unit cost price (what the seller paid per item), paisa. */
  costPrice: Paisa;
  /** Number of units in this order/line. >= 1. */
  quantity: number;
  /** Per-order packaging material cost, paisa. 0 if none. */
  packagingCost: Paisa;
}

/** A product input plus any shipping override for that line. */
export interface ProductLine {
  input: ProductInput;
  /** Optional per-line shipping override; falls back to config when absent. */
  shipping?: Partial<ShippingConfig>;
}

/**
 * Computed result for a single product. Every money field is paisa;
 * percentages are plain numbers (already scaled to "percent" units, i.e.
 * `4.5` means 4.5%).
 */
export interface ProductResult {
  id: string;
  name: string;
  quantity: number;

  // Top-line
  gross: Paisa; // sellingPrice * qty
  totalCost: Paisa; // costPrice * qty

  // Deductions
  commission: Paisa;
  paymentFee: Paisa;
  marketplaceFee: Paisa;
  shippingBorne: Paisa; // the portion of shipping the seller actually pays
  packaging: Paisa;
  gst: Paisa;

  // Sum of all deductions
  totalFees: Paisa;

  // Business profit view
  netProfit: Paisa; // gross - totalCost - totalFees
  marginPct: number; // netProfit / gross * 100, divide-by-zero safe
  totalInvestment: Paisa; // costPrice*qty + packaging (capital sunk)
  roiPct: number; // netProfit / totalInvestment * 100, divide-by-zero safe
  perUnitProfit: number; // netProfit / qty, paisa (can be fractional display)
  breakEvenUnits: number; // ceil(totalInvestment / perUnitProfit), guarded

  // Cash payout view (after WHT, separate from business profit)
  payout: Paisa; // gross - commission - paymentFee - marketplaceFee
  wht: Paisa; // whtPct% of payout, rounded to paisa
  netPayout: Paisa; // payout - wht - shippingBorne
}

/**
 * Aggregated totals across many products. Used for the bulk summary row
 * and the dashboard cards. Blended margin/ROI use safe division so an
 * empty list yields zeros, never NaN.
 */
export interface BulkSummary {
  count: number;
  totalUnits: number;
  gross: Paisa;
  totalCost: Paisa;
  commission: Paisa;
  paymentFee: Paisa;
  marketplaceFee: Paisa;
  shippingBorne: Paisa;
  packaging: Paisa;
  gst: Paisa;
  totalFees: Paisa;
  netProfit: Paisa;
  marginPct: number; // blended: total netProfit / total gross
  totalInvestment: Paisa;
  roiPct: number; // blended: total netProfit / total investment
  payout: Paisa;
  wht: Paisa;
  netPayout: Paisa;
  breakEvenUnits: number; // sum of per-product break-evens
}

/**
 * Investment tracking entry — a manually-recorded period. Used by the
 * tracker tab to compute overall P&L and ROI across time, independent of
 * the per-product calculator.
 */
export interface InvestmentPeriod {
  id: string;
  label: string; // e.g. "June 2026" or "Q2 2026"
  /** Total capital invested during the period, paisa. */
  capitalInvested: Paisa;
  /** Total returns (revenue or profit, user's choice) over the period, paisa. */
  returns: Paisa;
  createdAt: number; // epoch ms, for ordering
}

/**
 * Computed result for a single investment period. P&L is `returns -
 * capitalInvested` (can be negative). ROI% is P&L / capital * 100,
 * divide-by-zero safe.
 */
export interface InvestmentResult {
  id: string;
  label: string;
  capitalInvested: Paisa;
  returns: Paisa;
  pnl: Paisa;
  roiPct: number;
  breakEvenUnits: number; // guarded: 0 when P&L <= 0
}
