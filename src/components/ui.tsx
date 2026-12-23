import type { ReactNode } from "react";
import { I } from "./icons";
import { ProductArt } from "./art";

export const errText = (e: unknown) =>
  e instanceof Error ? e.message : "Something went wrong";

/** Logo mark: storefront awning, matching the favicon. */
export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-ink text-amber-400">
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M4 9.5 5.2 4h13.6L20 9.5" />
          <path d="M4 9.5h16v9.5h-16z" />
          <path d="M9.4 19v-5h5.2v5" />
        </svg>
      </span>
      {!compact && (
        <span className="font-display text-[1.35rem] font-semibold leading-none tracking-tight">
          marketplace
        </span>
      )}
    </span>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const map: Record<string, string> = {
    pending_payment: "bg-brand-soft text-brand-deep",
    confirmed: "bg-blue-100 text-blue-800",
    preparing: "bg-amber-100 text-amber-800",
    shipped: "bg-violet-100 text-violet-800",
    delivered: "bg-emerald-100 text-emerald-800",
    paid: "bg-emerald-100 text-emerald-800",
    cancelled: "bg-stone-200 text-stone-700",
    refunded: "bg-rose-100 text-rose-800",
    partially_refunded: "bg-orange-100 text-orange-800",
    pending: "bg-amber-100 text-amber-800",
    approved: "bg-emerald-100 text-emerald-800",
    rejected: "bg-rose-100 text-rose-800",
    active: "bg-emerald-100 text-emerald-800",
    draft: "bg-stone-200 text-stone-700",
    unpublished: "bg-stone-200 text-stone-700",
  };
  return (
    <span className={`badge ${map[status] ?? "bg-stone-200 text-stone-700"}`}>
      {status.replaceAll("_", " ")}
    </span>
  );
}

export function PageHeader({
  kicker,
  title,
  children,
  action,
}: {
  kicker?: ReactNode;
  title: string;
  children?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        {kicker && <p className="kicker">{kicker}</p>}
        <h1 className="font-display mt-1 text-3xl font-semibold tracking-tight sm:text-4xl">{title}</h1>
        {children && <p className="mt-2 max-w-2xl text-sm leading-relaxed text-ink-soft">{children}</p>}
      </div>
      {action}
    </div>
  );
}

export function SectionTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <h2 className="font-display text-xl font-semibold tracking-tight sm:text-2xl">{children}</h2>
      {action}
    </div>
  );
}

const TRUST = [
  { icon: I.shield, title: "Verified sellers", text: "Every store is reviewed before it opens." },
  { icon: I.truck, title: "Ships per seller", text: "Each parcel leaves from the seller who made it." },
  { icon: I.refresh, title: "Easy returns", text: "Delivered? Start a return in two taps." },
  { icon: I.shield, title: "Stock-safe checkout", text: "Reserved at order time — never oversold." },
];

export function TrustRow() {
  return (
    <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4" aria-label="Why shop here">
      {TRUST.map(({ icon: Icon, title, text }) => (
        <li key={title} className="card flex gap-3 p-4">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand-deep">
            <Icon className="h-5 w-5" />
          </span>
          <span className="min-w-0">
            <span className="block text-sm font-semibold">{title}</span>
            <span className="mt-0.5 block text-xs leading-relaxed text-ink-soft">{text}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}

export function Stars({ value, className = "h-4 w-4" }: { value: number; className?: string }) {
  return (
    <span className="inline-flex items-center gap-0.5 text-amber-500" aria-label={`${value} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <I.star key={n} className={className} strokeWidth={n <= Math.round(value) ? 0 : 1.7} />
      ))}
    </span>
  );
}

export function EmptyState({
  title,
  hint,
  action,
  icon: Icon = I.package,
}: {
  title: string;
  hint?: string;
  action?: ReactNode;
  icon?: (p: { className?: string }) => ReactNode;
}) {
  return (
    <div className="card mx-auto mt-8 max-w-xl animate-rise p-10 text-center">
      <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-cream text-brand-deep">
        <Icon className="h-7 w-7" />
      </span>
      <p className="font-display mt-5 text-2xl font-semibold">{title}</p>
      {hint && <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-ink-soft">{hint}</p>}
      {action && <div className="mt-6 flex justify-center">{action}</div>}
    </div>
  );
}

export function LoadingNote({ count = 4 }: { count?: number }) {
  return (
    <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4" aria-busy="true">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="card overflow-hidden">
          <div className="skeleton aspect-[4/3]" />
          <div className="space-y-2.5 p-4">
            <div className="skeleton h-4 w-3/4 rounded" />
            <div className="skeleton h-4 w-1/2 rounded" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function ErrorNote({ message }: { message: string }) {
  return (
    <p role="alert" className="mt-6 rounded-xl border border-clay/30 bg-clay/5 px-4 py-3 text-sm text-clay">
      {message}
    </p>
  );
}

export function ProductThumb({
  title,
  category,
  className = "aspect-[4/3] w-full",
  children,
}: {
  title: string;
  category?: string;
  className?: string;
  children?: ReactNode;
}) {
  return (
    <div className={`relative overflow-hidden ${className}`}>
      <ProductArt title={title} category={category} className="absolute inset-0 h-full w-full" />
      {children}
    </div>
  );
}
