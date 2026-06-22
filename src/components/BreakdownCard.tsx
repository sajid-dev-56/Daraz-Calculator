/**
 * BreakdownCard — a vertical "gross → minus each deduction → net" view.
 *
 * Renders for either a single ProductResult or a BulkSummary (both expose
 * the same money fields). Shows the business-profit waterfall and, below
 * it, the cash-payout view (payout − WHT − shippingBorne).
 */

import type { ProductResult, BulkSummary } from "../lib/types";
import { formatPKR } from "../lib/money";
import { Card } from "./ui/Card";

type AnyResult = ProductResult | BulkSummary;

function hasQuantity(r: AnyResult): r is ProductResult {
  return (r as ProductResult).quantity !== undefined;
}

function Row({
  label,
  amount,
  tone = "neutral",
  strong = false,
}: {
  label: string;
  amount: number;
  tone?: "neutral" | "pos" | "neg" | "muted";
  strong?: boolean;
}) {
  const toneClass =
    tone === "pos"
      ? "text-emerald-600"
      : tone === "neg"
      ? "text-red-500"
      : tone === "muted"
      ? "text-slate-400"
      : "text-slate-800";
  return (
    <div className="flex items-center justify-between gap-3 py-1.5">
      <span className={`text-xs ${strong ? "font-semibold text-slate-800" : "text-slate-600"}`}>
        {label}
      </span>
      <span className={`text-sm tabular-nums ${toneClass} ${strong ? "font-bold" : "font-medium"}`}>
        {tone === "neg" ? "−" : ""}
        {formatPKR(amount)}
      </span>
    </div>
  );
}

function Divider() {
  return <div className="my-2 border-t border-dashed border-slate-200" />;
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
    <div className="rounded-lg bg-slate-50 px-3 py-2 text-center">
      <div className="text-[11px] font-medium uppercase tracking-wide text-slate-500">
        {label}
      </div>
      <div className={`mt-0.5 text-base font-bold tabular-nums ${toneClass}`}>{value}</div>
    </div>
  );
}

export interface BreakdownCardProps {
  result: AnyResult | null;
}

export function BreakdownCard({ result }: BreakdownCardProps) {
  if (!result) {
    return (
      <Card title="Profit Breakdown">
        <p className="py-6 text-center text-sm text-slate-500">
          Add a product to see the full breakdown.
        </p>
      </Card>
    );
  }

  const r = result;
  const loss = r.netProfit < 0;

  return (
    <Card title="Profit Breakdown" subtitle="Gross minus every deduction → net profit.">
      <div>
        <Row label="Gross revenue" amount={r.gross} strong />
        <Row label="Product cost" amount={r.totalCost} tone="neg" />
        <Row label="Daraz commission" amount={r.commission} tone="neg" />
        <Row label="Payment / settlement fee" amount={r.paymentFee} tone="neg" />
        {r.marketplaceFee > 0 && (
          <Row label="Fixed marketplace fee" amount={r.marketplaceFee} tone="neg" />
        )}
        {r.shippingBorne > 0 && (
          <Row label="Shipping (seller borne)" amount={r.shippingBorne} tone="neg" />
        )}
        {r.packaging > 0 && (
          <Row label="Packaging" amount={r.packaging} tone="neg" />
        )}
        {r.gst > 0 && <Row label="GST / sales tax" amount={r.gst} tone="neg" />}

        <Divider />

        <Row
          label={hasQuantity(r) ? "Net profit" : "Net profit (total)"}
          amount={r.netProfit}
          tone={loss ? "neg" : "pos"}
          strong
        />

        <div className="mt-3 grid grid-cols-3 gap-2">
          <Stat
            label="Margin"
            value={`${r.marginPct.toFixed(2)}%`}
            tone={loss ? "neg" : "pos"}
          />
          <Stat
            label="ROI"
            value={`${r.roiPct.toFixed(2)}%`}
            tone={loss ? "neg" : "pos"}
          />
          <Stat
            label="Break-even"
            value={r.breakEvenUnits > 0 ? `${r.breakEvenUnits}u` : "—"}
          />
        </div>

        <Divider />

        <p className="mb-1 text-[11px] font-medium uppercase tracking-wide text-slate-500">
          Cash payout view
        </p>
        <Row label="Payout (before WHT)" amount={r.payout} />
        {r.wht > 0 && <Row label="Withholding tax" amount={r.wht} tone="neg" />}
        {r.shippingBorne > 0 && (
          <Row label="Shipping borne" amount={r.shippingBorne} tone="neg" />
        )}
        <Row label="Net cash payout" amount={r.netPayout} strong />

        <p className="mt-3 text-[11px] leading-relaxed text-slate-400">
          WHT reduces cash received but is creditable against income tax — so
          it is shown separately from business profit.
        </p>
      </div>
    </Card>
  );
}
