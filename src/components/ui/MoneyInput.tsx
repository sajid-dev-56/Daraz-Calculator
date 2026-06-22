/**
 * MoneyInput — a PKR amount field that round-trips through paisa.
 *
 * Shows the current value as a formatted rupee string when not focused, and
 * as a plain number while editing for easy typing. Rejects negatives and
 * malformed input (the parent receives `null` for invalid states, allowing
 * the UI to mark the field invalid without corrupting the model).
 */

import { useEffect, useState } from "react";
import { formatPKR, parsePaisa, type Paisa } from "../../lib/money";

export interface MoneyInputProps {
  label: string;
  value: Paisa;
  onChange: (next: Paisa) => void;
  placeholder?: string;
  hint?: string;
  id?: string;
  allowNegative?: boolean; // reserved for future "discount" fields; default false
}

export function MoneyInput({
  label,
  value,
  onChange,
  placeholder,
  hint,
  id,
  allowNegative = false,
}: MoneyInputProps) {
  const inputId = id ?? `money-${label.replace(/\s+/g, "-").toLowerCase()}`;
  const [draft, setDraft] = useState<string>(formatPKR(value));
  const [focused, setFocused] = useState(false);
  const [invalid, setInvalid] = useState(false);

  // Re-sync from outside (e.g. when parent loads from localStorage).
  useEffect(() => {
    if (!focused) setDraft(formatPKR(value));
  }, [value, focused]);

  function commit(raw: string) {
    const parsed = parsePaisa(raw);
    if (parsed === null) {
      setInvalid(true);
      return;
    }
    if (!allowNegative && parsed < 0) {
      setInvalid(true);
      return;
    }
    setInvalid(false);
    onChange(parsed);
  }

  return (
    <div className="flex flex-col gap-1">
      <label
        htmlFor={inputId}
        className="text-xs font-medium text-slate-600"
      >
        {label}
      </label>
      <div className="relative">
        <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-sm text-slate-400">
          PKR
        </span>
        <input
          id={inputId}
          type="text"
          inputMode="decimal"
          autoComplete="off"
          value={focused ? draft : formatPKR(value)}
          placeholder={placeholder ?? "0.00"}
          onFocus={() => {
            setFocused(true);
            // While editing, show the raw number without separators so the
            // user can cursor-edit freely.
            setDraft((value / 100).toString());
          }}
          onChange={(e) => {
            setDraft(e.target.value);
            commit(e.target.value);
          }}
          onBlur={() => {
            setFocused(false);
            setDraft(formatPKR(value));
            // Re-validate on blur so an empty field snaps back to 0.
            if (draft.trim() === "") onChange(parsePaisa("0") ?? (0 as Paisa));
          }}
          aria-invalid={invalid}
          className={
            "w-full rounded-lg border bg-white py-2 pl-11 pr-3 text-sm text-slate-900 shadow-sm outline-none transition focus:ring-2 " +
            (invalid
              ? "border-red-400 focus:ring-red-200"
              : "border-slate-300 focus:border-brand-400 focus:ring-brand-100")
          }
        />
      </div>
      {hint && <p className="text-[11px] text-slate-400">{hint}</p>}
    </div>
  );
}
