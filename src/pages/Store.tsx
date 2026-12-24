import { useEffect, useState } from "react";
import { api } from "../api";
import { ErrorNote, LoadingNote, ProductThumb, SectionTitle, TrustRow } from "../components/ui";
import { I } from "../components/icons";
import { StoreAvatar } from "../components/art";
import { type Product, type Variant } from "../types";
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
  onQuickAdd,
  wishlist,
}: {
  sellerId: number;
  onSelect: (p: Product) => void;
  go: (v: View) => void;
  onQuickAdd?: (product: Product, variant: Variant) => void;
  wishlist?: { ids: number[]; toggle: (p: Product) => void };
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
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink-soft hover:text-ink">
        <I.arrowLeft className="h-4 w-4" /> All stores
      </button>
      <section className="mt-4 overflow-hidden rounded-3xl border border-line bg-cream">
        <div className="flex flex-wrap items-center gap-5 p-6 sm:p-8">
          <StoreAvatar name={data.seller.store_name} className="h-20 w-20 rounded-2xl text-3xl" />
          <div className="min-w-0">
            <p className="kicker"><I.store className="h-4 w-4" /> Independent store</p>
            <h1 className="font-display mt-1 text-3xl font-semibold tracking-tight sm:text-4xl">
              {data.seller.store_name}
            </h1>
            <p className="mt-1 text-sm text-ink-soft">
              {data.seller.description || "An independent seller on this marketplace."}
            </p>
            <p className="mt-1.5 inline-flex items-center gap-1.5 text-xs font-semibold text-ink-soft">
              <I.check className="h-3.5 w-3.5 text-emerald-700" /> Verified seller
              <span aria-hidden>·</span>
              {data.products.length} live product{data.products.length !== 1 ? "s" : ""}
            </p>
          </div>
          {data.products[0] && (
            <span className="ml-auto hidden shrink-0 overflow-hidden rounded-2xl border border-line md:block">
              <ProductThumb title={data.products[0].title} category={data.products[0].category} className="h-28 w-40" />
            </span>
          )}
        </div>
      </section>
      <div className="mt-8">
        <SectionTitle action={<span className="text-sm text-ink-soft">From this store</span>}>
          Shop {data.seller.store_name}
        </SectionTitle>
      </div>

      {data.products.length === 0 ? (
        <p className="mt-10 rounded-2xl bg-cream p-8 text-center text-sm text-ink-soft">
          This store hasn&apos;t listed anything yet.
        </p>
      ) : (
        <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {data.products.map((p) => (
            <ProductCard
              key={p.id}
              product={p}
              onSelect={onSelect}
              onQuickAdd={onQuickAdd}
              wishlisted={wishlist?.ids.includes(p.id)}
              onToggleWishlist={wishlist?.toggle}
            />
          ))}
        </div>
      )}
      <div className="mt-12">
        <TrustRow />
      </div>
    </div>
  );
}
