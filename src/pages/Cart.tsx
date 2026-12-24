import { useState } from "react";
import { api } from "../api";
import { ErrorNote, EmptyState, PageHeader, SectionTitle } from "../components/ui";
import { I } from "../components/icons";
import { ProductArt } from "../components/art";
import { money, type CartLine } from "../types";
import type { View } from "./Account";

export interface CartEntry {
  line: CartLine;
  maxQty: number;
}

export function CartPage({
  cart,
  setQty,
  remove,
  clear,
  go,
  user,
}: {
  cart: CartEntry[];
  setQty: (variantId: number, qty: number) => void;
  remove: (variantId: number) => void;
  clear: () => void;
  go: (v: View) => void;
  user: boolean;
}) {
  const subtotal = cart.reduce(
    (s, e) => s + e.line.unit_price_cents * e.line.quantity,
    0
  );
  const [coupon, setCoupon] = useState(() => localStorage.getItem("marketplace.coupon") ?? "");
  const [saved, setSaved] = useState(false);

  const applyCoupon = () => {
    const code = coupon.trim().toUpperCase();
    if (!code) return;
    localStorage.setItem("marketplace.coupon", code);
    setSaved(true);
  };

  if (cart.length === 0) {
    return (
      <EmptyState
        title="Your cart is empty"
        hint="Add something you like from the storefront — every item ships from its own seller."
        icon={I.cart}
        action={
          <button className="btn-primary" onClick={() => go({ name: "storefront" })}>
            <I.store className="h-4 w-4" /> Browse the storefront
          </button>
        }
      />
    );
  }

  return (
    <div className="animate-rise">
      <PageHeader kicker={<span className="inline-flex items-center gap-1.5"><I.cart className="h-4 w-4" /> Shopping</span>} title="Your cart">
        One checkout, several sellers. Each seller ships their own parcel.
      </PageHeader>

      <div className="mt-6 grid items-start gap-6 lg:grid-cols-3">
        <div className="space-y-3 lg:col-span-2">
          {cart.map(({ line, maxQty }) => (
            <div key={line.variant_id} className="card flex items-center gap-4 p-4 sm:p-5">
              <div className="relative hidden h-20 w-20 shrink-0 overflow-hidden rounded-xl border border-line sm:block">
                <ProductArt title={line.title} className="absolute inset-0 h-full w-full" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="font-semibold leading-snug">{line.title}</p>
                <p className="mt-0.5 text-xs text-ink-soft">SKU {line.sku}</p>
                <p className="mt-1 text-sm">
                  {money(line.unit_price_cents)} × {line.quantity}
                  <span className="ml-2 font-semibold">
                    = {money(line.unit_price_cents * line.quantity)}
                  </span>
                </p>
              </div>
              <div className="flex items-center rounded-full border border-line bg-white">
                <button className="grid h-9 w-8 place-items-center font-semibold disabled:opacity-40"
                  disabled={line.quantity <= 1}
                  onClick={() => setQty(line.variant_id, line.quantity - 1)}
                  aria-label="Decrease quantity"><I.minus className="h-4 w-4" /></button>
                <span className="w-6 text-center text-sm font-semibold">{line.quantity}</span>
                <button className="grid h-9 w-8 place-items-center font-semibold disabled:opacity-40"
                  disabled={line.quantity >= maxQty}
                  onClick={() => setQty(line.variant_id, Math.min(maxQty, line.quantity + 1))}
                  aria-label="Increase quantity"><I.plus className="h-4 w-4" /></button>
              </div>
              <button className="btn-icon shrink-0" title="Remove item"
                onClick={() => remove(line.variant_id)} aria-label={`Remove ${line.title}`}>
                <I.trash className="h-4 w-4 text-clay" />
              </button>
            </div>
          ))}
          <button className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink-soft hover:text-clay"
            onClick={clear}>
            <I.trash className="h-4 w-4" /> Clear cart
          </button>
        </div>

        <aside className="card h-fit p-5 lg:sticky lg:top-24">
          <SectionTitle>Order summary</SectionTitle>
          <div className="mt-3 space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-ink-soft">Subtotal (before coupon)</span>
              <span className="font-semibold">{money(subtotal)}</span>
            </div>
            <p className="text-xs text-ink-soft">
              Shipping is charged per seller at checkout. Free shipping applies above
              each seller's threshold.
            </p>
          </div>

          <div className="mt-4">
            <label className="label" htmlFor="cart-coupon">Coupon code</label>
            <div className="flex gap-2">
              <input id="cart-coupon" className="input uppercase" value={coupon}
                onChange={(e) => { setCoupon(e.target.value); setSaved(false); }}
                placeholder="TRY SAVE10" />
              <button className="btn-ghost shrink-0" onClick={applyCoupon}>
                {saved ? <><I.check className="h-4 w-4" /> Saved</> : "Apply"}
              </button>
            </div>
            {saved ? (
              <p className="mt-2 rounded-xl bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
                <span className="font-mono font-semibold">{coupon.trim().toUpperCase()}</span> is
                saved and will be applied at checkout (checked by the server).
              </p>
            ) : (
              <p className="mt-2 text-xs text-ink-soft">
                Demo codes: <span className="font-mono font-semibold">SAVE10</span> (10%) and{" "}
                <span className="font-mono font-semibold">WELCOME20</span> (20%).
              </p>
            )}
          </div>

          <button className="btn-primary mt-5 w-full"
            onClick={() => go({ name: "checkout" })}>
            Continue to checkout <I.arrowRight className="h-4 w-4" />
          </button>
          {!user && (
            <p className="mt-3 text-center text-xs text-ink-soft">
              You&apos;ll need to sign in to place the order.
            </p>
          )}
        </aside>
      </div>
    </div>
  );
}

