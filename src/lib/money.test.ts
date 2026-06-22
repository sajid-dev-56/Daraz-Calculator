import { describe, it, expect } from "vitest";
import {
  paisa,
  parsePaisa,
  formatPKR,
  formatPKRLabel,
  percentOf,
  safeDiv,
  roundPaisa,
  ceilUnits,
} from "./money";

describe("paisa", () => {
  it("brands integers unchanged at runtime", () => {
    expect(paisa(0)).toBe(0);
    expect(paisa(1050)).toBe(1050);
  });

  it("rejects non-integers", () => {
    expect(() => paisa(1.5)).toThrow(RangeError);
    expect(() => paisa(NaN)).toThrow(RangeError);
  });
});

describe("parsePaisa", () => {
  it("parses whole rupees", () => {
    expect(parsePaisa("0")).toBe(0);
    expect(parsePaisa("1")).toBe(100);
    expect(parsePaisa("1234")).toBe(123400);
  });

  it("parses paisa with 2 fractional digits", () => {
    expect(parsePaisa("1234.5")).toBe(123450);
    expect(parsePaisa("12.34")).toBe(1234);
    expect(parsePaisa("0.99")).toBe(99);
  });

  it("pads a single fractional digit ('1.2' => 20 paisa)", () => {
    expect(parsePaisa("1.2")).toBe(120);
    expect(parsePaisa("0.5")).toBe(50);
  });

  it("strips thousand separators", () => {
    expect(parsePaisa("1,234")).toBe(123400);
    expect(parsePaisa("1,234.56")).toBe(123456);
    expect(parsePaisa("1,00,000")).toBe(10_000_000); // tolerates Indian grouping too
  });

  it("treats empty/whitespace as zero", () => {
    expect(parsePaisa("")).toBe(0);
    expect(parsePaisa("   ")).toBe(0);
  });

  it("rejects negatives with null (business rule: non-negative)", () => {
    expect(parsePaisa("-1")).toBeNull();
    expect(parsePaisa("-0.01")).toBeNull();
  });

  it("rejects malformed input", () => {
    expect(parsePaisa("abc")).toBeNull();
    expect(parsePaisa("1.234")).toBeNull(); // too many fractional digits
    expect(parsePaisa("1.2.3")).toBeNull();
    expect(parsePaisa(".5")).toBeNull(); // missing integer part per our regex
    expect(parsePaisa("1e3")).toBeNull();
  });
});

describe("formatPKR", () => {
  it("formats with 2 decimals and thousand separators", () => {
    expect(formatPKR(0)).toBe("0.00");
    expect(formatPKR(123456)).toBe("1,234.56");
    expect(formatPKR(100000)).toBe("1,000.00");
    expect(formatPKR(99)).toBe("0.99");
    expect(formatPKR(5)).toBe("0.05");
  });

  it("pads paisa to 2 digits", () => {
    expect(formatPKR(120)).toBe("1.20");
    expect(formatPKR(105)).toBe("1.05");
    expect(formatPKR(100)).toBe("1.00");
  });

  it("renders losses with a leading minus", () => {
    expect(formatPKR(-123456)).toBe("-1,234.56");
    expect(formatPKR(-50)).toBe("-0.50");
  });

  it("floors fractional paisa defensively (no float garbage in output)", () => {
    // Callers should pass integer paisa, but fractional derived values must
    // render cleanly — never expose float error like "1.23.900000000000006".
    expect(formatPKR(123.9)).toBe("1.23");
    expect(formatPKR(199.999999)).toBe("1.99");
    expect(formatPKR(-123.9)).toBe("-1.23");
  });
});

describe("formatPKRLabel", () => {
  it("prefixes PKR", () => {
    expect(formatPKRLabel(123456)).toBe("PKR 1,234.56");
  });
});

describe("percentOf", () => {
  it("computes percent with per-line paisa rounding", () => {
    expect(percentOf(paisa(1000), 4)).toBe(40); // 4% of 10.00 = 0.40
    expect(percentOf(paisa(123456), 1.5)).toBe(1852); // 1.5% of 1234.56 = 18.5184 -> 18.52
  });

  it("rounds half away from zero with epsilon defeat", () => {
    // 2.005 * 100 paisa -> 200.5 paisa, must round to 201 not 200.
    expect(percentOf(paisa(20050), 1)).toBe(201);
  });

  it("handles 0% and 0 base", () => {
    expect(percentOf(paisa(1000), 0)).toBe(0);
    expect(percentOf(paisa(0), 5)).toBe(0);
  });
});

describe("safeDiv", () => {
  it("divides normally", () => {
    expect(safeDiv(10, 2)).toBe(5);
    expect(safeDiv(1, 3)).toBeCloseTo(0.3333, 4);
  });

  it("returns 0 on divide-by-zero (no Infinity/NaN)", () => {
    expect(safeDiv(100, 0)).toBe(0);
    expect(safeDiv(0, 0)).toBe(0);
  });

  it("returns 0 on non-finite inputs", () => {
    expect(safeDiv(Infinity, 2)).toBe(0);
    expect(safeDiv(10, NaN)).toBe(0);
  });
});

describe("roundPaisa", () => {
  it("rounds half away from zero", () => {
    expect(roundPaisa(2.5)).toBe(3);
    expect(roundPaisa(2.4)).toBe(2);
    expect(roundPaisa(200.5)).toBe(201);
  });

  it("returns integer paisa", () => {
    const r = roundPaisa(123.4);
    expect(Number.isInteger(r)).toBe(true);
  });
});

describe("ceilUnits", () => {
  it("rounds up to whole units", () => {
    expect(ceilUnits(1.1)).toBe(2);
    expect(ceilUnits(10)).toBe(10);
    expect(ceilUnits(0.01)).toBe(1);
  });

  it("returns 0 for non-positive or non-finite values", () => {
    expect(ceilUnits(0)).toBe(0);
    expect(ceilUnits(-5)).toBe(0);
    expect(ceilUnits(Infinity)).toBe(0);
    expect(ceilUnits(NaN)).toBe(0);
  });
});
