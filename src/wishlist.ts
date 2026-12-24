import { useEffect, useState } from "react";
import type { Product } from "./types";

const KEY = "marketplace.wishlist";

/** Wishlist of product ids, persisted in localStorage. Returns the set + toggle. */
export function useWishlist() {
  const [ids, setIds] = useState<number[]>(() => {
    try {
      const parsed = JSON.parse(localStorage.getItem(KEY) ?? "[]");
      return Array.isArray(parsed) ? parsed.filter((n) => typeof n === "number") : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    localStorage.setItem(KEY, JSON.stringify(ids));
  }, [ids]);

  const toggle = (product: Product) =>
    setIds((prev) => (prev.includes(product.id) ? prev.filter((id) => id !== product.id) : [...prev, product.id]));

  return { ids, toggle, has: (id: number) => ids.includes(id) };
}
