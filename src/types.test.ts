import { describe, expect, it } from "vitest";
import { money, priceOf, type Variant } from "./types";

const v = (price_cents: number, discount_percent = 0): Variant => ({
  id: 1,
  sku: "TEST-1",
  size: "-",
  color: "-",
  price_cents,
  discount_percent,
  stock: 5,
});

describe("priceOf", () => {
  it("returns the full price when there is no discount", () => {
    expect(priceOf(v(10000))).toBe(10000);
  });

  it("applies a percentage discount", () => {
    expect(priceOf(v(10000, 10))).toBe(9000);
    expect(priceOf(v(2499, 20))).toBe(1999);
  });

  it("rounds to the nearest cent", () => {
    expect(priceOf(v(999, 33))).toBe(669);
  });

  it("handles a 100% discount", () => {
    expect(priceOf(v(10000, 100))).toBe(0);
  });

  it("handles a zero price", () => {
    expect(priceOf(v(0))).toBe(0);
  });
});

describe("money", () => {
  it("formats cents as rupees", () => {
    expect(money(0)).toBe("₹0.00");
    expect(money(1250)).toBe("₹12.50");
    expect(money(8999)).toBe("₹89.99");
  });

  it("formats large amounts", () => {
    expect(money(1_000_000)).toBe("₹10,000.00");
  });
});
