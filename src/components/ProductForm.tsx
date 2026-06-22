/**
 * ProductForm — add/edit a single product line.
 *
 * Controlled inputs over a ProductInput. Editing an existing product uses
 * the same component; the parent decides whether to "add" or "update".
 */

import { useState } from "react";
import type { ProductInput } from "../lib/types";
import { newId } from "../lib/defaults";
import { paisa, type Paisa } from "../lib/money";
import { Card } from "./ui/Card";
import { MoneyInput } from "./ui/MoneyInput";

export interface ProductFormProps {
  onAdd: (product: ProductInput) => void;
}

const EMPTY = (): ProductInput => ({
  id: newId("prod"),
  name: "",
  sellingPrice: paisa(0),
  costPrice: paisa(0),
  quantity: 1,
  packagingCost: paisa(0),
});

export function ProductForm({ onAdd }: ProductFormProps) {
  const [draft, setDraft] = useState<ProductInput>(EMPTY);

  const update = (p: Partial<ProductInput>) => setDraft((d) => ({ ...d, ...p }));

  const canSubmit =
    draft.sellingPrice > 0 && draft.costPrice >= 0 && draft.quantity >= 1;

  function submit() {
    if (!canSubmit) return;
    onAdd({ ...draft, id: newId("prod") });
    setDraft(EMPTY());
  }

  return (
    <Card
      title="Add Product"
      subtitle="Enter one product/order, then add it to the list."
    >
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <div className="flex flex-col gap-1 sm:col-span-2 lg:col-span-3">
          <label
            htmlFor="prod-name"
            className="text-xs font-medium text-slate-600"
          >
            Product name
          </label>
          <input
            id="prod-name"
            type="text"
            value={draft.name}
            onChange={(e) => update({ name: e.target.value })}
            placeholder="e.g. Phone Case (Clear)"
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm shadow-sm outline-none transition focus:border-brand-400 focus:ring-2 focus:ring-brand-100"
          />
        </div>

        <MoneyInput
          label="Selling price (per unit)"
          value={draft.sellingPrice}
          onChange={(v: Paisa) => update({ sellingPrice: v })}
        />
        <MoneyInput
          label="Cost price (per unit)"
          value={draft.costPrice}
          onChange={(v: Paisa) => update({ costPrice: v })}
        />
        <MoneyInput
          label="Packaging (per order)"
          value={draft.packagingCost}
          onChange={(v: Paisa) => update({ packagingCost: v })}
          hint="0 if none."
        />

        <div className="flex flex-col gap-1">
          <label
            htmlFor="prod-qty"
            className="text-xs font-medium text-slate-600"
          >
            Quantity
          </label>
          <input
            id="prod-qty"
            type="number"
            min={1}
            step={1}
            value={draft.quantity}
            onChange={(e) => {
              const n = Math.max(1, Math.floor(Number(e.target.value) || 1));
              update({ quantity: n });
            }}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm shadow-sm outline-none transition focus:border-brand-400 focus:ring-2 focus:ring-brand-100"
          />
        </div>

        <div className="flex items-end sm:col-span-2 lg:col-span-2">
          <button
            type="button"
            onClick={submit}
            disabled={!canSubmit}
            className="w-full rounded-lg bg-brand-500 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-600 disabled:cursor-not-allowed disabled:bg-slate-300"
          >
            Add to list
          </button>
        </div>
      </div>
    </Card>
  );
}
