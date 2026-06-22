/**
 * defaults.ts — editable Daraz Pakistan defaults.
 *
 * IMPORTANT: these are *defaults only*. Every value here is overridable in
 * the Settings UI and persisted to localStorage. The calculation engine
 * treats config as pure data — nothing here is hardcoded into the math.
 *
 * Rates are illustrative figures in the right order of magnitude for a
 * typical Daraz Pakistan seller; the user should adjust to their actual
 * category and current platform schedule. They are NOT authoritative.
 */

import { paisa } from "./money";
import type { CalcConfig, ProductInput } from "./types";

/**
 * Default fee/tax/shipping configuration. All percentages are in "percent"
 * units (4 === 4%), fixed fees are paisa.
 */
export const DEFAULT_CONFIG: CalcConfig = {
  fees: {
    commissionPct: 4, // category-dependent; ~4% is mid-band for many categories
    paymentFeePct: 1.5, // platform payment/settlement fee
    marketplaceFixedFee: paisa(0), // optional fixed per-order fee; 0 = none
  },
  tax: {
    gstPct: 0, // sellers registered for GST set their rate (e.g. 15); 0 = off
    whtPct: 0, // withholding on payouts; set per tax status (0 if N/A)
  },
  shipping: {
    shippingCost: paisa(15000), // e.g. PKR 150.00 default slab
    payer: "buyer", // Daraz default: buyer pays shipping
    freeShipping: false,
  },
};

/**
 * A couple of realistic sample products so the calculator isn't empty on
 * first load. The user can edit or clear them. Money is paisa.
 */
export const SAMPLE_PRODUCTS: ProductInput[] = [
  {
    id: "sample-1",
    name: "Phone Case (Clear)",
    sellingPrice: paisa(50000), // PKR 500.00
    costPrice: paisa(18000), // PKR 180.00
    quantity: 1,
    packagingCost: paisa(2500), // PKR 25.00
  },
  {
    id: "sample-2",
    name: "USB-C Cable 1m",
    sellingPrice: paisa(80000), // PKR 800.00
    costPrice: paisa(35000), // PKR 350.00
    quantity: 2,
    packagingCost: paisa(3000), // PKR 30.00
  },
];

/** localStorage keys — centralized to avoid typos. */
export const STORAGE_KEYS = {
  config: "daraz-calc:config:v1",
  products: "daraz-calc:products:v1",
  investments: "daraz-calc:investments:v1",
} as const;

/** Generate a short unique id for new entities. */
export function newId(prefix = "id"): string {
  // crypto.randomUUID is available in all modern browsers and Node 19+.
  // Fall back to a timestamp+random combo for very old environments.
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random()
    .toString(36)
    .slice(2, 8)}`;
}
