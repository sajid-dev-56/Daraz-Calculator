/**
 * money.ts — Paisa-integer money model for PKR.
 *
 * Why paisa integers, not JS `number` in rupees?
 * Floating-point cannot represent decimals like 0.1 + 0.2 exactly, and
 * multiplying rupees by 100 to reach paisa still leaves rounding error
 * (e.g. `2.005 * 100 === 200.49999...`). Storing money as integer paisa
 * (1 PKR = 100 paisa) makes every arithmetic operation exact and
 * trivially testable. All rounding happens at *display* time and at
 * well-defined posting points (each fee line), never inside calculations.
 *
 * Conventions:
 *  - `Paisa` is a branded `number` — always an integer >= 0 for amounts,
 *    or any integer (incl. negative) for derived deltas like profit.
 *  - All parsing goes through `parsePaisa` which uses string math, so it
 *    never inherits float error from the user's input.
 */

/**
 * Integer paisa. 100 paisa = 1 PKR. Branding is erased at runtime; this
 * exists purely so the type system distinguishes money from plain counts.
 */
export type Paisa = number & { readonly __brand: "Paisa" };

/** Brand a validated integer as Paisa. Throws on non-integer input. */
export function paisa(value: number): Paisa {
  if (!Number.isInteger(value)) {
    throw new RangeError(`Paisa must be an integer, got: ${value}`);
  }
  return value as Paisa;
}

/** Zero Paisa (identity for sums). */
export const ZERO_P = paisa(0);

/**
 * Parse a user-entered rupee string into integer paisa using string math.
 *
 * Accepts: optional leading +/-, digits, optional single `.` with up to
 * 2 fractional digits. Commas are tolerated and stripped. Surrounding
 * whitespace is trimmed. Empty string is treated as 0.
 *
 * Rejects: multiple dots, non-numeric chars (other than , and one .),
 * negative values (returns null — caller decides UX).
 *
 * Returns `null` when the input is invalid (e.g. negative, malformed).
 */
export function parsePaisa(input: string): Paisa | null {
  if (typeof input !== "string") return null;

  // Allow and strip thousands separators.
  const cleaned = input.trim().replace(/,/g, "");
  if (cleaned === "") return paisa(0);

  if (!/^-?\d+(\.\d{1,2})?$/.test(cleaned)) return null;

  // Reject negatives explicitly — business rule: prices are non-negative.
  if (cleaned.startsWith("-")) return null;

  const dot = cleaned.indexOf(".");
  if (dot === -1) {
    return paisa(Number(cleaned) * 100);
  }

  const intPart = cleaned.slice(0, dot);
  let fracPart = cleaned.slice(dot + 1);
  // Pad a single fractional digit ("1.2" => "20" paisa, not "2" paisa).
  if (fracPart.length === 1) fracPart += "0";

  // intPart is at least one digit (regex guarantees it); fracPart is 2 digits.
  return paisa(Number(`${intPart}${fracPart}`));
}

/**
 * Format paisa as a human-readable PKR string with thousand separators
 * and exactly 2 decimal places. Handles negative values (profit can be a
 * loss). Example: `paisa(123456)` => `"1,234.56"`.
 */
export function formatPKR(amount: number): string {
  const negative = amount < 0;
  // Floor to integer paisa defensively: the contract is that callers pass
  // integer paisa, but fractional input (e.g. a raw derived number) should
  // render cleanly rather than expose float error like 23.900000000000006.
  const abs = Math.floor(Math.abs(amount));

  const rupees = Math.floor(abs / 100);
  const p = abs % 100;

  const rupeeStr = rupees.toLocaleString("en-US");
  const paisaStr = p.toString().padStart(2, "0");

  return `${negative ? "-" : ""}${rupeeStr}.${paisaStr}`;
}

/**
 * Format paisa with the `PKR` prefix, for headers and totals where the
 * currency should be explicit.
 */
export function formatPKRLabel(amount: number): string {
  return `PKR ${formatPKR(amount)}`;
}

/**
 * Round-half-up to the nearest paisa. Use when a calculation legitimately
 * produces fractional paisa (e.g. percentage of a paisa amount). Standard
 * `Math.round` is "round half away from zero" which for positive amounts
 * equals round-half-up; we add a tiny epsilon to defeat float error like
 * `2.005 * 100 === 200.4999...`.
 */
export function roundPaisa(amount: number): Paisa {
  return paisa(Math.round(amount + Number.EPSILON));
}

/**
 * Percent-of helper: `percentOf(paisa(1000), 4)` === paisa(40).
 * Result is rounded to the nearest paisa, so callers post a deterministic
 * amount. Mirrors how a marketplace ledger posts a fee.
 */
export function percentOf(base: Paisa, percent: number): Paisa {
  return roundPaisa((base * percent) / 100);
}

/**
 * Safe division: returns 0 when the divisor is 0 (or non-finite) instead
 * of `Infinity`/`NaN`. Used for margin %, ROI %, and break-even — every
 * one of those is undefined for zero-revenue / zero-investment scenarios
 * and `0` is the sane UX value.
 */
export function safeDiv(numerator: number, divisor: number): number {
  if (!Number.isFinite(numerator) || !Number.isFinite(divisor)) return 0;
  if (divisor === 0) return 0;
  return numerator / divisor;
}

/**
 * Round-half-up to the nearest integer. Used for break-even unit counts
 * (you can't sell a fractional unit, and to recoup capital you must sell
 * the ceiling even if the last unit overshoots).
 */
export function ceilUnits(value: number): number {
  if (!Number.isFinite(value) || value <= 0) return 0;
  return Math.ceil(value - Number.EPSILON);
}
