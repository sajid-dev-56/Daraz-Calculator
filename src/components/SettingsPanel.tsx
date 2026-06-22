/**
 * SettingsPanel — editable Daraz fee/tax/shipping configuration.
 *
 * All values are persisted up in App state; this component is a controlled
 * view over `config`. The user can reset to defaults. Nothing here is
 * hardcoded into the calculation engine — these are pure inputs.
 */

import type { CalcConfig, ShippingPayer } from "../lib/types";
import { Card } from "./ui/Card";
import { MoneyInput } from "./ui/MoneyInput";
import { PercentInput } from "./ui/PercentInput";

export interface SettingsPanelProps {
  config: CalcConfig;
  onChange: (next: CalcConfig) => void;
  onReset: () => void;
}

export function SettingsPanel({ config, onChange, onReset }: SettingsPanelProps) {
  const { fees, tax, shipping } = config;

  const patchFees = (p: Partial<CalcConfig["fees"]>) =>
    onChange({ ...config, fees: { ...fees, ...p } });
  const patchTax = (p: Partial<CalcConfig["tax"]>) =>
    onChange({ ...config, tax: { ...tax, ...p } });
  const patchShipping = (p: Partial<CalcConfig["shipping"]>) =>
    onChange({ ...config, shipping: { ...shipping, ...p } });

  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <Card
        title="Daraz Fees"
        subtitle="Category-based commission, payment, and fixed marketplace fees."
      >
        <div className="grid gap-3">
          <PercentInput
            label="Commission (%)"
            value={fees.commissionPct}
            onChange={(v) => patchFees({ commissionPct: v })}
            hint="Percent of gross (ex-shipping). Varies by category."
          />
          <PercentInput
            label="Payment / Settlement Fee (%)"
            value={fees.paymentFeePct}
            onChange={(v) => patchFees({ paymentFeePct: v })}
            hint="Platform payment processing fee."
          />
          <MoneyInput
            label="Fixed Marketplace Fee (per order)"
            value={fees.marketplaceFixedFee}
            onChange={(v) => patchFees({ marketplaceFixedFee: v })}
            hint="Set 0 if your category has no fixed fee."
          />
        </div>
      </Card>

      <Card
        title="Tax"
        subtitle="GST is applied to gross; WHT is deducted from payout."
      >
        <div className="grid gap-3">
          <PercentInput
            label="GST / Sales Tax (%)"
            value={tax.gstPct}
            onChange={(v) => patchTax({ gstPct: v })}
            hint="Set 0 if you are not registered for sales tax."
          />
          <PercentInput
            label="Withholding Tax on Payout (%)"
            value={tax.whtPct}
            onChange={(v) => patchTax({ whtPct: v })}
            hint="Withheld at source on payouts. Reduces cash, not business profit."
          />
        </div>
      </Card>

      <Card
        title="Shipping"
        subtitle="Weight-based platform shipping and who pays it."
        actions={
          <button
            type="button"
            onClick={onReset}
            className="rounded-md px-2 py-1 text-xs font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-700"
          >
            Reset to defaults
          </button>
        }
      >
        <div className="grid gap-3">
          <MoneyInput
            label="Shipping Cost (per order)"
            value={shipping.shippingCost}
            onChange={(v) => patchShipping({ shippingCost: v })}
            hint="What the platform charges for shipping."
          />
          <div className="flex flex-col gap-1">
            <span className="text-xs font-medium text-slate-600">
              Who pays shipping?
            </span>
            <div className="inline-flex rounded-lg border border-slate-300 bg-white p-1 text-xs">
              {(["buyer", "seller"] as const).map((opt: ShippingPayer) => {
                const active = shipping.payer === opt;
                return (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => patchShipping({ payer: opt })}
                    className={
                      "flex-1 rounded-md px-3 py-1.5 font-medium capitalize transition " +
                      (active
                        ? "bg-brand-500 text-white"
                        : "text-slate-600 hover:text-slate-900")
                    }
                  >
                    {opt}
                  </button>
                );
              })}
            </div>
          </div>
          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={shipping.freeShipping}
              onChange={(e) => patchShipping({ freeShipping: e.target.checked })}
              className="h-4 w-4 rounded border-slate-300 text-brand-500 focus:ring-brand-200"
            />
            Listing offers <strong className="mx-1">free shipping</strong>
            (seller always absorbs cost)
          </label>
        </div>
      </Card>
    </div>
  );
}
