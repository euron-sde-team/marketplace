import { useEffect, useState } from "react";
import { api, clearSession, getStoredUser, setSession } from "../api";
import { ErrorNote, Logo } from "../components/ui";
import { I } from "../components/icons";
import { ProductArt } from "../components/art";
import { fetchMe, login, register } from "./auth";
import type { User } from "../types";

export type View =
  | { name: "storefront"; wish?: boolean }
  | { name: "product"; id: number }
  | { name: "cart" }
  | { name: "checkout" }
  | { name: "orders" }
  | { name: "auth" }
  | { name: "sell" }
  | { name: "admin" }
  | { name: "support" }
  | { name: "store"; sellerId: number };

export function viewLabel(v: View): string {
  switch (v.name) {
    case "storefront": return "Storefront";
    case "product": return "Product";
    case "cart": return "Cart";
    case "checkout": return "Checkout";
    case "orders": return "Orders";
    case "auth": return "Account";
    case "sell": return "Sell";
    case "admin": return "Admin";
    case "support": return "Support";
    case "store": return "Store";
  }
}

const NAV_ICONS: Partial<Record<View["name"], (p: { className?: string }) => React.ReactNode>> = {
  storefront: I.store,
  orders: I.package,
  sell: I.chart,
  admin: I.shield,
  support: I.headset,
};

export function Header({
  view,
  go,
  user,
  onLogout,
  cartCount,
  wishlistCount = 0,
}: {
  view: View;
  go: (v: View) => void;
  user: User | null;
  onLogout: () => void;
  cartCount: number;
  wishlistCount?: number;
}) {
  const items: { v: View; label: string }[] = [{ v: { name: "storefront" }, label: "Shop" }];
  if (user) items.push({ v: { name: "orders" }, label: "Orders" });
  if (user?.role === "seller" || user?.role === "admin") items.push({ v: { name: "sell" }, label: "Sell" });
  if (user?.role === "admin") items.push({ v: { name: "admin" }, label: "Admin" });
  if (user?.role === "support") items.push({ v: { name: "support" }, label: "Support" });

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-paper/90 backdrop-blur">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="flex h-16 items-center gap-3">
          <button onClick={() => go({ name: "storefront" })} aria-label="Go to storefront" className="shrink-0">
            <Logo />
          </button>
          <nav className="ml-2 hidden items-center gap-1 md:flex" aria-label="Primary">
            {items.map(({ v, label }) => {
              const Icon = NAV_ICONS[v.name];
              const active = view.name === v.name;
              return (
                <button
                  key={label}
                  onClick={() => go(v)}
                  aria-current={active ? "page" : undefined}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-sm font-medium transition ${
                    active ? "bg-ink text-paper" : "text-ink-soft hover:bg-cream hover:text-ink"
                  }`}
                >
                  {Icon && <Icon className="h-4 w-4" />}
                  {label}
                </button>
              );
            })}
          </nav>
          <div className="ml-auto flex items-center gap-2 sm:gap-3">
            <button
              onClick={() => go({ name: "storefront", wish: true })}
              aria-label={`Wishlist, ${wishlistCount} saved item${wishlistCount === 1 ? "" : "s"}`}
              className="relative inline-flex items-center gap-2 rounded-full border border-line bg-white px-3.5 py-2 text-sm font-semibold transition hover:border-clay/50 hover:text-clay sm:px-4"
            >
              <I.heart className="h-4.5 w-4.5" />
              <span className="hidden sm:inline">Wishlist</span>
              {wishlistCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-clay px-1 text-[11px] font-bold text-white">
                  {wishlistCount}
                </span>
              )}
            </button>
            <button
              onClick={() => go({ name: "cart" })}
              aria-label={`Cart, ${cartCount} item${cartCount === 1 ? "" : "s"}`}
              className="relative inline-flex items-center gap-2 rounded-full border border-line bg-white px-3.5 py-2 text-sm font-semibold transition hover:border-ink/30 sm:px-4"
            >
              <I.cart className="h-4.5 w-4.5" />
              <span className="hidden sm:inline">Cart</span>
              {cartCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-brand px-1 text-[11px] font-bold text-white">
                  {cartCount}
                </span>
              )}
            </button>
            {user ? (
              <>
                <span className="hidden items-center gap-2.5 lg:flex" title={`${user.name} (${user.role})`}>
                  <span className="grid h-9 w-9 place-items-center rounded-full bg-ink font-display text-sm font-semibold text-paper" aria-hidden>
                    {user.name.slice(0, 1).toUpperCase()}
                  </span>
                  <span className="leading-tight">
                    <span className="block max-w-32 truncate text-sm font-semibold">{user.name}</span>
                    <span className="block text-xs capitalize text-ink-soft">{user.role}</span>
                  </span>
                </span>
                <button
                  onClick={onLogout}
                  title="Sign out"
                  className="btn-icon lg:!h-auto lg:!w-auto lg:rounded-full lg:px-3 lg:py-2"
                >
                  <I.logout className="h-4.5 w-4.5" />
                  <span className="hidden lg:inline">Sign out</span>
                </button>
              </>
            ) : (
              <button onClick={() => go({ name: "auth" })} className="btn-primary !px-4 !py-2 !text-sm">
                Sign in
              </button>
            )}
          </div>
        </div>
        <nav className="flex items-center gap-1 overflow-x-auto pb-2 md:hidden" aria-label="Primary mobile">
          {items.map(({ v, label }) => {
            const Icon = NAV_ICONS[v.name];
            const active = view.name === v.name;
            return (
              <button
                key={label}
                onClick={() => go(v)}
                aria-current={active ? "page" : undefined}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-medium transition ${
                  active ? "bg-ink text-paper" : "text-ink-soft"
                }`}
              >
                {Icon && <Icon className="h-4 w-4" />}
                {label}
              </button>
            );
          })}
        </nav>
      </div>
    </header>
  );
}

