import { useEffect, useMemo, useState } from "react";
import { api } from "../api";
import { bestDiscount, firstInStock, money, priceOf, priceRange, type Product, type Variant } from "../types";
import { I } from "../components/icons";
import { ProductArt } from "../components/art";
import { EmptyState, ErrorNote, LoadingNote, ProductThumb, SectionTitle, TrustRow } from "../components/ui";

export function ProductCard({
  product,
  onSelect,
  onQuickAdd,
  wishlisted = false,
  onToggleWishlist,
}: {
  product: Product;
  onSelect: (p: Product) => void;
  onQuickAdd?: (product: Product, variant: Variant) => void;
  wishlisted?: boolean;
  onToggleWishlist?: (p: Product) => void;
}) {
  const { min, max } = priceRange(product);
  const discount = bestDiscount(product);
  const quick = firstInStock(product);
  const [justAdded, setJustAdded] = useState(false);

  useEffect(() => {
    if (!justAdded) return;
    const t = setTimeout(() => setJustAdded(false), 1500);
    return () => clearTimeout(t);
  }, [justAdded]);

  return (
    <article className="card group relative overflow-hidden transition duration-200 hover:-translate-y-1 hover:shadow-lift">
      <button
        onClick={() => onSelect(product)}
        aria-label={`${product.title} — ${money(min)}`}
        className="block w-full text-left focus-visible:outline-2 focus-visible:outline-brand"
      >
        <ProductThumb title={product.title} category={product.category}>
          {discount > 0 && quick && (
            <span className="badge absolute left-3 top-3 bg-clay text-white shadow-sm">
              −{discount}%
            </span>
          )}
          {!quick && (
            <span className="badge absolute left-3 top-3 bg-ink text-paper shadow-sm">Sold out</span>
          )}
        </ProductThumb>
      </button>

      {onToggleWishlist && (
        <button
          onClick={() => onToggleWishlist(product)}
          aria-pressed={wishlisted}
          aria-label={`${wishlisted ? "Remove" : "Save"} ${product.title} ${wishlisted ? "from" : "to"} wishlist`}
          className={`absolute right-3 top-3 grid h-9 w-9 place-items-center rounded-full border shadow-sm transition ${
            wishlisted
              ? "border-clay bg-clay text-white"
              : "border-line bg-white/90 text-ink hover:border-clay/50 hover:text-clay"
          }`}
        >
          <I.heart className="h-4 w-4" strokeWidth={wishlisted ? 2 : 1.7} />
        </button>
      )}

      <div className="p-4">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-brand-deep">
          {product.category}
        </p>
        <button onClick={() => onSelect(product)} className="mt-1.5 block text-left focus-visible:outline-2 focus-visible:outline-brand">
          <h3 className="line-clamp-2 font-display text-lg font-semibold leading-snug">{product.title}</h3>
        </button>
        <p className="mt-1 line-clamp-1 text-sm text-ink-soft">
          {product.description || "From an independent seller."}
        </p>
        <p className="mt-3 flex flex-wrap items-baseline gap-x-1.5 text-base font-semibold">
          {min === max ? money(min) : `${money(min)} – ${money(max)}`}
          {discount > 0 && (
            <span className="text-xs font-normal text-ink-soft line-through">
              {money(Math.min(...product.variants.map((v) => v.price_cents)))}
            </span>
          )}
          <span className="text-xs font-normal text-ink-soft">
            · {product.variants.length} option{product.variants.length !== 1 ? "s" : ""}
          </span>
        </p>
        {quick && onQuickAdd && (
          <button
            onClick={() => {
              onQuickAdd(product, quick);
              setJustAdded(true);
            }}
            aria-label={`Add ${product.title} (${quick.sku}) to cart`}
            className={`btn ${justAdded ? "btn-dark" : "btn-primary"} btn-sm mt-3 w-full`}
          >
            {justAdded ? (
              <><I.check className="h-4 w-4" /> Added to cart</>
            ) : (
              <><I.bag className="h-4 w-4" /> Quick add — {quick.sku}</>
            )}
          </button>
        )}
      </div>
    </article>
  );
}

const SORTS = [
  { value: "newest", label: "Newest" },
  { value: "price_asc", label: "Price: low to high" },
  { value: "price_desc", label: "Price: high to low" },
];

