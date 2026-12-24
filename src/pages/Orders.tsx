import { useState } from "react";
import { api } from "../api";
import { EmptyState, ErrorNote, PageHeader, StatusBadge } from "../components/ui";
import { I } from "../components/icons";
import { ProductArt } from "../components/art";
import { money, type Order, type Suborder } from "../types";

export function OrdersPage({
  orders,
  refresh,
  userRole,
}: {
  orders: Order[];
  refresh: () => Promise<void>;
  userRole?: string;
}) {
  const [error, setError] = useState("");
  const [returning, setReturning] = useState<{ orderId: number; sub: Suborder } | null>(null);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [filter, setFilter] = useState<"all" | "active" | "delivered" | "cancelled">("all");

  const shownOrders =
    filter === "all"
      ? orders
      : orders.filter((o) =>
          filter === "active"
            ? !["delivered", "cancelled", "refunded"].includes(o.status)
            : filter === "delivered"
              ? o.status === "delivered"
              : ["cancelled", "refunded"].includes(o.status)
        );

  async function act(fn: () => Promise<unknown>) {
    setError("");
    setBusy(true);
    try {
      await fn();
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Request failed");
    } finally {
      setBusy(false);
    }
  }

  async function submitReturn(e: React.FormEvent) {
    e.preventDefault();
    if (!returning) return;
    await act(() =>
      api.post(`/orders/${returning.orderId}/suborders/${returning.sub.id}/return`, {
        reason,
        evidence: "",
      })
    );
    setReturning(null);
    setReason("");
  }

  if (orders.length === 0) {
    return (
      <EmptyState
        title="No orders yet"
        hint="When you place an order it will show up here, split by seller."
        icon={I.package}
      />
    );
  }

  return (
    <div className="animate-rise">
      <PageHeader kicker={<span className="inline-flex items-center gap-1.5"><I.package className="h-4 w-4" /> Track</span>} title={userRole === "seller" ? "Incoming orders" : userRole === "admin" || userRole === "support" ? "All orders" : "My orders"}>
        Each seller&apos;s items travel as their own suborder with its own status.
      </PageHeader>
      {error && <ErrorNote message={error} />}
      <div className="no-scrollbar mt-5 flex gap-2 overflow-x-auto pb-1" role="group" aria-label="Filter orders by status">
        {(
          [
            ["all", "All"],
            ["active", "Active"],
            ["delivered", "Delivered"],
            ["cancelled", "Cancelled"],
          ] as const
        ).map(([value, label]) => (
          <button
            key={value}
            onClick={() => setFilter(value)}
            aria-pressed={filter === value}
            className={`chip shrink-0 ${filter === value ? "chip-active" : ""}`}
          >
            {label}
          </button>
        ))}
      </div>

      {shownOrders.length === 0 ? (
        <p className="mt-6 rounded-2xl bg-cream p-8 text-center text-sm text-ink-soft">
          No {filter === "all" ? "" : filter} orders.
        </p>
      ) : (
      <div className="mt-6 space-y-5">
        {shownOrders.map((order) => (
          <article key={order.id} className="card overflow-hidden">
            <header className="flex flex-wrap items-center gap-3 border-b border-line px-5 py-4">
              <span className="grid h-9 w-9 place-items-center rounded-xl bg-cream text-brand-deep">
                <I.bag className="h-5 w-5" />
              </span>
              <h2 className="font-display text-lg font-semibold">Order #{order.id}</h2>
              <StatusBadge status={order.status} />
              {order.coupon && (
                <span className="badge bg-brand-soft text-brand-deep">{order.coupon}</span>
              )}
              <span className="ml-auto text-sm font-semibold">{money(order.total_cents)}</span>
              {userRole === "buyer" && order.status === "pending_payment" && (
                <button className="btn-danger !px-3 !py-1.5 !text-xs" disabled={busy}
                  onClick={() => act(() => api.post(`/orders/${order.id}/cancel`))}>
                  <I.ban className="h-3.5 w-3.5" /> Cancel order
                </button>
              )}
            </header>
            <div className="divide-y divide-line">
              {order.suborders.map((sub) => (
                <section key={sub.id} className="px-5 py-4">
                  <div className="flex flex-wrap items-center gap-3">
                    <p className="text-sm font-semibold">
                      Seller #{sub.seller_id} · Suborder #{sub.id}
                    </p>
                    <StatusBadge status={sub.status} />
                    <span className="ml-auto text-sm font-semibold">{money(sub.total_cents)}</span>
                  </div>
                  <ul className="mt-3 space-y-2.5 text-sm">
                    {sub.items.map((item) => (
                      <li key={item.id} className="flex items-center gap-3">
                        <div className="relative h-11 w-11 shrink-0 overflow-hidden rounded-lg border border-line">
                          <ProductArt title={item.title} className="absolute inset-0 h-full w-full" />
                        </div>
                        <span className="min-w-0 flex-1 truncate">
                          {item.title} <span className="text-ink-soft">({item.sku}) × {item.quantity}</span>
                        </span>
                        <span className="shrink-0 font-medium">{money(item.unit_price_cents * item.quantity)}</span>
                      </li>
                    ))}
                  </ul>
                  <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-xs text-ink-soft">
                    <span>Subtotal {money(sub.subtotal_cents)}</span>
                    {sub.discount_cents > 0 && <span>Discount −{money(sub.discount_cents)}</span>}
                    <span>Shipping {money(sub.shipping_cents)}</span>
                    {sub.refunded_cents > 0 && <span>Refunded {money(sub.refunded_cents)}</span>}
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {userRole === "buyer" &&
                      (sub.status === "pending_payment" || sub.status === "confirmed" || sub.status === "preparing") && (
                        <button className="btn-ghost !px-3 !py-1.5 !text-xs" disabled={busy}
                          onClick={() => act(() => api.post(`/orders/${order.id}/suborders/${sub.id}/cancel`))}>
                          <I.ban className="h-3.5 w-3.5" /> Cancel this suborder
                        </button>
                      )}
                    {userRole === "buyer" && sub.status === "delivered" && (
                      <button className="btn-ghost !px-3 !py-1.5 !text-xs"
                        onClick={() => setReturning({ orderId: order.id, sub })}>
                        <I.refresh className="h-3.5 w-3.5" /> Request a return
                      </button>
                    )}
                  </div>
                </section>
              ))}
            </div>
          </article>
        ))}
      </div>
      )}

      {returning && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/50 p-4 sm:items-center">
          <form onSubmit={submitReturn} className="card w-full max-w-md animate-rise p-6">
            <span className="grid h-11 w-11 place-items-center rounded-xl bg-brand-soft text-brand-deep">
              <I.refresh className="h-5 w-5" />
            </span>
            <h2 className="font-display mt-4 text-2xl font-semibold tracking-tight">Return suborder #{returning.sub.id}</h2>
            <p className="mt-1 text-sm text-ink-soft">
              The seller reviews returns and decides on a refund.
            </p>
            <label className="label mt-4" htmlFor="return-reason">Reason</label>
            <textarea id="return-reason" className="input min-h-24" value={reason}
              onChange={(e) => setReason(e.target.value)} required />
            <div className="mt-5 flex gap-3">
              <button type="submit" className="btn-primary flex-1" disabled={busy}>
                Send return request
              </button>
              <button type="button" className="btn-ghost"
                onClick={() => setReturning(null)}>
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
