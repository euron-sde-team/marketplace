import { useEffect, useState } from "react";
import { api } from "../api";
import { EmptyState, ErrorNote, LoadingNote, PageHeader, SectionTitle, StatusBadge } from "../components/ui";
import { I } from "../components/icons";
import { money, type Product } from "../types";
import { ProductArt, StoreAvatar } from "../components/art";

interface SellerRow {
  id: number;
  store_name: string;
  status: string;
}

interface Overview {
  users: number;
  sellers: number;
  products: number;
  orders: number;
}

type Tab = "sellers" | "products" | "commission" | "settlements";

export function AdminPage({ go }: { go: (v: any) => void }) {
  const [tab, setTab] = useState<Tab>("sellers");
  const [sellers, setSellers] = useState<SellerRow[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [overview, setOverview] = useState<Overview | null>(null);
  const [commission, setCommission] = useState("5");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");
  const [productQuery, setProductQuery] = useState("");

  async function load() {
    const [s, o] = await Promise.all([
      api.get<SellerRow[]>("/admin/sellers"),
      api.get<Overview>("/admin/overview"),
    ]);
    setSellers(s);
    setOverview(o);
  }

  async function loadProducts() {
    try {
      setProducts(await api.get<Product[]>("/catalog/products?limit=200"));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load products");
    }
  }

  // Load the products tab the first time it opens — previously it only
  // fetched after an action, so the first open showed a misleading empty state.
  useEffect(() => {
    if (tab === "products" && products.length === 0) void loadProducts();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab]);

  useEffect(() => {
    load().catch((e) => setError(e instanceof Error ? e.message : "Failed to load admin data"));
  }, []);

  async function act(fn: () => Promise<unknown>, note?: string) {
    setError("");
    setMsg("");
    setBusy(true);
    try {
      const res = await fn();
      if (note) setMsg(note);
      await load();
      if (tab === "products") {
        const all = await api.get<Product[]>("/catalog/products?limit=200");
        setProducts(all);
      }
      return res;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Request failed");
    } finally {
      setBusy(false);
    }
  }

  if (!overview && !error) return <LoadingNote />;
  if (error && sellers.length === 0 && !overview) return <ErrorNote message={error} />;

  const tabs: { id: Tab; label: string }[] = [
    { id: "sellers", label: "Sellers" },
    { id: "products", label: "Products" },
    { id: "commission", label: "Commission" },
    { id: "settlements", label: "Settlements" },
  ];

  return (
    <div className="animate-rise">
      <PageHeader kicker={<span className="inline-flex items-center gap-1.5"><I.shield className="h-4 w-4" /> Operations</span>} title="Admin console">
        Approvals, moderation, marketplace fees and seller payouts.
      </PageHeader>

      {overview && (
        <div className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
          {(
            [
              [I.users, "Users", overview.users],
              [I.store, "Sellers", overview.sellers],
              [I.box, "Products", overview.products],
              [I.package, "Orders", overview.orders],
            ] as const
          ).map(([Icon, label, value]) => (
            <div key={label} className="stat">
              <p className="stat-label flex items-center gap-1.5">
                <Icon className="h-3.5 w-3.5 text-brand" /> {label}
              </p>
              <p className="stat-value">{value}</p>
            </div>
          ))}
        </div>
      )}

      <div className="no-scrollbar mt-6 flex gap-2 overflow-x-auto" role="tablist" aria-label="Admin sections">
        {tabs.map((t) => {
          const Icon = { sellers: I.store, products: I.box, commission: I.scale, settlements: I.wallet }[t.id];
          return (
            <button key={t.id} role="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)}
              className={`chip ${tab === t.id ? "chip-active" : ""}`}>
              <Icon className="h-4 w-4" /> {t.label}
            </button>
          );
        })}
      </div>
      {error && <ErrorNote message={error} />}
      {msg && (
        <p className="mt-4 rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{msg}</p>
      )}

      {tab === "sellers" && (
        <section className="mt-6">
          <SectionTitle>Seller applications</SectionTitle>
          {sellers.length === 0 ? (
            <EmptyState title="No seller applications" hint="Registered sellers appear here for review." icon={I.store} />
          ) : (
            <div className="mt-4 space-y-3">
              {sellers.map((s) => (
                <div key={s.id} className="card flex flex-wrap items-center gap-4 p-4">
                  <StoreAvatar name={s.store_name} className="h-11 w-11 rounded-xl text-base" />
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">{s.store_name}</p>
                    <p className="text-xs text-ink-soft">Seller #{s.id}</p>
                  </div>
                  <StatusBadge status={s.status} />
                  {s.status !== "approved" && (
                    <button className="btn-primary !px-3 !py-1.5 !text-xs" disabled={busy}
                      onClick={() => act(() => api.post(`/admin/sellers/${s.id}/approve`), "Approved") }>
                      <I.check className="h-3.5 w-3.5" /> Approve
                    </button>
                  )}
                  {s.status !== "rejected" && (
                    <button className="btn-danger !px-3 !py-1.5 !text-xs" disabled={busy}
                      onClick={() => act(() => api.post(`/admin/sellers/${s.id}/reject`), "Rejected") }>
                      <I.ban className="h-3.5 w-3.5" /> Reject
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {tab === "products" && (
        <section className="mt-6">
          <SectionTitle action={<span className="text-sm text-ink-soft">Public catalog · moderation toggles visibility</span>}>Products</SectionTitle>
          <div className="mt-4 flex items-center gap-2 rounded-full border border-line bg-white px-3 py-2">
            <I.search className="h-4 w-4 text-ink-soft" />
            <input
              aria-label="Search products"
              className="w-full bg-transparent text-sm outline-none placeholder:text-ink-soft/60"
              placeholder="Search by title, category or seller…"
              value={productQuery}
              onChange={(e) => setProductQuery(e.target.value)}
            />
          </div>
          {(() => {
            const q = productQuery.trim().toLowerCase();
            const shown = q
              ? products.filter(
                  (p) =>
                    p.title.toLowerCase().includes(q) ||
                    p.category.toLowerCase().includes(q) ||
                    String(p.seller_id) === q
                )
              : products;
            return shown.length === 0 ? (
              <EmptyState
                title={q ? `No products match “${productQuery}”` : "No live products"}
                hint={q ? "Try a different title or category." : "Products go live when sellers publish them."}
                icon={I.box}
              />
            ) : (
              <div className="mt-4 space-y-3">
                {shown.map((p) => (
                  <div key={p.id} className="card flex flex-wrap items-center gap-4 p-4">
                    <ProductArt title={p.title} category={p.category} className="h-12 w-16 shrink-0 rounded-lg border border-line" />
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold">{p.title}</p>
                      <p className="text-xs text-ink-soft">
                        {p.category} · Seller #{p.seller_id} · {p.variants.length} variants
                      </p>
                    </div>
                    <StatusBadge status={p.status} />
                    <button className="btn-ghost !px-3 !py-1.5 !text-xs" disabled={busy}
                      onClick={() =>
                        act(
                          () =>
                            api.post(`/admin/products/${p.id}/moderate`, {
                              action: p.status === "active" ? "unpublish" : "publish",
                            }),
                          p.status === "active" ? "Unpublished" : "Published"
                        )
                      }>
                      {p.status === "active" ? "Unpublish" : "Publish"}
                    </button>
                    <button className="inline-flex items-center gap-1 text-sm font-semibold text-ink-soft hover:text-ink"
                      onClick={() => go({ name: "product", id: p.id })}>
                      View <I.arrowUpRight className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            );
          })()}
          <button className="btn-ghost mt-4" onClick={() => loadProducts()}>
            <I.refresh className="h-4 w-4" /> Reload catalog
          </button>
        </section>
      )}

      {tab === "commission" && (
        <section className="card mt-6 max-w-md animate-rise p-6">
          <SectionTitle><I.scale className="mr-1.5 inline h-5 w-5 text-brand" />Marketplace commission</SectionTitle>
          <p className="mt-1 text-sm text-ink-soft">
            Applied to every seller&apos;s net subtotal (after refunds) at checkout.
            Current default: 5%.
          </p>
          <label className="label mt-4" htmlFor="admin-commission">Percent (0–100)</label>
          <div className="flex gap-2">
            <input id="admin-commission" type="number" min={0} max={100} className="input"
              value={commission} onChange={(e) => setCommission(e.target.value)} />
            <button className="btn-primary shrink-0" disabled={busy}
              onClick={() =>
                act(
                  () => api.put("/admin/commission", { percent: Number(commission) }),
                  `Commission set to ${commission}%`
                )
              }>
              Save
            </button>
          </div>
        </section>
      )}

      {tab === "settlements" && (
        <section className="card mt-6 max-w-md animate-rise p-6">
          <SectionTitle><I.wallet className="mr-1.5 inline h-5 w-5 text-brand" />Run settlements</SectionTitle>
          <p className="mt-1 text-sm text-ink-soft">
            Pays out every seller&apos;s unsettled, paid suborders in one batch. Safe to
            re-run — when nothing is pending it returns a zero-amount batch.
          </p>
          <button className="btn-primary mt-4" disabled={busy}
            onClick={async () => {
              setError("");
              setMsg("");
              setBusy(true);
              try {
                const res = await api.post<any>("/admin/settlements/run", {});
                const batches = Array.isArray(res) ? res : res.batches
                  ? res.batches
                  : [{ seller_id: res.seller_id, amount_cents: res.amount_cents }];
                if (!batches.length || (batches.length === 1 && batches[0].amount_cents === 0)) {
                  setMsg("No unsettled payouts pending — nothing to settle.");
                } else {
                  setMsg(
                    `Settled ${batches.length} seller${batches.length !== 1 ? "s" : ""}: ` +
                      batches.map((b: any) => `seller #${b.seller_id} ${money(b.amount_cents)}`).join(" · ")
                  );
                }
                await load();
              } catch (e) {
                setError(e instanceof Error ? e.message : "Settlement failed");
              } finally {
                setBusy(false);
              }
            }}>
            <I.wallet className="h-4 w-4" /> {busy ? "Running…" : "Run settlement"}
          </button>
        </section>
      )}
    </div>
  );
}
