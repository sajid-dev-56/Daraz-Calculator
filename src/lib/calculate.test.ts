import { describe, it, expect } from "vitest";
import { paisa } from "./money";
import {
  calculateProduct,
  summarize,
  resolveShipping,
  computeShippingBorne,
  calculateInvestment,
  investmentBreakEven,
} from "./calculate";
import { DEFAULT_CONFIG } from "./defaults";
import type {
  CalcConfig,
  ProductInput,
  InvestmentPeriod,
} from "./types";

/** Build a config from the default, overriding select fields. */
function cfg(overrides: Partial<CalcConfig> = {}): CalcConfig {
  return {
    fees: { ...DEFAULT_CONFIG.fees, ...overrides.fees },
    tax: { ...DEFAULT_CONFIG.tax, ...overrides.tax },
    shipping: { ...DEFAULT_CONFIG.shipping, ...overrides.shipping },
  };
}

/** Minimal product builder in paisa. */
function product(p: Partial<ProductInput> = {}): ProductInput {
  return {
    id: p.id ?? "p1",
    name: p.name ?? "Test Product",
    sellingPrice: p.sellingPrice ?? paisa(100000), // PKR 1000.00
    costPrice: p.costPrice ?? paisa(60000), // PKR 600.00
    quantity: p.quantity ?? 1,
    packagingCost: p.packagingCost ?? paisa(0),
  };
}

describe("calculateProduct — top-line & cost", () => {
  it("computes gross and totalCost from unit price * quantity", () => {
    const r = calculateProduct(product({ quantity: 3 }), cfg());
    expect(r.gross).toBe(paisa(300000)); // 1000 * 3
    expect(r.totalCost).toBe(paisa(180000)); // 600 * 3
    expect(r.quantity).toBe(3);
  });
});

describe("calculateProduct — fees", () => {
  it("computes commission and payment fee as percent of gross, rounded per-line", () => {
    const c = cfg({
      fees: { commissionPct: 4, paymentFeePct: 1.5, marketplaceFixedFee: paisa(0) },
    });
    // gross = 1000.00 = 100000 paisa
    const r = calculateProduct(product(), c);
    expect(r.commission).toBe(4000); // 4% of 100000 = 4000
    expect(r.paymentFee).toBe(1500); // 1.5% of 100000 = 1500
  });

  it("per-line paisa rounding on commission (half-up with epsilon)", () => {
    // gross = 2.005 * 100 ... use gross that yields x.5 paisa commission at 1%.
    // sellingPrice 20050 paisa (PKR 200.50), qty 1 -> gross 20050, 1% = 200.5 -> 201.
    const c = cfg({
      fees: { commissionPct: 1, paymentFeePct: 0, marketplaceFixedFee: paisa(0) },
    });
    const r = calculateProduct(product({ sellingPrice: paisa(20050) }), c);
    expect(r.commission).toBe(201); // rounds 200.5 up
  });

  it("adds the fixed marketplace fee per order", () => {
    const c = cfg({
      fees: {
        commissionPct: 0,
        paymentFeePct: 0,
        marketplaceFixedFee: paisa(2000),
      },
    });
    const r = calculateProduct(product(), c);
    expect(r.marketplaceFee).toBe(2000);
    expect(r.totalFees).toBe(2000); // no other fees, buyer pays shipping, no gst/packaging
  });

  it("scales packaging with quantity", () => {
    const c = cfg();
    const r = calculateProduct(
      product({ quantity: 4, packagingCost: paisa(2500) }),
      c,
    );
    expect(r.packaging).toBe(10000); // 2500 * 4
  });
});

describe("calculateProduct — shipping", () => {
  it("seller bears shipping when payer is seller", () => {
    const c = cfg({
      shipping: { shippingCost: paisa(15000), payer: "seller", freeShipping: false },
    });
    const r = calculateProduct(product(), c);
    expect(r.shippingBorne).toBe(15000);
  });

  it("buyer pays by default (shippingBorne = 0)", () => {
    const c = cfg({
      shipping: { shippingCost: paisa(15000), payer: "buyer", freeShipping: false },
    });
    const r = calculateProduct(product(), c);
    expect(r.shippingBorne).toBe(0);
  });

  it("free shipping forces seller to bear cost even if payer is buyer", () => {
    const c = cfg({
      shipping: { shippingCost: paisa(15000), payer: "buyer", freeShipping: true },
    });
    const r = calculateProduct(product(), c);
    expect(r.shippingBorne).toBe(15000);
  });

  it("per-line shipping override beats global config", () => {
    const c = cfg({
      shipping: { shippingCost: paisa(15000), payer: "buyer", freeShipping: false },
    });
    const r = calculateProduct(product(), c, {
      payer: "seller",
      shippingCost: paisa(25000),
    });
    expect(r.shippingBorne).toBe(25000);
  });
});

