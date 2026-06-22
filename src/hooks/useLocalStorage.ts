/**
 * useLocalStorage — React state synced to localStorage.
 *
 * - Reads once on mount (lazy initializer); writes on every change.
 * - Accepts a `validate` hook so callers can re-validate/repair rehydrated
 *   data (e.g. ensure paisa fields are still integers).
 * - Cross-tab sync: listens to the `storage` event so two open tabs stay
 *   consistent.
 * - SSR-safe: bails out cleanly when `window` is undefined.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { loadJSON, saveJSON } from "../lib/storage";

export function useLocalStorage<T>(
  key: string,
  initialValue: T,
  validate?: (raw: unknown) => T,
): [T, (value: T | ((prev: T) => T)) => void, () => void] {
  const read = useCallback((): T => {
    const raw = loadJSON<unknown>(key, initialValue);
    return validate ? validate(raw) : (raw as T);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const [stored, setStored] = useState<T>(read);

  // Keep the latest key in a ref so the storage listener doesn't go stale.
  const keyRef = useRef(key);
  keyRef.current = key;

  const setValue = useCallback(
    (value: T | ((prev: T) => T)) => {
      setStored((prev) => {
        const next =
          typeof value === "function"
            ? (value as (p: T) => T)(prev)
            : value;
        saveJSON(keyRef.current, next);
        return next;
      });
    },
    [],
  );

  const reset = useCallback(() => {
    saveJSON(keyRef.current, initialValue);
    setStored(initialValue);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Cross-tab synchronization.
  useEffect(() => {
    function onStorage(e: StorageEvent) {
      if (e.key !== keyRef.current) return;
      if (e.newValue === null) {
        setStored(initialValue);
        return;
      }
      try {
        const parsed = JSON.parse(e.newValue) as unknown;
        setStored(validate ? validate(parsed) : (parsed as T));
      } catch {
        /* ignore malformed cross-tab writes */
      }
    }
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return [stored, setValue, reset];
}
