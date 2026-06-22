/**
 * BulkImport — paste many products at once (TSV or CSV).
 *
 * Expected columns (header row optional but recommended):
 *   name, sellingPrice, costPrice, quantity, packagingCost
 *
 * Money columns accept "1234", "1234.56", or "1,234.56". Rows that fail to
 * parse are skipped and counted; the user sees how many were imported vs.
 * rejected. quantity defaults to 1; packaging defaults to 0; name defaults
 * to "Product N".
 */

import { useState } from "react";
import type { ProductInput } from "../lib/types";
import { newId } from "../lib/defaults";
import { parsePaisa, type Paisa } from "../lib/money";
import { Card } from "./ui/Card";

export interface BulkImportProps {
  onImport: (products: ProductInput[]) => void;
}

const HEADER_KEYS = ["name", "sellingprice", "costprice", "quantity", "packagingcost"] as const;

function splitLine(line: string): string[] {
  // Simple CSV/TSV: prefer tab, fall back to comma.
  if (line.includes("\t")) return line.split("\t");
  return line.split(",").map((s) => s.trim());
}

function parseRow(cells: string[], idx: number): ProductInput | null {
  const name = cells[0]?.trim() || `Product ${idx + 1}`;
  const sellRaw = cells[1] ?? "0";
  const costRaw = cells[2] ?? "0";
  const qtyRaw = cells[3] ?? "1";
  const packRaw = cells[4] ?? "0";

  const sell = parsePaisa(sellRaw);
  const cost = parsePaisa(costRaw);
  const pack = parsePaisa(packRaw);
  if (sell === null || cost === null || pack === null) return null;

  const qty = Math.max(1, Math.floor(Number(qtyRaw) || 1));
  if (!Number.isFinite(qty) || qty < 1) return null;

  return {
    id: newId("bulk"),
    name,
    sellingPrice: sell,
    costPrice: cost,
    quantity: qty,
    packagingCost: pack as Paisa,
  };
}

export function BulkImport({ onImport }: BulkImportProps) {
  const [text, setText] = useState("");
  const [report, setReport] = useState<{ ok: number; skipped: number } | null>(null);

  function importNow() {
    const lines = text
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l.length > 0);
    if (lines.length === 0) {
      setReport({ ok: 0, skipped: 0 });
      return;
    }

    // Detect and drop a header row.
    let dataLines = lines;
    const firstCells = splitLine(lines[0]!).map((c) => c.toLowerCase());
    if (firstCells.some((c) => HEADER_KEYS.includes(c as (typeof HEADER_KEYS)[number]))) {
      dataLines = lines.slice(1);
    }

    const ok: ProductInput[] = [];
    let skipped = 0;
    dataLines.forEach((line, idx) => {
      const cells = splitLine(line);
      const product = parseRow(cells, idx);
      if (product) ok.push(product);
      else skipped += 1;
    });

    onImport(ok);
    setReport({ ok: ok.length, skipped });
    setText("");
  }

  return (
    <Card
      title="Bulk Import"
      subtitle="Paste rows: name, sellingPrice, costPrice, quantity, packagingCost"
    >
      <div className="grid gap-3">
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={5}
          spellCheck={false}
          placeholder={"Name\tSelling\tCost\tQty\tPackaging\nPhone Case\t500\t180\t1\t25\nUSB-C Cable\t800\t350\t2\t30"}
          className="w-full resize-y rounded-lg border border-slate-300 bg-white p-3 font-mono text-xs shadow-sm outline-none transition focus:border-brand-400 focus:ring-2 focus:ring-brand-100"
        />
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={importNow}
            disabled={!text.trim()}
            className="rounded-lg bg-brand-500 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-600 disabled:cursor-not-allowed disabled:bg-slate-300"
          >
            Import rows
          </button>
          {report && (
            <p className="text-xs text-slate-500">
              Imported <strong className="text-slate-700">{report.ok}</strong>
              {report.skipped > 0 && (
                <>
                  {" "}· skipped <strong className="text-red-500">{report.skipped}</strong> malformed
                </>
              )}
            </p>
          )}
        </div>
        <p className="text-[11px] text-slate-400">
          Accepts TSV (tab-separated, e.g. pasted from Sheets/Excel) or CSV.
          Money accepts <code>1234</code>, <code>1234.56</code>, or
          <code> 1,234.56</code>. Quantity defaults to 1, packaging to 0.
        </p>
      </div>
    </Card>
  );
}