export function CheckoutPage({
  cart,
  clear,
  go,
}: {
  cart: CartEntry[];
  clear: () => void;
  go: (v: View) => void;
}) {
  const [address, setAddress] = useState({ name: "", line1: "", line2: "", city: "", state: "", pincode: "" });
  const [coupon, setCoupon] = useState(() => localStorage.getItem("marketplace.coupon") ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [placed, setPlaced] = useState<{ id: number; total: number } | null>(null);
  const [idempotencyKey] = useState(() => `order-${Date.now()}-${Math.random().toString(36).slice(2)}`);

  if (cart.length === 0 && !placed) {
    return (
      <EmptyState
        title="Nothing to check out"
        hint="Your cart is empty. Add a product first, then come back."
        icon={I.bag}
        action={
          <button className="btn-primary" onClick={() => go({ name: "storefront" })}>
            Browse products
          </button>
        }
      />
    );
  }

  if (placed) {
    return (
      <div className="mx-auto max-w-lg">
        <div className="card animate-rise overflow-hidden p-8 text-center">
          <span className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-emerald-100 text-emerald-700">
            <I.check className="h-8 w-8" strokeWidth={2.2} />
          </span>
          <h1 className="font-display mt-5 text-3xl font-semibold tracking-tight">Order placed</h1>
          <p className="mt-2 text-sm text-ink-soft">
            Order <span className="font-semibold text-ink">#{placed.id}</span> ·{" "}
            <span className="font-semibold text-ink">{money(placed.total)}</span>
          </p>
          <p className="mt-3 text-sm leading-relaxed text-ink-soft">
            Payment is simulated: the order sits in{" "}
            <span className="font-semibold text-ink">pending payment</span> until the
            payment provider confirms it. Track it in Orders.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <button className="btn-primary" onClick={() => go({ name: "orders" })}>
              <I.package className="h-4 w-4" /> View my orders
            </button>
            <button className="btn-ghost" onClick={() => go({ name: "storefront" })}>
              Keep shopping
            </button>
          </div>
        </div>
      </div>
    );
  }

  const set = (k: keyof typeof address) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setAddress((a) => ({ ...a, [k]: e.target.value }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const res = await api.post<{ id: number; total_cents: number }>(
        "/orders",
        {
          items: cart.map(({ line }) => ({ variant_id: line.variant_id, quantity: line.quantity })),
          address: {
            name: address.name,
            line1: address.line1,
            line2: address.line2,
            city: address.city,
            state: address.state,
            pincode: address.pincode,
          },
          coupon: coupon.trim().toUpperCase(),
        },
        { "Idempotency-Key": idempotencyKey }
      );
      setPlaced({ id: res.id, total: res.total_cents });
      localStorage.removeItem("marketplace.coupon");
      setCoupon("");
      clear();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Checkout failed");
    } finally {
      setBusy(false);
    }
  }

  const subtotal = cart.reduce((s, e) => s + e.line.unit_price_cents * e.line.quantity, 0);

  return (
    <form onSubmit={submit} className="animate-rise">
      <PageHeader kicker={<span className="inline-flex items-center gap-1.5"><I.truck className="h-4 w-4" /> Almost done</span>} title="Checkout">
        Shipping address, optional coupon, then place the order. Stock is reserved the moment you place it.
      </PageHeader>
      {error && <ErrorNote message={error} />}

      <div className="mt-6 grid items-start gap-6 lg:grid-cols-3">
        <div className="card space-y-4 p-5 lg:col-span-2">
          <SectionTitle>Delivery address</SectionTitle>
          <div>
            <label className="label" htmlFor="co-name">Full name</label>
            <input id="co-name" className="input" value={address.name} onChange={set("name")} required />
          </div>
          <div>
            <label className="label" htmlFor="co-line1">Address line 1</label>
            <input id="co-line1" className="input" value={address.line1} onChange={set("line1")} required />
          </div>
          <div>
            <label className="label" htmlFor="co-line2">Address line 2 (optional)</label>
            <input id="co-line2" className="input" value={address.line2} onChange={set("line2")} />
          </div>
          <div className="grid grid-cols-3 gap-4">
            <div>
              <label className="label" htmlFor="co-city">City</label>
              <input id="co-city" className="input" value={address.city} onChange={set("city")} required />
            </div>
            <div>
              <label className="label" htmlFor="co-state">State</label>
              <input id="co-state" className="input" value={address.state} onChange={set("state")} required />
            </div>
            <div>
              <label className="label" htmlFor="co-pin">PIN code</label>
              <input id="co-pin" className="input" value={address.pincode} onChange={set("pincode")} required />
            </div>
          </div>
          <div>
            <label className="label" htmlFor="co-coupon">Coupon code (optional)</label>
            <input id="co-coupon" className="input uppercase" value={coupon}
              onChange={(e) => setCoupon(e.target.value)} placeholder="SAVE10" />
            <p className="mt-1 text-xs text-ink-soft">
              Demo coupons: SAVE10 (10% off) and WELCOME20 (20% off).
            </p>
          </div>
        </div>

        <aside className="card h-fit p-5 lg:sticky lg:top-24">
          <SectionTitle>Review</SectionTitle>
          <ul className="mt-4 space-y-3">
            {cart.map(({ line }) => (
              <li key={line.variant_id} className="flex items-center gap-3 text-sm">
                <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-lg border border-line">
                  <ProductArt title={line.title} className="absolute inset-0 h-full w-full" />
                </div>
                <span className="min-w-0 flex-1 truncate">
                  {line.title} <span className="text-ink-soft">× {line.quantity}</span>
                </span>
                <span className="shrink-0 font-semibold">
                  {money(line.unit_price_cents * line.quantity)}
                </span>
              </li>
            ))}
          </ul>
          <div className="mt-4 border-t border-line pt-3 text-sm">
            <div className="flex justify-between">
              <span className="text-ink-soft">Items subtotal</span>
              <span className="font-semibold">{money(subtotal)}</span>
            </div>
            <p className="mt-1 text-xs text-ink-soft">
              Shipping and coupon discounts are calculated per seller when the order is placed.
            </p>
          </div>
          <button type="submit" className="btn-primary mt-5 w-full" disabled={busy || cart.length === 0}>
            {busy ? "Placing order…" : "Place order"}
          </button>
          <button type="button" className="btn-ghost mt-2 w-full"
            onClick={() => go({ name: "cart" })}>
            <I.arrowLeft className="h-4 w-4" /> Back to cart
          </button>
        </aside>
      </div>
    </form>
  );
}