function CategoryRail({
  categories,
  category,
  onPick,
  counts,
}: {
  categories: string[];
  category: string | null;
  onPick: (c: string | null) => void;
  counts: Record<string, number>;
}) {
  const tiles = [
    { name: null as string | null, label: "All goods", art: "marketplace", bg: "#1c1917", fg: "#fbbf24" },
    ...categories.map((c) => ({
      name: c as string | null,
      label: c,
      art: c,
      bg: ({ Electronics: "#e6e2ee", Home: "#dce9e4", Stationery: "#f0e9d8", Gadgets: "#f2e8dc" } as Record<string, string>)[c] ?? "#f0ece4",
      fg: ({ Electronics: "#5b4f8c", Home: "#4d7c6f", Stationery: "#c98a2e", Gadgets: "#c96f4a" } as Record<string, string>)[c] ?? "#b45309",
    })),
  ];
  return (
    <div className="no-scrollbar -mx-4 flex gap-3 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0" role="group" aria-label="Categories">
      {tiles.map((t) => {
        const active = category === t.name;
        const count = t.name ? counts[t.name] : Object.values(counts).reduce((a, b) => a + b, 0);
        return (
          <button
            key={t.label}
            onClick={() => onPick(t.name)}
            aria-pressed={active}
            className={`relative flex w-[7.5rem] shrink-0 flex-col items-start overflow-hidden rounded-2xl border text-left transition sm:w-40 ${
              active ? "border-ink ring-2 ring-ink/80" : "border-line hover:border-ink/30"
            }`}
          >
            <span className="flex h-24 w-full items-center justify-center sm:h-28" style={{ background: t.bg }}>
              {t.name ? (
                <ProductArt title={t.label} category={t.name} className="h-20 w-20" />
              ) : (
                <span className="grid h-14 w-14 place-items-center rounded-2xl bg-amber-400 text-ink">
                  <I.grid className="h-7 w-7" />
                </span>
              )}
            </span>
            <span className="flex w-full items-center justify-between gap-2 px-3 py-2.5">
              <span className="text-sm font-semibold leading-tight">{t.label}</span>
              <span className="text-xs text-ink-soft">{count}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}

export function Storefront({
  onSelect,
  onQuickAdd,
  wishlist,
  initialWishlistOnly = false,
}: {
  onSelect: (p: Product) => void;
  onQuickAdd: (product: Product, variant: Variant) => void;
  wishlist: { ids: number[]; toggle: (p: Product) => void };
  initialWishlistOnly?: boolean;
}) {
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [query, setQuery] = useState("");
  const [appliedQuery, setAppliedQuery] = useState("");
  const [category, setCategory] = useState<string | null>(null);
  const [wishlistOnly, setWishlistOnly] = useState(initialWishlistOnly);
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
      if (appliedQuery.trim()) params.set("q", appliedQuery.trim());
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
  }, [appliedQuery, category, sort]);

  const featured = useMemo(() => products.find((p) => bestDiscount(p) > 0) ?? products[0], [products]);
  const counts = useMemo(() => {
    const out: Record<string, number> = {};
    for (const p of products) out[p.category] = (out[p.category] ?? 0) + 1;
    return out;
  }, [products]);
  const visible = wishlistOnly ? products.filter((p) => wishlist.ids.includes(p.id)) : products;

  return (
    <div>
      <section className="animate-rise grid overflow-hidden rounded-3xl border border-ink/80 bg-ink text-paper lg:grid-cols-[1.05fr_1fr]">
        <div className="px-6 py-10 sm:px-10 sm:py-12 lg:px-12 lg:py-14">
          <p className="inline-flex items-center gap-1.5 rounded-full border border-white/20 px-3 py-1 text-xs font-semibold uppercase tracking-[0.14em] text-amber-300">
            <I.spark className="h-3.5 w-3.5" /> Multi-vendor marketplace
          </p>
          <h1 className="font-display mt-5 text-4xl font-semibold leading-[1.08] tracking-tight sm:text-5xl">
            Good goods, from
            <br />
            <span className="italic text-amber-300">independent</span> sellers.
          </h1>
          <p className="mt-4 max-w-md leading-relaxed text-paper/75">
            Browse every store in one place. Checkout once — your order splits
            automatically to each seller, with their own shipping.
          </p>
          <form
            className="mt-7 flex max-w-md items-center gap-2 rounded-full border border-white/15 bg-white/10 p-1.5 backdrop-blur"
            onSubmit={(e) => {
              e.preventDefault();
              setAppliedQuery(query);
              document.getElementById("results")?.scrollIntoView({ behavior: "smooth", block: "start" });
            }}
            role="search"
          >
            <I.search className="ml-3 h-5 w-5 shrink-0 text-paper/60" />
            <input
              aria-label="Search products"
              className="min-w-0 flex-1 bg-transparent py-2 text-sm text-paper outline-none placeholder:text-paper/50"
              placeholder="Search shoes, headphones, notebooks…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            <button type="submit" className="btn bg-paper text-ink hover:bg-amber-300">
              Search
            </button>
          </form>
          <div className="mt-7 flex flex-wrap gap-x-6 gap-y-2 text-sm text-paper/70">
            <span className="inline-flex items-center gap-1.5"><I.store className="h-4 w-4 text-amber-300" /> Real stores, verified</span>
            <span className="inline-flex items-center gap-1.5"><I.truck className="h-4 w-4 text-amber-300" /> Per-seller shipping</span>
            <span className="inline-flex items-center gap-1.5"><I.shield className="h-4 w-4 text-amber-300" /> Stock-safe orders</span>
          </div>
        </div>
        {featured && (
          <button
            onClick={() => onSelect(featured)}
            className="relative block min-h-64 overflow-hidden text-left"
            aria-label={`Featured: ${featured.title}`}
          >
            <ProductArt title={featured.title} category={featured.category} className="absolute inset-0 h-full w-full" />
            <span className="absolute left-4 top-4 badge bg-ink text-paper shadow">
              <I.star className="mr-1 h-3 w-3" /> Featured
            </span>
            <span className="absolute inset-x-4 bottom-4 block rounded-2xl bg-paper/95 p-4 shadow-lift">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-brand-deep">
                {featured.category}
              </span>
              <span className="font-display mt-0.5 block text-lg font-semibold leading-snug text-ink">
                {featured.title}
              </span>
              <span className="mt-1 flex items-center justify-between text-sm text-ink">
                <span className="font-semibold">{money(Math.min(...featured.variants.map(priceOf)))}</span>
                <span className="inline-flex items-center gap-1 font-semibold text-brand-deep">
                  Shop now <I.arrowRight className="h-4 w-4" />
                </span>
              </span>
            </span>
          </button>
        )}
      </section>

      <div className="mt-10">
        <SectionTitle action={<span className="text-sm text-ink-soft">{loading ? "Loading…" : `${products.length} product${products.length !== 1 ? "s" : ""}`}</span>}>
          Browse by category
        </SectionTitle>
        <div className="mt-4">
          <CategoryRail categories={categories} category={category} onPick={setCategory} counts={counts} />
        </div>
      </div>

      <div id="results" className="sticky top-16 z-20 -mx-4 mt-8 scroll-mt-24 border-y border-line bg-paper/90 px-4 py-3 backdrop-blur sm:-mx-0 sm:rounded-2xl sm:border sm:px-4 md:top-[4.25rem]">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 rounded-full border border-line bg-white px-3 py-2">
            <I.search className="h-4 w-4 text-ink-soft" />
            <input
              aria-label="Filter products"
              className="w-44 bg-transparent text-sm outline-none placeholder:text-ink-soft/60 sm:w-56"
              placeholder="Filter results…"
              value={appliedQuery}
              onChange={(e) => setAppliedQuery(e.target.value)}
            />
            {appliedQuery && (
              <button
                onClick={() => setAppliedQuery("")}
                aria-label="Clear search"
                className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-cream text-ink-soft hover:text-ink"
              >
                <I.x className="h-3 w-3" />
              </button>
            )}
          </div>
          {wishlistOnly && (
            <button
              onClick={() => setWishlistOnly(false)}
              className="inline-flex items-center gap-1.5 rounded-full bg-ink px-3.5 py-2 text-sm font-medium text-paper"
            >
              <I.heart className="h-4 w-4" /> Wishlist ({wishlist.ids.length})
              <I.x className="h-3.5 w-3.5" />
            </button>
          )}
          <span className="hidden text-sm text-ink-soft md:inline">
            {appliedQuery || category ? "Showing results for your filters" : "All categories"}
          </span>
          <label className="ml-auto flex items-center gap-2 text-sm text-ink-soft">
            <I.filter className="h-4 w-4" /> Sort
            <select
              aria-label="Sort products"
              className="input w-auto py-1.5"
              value={sort}
              onChange={(e) => setSort(e.target.value)}
            >
              {SORTS.map((s) => (
                <option key={s.value} value={s.value}>{s.label}</option>
              ))}
            </select>
          </label>
        </div>
      </div>

      {error && <ErrorNote message={error} />}
      {loading ? (
        <LoadingNote />
      ) : visible.length === 0 ? (
        <EmptyState
          title={wishlistOnly ? "Wishlist is empty" : "Nothing on this shelf"}
          hint={
            wishlistOnly
              ? "Tap the heart on any product to save it here for later."
              : "Try a different search or category — sellers add new stock all the time."
          }
          icon={wishlistOnly ? I.heart : I.search}
          action={
            <button
              className="btn-primary"
              onClick={() => {
                setQuery("");
                setAppliedQuery("");
                setCategory(null);
                setWishlistOnly(false);
              }}
            >
              {wishlistOnly ? "Browse everything" : "Clear filters"}
            </button>
          }
        />
      ) : (
        <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {visible.map((p) => (
            <ProductCard
              key={p.id}
              product={p}
              onSelect={onSelect}
              onQuickAdd={onQuickAdd}
              wishlisted={wishlist.ids.includes(p.id)}
              onToggleWishlist={wishlist.toggle}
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

function variantLabel(v: Variant): string {
  const parts = [
    v.size !== "-" && v.size !== "" ? `Size ${v.size}` : "",
    v.color !== "-" && v.color !== "" ? v.color : "",
  ].filter(Boolean);
  return parts.join(" · ") || v.sku;
}

export function ProductDetail({
  product,
  onBack,
  onAdd,
  onOpenStore,
  wishlisted = false,
  onToggleWishlist,
}: {
  product: Product;
  onBack: () => void;
  onAdd: (variant: Variant, quantity: number) => void;
  onOpenStore: (sellerId: number) => void;
  wishlisted?: boolean;
  onToggleWishlist?: (p: Product) => void;
}) {
  const [selected, setSelected] = useState<Variant | null>(product.variants[0] ?? null);
  const [quantity, setQuantity] = useState(1);
  const [added, setAdded] = useState(false);

  useEffect(() => {
    setSelected(product.variants[0] ?? null);
    setQuantity(1);
    setAdded(false);
  }, [product]);

  const inStock = selected && selected.stock > 0;

  return (
    <div className="animate-rise">
      <button
        onClick={onBack}
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink-soft hover:text-ink"
      >
        <I.arrowLeft className="h-4 w-4" /> Back to storefront
      </button>
      <div className="mt-5 grid items-start gap-8 lg:grid-cols-[1.15fr_1fr]">
        <div className="lg:sticky lg:top-24">
          <div className="card overflow-hidden">
            <ProductArt title={product.title} category={product.category} className="aspect-square w-full sm:aspect-[4/3]" />
          </div>
          <ul className="mt-4 grid grid-cols-3 gap-3 text-center">
            {[
              { icon: I.truck, text: "Per-seller shipping" },
              { icon: I.refresh, text: "Returns available" },
              { icon: I.shield, text: "Verified seller" },
            ].map(({ icon: Icon, text }) => (
              <li key={text} className="card flex flex-col items-center gap-1.5 px-2 py-3 text-xs font-semibold">
                <Icon className="h-5 w-5 text-brand-deep" />
                {text}
              </li>
            ))}
          </ul>
        </div>

        <div>
          <p className="kicker">
            <I.tag className="h-4 w-4" /> {product.category}
          </p>
          <h1 className="font-display mt-2 text-4xl font-semibold leading-tight tracking-tight sm:text-5xl">
            {product.title}
          </h1>
          <p className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-ink-soft">
            <button
              onClick={() => onOpenStore(product.seller_id)}
              className="inline-flex items-center gap-1.5 font-semibold text-brand-deep hover:underline"
            >
              <I.store className="h-4 w-4" /> Visit store #{product.seller_id}
            </button>
            <span aria-hidden>·</span>
            <span>{product.variants.length} option{product.variants.length !== 1 ? "s" : ""}</span>
            {onToggleWishlist && (
              <>
                <span aria-hidden>·</span>
                <button
                  onClick={() => onToggleWishlist(product)}
                  aria-pressed={wishlisted}
                  className={`inline-flex items-center gap-1.5 font-semibold ${wishlisted ? "text-clay" : "text-brand-deep hover:underline"}`}
                >
                  <I.heart className="h-4 w-4" strokeWidth={wishlisted ? 2 : 1.7} />
                  {wishlisted ? "Saved to wishlist" : "Save to wishlist"}
                </button>
              </>
            )}
          </p>
          <p className="mt-4 leading-relaxed text-ink-soft">{product.description}</p>

          {selected && (
            <p className="mt-6 flex flex-wrap items-baseline gap-3">
              <span className="text-4xl font-semibold tracking-tight">{money(priceOf(selected))}</span>
              {selected.discount_percent > 0 && (
                <span className="text-lg text-ink-soft line-through">{money(selected.price_cents)}</span>
              )}
              {selected.discount_percent > 0 && (
                <span className="badge bg-clay text-white">{selected.discount_percent}% off</span>
              )}
            </p>
          )}

          <fieldset className="mt-7">
            <legend className="label">Choose an option</legend>
            <div className="flex flex-wrap gap-2">
              {product.variants.map((v) => (
                <button
                  key={v.id}
                  onClick={() => setSelected(v)}
                  disabled={v.stock === 0}
                  aria-pressed={selected?.id === v.id}
                  className={`chip ${selected?.id === v.id ? "chip-active" : ""} disabled:cursor-not-allowed disabled:opacity-40`}
                >
                  {variantLabel(v)}
                  {v.stock === 0 ? " · Sold out" : ""}
                </button>
              ))}
            </div>
          </fieldset>

          {selected && inStock ? (
            <div className="mt-7 flex flex-wrap items-center gap-3">
              <div className="flex items-center rounded-full border border-line bg-white">
                <button
                  className="grid h-11 w-10 place-items-center font-semibold"
                  onClick={() => setQuantity(Math.max(1, quantity - 1))}
                  disabled={quantity <= 1}
                  aria-label="Decrease quantity"
                >
                  <I.minus className="h-4 w-4" />
                </button>
                <span className="w-8 text-center text-sm font-semibold" aria-live="polite">{quantity}</span>
                <button
                  className="grid h-11 w-10 place-items-center font-semibold"
                  onClick={() => setQuantity(Math.min(selected.stock, quantity + 1))}
                  disabled={quantity >= selected.stock}
                  aria-label="Increase quantity"
                >
                  <I.plus className="h-4 w-4" />
                </button>
              </div>
              <button
                className="btn-primary flex-1 sm:min-w-44 sm:flex-none"
                onClick={() => {
                  onAdd(selected, quantity);
                  setAdded(true);
                }}
              >
                {added ? <><I.check className="h-4 w-4" /> Added to cart</> : <><I.bag className="h-4 w-4" /> Add to cart</>}
              </button>
              <span className="text-sm text-ink-soft">
                {selected.stock <= 5 ? (
                  <span className="font-semibold text-clay">Only {selected.stock} left</span>
                ) : (
                  `${selected.stock} in stock`
                )}
              </span>
            </div>
          ) : (
            <p className="mt-7 rounded-xl bg-cream px-4 py-3 text-sm text-ink-soft">
              This option is sold out. Try another variant, or check back soon.
            </p>
          )}

          <dl className="card mt-7 grid grid-cols-2 gap-4 p-5 text-sm">
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wider text-ink-soft">SKU</dt>
              <dd className="mt-0.5 font-mono font-semibold">{selected?.sku ?? "—"}</dd>
            </div>
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wider text-ink-soft">Category</dt>
              <dd className="mt-0.5 font-semibold">{product.category}</dd>
            </div>
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wider text-ink-soft">Status</dt>
              <dd className="mt-0.5 font-semibold">{inStock ? "In stock" : "Sold out"}</dd>
            </div>
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wider text-ink-soft">Price</dt>
              <dd className="mt-0.5 font-semibold">{selected ? money(priceOf(selected)) : "—"}</dd>
            </div>
          </dl>
        </div>
      </div>
    </div>
  );
}