describe("calculateProduct — tax (GST + WHT)", () => {
  it("computes GST as percent of gross", () => {
    const c = cfg({ tax: { gstPct: 15, whtPct: 0 } });
    const r = calculateProduct(product(), c); // gross 100000
    expect(r.gst).toBe(15000); // 15% of 100000
  });

  it("WHT is deducted from payout, not from business profit", () => {
    // Same product, only WHT differs. netProfit must be identical; netPayout
    // must drop by exactly the WHT amount.
    const base = calculateProduct(
      product(),
      cfg({ tax: { gstPct: 0, whtPct: 0 } }),
    );
    const withWht = calculateProduct(
      product(),
      cfg({ tax: { gstPct: 0, whtPct: 5 } }),
    );

    expect(withWht.netProfit).toBe(base.netProfit); // business P&L unaffected
    expect(withWht.wht).toBe(percentOfPayout(withWht.payout, 5));
    expect(withWht.netPayout).toBe(withWht.payout - withWht.wht);
    // netPayout is strictly less than the no-WHT case by the WHT amount.
    expect(base.netPayout - withWht.netPayout).toBe(withWht.wht);
  });

  function percentOfPayout(payout: number, pct: number): number {
    return Math.round((payout * pct) / 100 + Number.EPSILON);
  }
});

describe("calculateProduct — profit, margin, ROI, break-even", () => {
  it("computes a hand-checked net profit and margin", () => {
    // Setup: sell 1000, cost 600, commission 4% (40), payment 1.5% (15),
    // fixed 0, buyer pays shipping, no GST, no packaging, no WHT.
    const r = calculateProduct(
      product({ sellingPrice: paisa(100000), costPrice: paisa(60000) }),
      cfg({
        fees: { commissionPct: 4, paymentFeePct: 1.5, marketplaceFixedFee: paisa(0) },
        tax: { gstPct: 0, whtPct: 0 },
        shipping: { shippingCost: paisa(15000), payer: "buyer", freeShipping: false },
      }),
    );
    // gross 100000 - cost 60000 - fees(4000+1500+0+0+0+0)=5500 -> 34500
    expect(r.netProfit).toBe(34500);
    // margin = 34500/100000 * 100 = 34.5
    expect(r.marginPct).toBeCloseTo(34.5, 5);
    // investment = cost 60000 + packaging 0 = 60000; roi = 34500/60000*100 = 57.5
    expect(r.totalInvestment).toBe(60000);
    expect(r.roiPct).toBeCloseTo(57.5, 5);
    // break-even: investment/perUnitProfit = 60000/34500 = 1.739 -> ceil 2
    expect(r.breakEvenUnits).toBe(2);
  });

  it("includes packaging in the investment base", () => {
    const r = calculateProduct(
      product({ costPrice: paisa(60000), packagingCost: paisa(5000) }),
      cfg(),
    );
    expect(r.totalInvestment).toBe(65000); // 60000 + 5000
  });

  it("detects a loss (negative profit, negative margin)", () => {
    const r = calculateProduct(
      product({ sellingPrice: paisa(50000), costPrice: paisa(60000) }),
      cfg(),
    );
    expect(r.netProfit).toBeLessThan(0);
    expect(r.marginPct).toBeLessThan(0);
    expect(r.roiPct).toBeLessThan(0);
    expect(r.breakEvenUnits).toBe(0); // can't break even on a loss
  });
});

describe("calculateProduct — divide-by-zero safety", () => {
  it("zero selling price yields 0 margin/roi (no NaN/Infinity)", () => {
    const r = calculateProduct(product({ sellingPrice: paisa(0) }), cfg());
    expect(r.gross).toBe(0);
    expect(r.marginPct).toBe(0);
    expect(Number.isFinite(r.marginPct)).toBe(true);
  });

  it("zero cost AND zero packaging yields 0 roi (no NaN/Infinity)", () => {
    const r = calculateProduct(
      product({ costPrice: paisa(0), packagingCost: paisa(0) }),
      cfg(),
    );
    expect(r.totalInvestment).toBe(0);
    expect(r.roiPct).toBe(0);
    expect(Number.isFinite(r.roiPct)).toBe(true);
    expect(r.breakEvenUnits).toBe(0);
  });

  it("zero quantity yields zeros across the board (no NaN)", () => {
    const r = calculateProduct(product({ quantity: 0 }), cfg());
    expect(r.gross).toBe(0);
    expect(r.totalCost).toBe(0);
    expect(r.netProfit).toBe(0);
    expect(r.marginPct).toBe(0);
    expect(r.roiPct).toBe(0);
    expect(r.perUnitProfit).toBe(0);
    expect(r.breakEvenUnits).toBe(0);
  });
});

describe("resolveShipping / computeShippingBorne", () => {
  it("returns global config when no override", () => {
    const s = resolveShipping(DEFAULT_CONFIG.shipping);
    expect(s).toEqual(DEFAULT_CONFIG.shipping);
  });

  it("merges overrides partially", () => {
    const s = resolveShipping(DEFAULT_CONFIG.shipping, { payer: "seller" });
    expect(s.payer).toBe("seller");
    expect(s.shippingCost).toBe(DEFAULT_CONFIG.shipping.shippingCost);
  });

  it("computeShippingBorne returns 0 when buyer pays and no free shipping", () => {
    expect(
      computeShippingBorne({ shippingCost: paisa(15000), payer: "buyer", freeShipping: false }),
    ).toBe(0);
  });
});

