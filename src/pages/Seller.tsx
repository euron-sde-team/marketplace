import { useEffect, useState } from "react";
import { api } from "../api";
import { EmptyState, ErrorNote, LoadingNote, PageHeader, SectionTitle, StatusBadge } from "../components/ui";
import { I } from "../components/icons";
import { money, type Product } from "../types";
import { ProductArt, StoreAvatar } from "../components/art";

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

function StatCard({ label, value, icon: Icon }: { label: string; value: string; icon: (p: { className?: string }) => React.ReactNode }) {
  return (
    <div className="stat">
      <p className="stat-label flex items-center gap-1.5">
        <Icon className="h-3.5 w-3.5 text-brand" /> {label}
      </p>
      <p className="stat-value">{value}</p>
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
  const [orderFilter, setOrderFilter] = useState<"all" | "action" | "transit" | "done">("all");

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
      <div className="card mx-auto mt-8 max-w-lg animate-rise p-8 text-center">
        <StoreAvatar name={profile.store_name} className="mx-auto h-16 w-16 rounded-2xl text-2xl" />
        <h1 className="font-display mt-4 text-3xl font-semibold tracking-tight">{profile.store_name}</h1>
        <p className="mt-2 flex flex-wrap items-center justify-center gap-1.5 text-sm text-ink-soft">
          Application status: <StatusBadge status={profile.status} />
        </p>
        <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-ink-soft">
          An admin reviews every application — you&apos;ll be able to list products as soon as it&apos;s approved.
        </p>
      </div>
    );
  }

  const mySuborders = orders.flatMap((o) =>
    o.suborders.map((s: any) => ({ orderId: o.id, sub: s }))
  );
  const FOCUS: Record<string, string[]> = {
    all: [],
    action: ["pending_payment", "confirmed", "preparing"],
    transit: ["shipped"],
    done: ["delivered", "cancelled", "returned"],
  };
  const shownSuborders =
    orderFilter === "all"
      ? mySuborders
      : mySuborders.filter(({ sub }: any) => FOCUS[orderFilter].includes(sub.status));

  return (
    <div className="animate-rise">
      <PageHeader
        kicker={<span className="inline-flex items-center gap-1.5"><I.store className="h-4 w-4" /> Seller dashboard</span>}
        title={profile.store_name}
        action={
          <button className="btn-primary" onClick={() => setCreating(true)}>
            <I.plus className="h-4 w-4" /> New product
          </button>
        }
      >
        <span className="flex items-center gap-1.5">
          {profile.description || "Your store"}
          <span aria-hidden>·</span> shipping {money(profile.shipping_flat_cents)}
          {profile.free_shipping_threshold_cents > 0 && <> · free over {money(profile.free_shipping_threshold_cents)}</>}
        </span>
      </PageHeader>
      {error && <ErrorNote message={error} />}

      {report && (
        <div className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-5">
          <StatCard icon={I.bag} label="Gross subtotal" value={money(report.gross_subtotal_cents)} />
          <StatCard icon={I.refresh} label="Refunded" value={money(report.refunded_cents)} />
          <StatCard icon={I.scale} label="Commission" value={money(report.commission_cents)} />
          <StatCard icon={I.wallet} label="Payable (unsettled)" value={money(report.payable_cents)} />
          <StatCard icon={I.check} label="Settled" value={money(report.settled_cents)} />
        </div>
      )}

      <section className="mt-10">
        <SectionTitle action={<span className="text-sm text-ink-soft">{mySuborders.length} parcel{mySuborders.length !== 1 ? "s" : ""}</span>}>Incoming suborders</SectionTitle>
        <div className="no-scrollbar mt-3 flex gap-2 overflow-x-auto pb-1" role="group" aria-label="Filter suborders by status">
          {(
            [
              ["all", "All"],
              ["action", "Needs action"],
              ["transit", "In transit"],
              ["done", "Completed"],
            ] as const
          ).map(([value, label]) => {
            const count =
              value === "all"
                ? mySuborders.length
                : mySuborders.filter(({ sub }: any) => FOCUS[value].includes(sub.status)).length;
            return (
              <button
                key={value}
                onClick={() => setOrderFilter(value)}
                aria-pressed={orderFilter === value}
                className={`chip shrink-0 ${orderFilter === value ? "chip-active" : ""}`}
              >
                {label} <span className="opacity-70">({count})</span>
              </button>
            );
          })}
        </div>
        {mySuborders.length === 0 ? (
          <EmptyState
            title="No suborders yet"
            hint="When a buyer checks out with your products, their parcel appears here."
            icon={I.package}
          />
        ) : shownSuborders.length === 0 ? (
          <p className="mt-4 rounded-2xl bg-cream p-8 text-center text-sm text-ink-soft">
            No parcels in this view.
          </p>
        ) : (
          <div className="mt-4 space-y-3">
            {shownSuborders.map(({ orderId, sub }: any) => (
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
                    <I.truck className="h-3.5 w-3.5" /> Mark as {NEXT[sub.status]}
                  </button>
                )}
                {(sub.status === "pending_payment" || sub.status === "confirmed" || sub.status === "preparing") && (
                  <button className="btn-ghost !px-4 !py-2 !text-xs" disabled={busy}
                    onClick={() =>
                      act(() => api.post(`/orders/${orderId}/suborders/${sub.id}/cancel`))
                    }>
                    <I.ban className="h-3.5 w-3.5" /> Cancel
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="mt-10">
        <SectionTitle action={<span className="text-sm text-ink-soft">{products.length} listed</span>}>Your products</SectionTitle>
        {products.length === 0 ? (
          <EmptyState
            title="No products listed"
            hint="Create your first product to start selling."
            icon={I.box}
            action={
              <button className="btn-primary" onClick={() => setCreating(true)}>
                <I.plus className="h-4 w-4" /> New product
              </button>
            }
          />
        ) : (
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {products.map((p) => {
              const stock = p.variants.reduce((s, v) => s + v.stock, 0);
              const minPrice = p.variants.length ? Math.min(...p.variants.map((v) => v.price_cents)) : 0;
              return (
                <article key={p.id} className="card overflow-hidden">
                  <ProductArt title={p.title} category={p.category} className="aspect-[4/3] w-full" />
                  <div className="p-4">
                    <div className="flex items-center gap-2">
                      <h3 className="font-display min-w-0 flex-1 truncate text-lg font-semibold">{p.title}</h3>
                      <StatusBadge status={p.status} />
                    </div>
                    <p className={`mt-1 flex items-center gap-1 text-xs ${stock === 0 ? "font-semibold text-clay" : stock <= 5 ? "font-semibold text-clay" : "text-ink-soft"}`}>
                      <I.box className="h-3.5 w-3.5" />
                      {p.variants.length} variant{p.variants.length !== 1 ? "s" : ""} · {stock} in stock
                      {stock > 0 && stock <= 5 && " · low stock"}
                    </p>
                    <p className="mt-2 text-sm font-semibold">From {money(minPrice)}</p>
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
                        <I.trash className="h-3.5 w-3.5" /> Delete
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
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
      <form onSubmit={submit} className="card w-full max-w-lg animate-rise space-y-4 p-6">
        <span className="grid h-11 w-11 place-items-center rounded-xl bg-brand-soft text-brand-deep">
          <I.box className="h-5 w-5" />
        </span>
        <h2 className="font-display text-2xl font-semibold tracking-tight">New product</h2>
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
