import { useEffect, useState } from "react";
import { api } from "../api";
import { ErrorNote, LoadingNote } from "../components/ui";
import { type Product } from "../types";
import { ProductCard } from "./Storefront";
import type { View } from "./Account";

interface StorefrontData {
  seller: { id: number; store_name: string; description: string };
  products: Product[];
}

export function StorefrontPage({
  sellerId,
  onSelect,
  go,
}: {
  sellerId: number;
  onSelect: (p: Product) => void;
  go: (v: View) => void;
}) {
  const [data, setData] = useState<StorefrontData | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api
      .get<StorefrontData>(`/catalog/sellers/${sellerId}/storefront`)
      .then(setData)
      .catch((e) => setError(e instanceof Error ? e.message : "Store not found"));
  }, [sellerId]);

  if (error) return <ErrorNote message={error} />;
  if (!data) return <LoadingNote />;

  return (
    <div className="animate-rise">
      <button onClick={() => go({ name: "storefront" })}
        className="text-sm font-semibold text-ink-soft hover:text-ink">
        ← All stores
      </button>
      <section className="mt-4 flex flex-wrap items-center gap-5 rounded-3xl border border-line bg-cream p-6 sm:p-8">
        <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-ink font-display text-2xl text-paper">
          {data.seller.store_name.slice(0, 1).toUpperCase()}
        </div>
        <div className="min-w-0">
          <h1 className="font-display text-3xl sm:text-4xl">{data.seller.store_name}</h1>
          <p className="mt-1 text-sm text-ink-soft">
            {data.seller.description || "An independent seller on this marketplace."}
          </p>
          <p className="mt-1 text-xs text-ink-soft">
            {data.products.length} live product{data.products.length !== 1 ? "s" : ""}
          </p>
        </div>
      </section>

      {data.products.length === 0 ? (
        <p className="mt-10 text-center text-ink-soft">
          This store hasn&apos;t listed anything yet.
        </p>
      ) : (
        <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {data.products.map((p) => (
            <ProductCard key={p.id} product={p} onSelect={onSelect} />
          ))}
        </div>
      )}
    </div>
  );
}
