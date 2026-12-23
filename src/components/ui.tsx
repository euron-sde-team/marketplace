import type { ReactNode } from "react";

export const errText = (e: unknown) =>
  e instanceof Error ? e.message : "Something went wrong";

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

export function EmptyState({
  title,
  hint,
  action,
}: {
  title: string;
  hint?: string;
  action?: ReactNode;
}) {
  return (
    <div className="card mt-8 p-10 text-center animate-rise">
      <p className="font-display text-xl">{title}</p>
      {hint && <p className="mt-1 text-sm text-ink-soft">{hint}</p>}
      {action && <div className="mt-5 flex justify-center">{action}</div>}
    </div>
  );
}

export function LoadingNote() {
  return <p className="mt-10 text-ink-soft">Loading…</p>;
}

export function ErrorNote({ message }: { message: string }) {
  return (
    <p className="mt-6 rounded-xl border border-clay/30 bg-clay/5 px-4 py-3 text-sm text-clay">
      {message}
    </p>
  );
}
