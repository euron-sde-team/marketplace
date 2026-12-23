import { useEffect, useState } from "react";
import { api } from "../api";
import { money, priceOf, type Product, type Variant } from "../types";

export function ProductArt({ title }: { title: string }) {
  const hue = [...title].reduce((a, c) => a + c.charCodeAt(0), 0) % 360;
  return (
    <div
      className="flex h-44 items-end p-4"
      style={{
        background: `linear-gradient(135deg, hsl(${hue} 45% 88%), hsl(${(hue + 40) % 360} 40% 78%))`,
      }}
      aria-hidden
    >
      <span className="font-display text-4xl text-ink/30 select-none">
        {title.split(" ").slice(0, 2).map((w) => w[0]).join("")}
      </span>
    </div>
  );
}

export function ProductCard({
  product,
  onSelect,
}: {
  product: Product;
  onSelect: (p: Product) => void;
}) {
  const cheapest = Math.min(...product.variants.map(priceOf));
  const anyDiscount = product.variants.some((v) => v.discount_percent > 0);
  const inStock = product.variants.some((v) => v.stock > 0);
  return (
    <button
      onClick={() => onSelect(product)}
      className="card group overflow-hidden text-left transition hover:shadow-lift hover:-translate-y-0.5"
    >
      <div className="relative">
        <ProductArt title={product.title} />
        {anyDiscount && (
          <span className="badge absolute left-3 top-3 bg-clay text-white">Sale</span>
        )}
        {!inStock && (
          <span className="badge absolute left-3 top-3 bg-ink text-paper">Sold out</span>
        )}
      </div>
      <div className="p-4">
        <p className="text-xs font-semibold uppercase tracking-wider text-brand-deep">
          {product.category}
        </p>
        <h3 className="mt-1 font-display text-lg leading-snug">{product.title}</h3>
        <p className="mt-2 text-base font-semibold">
          {money(cheapest)}
          <span className="ml-1 text-xs font-normal text-ink-soft">
            · {product.variants.length} variant{product.variants.length !== 1 ? "s" : ""}
          </span>
        </p>
      </div>
    </button>
  );
}

export function Storefront({
  onSelect,
}: {
  onSelect: (p: Product) => void;
}) {
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<string | null>(null);
  const [sort, setSort] = useState("newest");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api.get<{ name: string }[]>("/catalog/categories")
      .then((rows) => setCategories(rows.map((r) => r.name)))
      .catch(() => setCategories([]));
  }, []);

  useEffect(() => {
    const t = setTimeout(async () => {
      setLoading(true);
      setError(null);
      const params = new URLSearchParams({ sort });
      if (query.trim()) params.set("q", query.trim());
      if (category) params.set("category", category);
      try {
        setProducts(await api.get<Product[]>(`/catalog/products?${params}`));
      } catch (e) {
        setError(e instanceof Error ? e.message : "Failed to load products");
      } finally {
        setLoading(false);
      }
    }, 250);
    return () => clearTimeout(t);
  }, [query, category, sort]);

  return (
    <div>
      <section className="relative overflow-hidden rounded-3xl bg-ink text-paper px-8 py-12 sm:px-12">
        <div
          className="pointer-events-none absolute -right-10 -top-16 h-64 w-64 rounded-full bg-brand/30 blur-3xl"
          aria-hidden
        />
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-brand-soft">
          Multi-vendor marketplace
        </p>
        <h1 className="font-display mt-3 max-w-xl text-4xl leading-tight sm:text-5xl">
          Good goods, from independent sellers.
        </h1>
        <p className="mt-3 max-w-lg text-paper/75">
          Browse every store in one place. Checkout once — orders split
          automatically to each seller, with their own shipping.
        </p>
        <form
          className="mt-6 flex max-w-lg gap-2"
          onSubmit={(e) => e.preventDefault()}
        >
          <input
            className="flex-1 rounded-full border border-white/20 bg-white/10 px-5 py-3 text-sm text-paper placeholder:text-paper/50 focus:outline-none focus:ring-2 focus:ring-brand-soft"
            placeholder="Search products…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <button type="submit" className="btn bg-paper text-ink hover:bg-brand-soft">
            Search
          </button>
        </form>
      </section>

      <div className="mt-8 flex flex-wrap items-center gap-2">
        <button
          className={`chip ${!category ? "chip-active" : ""}`}
          onClick={() => setCategory(null)}
        >
          All
        </button>
        {categories.map((c) => (
          <button
            key={c}
            className={`chip ${category === c ? "chip-active" : ""}`}
            onClick={() => setCategory(category === c ? null : c)}
          >
            {c}
          </button>
        ))}
        <label className="ml-auto flex items-center gap-2 text-sm text-ink-soft">
          Sort
          <select
            className="input w-auto py-1.5"
            value={sort}
            onChange={(e) => setSort(e.target.value)}
          >
            <option value="newest">Newest</option>
            <option value="price_asc">Price: low to high</option>
            <option value="price_desc">Price: high to low</option>
          </select>
        </label>
      </div>

      {error && <p className="mt-8 text-clay">{error}</p>}
      {loading ? (
        <p className="mt-10 text-ink-soft">Loading the shelves…</p>
      ) : products.length === 0 ? (
        <div className="card mt-8 p-10 text-center">
          <p className="font-display text-xl">Nothing here yet</p>
          <p className="mt-1 text-sm text-ink-soft">
            Try a different search or category — sellers add new stock all the time.
          </p>
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {products.map((p) => (
            <ProductCard key={p.id} product={p} onSelect={onSelect} />
          ))}
        </div>
      )}
    </div>
  );
}

