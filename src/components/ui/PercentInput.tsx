/**
 * PercentInput — a percentage field. Stored as a plain number (4 === 4%).
 * Rejects negatives and non-numeric input.
 */

import { useEffect, useState } from "react";

export interface PercentInputProps {
  label: string;
  value: number;
  onChange: (next: number) => void;
  placeholder?: string;
  hint?: string;
  id?: string;
}

export function PercentInput({
  label,
  value,
  onChange,
  placeholder,
  hint,
  id,
}: PercentInputProps) {
  const inputId = id ?? `pct-${label.replace(/\s+/g, "-").toLowerCase()}`;
  const [draft, setDraft] = useState<string>(value.toString());
  const [focused, setFocused] = useState(false);
  const [invalid, setInvalid] = useState(false);

  useEffect(() => {
    if (!focused) setDraft(value.toString());
  }, [value, focused]);

  function commit(raw: string) {
    const trimmed = raw.trim();
    if (trimmed === "") {
      setInvalid(false);
      onChange(0);
      return;
    }
    const n = Number(trimmed);
    if (!Number.isFinite(n) || n < 0) {
      setInvalid(true);
      return;
    }
    setInvalid(false);
    onChange(n);
  }

  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={inputId} className="text-xs font-medium text-slate-600">
        {label}
      </label>
      <div className="relative">
        <input
          id={inputId}
          type="text"
          inputMode="decimal"
          autoComplete="off"
          value={focused ? draft : value.toString()}
          placeholder={placeholder ?? "0"}
          onFocus={() => {
            setFocused(true);
            setDraft(value.toString());
          }}
          onChange={(e) => {
            setDraft(e.target.value);
            commit(e.target.value);
          }}
          onBlur={() => {
            setFocused(false);
            setDraft(value.toString());
          }}
          aria-invalid={invalid}
          className={
            "w-full rounded-lg border bg-white py-2 pl-3 pr-8 text-sm text-slate-900 shadow-sm outline-none transition focus:ring-2 " +
            (invalid
              ? "border-red-400 focus:ring-red-200"
              : "border-slate-300 focus:border-brand-400 focus:ring-brand-100")
          }
        />
        <span className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-3 text-sm text-slate-400">
          %
        </span>
      </div>
      {hint && <p className="text-[11px] text-slate-400">{hint}</p>}
    </div>
  );
}
