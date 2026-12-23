import { useEffect, useState } from "react";
import { api } from "../api";
import { EmptyState, ErrorNote, LoadingNote, StatusBadge } from "../components/ui";
import { money, type Product } from "../types";
import { ProductArt } from "./Storefront";

interface SellerProfile {
  id: number;
  user_id: number;
  store_name: string;
  description: string;
  status: string;
  shipping_flat_cents: number;
  free_shipping_threshold_cents: number;
}

interface Report {
  gross_subtotal_cents: number;
  refunded_cents: number;
  commission_cents: number;
  payable_cents: number;
  settled_cents: number;
}

const NEXT: Record<string, string> = {
  confirmed: "preparing",
  preparing: "shipped",
  shipped: "delivered",
};

function StatCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="card p-5">
      <p className="text-xs font-semibold uppercase tracking-wider text-ink-soft">{label}</p>
      <p className="font-display mt-1 text-2xl">{value}</p>
    </div>
  );
}

export function SellerDashboard({
  onNotSeller,
}: {
  onNotSeller: () => void;
}) {
  const [profile, setProfile] = useState<SellerProfile | null>(null);
  const [creating, setCreating] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [products, setProducts] = useState<Product[]>([]);
  const [report, setReport] = useState<Report | null>(null);
  const [orders, setOrders] = useState<any[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function loadAll() {
    const me = await api.get<SellerProfile>("/sellers/me");
    setProfile(me);
    if (me.status !== "approved") return;
    const [prods, rep, ords] = await Promise.all([
      api.get<Product[]>("/products/mine"),
      api.get<Report>("/seller/reports"),
      api.get<any[]>("/orders"),
    ]);
    setProducts(prods);
    setReport(rep);
    setOrders(ords);
  }

  useEffect(() => {
    api.get<SellerProfile>("/sellers/me")
      .then((me) => {
        setProfile(me);
        if (me.status !== "approved") return;
        Promise.all([
          api.get<Product[]>("/products/mine"),
          api.get<Report>("/seller/reports"),
          api.get<any[]>("/orders"),
        ]).then(([prods, rep, ords]) => {
          setProducts(prods);
          setReport(rep);
          setOrders(ords);
        });
      })
      .catch((e) => {
        if (e instanceof Error && e.message.includes("no seller profile")) {
          onNotSeller();
        } else {
          setLoadError(e instanceof Error ? e.message : "Failed to load dashboard");
        }
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function act(fn: () => Promise<unknown>) {
    setError("");
    setBusy(true);
    try {
      await fn();
      await loadAll();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Request failed");
    } finally {
      setBusy(false);
    }
  }

  if (loadError) return <ErrorNote message={loadError} />;
  if (!profile) return <LoadingNote />;

  if (profile.status !== "approved") {
    return (
      <div className="card mx-auto mt-8 max-w-lg p-8 text-center animate-rise">
        <h1 className="font-display text-3xl">{profile.store_name}</h1>
        <p className="mt-2 text-sm text-ink-soft">
          Your store application is <StatusBadge status={profile.status} />. An admin
          reviews every application — you&apos;ll be able to list products as soon as it&apos;s approved.
        </p>
      </div>
    );
  }

  const mySuborders = orders.flatMap((o) =>
    o.suborders.map((s: any) => ({ orderId: o.id, sub: s }))
  );

  return (
    <div className="animate-rise">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl">{profile.store_name}</h1>
          <p className="mt-1 text-sm text-ink-soft">
            {profile.description || "Your store"} · shipping {money(profile.shipping_flat_cents)}
            {profile.free_shipping_threshold_cents > 0 &&
              ` · free over ${money(profile.free_shipping_threshold_cents)}`}
          </p>
        </div>
        <button className="btn-primary" onClick={() => setCreating(true)}>
          + New product
        </button>
      </div>
      {error && <ErrorNote message={error} />}

      {report && (
        <div className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-5">
          <StatCard label="Gross subtotal" value={money(report.gross_subtotal_cents)} />
          <StatCard label="Refunded" value={money(report.refunded_cents)} />
          <StatCard label="Commission" value={money(report.commission_cents)} />
          <StatCard label="Payable (unsettled)" value={money(report.payable_cents)} />
          <StatCard label="Settled" value={money(report.settled_cents)} />
        </div>
      )}

      <section className="mt-10">
        <h2 className="font-display text-2xl">Incoming suborders</h2>
        {mySuborders.length === 0 ? (
          <EmptyState
            title="No suborders yet"
            hint="When a buyer checks out with your products, their parcel appears here."
          />
        ) : (
          <div className="mt-4 space-y-3">
            {mySuborders.map(({ orderId, sub }: any) => (
              <div key={sub.id} className="card flex flex-wrap items-center gap-4 p-4">
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">
                    Order #{orderId} · Suborder #{sub.id}
                  </p>
                  <p className="text-sm text-ink-soft">
                    {sub.items.map((i: any) => `${i.title} × ${i.quantity}`).join(" · ")}
                  </p>
                </div>
                <StatusBadge status={sub.status} />
                <span className="text-sm font-semibold">{money(sub.total_cents)}</span>
                {NEXT[sub.status] && (
                  <button className="btn-primary !px-4 !py-2 !text-xs" disabled={busy}
                    onClick={() =>
                      act(() =>
                        api.post(`/seller/suborders/${sub.id}/transition`, {
                          status: NEXT[sub.status],
                        })
                      )
                    }>
                    Mark as {NEXT[sub.status]}
                  </button>
                )}
                {(sub.status === "pending_payment" || sub.status === "confirmed" || sub.status === "preparing") && (
                  <button className="btn-ghost !px-4 !py-2 !text-xs" disabled={busy}
                    onClick={() =>
                      act(() => api.post(`/orders/${orderId}/suborders/${sub.id}/cancel`))
                    }>
                    Cancel
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="mt-10">
        <h2 className="font-display text-2xl">Your products</h2>
        {products.length === 0 ? (
          <EmptyState
            title="No products listed"
            hint="Create your first product to start selling."
            action={
              <button className="btn-primary" onClick={() => setCreating(true)}>
                + New product
              </button>
            }
          />
        ) : (
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {products.map((p) => (
              <article key={p.id} className="card overflow-hidden">
                <ProductArt title={p.title} />
                <div className="p-4">
                  <div className="flex items-center gap-2">
                    <h3 className="font-display truncate text-lg">{p.title}</h3>
                    <StatusBadge status={p.status} />
                  </div>
                  <p className="mt-1 text-xs text-ink-soft">
                    {p.variants.length} variant{p.variants.length !== 1 ? "s" : ""} ·{" "}
                    {p.variants.reduce((s, v) => s + v.stock, 0)} in stock
                  </p>
                  <div className="mt-3 flex gap-2">
                    <button className="btn-ghost !px-3 !py-1.5 !text-xs" disabled={busy}
                      onClick={() =>
                        act(() =>
                          api.patch(`/products/${p.id}`, {
                            status: p.status === "active" ? "unpublished" : "active",
                          })
                        )
                      }>
                      {p.status === "active" ? "Unpublish" : "Publish"}
                    </button>
                    <button className="btn-danger !px-3 !py-1.5 !text-xs" disabled={busy}
                      onClick={() => {
                        if (window.confirm(`Delete "${p.title}"? This cannot be undone.`)) {
                          act(() => api.delete(`/products/${p.id}`));
                        }
                      }}>
                      Delete
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {creating && (
        <ProductForm
          onClose={() => setCreating(false)}
          onDone={async () => {
            setCreating(false);
            await loadAll();
          }}
        />
      )}
    </div>
  );
}

function ProductForm({ onClose, onDone }: { onClose: () => void; onDone: () => Promise<void> }) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("");
  const [status, setStatus] = useState("draft");
  const [variant, setVariant] = useState({
    sku: "",
    size: "",
    color: "",
    priceRupees: "999",
    discount: "0",
    stock: "10",
  });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const set = (k: keyof typeof variant) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setVariant((v) => ({ ...v, [k]: e.target.value }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      await api.post("/products", {
        title,
        description,
        category: category || "General",
        status,
        variants: [
          {
            sku: variant.sku,
            size: variant.size,
            color: variant.color,
            price_cents: Math.round(Number(variant.priceRupees) * 100),
            discount_percent: Number(variant.discount),
            stock: Number(variant.stock),
          },
        ],
      });
      await onDone();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create product");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center overflow-y-auto bg-ink/50 p-4 sm:items-center">
      <form onSubmit={submit} className="card w-full max-w-lg space-y-4 p-6">
        <h2 className="font-display text-2xl">New product</h2>
        {error && <ErrorNote message={error} />}
        <div>
          <label className="label" htmlFor="pf-title">Title</label>
          <input id="pf-title" className="input" value={title}
            onChange={(e) => setTitle(e.target.value)} required />
        </div>
        <div>
          <label className="label" htmlFor="pf-desc">Description</label>
          <textarea id="pf-desc" className="input min-h-20" value={description}
            onChange={(e) => setDescription(e.target.value)} />
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="label" htmlFor="pf-cat">Category</label>
            <input id="pf-cat" className="input" value={category}
              onChange={(e) => setCategory(e.target.value)} placeholder="General" />
          </div>
          <div>
            <label className="label" htmlFor="pf-status">Status</label>
            <select id="pf-status" className="input" value={status}
              onChange={(e) => setStatus(e.target.value)}>
              <option value="draft">Draft</option>
              <option value="active">Active (live)</option>
            </select>
          </div>
        </div>
        <fieldset className="rounded-xl border border-line p-4">
          <legend className="label px-1">First variant</legend>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="label" htmlFor="pf-sku">SKU</label>
              <input id="pf-sku" className="input" value={variant.sku}
                onChange={set("sku")} required />
            </div>
            <div>
              <label className="label" htmlFor="pf-size">Size</label>
              <input id="pf-size" className="input" value={variant.size}
                onChange={set("size")} placeholder="M / -" />
            </div>
            <div>
              <label className="label" htmlFor="pf-color">Color</label>
              <input id="pf-color" className="input" value={variant.color}
                onChange={set("color")} placeholder="black / -" />
            </div>
            <div>
              <label className="label" htmlFor="pf-price">Price (₹)</label>
              <input id="pf-price" type="number" min={1} step="any" className="input"
                value={variant.priceRupees} onChange={set("priceRupees")} required />
            </div>
            <div>
              <label className="label" htmlFor="pf-disc">Discount %</label>
              <input id="pf-disc" type="number" min={0} max={100} className="input"
                value={variant.discount} onChange={set("discount")} />
            </div>
            <div>
              <label className="label" htmlFor="pf-stock">Stock</label>
              <input id="pf-stock" type="number" min={0} className="input"
                value={variant.stock} onChange={set("stock")} />
            </div>
          </div>
        </fieldset>
        <div className="flex gap-3">
          <button type="submit" className="btn-primary flex-1" disabled={busy}>
            {busy ? "Creating…" : "Create product"}
          </button>
          <button type="button" className="btn-ghost" onClick={onClose}>
            Cancel
          </button>
        </div>
      </form>
    </div>
  );
}