describe("summarize — bulk aggregation", () => {
  it("sums every money field and counts units", () => {
    const config = cfg();
    const a = calculateProduct(
      product({ id: "a", quantity: 2, sellingPrice: paisa(100000), costPrice: paisa(60000) }),
      config,
    );
    const b = calculateProduct(
      product({ id: "b", quantity: 1, sellingPrice: paisa(50000), costPrice: paisa(30000) }),
      config,
    );
    const s = summarize([a, b]);

    expect(s.count).toBe(2);
    expect(s.totalUnits).toBe(3);
    expect(s.gross).toBe(a.gross + b.gross); // 200000 + 50000 = 250000
    expect(s.totalCost).toBe(a.totalCost + b.totalCost);
    expect(s.commission).toBe(a.commission + b.commission);
    expect(s.totalFees).toBe(a.totalFees + b.totalFees);
    expect(s.netProfit).toBe(a.netProfit + b.netProfit);
  });

  it("blended margin = total netProfit / total gross", () => {
    const config = cfg();
    const a = calculateProduct(
      product({ id: "a", quantity: 1, sellingPrice: paisa(100000), costPrice: paisa(50000) }),
      config,
    );
    const b = calculateProduct(
      product({ id: "b", quantity: 1, sellingPrice: paisa(100000), costPrice: paisa(80000) }),
      config,
    );
    const s = summarize([a, b]);
    const expectedMargin = ((a.netProfit + b.netProfit) / (a.gross + b.gross)) * 100;
    expect(s.marginPct).toBeCloseTo(expectedMargin, 5);
  });

  it("blended ROI = total netProfit / total investment", () => {
    const config = cfg();
    const a = calculateProduct(
      product({ id: "a", quantity: 1, sellingPrice: paisa(100000), costPrice: paisa(50000) }),
      config,
    );
    const b = calculateProduct(
      product({ id: "b", quantity: 1, sellingPrice: paisa(100000), costPrice: paisa(80000) }),
      config,
    );
    const s = summarize([a, b]);
    const expectedRoi = ((a.netProfit + b.netProfit) / (a.totalInvestment + b.totalInvestment)) * 100;
    expect(s.roiPct).toBeCloseTo(expectedRoi, 5);
  });

  it("empty list yields all-zero summary (no NaN)", () => {
    const s = summarize([]);
    expect(s.count).toBe(0);
    expect(s.gross).toBe(0);
    expect(s.netProfit).toBe(0);
    expect(s.marginPct).toBe(0);
    expect(s.roiPct).toBe(0);
    expect(Number.isFinite(s.marginPct)).toBe(true);
    expect(Number.isFinite(s.roiPct)).toBe(true);
  });
});

describe("calculateInvestment / investmentBreakEven", () => {
  const period: InvestmentPeriod = {
    id: "per1",
    label: "June 2026",
    capitalInvested: paisa(100000), // PKR 1000.00
    returns: paisa(125000), // PKR 1250.00
    createdAt: 0,
  };

  it("computes P&L and ROI%", () => {
    const r = calculateInvestment(period);
    expect(r.pnl).toBe(25000); // 1250 - 1000 in paisa
    expect(r.roiPct).toBeCloseTo(25, 5); // 25000/100000*100
  });

  it("reports a loss as negative P&L and ROI", () => {
    const r = calculateInvestment({ ...period, returns: paisa(80000) });
    expect(r.pnl).toBe(-20000);
    expect(r.roiPct).toBe(-20);
  });

  it("ROI is divide-by-zero safe on zero capital", () => {
    const r = calculateInvestment({ ...period, capitalInvested: paisa(0) });
    expect(r.roiPct).toBe(0);
    expect(Number.isFinite(r.roiPct)).toBe(true);
  });

  it("break-even = ceil(capital / returns) when profitable", () => {
    // 1000 capital / 1250 returns per period = 0.8 -> ceil 1
    expect(investmentBreakEven(period)).toBe(1);
    // 1000 capital, 2000 returns -> 0.5 -> ceil 1
    expect(investmentBreakEven({ ...period, returns: paisa(200000) })).toBe(1);
    // 1000 capital, 300 returns -> 3.33 -> ceil 4 (still profitable: returns>capital? no -> 0)
    // NOTE: returns < capital is a loss, so break-even is 0 here. See loss test.
  });

  it("break-even = 0 on loss or zero capital", () => {
    // returns < capital: a loss — cannot recoup at this rate.
    expect(investmentBreakEven({ ...period, returns: paisa(50000) })).toBe(0);
    expect(investmentBreakEven({ ...period, returns: paisa(30000) })).toBe(0);
    expect(
      investmentBreakEven({ ...period, capitalInvested: paisa(0) }),
    ).toBe(0);
  });
});
