import { describe, expect, it } from "vitest";
import { money, priceOf, priceRange, type Product, type Variant } from "./types";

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

const p = (variants: Variant[]): Product => ({
  id: 1,
  seller_id: 1,
  title: "Test",
  description: "",
  category: "Gadgets",
  status: "active",
  variants,
});

describe("priceRange", () => {
  it("returns the single price when all variants cost the same", () => {
    expect(priceRange(p([v(10000), v(10000)]))).toEqual({ min: 10000, max: 10000 });
  });

  it("returns min and max discounted prices", () => {
    expect(priceRange(p([v(10000), v(20000, 50)]))).toEqual({ min: 10000, max: 10000 });
    expect(priceRange(p([v(10000), v(20000)]))).toEqual({ min: 10000, max: 20000 });
  });

  it("ignores out-of-stock variants", () => {
    expect(priceRange(p([v(10000, 0), { ...v(5000), stock: 0 }]))).toEqual({ min: 10000, max: 10000 });
  });

  it("falls back to every variant when all are out of stock", () => {
    expect(priceRange(p([{ ...v(10000), stock: 0 }, { ...v(5000), stock: 0 }]))).toEqual({
      min: 5000,
      max: 10000,
    });
  });

  it("returns zero range for a product with no variants", () => {
    expect(priceRange(p([]))).toEqual({ min: 0, max: 0 });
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
