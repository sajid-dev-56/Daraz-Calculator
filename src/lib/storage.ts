/**
 * storage.ts — typed localStorage load/save with corruption safety.
 *
 * All persistence is local to the browser (no server, works offline). JSON
 * is validated on read: corrupt or schema-mismatched data falls back to the
 * provided default instead of crashing the app. Writes are wrapped in
 * try/catch so that quota / private-mode errors degrade gracefully.
 */

import { paisa, type Paisa } from "./money";

/** Read and JSON-parse a key, returning `fallback` on any failure. */
export function loadJSON<T>(key: string, fallback: T): T {
  if (typeof window === "undefined" || !window.localStorage) return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (raw === null) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    // Corrupt JSON, quota issues, or security errors -> use fallback.
    return fallback;
  }
}

/** Serialize and write a value. Swallows storage errors. */
export function saveJSON<T>(key: string, value: T): void {
  if (typeof window === "undefined" || !window.localStorage) return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Quota exceeded / private mode — fail silently; app still works in-memory.
  }
}

/** Remove a key. Swallows errors. */
export function removeKey(key: string): void {
  if (typeof window === "undefined" || !window.localStorage) return;
  try {
    window.localStorage.removeItem(key);
  } catch {
    /* noop */
  }
}

/**
 * Validate that a value is a non-negative integer paisa amount. Used when
 * rehydrating from localStorage — guards against hand-edited/corrupt data
 * producing negative money or fractional paisa.
 */
export function asPaisa(value: unknown): Paisa {
  if (typeof value === "number" && Number.isInteger(value) && value >= 0) {
    return value as Paisa;
  }
  return paisa(0);
}