export function ProductDetail({
  product,
  onBack,
  onAdd,
}: {
  product: Product;
  onBack: () => void;
  onAdd: (variant: Variant, quantity: number) => void;
}) {
  const [selected, setSelected] = useState<Variant | null>(product.variants[0] ?? null);
  const [quantity, setQuantity] = useState(1);
  const [added, setAdded] = useState(false);

  useEffect(() => {
    setSelected(product.variants[0] ?? null);
    setQuantity(1);
    setAdded(false);
  }, [product]);

  return (
    <div className="animate-rise">
      <button onClick={onBack} className="text-sm font-semibold text-ink-soft hover:text-ink">
        ← Back to storefront
      </button>
      <div className="mt-4 grid gap-8 lg:grid-cols-2">
        <div className="overflow-hidden rounded-3xl border border-line">
          <ProductArt title={product.title} />
        </div>
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-brand-deep">
            {product.category} · Store #{product.seller_id}
          </p>
          <h1 className="font-display mt-2 text-4xl leading-tight">{product.title}</h1>
          <p className="mt-4 text-ink-soft leading-relaxed">{product.description}</p>

          {selected && (
            <p className="mt-6 text-3xl font-semibold">
              {money(priceOf(selected))}
              {selected.discount_percent > 0 && (
                <span className="ml-3 text-base font-normal text-ink-soft line-through">
                  {money(selected.price_cents)}
                </span>
              )}
              {selected.discount_percent > 0 && (
                <span className="badge ml-3 bg-clay text-white">
                  {selected.discount_percent}% off
                </span>
              )}
            </p>
          )}

          <fieldset className="mt-6">
            <legend className="label">Options</legend>
            <div className="flex flex-wrap gap-2">
              {product.variants.map((v) => (
                <button
                  key={v.id}
                  onClick={() => setSelected(v)}
                  disabled={v.stock === 0}
                  className={`chip ${selected?.id === v.id ? "chip-active" : ""} disabled:opacity-40`}
                >
                  {v.size !== "-" && v.size !== "" ? `Size ${v.size}` : ""}
                  {v.color !== "-" && v.color !== "" ? `${v.size ? " · " : ""}${v.color}` : ""}
                  {!v.size || v.size === "-" ? v.sku : ""}
                  {v.stock === 0 ? " · Sold out" : ""}
                </button>
              ))}
            </div>
          </fieldset>

          {selected && selected.stock > 0 ? (
            <div className="mt-6 flex items-center gap-3">
              <div className="flex items-center rounded-full border border-line">
                <button
                  className="px-4 py-2 font-semibold"
                  onClick={() => setQuantity(Math.max(1, quantity - 1))}
                  aria-label="Decrease quantity"
                >
                  −
                </button>
                <span className="w-8 text-center text-sm font-semibold">{quantity}</span>
                <button
                  className="px-4 py-2 font-semibold"
                  onClick={() => setQuantity(Math.min(selected.stock, quantity + 1))}
                  aria-label="Increase quantity"
                >
                  +
                </button>
              </div>
              <button
                className="btn-primary flex-1 sm:flex-none"
                onClick={() => {
                  onAdd(selected, quantity);
                  setAdded(true);
                }}
              >
                {added ? "Added to cart ✓" : "Add to cart"}
              </button>
              <span className="text-sm text-ink-soft">{selected.stock} in stock</span>
            </div>
          ) : (
            <p className="mt-6 rounded-xl bg-cream px-4 py-3 text-sm text-ink-soft">
              This option is sold out. Try another variant, or check back soon.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