export function AuthPage({
  go,
  onSignedIn,
}: {
  go: (v: View) => void;
  onSignedIn: (user: User) => void;
}) {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<"buyer" | "seller" | "support">("buyer");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    if (getStoredUser()) {
      fetchMe().then(onSignedIn).catch(() => clearSession());
    }
  }, [onSignedIn]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setNotice("");
    setBusy(true);
    try {
      if (mode === "login") {
        const res = await login(email, password);
        setSession(res.token, res.user);
        onSignedIn(res.user);
        go({ name: "storefront" });
      } else {
        await register(name, email, password, role);
        setNotice("Account created — sign in with the same email and password.");
        setMode("login");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto grid max-w-4xl animate-rise overflow-hidden rounded-3xl border border-line bg-white shadow-card lg:grid-cols-[1fr_1.1fr]">
      <div className="relative hidden min-h-[30rem] overflow-hidden lg:block">
        <ProductArt title="Wireless Headphones" category="Electronics" className="absolute inset-0 h-full w-full" />
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-ink/80 to-transparent p-7 pt-20 text-paper">
          <p className="font-display text-2xl font-semibold leading-snug">
            One checkout. Every seller.
          </p>
          <p className="mt-1.5 text-sm text-paper/80">
            Sign in to shop, sell, or run the marketplace — your cart stays exactly as you left it.
          </p>
        </div>
      </div>
      <div className="p-6 sm:p-8 lg:p-10">
        <h1 className="font-display text-3xl font-semibold tracking-tight">
          {mode === "login" ? "Welcome back" : "Create your account"}
        </h1>
        <p className="mt-1 text-sm text-ink-soft">
          {mode === "login"
            ? "Sign in to buy, sell, or manage the marketplace."
            : "Buyers shop instantly. Sellers apply for a store after registering."}
        </p>

        <div className="mt-6 flex rounded-full bg-cream p-1">
          {(["login", "register"] as const).map((m) => (
            <button
              key={m}
              onClick={() => setMode(m)}
              className={`flex-1 rounded-full py-2 text-sm font-semibold capitalize transition ${
                mode === m ? "bg-white shadow-card" : "text-ink-soft"
              }`}
            >
              {m}
            </button>
          ))}
        </div>

        {notice && (
          <p className="mt-4 rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
            {notice}
          </p>
        )}
        {error && <ErrorNote message={error} />}

        <form onSubmit={submit} className="mt-6 space-y-4">
          {mode === "register" && (
            <>
              <div>
                <label className="label" htmlFor="auth-name">Name</label>
                <input id="auth-name" className="input" value={name}
                  onChange={(e) => setName(e.target.value)} required minLength={1} />
              </div>
              <div>
                <label className="label" htmlFor="auth-role">I want to…</label>
                <div className="flex flex-wrap gap-2">
                  {(["buyer", "seller", "support"] as const).map((r) => (
                    <button type="button" key={r} onClick={() => setRole(r)}
                      className={`chip ${role === r ? "chip-active" : ""} capitalize`}>
                      {r}
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}
          <div>
            <label className="label" htmlFor="auth-email">Email</label>
            <input id="auth-email" type="email" className="input" value={email}
              onChange={(e) => setEmail(e.target.value)} required />
          </div>
          <div>
            <label className="label" htmlFor="auth-password">Password</label>
            <input id="auth-password" type="password" className="input" value={password}
              onChange={(e) => setPassword(e.target.value)} required
              minLength={mode === "register" ? 8 : undefined} />
            {mode === "register" && (
              <p className="mt-1 text-xs text-ink-soft">At least 8 characters.</p>
            )}
          </div>
          <button className="btn-primary w-full" disabled={busy}>
            {busy ? "Working…" : mode === "login" ? "Sign in" : "Create account"}
          </button>
        </form>

        <div className="mt-6 border-t border-line pt-4 text-xs leading-relaxed text-ink-soft">
          <span className="inline-flex items-center gap-1.5 font-semibold text-ink">
            <I.spark className="h-3.5 w-3.5 text-brand" /> Demo accounts
          </span>
          <span className="mt-1.5 block font-mono">
            admin@demo.test · admin1234<br />
            seller1@demo.test · password123<br />
            seller2@demo.test · password123
          </span>
        </div>
      </div>
    </div>
  );
}

export function SellApplyGate({
  go,
  onApplied,
}: {
  go: (v: View) => void;
  onApplied: () => void;
}) {
  const [storeName, setStoreName] = useState("");
  const [description, setDescription] = useState("");
  const [flat, setFlat] = useState("500");
  const [threshold, setThreshold] = useState("5000");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      await api.post("/sellers/apply", {
        store_name: storeName,
        description,
        shipping_flat_cents: Number(flat),
        free_shipping_threshold_cents: Number(threshold),
      });
      onApplied();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not submit application");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-lg animate-rise">
      <p className="kicker"><I.store className="h-4 w-4" /> Become a seller</p>
      <h1 className="font-display mt-1 text-3xl font-semibold tracking-tight sm:text-4xl">Open your store</h1>
      <p className="mt-2 text-sm text-ink-soft">
        Tell us about your store. An admin reviews applications — once approved,
        your products go live and orders start flowing in.
      </p>
      <form onSubmit={submit} className="card mt-6 space-y-4 p-6">
        {error && <ErrorNote message={error} />}
        <div>
          <label className="label" htmlFor="store-name">Store name</label>
          <input id="store-name" className="input" value={storeName}
            onChange={(e) => setStoreName(e.target.value)} required />
        </div>
        <div>
          <label className="label" htmlFor="store-desc">What do you sell?</label>
          <textarea id="store-desc" className="input min-h-24" value={description}
            onChange={(e) => setDescription(e.target.value)} />
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="label" htmlFor="flat-ship">Shipping (cents)</label>
            <input id="flat-ship" type="number" min={0} className="input" value={flat}
              onChange={(e) => setFlat(e.target.value)} />
          </div>
          <div>
            <label className="label" htmlFor="free-ship">Free over (cents)</label>
            <input id="free-ship" type="number" min={0} className="input" value={threshold}
              onChange={(e) => setThreshold(e.target.value)} />
          </div>
        </div>
        <button className="btn-primary w-full" disabled={busy}>
          {busy ? "Submitting…" : "Submit for approval"}
        </button>
        <button type="button" className="w-full text-center text-sm font-semibold text-ink-soft"
          onClick={() => go({ name: "storefront" })}>
          Back to shopping
        </button>
      </form>
    </div>
  );
}
