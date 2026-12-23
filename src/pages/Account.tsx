import { useEffect, useState } from "react";
import { api, clearSession, getStoredUser, setSession } from "../api";
import { ErrorNote } from "../components/ui";
import { fetchMe, login, register } from "./auth";
import type { User } from "../types";

export type View =
  | { name: "storefront" }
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

export function Header({
  view,
  go,
  user,
  onLogout,
  cartCount,
}: {
  view: View;
  go: (v: View) => void;
  user: User | null;
  onLogout: () => void;
  cartCount: number;
}) {
  const link = (v: View, label: string) => (
    <button
      key={label}
      onClick={() => go(v)}
      className={`rounded-full px-3 py-1.5 text-sm font-medium transition ${
        view.name === v.name ? "bg-ink text-paper" : "text-ink-soft hover:text-ink"
      }`}
    >
      {label}
    </button>
  );
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-paper/85 backdrop-blur">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 sm:px-6">
        <button
          onClick={() => go({ name: "storefront" })}
          className="font-display text-2xl font-semibold tracking-tight"
        >
          Marketplace
        </button>
        <nav className="order-3 flex w-full flex-wrap items-center gap-1 sm:order-none sm:w-auto">
          {link({ name: "storefront" }, "Shop")}
          {user && link({ name: "orders" }, "Orders")}
          {(user?.role === "seller" || user?.role === "admin") && link({ name: "sell" }, "Sell")}
          {user?.role === "admin" && link({ name: "admin" }, "Admin")}
          {user?.role === "support" && link({ name: "support" }, "Support")}
        </nav>
        <div className="ml-auto flex items-center gap-2">
          <button
            onClick={() => go({ name: "cart" })}
            className="relative rounded-full border border-line bg-white px-4 py-1.5 text-sm font-semibold hover:border-ink/30"
          >
            🛒 Cart
            {cartCount > 0 && (
              <span className="absolute -right-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-brand text-[11px] font-bold text-white">
                {cartCount}
              </span>
            )}
          </button>
          {user ? (
            <>
              <span className="hidden text-sm text-ink-soft sm:inline">
                {user.name} <span className="text-ink-soft/70">({user.role})</span>
              </span>
              <button onClick={onLogout} className="btn-ghost !px-3 !py-1.5 !text-xs">
                Sign out
              </button>
            </>
          ) : (
            <button onClick={() => go({ name: "auth" })} className="btn-primary !px-4 !py-1.5 !text-xs">
              Sign in
            </button>
          )}
        </div>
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
    <div className="mx-auto max-w-md">
      <div className="card animate-rise p-6 sm:p-8">
        <h1 className="font-display text-3xl">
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
          Demo accounts (passwords shown in seed data):
          <span className="block mt-1 font-mono">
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
    <div className="mx-auto max-w-lg">
      <h1 className="font-display text-3xl">Open your store</h1>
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
