/**
 * InvestmentTracker — period-summary investment tracking.
 *
 * The user adds periods (e.g. "June 2026") with capital invested and total
 * returns. We compute per-period P&L, ROI%, and break-even, plus an overall
 * portfolio roll-up across all periods. Independent of the per-product
 * calculator — answers "over this period, did my capital pay off?".
 */

import { useState } from "react";
import type { InvestmentPeriod } from "../lib/types";
import { newId } from "../lib/defaults";
import { calculateInvestment, investmentBreakEven } from "../lib/calculate";
import { formatPKR, paisa, type Paisa } from "../lib/money";
import { Card } from "./ui/Card";
import { MoneyInput } from "./ui/MoneyInput";

export interface InvestmentTrackerProps {
  periods: InvestmentPeriod[];
  onAdd: (period: InvestmentPeriod) => void;
  onRemove: (id: string) => void;
}

export function InvestmentTracker({
  periods,
  onAdd,
  onRemove,
}: InvestmentTrackerProps) {
  const [label, setLabel] = useState("");
  const [capital, setCapital] = useState<Paisa>(paisa(0));
  const [returns, setReturns] = useState<Paisa>(paisa(0));

  const canAdd = label.trim() !== "" && capital > 0;

  function add() {
    if (!canAdd) return;
    onAdd({
      id: newId("per"),
      label: label.trim(),
      capitalInvested: capital,
      returns,
      createdAt: Date.now(),
    });
    setLabel("");
    setCapital(paisa(0));
    setReturns(paisa(0));
  }

  // Portfolio roll-up across all periods.
  const totalCapital = periods.reduce((a, p) => a + p.capitalInvested, 0);
  const totalReturns = periods.reduce((a, p) => a + p.returns, 0);
  const totalPnl = totalReturns - totalCapital;
  const blendedRoi = totalCapital > 0 ? (totalPnl / totalCapital) * 100 : 0;

  const sorted = [...periods].sort((a, b) => b.createdAt - a.createdAt);

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card
        title="Add Period"
        subtitle="Record a month/quarter's capital and returns."
      >
        <div className="grid gap-3">
          <div className="flex flex-col gap-1">
            <label htmlFor="per-label" className="text-xs font-medium text-slate-600">
              Period label
            </label>
            <input
              id="per-label"
              type="text"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="e.g. June 2026"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm shadow-sm outline-none transition focus:border-brand-400 focus:ring-2 focus:ring-brand-100"
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <MoneyInput
              label="Capital invested"
              value={capital}
              onChange={setCapital}
            />
            <MoneyInput
              label="Total returns"
              value={returns}
              onChange={setReturns}
              hint="Revenue or profit collected in the period."
            />
          </div>
          <button
            type="button"
            onClick={add}
            disabled={!canAdd}
            className="mt-1 rounded-lg bg-brand-500 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-600 disabled:cursor-not-allowed disabled:bg-slate-300"
          >
            Add period
          </button>
        </div>
      </Card>

      <Card
        title="Portfolio Summary"
        subtitle="Aggregated across all recorded periods."
      >
        <div className="grid grid-cols-2 gap-3">
          <Stat label="Capital invested" value={formatPKR(totalCapital)} />
          <Stat label="Returns" value={formatPKR(totalReturns)} />
          <Stat
            label="Net P&L"
            value={formatPKR(totalPnl)}
            tone={totalPnl < 0 ? "neg" : "pos"}
          />
          <Stat
            label="Blended ROI"
            value={`${blendedRoi.toFixed(2)}%`}
            tone={totalPnl < 0 ? "neg" : "pos"}
          />
        </div>
        {periods.length === 0 && (
          <p className="mt-4 text-center text-sm text-slate-400">
            No periods yet.
          </p>
        )}
      </Card>

      {sorted.length > 0 && (
        <Card
          title="Periods"
          className="lg:col-span-2"
        >
          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="min-w-full divide-y divide-slate-200">
              <thead className="bg-slate-50">
                <tr>
                  <th className="px-3 py-2 text-left text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                    Period
                  </th>
                  <th className="px-3 py-2 text-right text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                    Capital
                  </th>
                  <th className="px-3 py-2 text-right text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                    Returns
                  </th>
                  <th className="px-3 py-2 text-right text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                    P&L
                  </th>
                  <th className="px-3 py-2 text-right text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                    ROI
                  </th>
                  <th className="px-3 py-2 text-right text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                    Break-even
                  </th>
                  <th className="px-2" aria-label="actions" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {sorted.map((p) => {
                  const r = calculateInvestment(p);
                  const be = investmentBreakEven(p);
                  const loss = r.pnl < 0;
                  return (
                    <tr key={p.id} className="hover:bg-slate-50/60">
                      <td className="px-3 py-2 text-left text-xs font-medium text-slate-800">
                        {p.label}
                      </td>
                      <td className="px-3 py-2 text-right text-xs tabular-nums text-slate-500">
                        {formatPKR(p.capitalInvested)}
                      </td>
                      <td className="px-3 py-2 text-right text-xs tabular-nums text-slate-700">
                        {formatPKR(p.returns)}
                      </td>
                      <td
                        className={`px-3 py-2 text-right text-xs font-semibold tabular-nums ${
                          loss ? "text-red-600" : "text-emerald-600"
                        }`}
                      >
                        {formatPKR(r.pnl)}
                      </td>
                      <td
                        className={`px-3 py-2 text-right text-xs tabular-nums ${
                          loss ? "text-red-600" : "text-emerald-600"
                        }`}
                      >
                        {r.roiPct.toFixed(2)}%
                      </td>
                      <td className="px-3 py-2 text-right text-xs tabular-nums text-slate-500">
                        {be > 0 ? `${be}p` : "—"}
                      </td>
                      <td className="px-2 text-right">
                        <button
                          type="button"
                          onClick={() => onRemove(p.id)}
                          aria-label={`Remove ${p.label}`}
                          className="rounded-md px-2 py-1 text-xs text-slate-400 hover:bg-red-50 hover:text-red-600"
                        >
                          ✕
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}

function Stat({
  label,
  value,
  tone = "neutral",
}: {
  label: string;
  value: string;
  tone?: "neutral" | "pos" | "neg";
}) {
  const toneClass =
    tone === "pos" ? "text-emerald-600" : tone === "neg" ? "text-red-600" : "text-slate-800";
  return (
    <div className="rounded-lg bg-slate-50 px-3 py-3">
      <div className="text-[11px] font-medium uppercase tracking-wide text-slate-500">
        {label}
      </div>
      <div className={`mt-1 text-lg font-bold tabular-nums ${toneClass}`}>{value}</div>
    </div>
  );
}
