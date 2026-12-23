import { useEffect, useState } from "react";
import { api } from "../api";
import { EmptyState, ErrorNote, LoadingNote, StatusBadge } from "../components/ui";
import { money, type Product } from "../types";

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

  async function load() {
    const [s, o] = await Promise.all([
      api.get<SellerRow[]>("/admin/sellers"),
      api.get<Overview>("/admin/overview"),
    ]);
    setSellers(s);
    setOverview(o);
  }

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
      <h1 className="font-display text-3xl sm:text-4xl">Admin console</h1>
      <p className="mt-1 text-sm text-ink-soft">
        Approvals, moderation, marketplace fees and seller payouts.
      </p>

      {overview && (
        <div className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
          {(
            [
              ["Users", overview.users],
              ["Sellers", overview.sellers],
              ["Products", overview.products],
              ["Orders", overview.orders],
            ] as const
          ).map(([label, value]) => (
            <div key={label} className="card p-5">
              <p className="text-xs font-semibold uppercase tracking-wider text-ink-soft">{label}</p>
              <p className="font-display mt-1 text-2xl">{value}</p>
            </div>
          ))}
        </div>
      )}

      <div className="mt-6 flex flex-wrap gap-2">
        {tabs.map((t) => (
          <button key={t.id} onClick={() => setTab(t.id)}
            className={`chip ${tab === t.id ? "chip-active" : ""}`}>
            {t.label}
          </button>
        ))}
      </div>
      {error && <ErrorNote message={error} />}
      {msg && (
        <p className="mt-4 rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{msg}</p>
      )}

      {tab === "sellers" && (
        <section className="mt-6">
          {sellers.length === 0 ? (
            <EmptyState title="No seller applications" hint="Registered sellers appear here for review." />
          ) : (
            <div className="space-y-3">
              {sellers.map((s) => (
                <div key={s.id} className="card flex flex-wrap items-center gap-4 p-4">
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">{s.store_name}</p>
                    <p className="text-xs text-ink-soft">Seller #{s.id}</p>
                  </div>
                  <StatusBadge status={s.status} />
                  {s.status !== "approved" && (
                    <button className="btn-primary !px-3 !py-1.5 !text-xs" disabled={busy}
                      onClick={() => act(() => api.post(`/admin/sellers/${s.id}/approve`), "Approved")}>
                      Approve
                    </button>
                  )}
                  {s.status !== "rejected" && (
                    <button className="btn-danger !px-3 !py-1.5 !text-xs" disabled={busy}
                      onClick={() => act(() => api.post(`/admin/sellers/${s.id}/reject`), "Rejected")}>
                      Reject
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
          <p className="text-sm text-ink-soft">
            Public catalog (active products). Moderation toggles visibility.
          </p>
          {products.length === 0 ? (
            <EmptyState title="No live products" hint="Products go live when sellers publish them." />
          ) : (
            <div className="mt-4 space-y-3">
              {products.map((p) => (
                <div key={p.id} className="card flex flex-wrap items-center gap-4 p-4">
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
                  <button className="text-sm font-semibold text-ink-soft hover:text-ink"
                    onClick={() => go({ name: "product", id: p.id })}>
                    View →
                  </button>
                </div>
              ))}
            </div>
          )}
          <button className="btn-ghost mt-4" onClick={() => loadProducts()}>
            Reload catalog
          </button>
        </section>
      )}

      {tab === "commission" && (
        <section className="card mt-6 max-w-md p-6">
          <h2 className="font-display text-xl">Marketplace commission</h2>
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
        <section className="card mt-6 max-w-md p-6">
          <h2 className="font-display text-xl">Run settlements</h2>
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
            {busy ? "Running…" : "Run settlement"}
          </button>
        </section>
      )}
    </div>
  );

  async function loadProducts() {
    try {
      setProducts(await api.get<Product[]>("/catalog/products?limit=200"));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load products");
    }
  }
}
