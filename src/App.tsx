import { useEffect, useState } from "react";
import { api, clearSession, getStoredUser } from "./api";
import { Header, AuthPage, SellApplyGate, type View } from "./pages/Account";
import { Storefront, ProductDetail } from "./pages/Storefront";
import { CartPage, CheckoutPage, type CartEntry } from "./pages/Cart";
import { OrdersPage } from "./pages/Orders";
import { SellerDashboard } from "./pages/Seller";
import { AdminPage } from "./pages/Admin";
import { StorefrontPage } from "./pages/Store";
import { ErrorNote, Logo, LoadingNote, TrustRow } from "./components/ui";
import { I } from "./components/icons";
import type { Order, Product, User, Variant } from "./types";
import { priceOf } from "./types";
import { useWishlist } from "./wishlist";

function useCart() {
  const [entries, setEntries] = useState<CartEntry[]>(() => {
    try {
      return JSON.parse(localStorage.getItem("marketplace.cart") ?? "[]");
    } catch {
      return [];
    }
  });
  useEffect(() => {
    localStorage.setItem("marketplace.cart", JSON.stringify(entries));
  }, [entries]);

  const add = (product: Product, variant: Variant, qty: number) => {
    setEntries((prev) => {
      const existing = prev.find((e) => e.line.variant_id === variant.id);
      if (existing) {
        return prev.map((e) =>
          e.line.variant_id === variant.id
            ? { ...e, line: { ...e.line, quantity: Math.min(variant.stock, e.line.quantity + qty) } }
            : e
        );
      }
      return [
        ...prev,
        {
          line: {
            variant_id: variant.id,
            title: product.title,
            sku: variant.sku,
            unit_price_cents: priceOf(variant),
            quantity: Math.min(variant.stock, qty),
          },
          maxQty: variant.stock,
        },
      ];
    });
  };
  const setQty = (variantId: number, qty: number) =>
    setEntries((prev) =>
      qty <= 0
        ? prev.filter((e) => e.line.variant_id !== variantId)
        : prev.map((e) =>
            e.line.variant_id === variantId ? { ...e, line: { ...e.line, quantity: qty } } : e
          )
    );
  const remove = (variantId: number) =>
    setEntries((prev) => prev.filter((e) => e.line.variant_id !== variantId));
  const clear = () => setEntries([]);
  return { entries, add, setQty, remove, clear };
}

