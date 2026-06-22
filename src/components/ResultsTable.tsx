/**
 * ResultsTable — per-product rows + a totals row.
 *
 * Pure presentation: takes already-computed ProductResults and an optional
 * BulkSummary. Allows deleting a row. Responsive: scrolls horizontally on
 * narrow screens rather than hiding columns.
 */

import type { ProductResult, BulkSummary } from "../lib/types";
import { formatPKR } from "../lib/money";

export interface ResultsTableProps {
  results: ProductResult[];
  summary?: BulkSummary;
  onRemove?: (id: string) => void;
}

const cells = "whitespace-nowrap px-3 py-2 text-right text-xs tabular-nums";
const head = "whitespace-nowrap px-3 py-2 text-right text-[11px] font-semibold uppercase tracking-wide text-slate-500";

export function ResultsTable({ results, summary, onRemove }: ResultsTableProps) {
  if (results.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-8 text-center text-sm text-slate-500">
        No products yet. Add one above or paste a bulk list.
      </div>
    );
  }

  return (
    <div className="overflow-x-auto rounded-xl border border-slate-200">
      <table className="min-w-full divide-y divide-slate-200">
        <thead className="bg-slate-50">
          <tr>
            <th className="px-3 py-2 text-left text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              Product
            </th>
            <th className={head}>Qty</th>
            <th className={head}>Gross</th>
            <th className={head}>Cost</th>
            <th className={head}>Fees</th>
            <th className={head}>Net Profit</th>
            <th className={head}>Margin</th>
            <th className={head}>ROI</th>
            <th className={head}>Break-even</th>
            {onRemove && <th className="px-2" aria-label="actions" />}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 bg-white">
          {results.map((r) => {
            const loss = r.netProfit < 0;
            return (
              <tr key={r.id} className="hover:bg-slate-50/60">
                <td className="px-3 py-2 text-left text-xs font-medium text-slate-800">
                  {r.name || <span className="text-slate-400">Untitled</span>}
                </td>
                <td className={cells}>{r.quantity}</td>
                <td className={cells}>{formatPKR(r.gross)}</td>
                <td className={`${cells} text-slate-500`}>{formatPKR(r.totalCost)}</td>
                <td className={`${cells} text-red-500`}>−{formatPKR(r.totalFees)}</td>
                <td className={`${cells} font-semibold ${loss ? "text-red-600" : "text-emerald-600"}`}>
                  {formatPKR(r.netProfit)}
                </td>
                <td className={`${cells} ${loss ? "text-red-600" : "text-emerald-600"}`}>
                  {r.marginPct.toFixed(2)}%
                </td>
                <td className={`${cells} ${loss ? "text-red-600" : "text-emerald-600"}`}>
                  {r.roiPct.toFixed(2)}%
                </td>
                <td className={cells}>
                  {r.breakEvenUnits > 0 ? r.breakEvenUnits : "—"}
                </td>
                {onRemove && (
                  <td className="px-2 text-right">
                    <button
                      type="button"
                      onClick={() => onRemove(r.id)}
                      aria-label={`Remove ${r.name}`}
                      className="rounded-md px-2 py-1 text-xs text-slate-400 hover:bg-red-50 hover:text-red-600"
                    >
                      ✕
                    </button>
                  </td>
                )}
              </tr>
            );
          })}
        </tbody>
        {summary && (
          <tfoot className="bg-slate-50">
            <tr className="border-t-2 border-slate-200">
              <td className="px-3 py-2 text-left text-xs font-bold text-slate-800">
                Total ({summary.count})
              </td>
              <td className={`${cells} font-semibold`}>{summary.totalUnits}</td>
              <td className={`${cells} font-semibold`}>{formatPKR(summary.gross)}</td>
              <td className={`${cells} font-semibold text-slate-500`}>
                {formatPKR(summary.totalCost)}
              </td>
              <td className={`${cells} font-semibold text-red-500`}>
                −{formatPKR(summary.totalFees)}
              </td>
              <td
                className={`${cells} font-bold ${
                  summary.netProfit < 0 ? "text-red-600" : "text-emerald-600"
                }`}
              >
                {formatPKR(summary.netProfit)}
              </td>
              <td
                className={`${cells} font-semibold ${
                  summary.netProfit < 0 ? "text-red-600" : "text-emerald-600"
                }`}
              >
                {summary.marginPct.toFixed(2)}%
              </td>
              <td
                className={`${cells} font-semibold ${
                  summary.netProfit < 0 ? "text-red-600" : "text-emerald-600"
                }`}
              >
                {summary.roiPct.toFixed(2)}%
              </td>
              <td className={`${cells} font-semibold`}>{summary.breakEvenUnits}</td>
              {onRemove && <td className="px-2" />}
            </tr>
          </tfoot>
        )}
      </table>
    </div>
  );
}