export default function App() {
  const [view, setView] = useState<View>({ name: "storefront" });
  const [user, setUser] = useState<User | null>(() => getStoredUser() as User | null);
  const [product, setProduct] = useState<Product | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [ordersError, setOrdersError] = useState("");
  const [applyGate, setApplyGate] = useState(false);
  const cart = useCart();
  const wishlist = useWishlist();

  const cartCount = cart.entries.reduce((s, e) => s + e.line.quantity, 0);

  const go = (v: View) => {
    window.scrollTo({ top: 0 });
    setView(v);
    if (v.name === "orders") void refreshOrders();
  };

  async function refreshOrders() {
    setOrdersError("");
    try {
      setOrders(await api.get<Order[]>("/orders"));
    } catch (e) {
      setOrdersError(e instanceof Error ? e.message : "Failed to load orders");
    }
  }

  function logout() {
    clearSession();
    setUser(null);
    setOrders([]);
    setView({ name: "storefront" });
  }

  function selectProduct(p: Product) {
    setProduct(p);
    go({ name: "product", id: p.id });
  }

  function openStore(sellerId: number) {
    go({ name: "store", sellerId });
  }

  function render() {
    switch (view.name) {
      case "storefront":
        return (
          <Storefront
            key={view.wish ? "wish" : "all"}
            initialWishlistOnly={view.wish === true}
            onSelect={selectProduct}
            onQuickAdd={(product, variant) => cart.add(product, variant, 1)}
            wishlist={wishlist}
          />
        );
      case "product":
        if (!product) return <LoadingNote />;
        return (
          <ProductDetail
            product={product}
            onBack={() => go({ name: "storefront" })}
            onAdd={(variant, qty) => cart.add(product, variant, qty)}
            onOpenStore={openStore}
            wishlisted={wishlist.has(product.id)}
            onToggleWishlist={wishlist.toggle}
          />
        );
      case "cart":
        return (
          <CartPage
            cart={cart.entries}
            setQty={cart.setQty}
            remove={cart.remove}
            clear={cart.clear}
            go={go}
            user={!!user}
          />
        );
      case "checkout":
        if (!user) {
          return (
            <div className="mx-auto max-w-lg text-center">
              <h1 className="font-display text-3xl">Sign in to check out</h1>
              <p className="mt-2 text-sm text-ink-soft">
                Your cart is saved — sign in and you&apos;ll land back at checkout.
              </p>
              <button className="btn-primary mt-5" onClick={() => go({ name: "auth" })}>
                Sign in
              </button>
            </div>
          );
        }
        return <CheckoutPage cart={cart.entries} clear={cart.clear} go={go} />;
      case "orders":
        if (!user) {
          return (
            <div className="mx-auto max-w-lg text-center">
              <h1 className="font-display text-3xl">Sign in to see orders</h1>
              <button className="btn-primary mt-5" onClick={() => go({ name: "auth" })}>
                Sign in
              </button>
            </div>
          );
        }
        return (
          <>
            {ordersError && <ErrorNote message={ordersError} />}
            <OrdersPage orders={orders} refresh={refreshOrders} userRole={user.role} />
          </>
        );
      case "auth":
        return <AuthPage go={go} onSignedIn={setUser} />;
      case "sell":
        if (!user) {
          return (
            <div className="mx-auto max-w-lg text-center">
              <h1 className="font-display text-3xl">Sell on Marketplace</h1>
              <p className="mt-2 text-sm text-ink-soft">
                Create a seller account, then apply for a store.
              </p>
              <button className="btn-primary mt-5" onClick={() => go({ name: "auth" })}>
                Sign in or register
              </button>
            </div>
          );
        }
        if (user.role !== "seller") {
          return (
            <div className="card mx-auto mt-8 max-w-lg p-8 text-center animate-rise">
              <h1 className="font-display text-3xl">Seller access</h1>
              <p className="mt-2 text-sm text-ink-soft">
                Your account is <span className="font-semibold">{user.role}</span>. Seller
                dashboards are for accounts registered as sellers.
              </p>
            </div>
          );
        }
        return applyGate ? (
          <SellApplyGate go={go} onApplied={() => setApplyGate(false)} />
        ) : (
          <SellerDashboard onNotSeller={() => setApplyGate(true)} />
        );
      case "admin":
        return user?.role === "admin" ? (
          <AdminPage go={go} />
        ) : (
          <div className="mx-auto max-w-lg text-center">
            <h1 className="font-display text-3xl">Admin only</h1>
            <p className="mt-2 text-sm text-ink-soft">Sign in as an admin account.</p>
            <button className="btn-primary mt-5" onClick={() => go({ name: "auth" })}>
              Sign in
            </button>
          </div>
        );
      case "support":
        return user?.role === "support" || user?.role === "admin" ? (
          <>
            {ordersError && <ErrorNote message={ordersError} />}
            <OrdersPage orders={orders} refresh={refreshOrders} userRole={user?.role} />
          </>
        ) : (
          <div className="mx-auto max-w-lg text-center">
            <h1 className="font-display text-3xl">Support only</h1>
            <p className="mt-2 text-sm text-ink-soft">Sign in as a support account.</p>
            <button className="btn-primary mt-5" onClick={() => go({ name: "auth" })}>
              Sign in
            </button>
          </div>
        );
      case "store":
        return (
          <StorefrontPage
            sellerId={view.sellerId}
            onSelect={selectProduct}
            go={go}
            onQuickAdd={(product, variant) => cart.add(product, variant, 1)}
            wishlist={wishlist}
          />
        );
    }
  }

  return (
    <div className="min-h-screen">
      <Header view={view} go={go} user={user} onLogout={logout} cartCount={cartCount} wishlistCount={wishlist.ids.length} />
      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8">{render()}</main>
      <footer className="mt-16 border-t border-line bg-cream/60">
        <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
          <TrustRow />
          <div className="mt-10 flex flex-wrap items-center gap-4 border-t border-line pt-6">
            <Logo />
            <p className="text-xs leading-relaxed text-ink-soft sm:max-w-md">
              Independent sellers, one checkout. Stock-safe and idempotent orders, per-seller
              shipping, and payouts through settlement batches.
            </p>
            <p className="ml-auto inline-flex items-center gap-1.5 text-xs text-ink-soft">
              <I.shield className="h-3.5 w-3.5 text-brand-deep" /> Simulated payments — no real charges
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
