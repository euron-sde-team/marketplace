# Architecture

How Marketplace is organised, what invariants it guarantees, and how a request flows through it.

## Overview

```
┌─────────────┐   /api (vite proxy)   ┌──────────────────┐
│  Frontend   │ ────────────────────▶ │  FastAPI backend │
│  React 19   │ ◀──────────────────── │  SQLAlchemy 2    │
│  + Vite 8   │     JSON + Bearer     │  SQLite (WAL)    │
└─────────────┘                       └──────────────────┘
```

- **Frontend:** React 19 + TypeScript + Tailwind CSS 4. State-view routing in `src/App.tsx` (no router library); cart lives in `localStorage`. All API access goes through `src/api.ts`.
- **Backend:** FastAPI with an application factory (`create_app(database_url=...)`). Tests build isolated apps against temporary databases; the lifespan seeds demo data once per database.
- **Storage:** SQLite in WAL mode with `busy_timeout=30000`, pool size 20 / overflow 20. All money is integer cents everywhere — no floats in pricing, storage, or API responses.

## Data model

| Table | Key fields | Notes |
|---|---|---|
| `users` | `email` (unique), `password_hash` (pbkdf2), `role` | Roles: `buyer`, `seller`, `support`, `admin`. |
| `seller_profiles` | `user_id`, `store_name`, `status`, `shipping_flat_cents`, `free_shipping_threshold_cents` | `status`: `pending` → `approved` / `rejected`. |
| `products` | `seller_id`, `title`, `category`, `status` | `status`: `draft`, `active`, `unpublished`. |
| `variants` | `product_id`, `sku` (unique), `size`, `color`, `price_cents`, `discount_percent`, `stock` | The purchasable unit; stock lives here. |
| `coupons` | `code` (unique), `percent`, `active` | Percentage off, allocated across suborders. |
| `orders` | `buyer_id`, `status`, `total_cents`, `idempotency_key`, `shipping_address` | One per checkout. |
| `suborders` | `order_id`, `seller_id`, `status`, `subtotal_cents`, `discount_cents`, `shipping_cents`, `commission_cents`, `refunded_cents`, `settled` | One per seller per order. |
| `suborder_items` | `suborder_id`, `variant_id`, `title`, `sku`, `quantity`, `unit_price_cents` | Snapshot at checkout time. |
| `returns` | `suborder_id`, `status`, `reason`, `amount_cents` | `requested` → `approved` / `rejected`. |
| `webhook_events` | `id` (unique), `type`, `order_id`, `amount_cents` | Makes payment webhooks idempotent. |
| `settlement_batches` | `seller_id`, `amount_cents`, `suborder_ids` | One row per seller per settlement run. |
| `settings` | `key`, `value` | `commission_percent`, `webhook_secret`. |

## Invariants

1. **No oversell.** Stock is decremented only by a conditional UPDATE (`... WHERE stock >= ?`) inside the checkout transaction. A race for the last unit yields exactly one success; the loser gets `409`.
2. **Checkout is idempotent.** A repeated `Idempotency-Key` from the same buyer returns the original order with `200` and creates nothing.
3. **Money reconciles.** Order total = Σ suborder totals. Each suborder: `total = subtotal (post-discount) + shipping`. Commission is computed on the post-discount subtotal minus refunds. Coupon discounts are allocated across suborders proportionally to gross weight, so the allocations sum to the coupon total.
4. **Payment is authoritative.** Orders start as `pending_payment`. Only a secret-authenticated webhook can mark them `paid` (suborders → `confirmed`) or fail them (→ `cancelled`, stock restored). Duplicate webhook events are no-ops.
5. **Fulfilment moves one step at a time.** `confirmed → preparing → shipped → delivered`. Re-asserting the current state is a no-op `200`; illegal jumps are `409`. Sellers only ever see and touch their own suborders.
6. **Settlements are safe to re-run.** A run settles every unsettled paid suborder once and marks them `settled`. With nothing pending it returns a single zero-amount batch (`seller_id: 0`).

## Request flows

### Checkout

```
POST /api/orders  (Idempotency-Key, Bearer buyer)
  → validate items + live stock
  → conditional-UPDATE each variant (one transaction)
  → group by seller → suborders (shipping rule + commission per seller)
  → allocate coupon discount by gross weight
  → create order (pending_payment) + suborders + items
  → 201 (or 200 replay on idempotency-key hit)
```

### Payment

```
POST /api/webhooks/payments  (X-Webhook-Secret)
  → verify secret → dedupe on event id
  → payment.captured: verify amount == order total → paid / confirmed
  → payment.failed: cancel suborders, restore stock → cancelled
```

### Seller fulfilment

```
POST /api/seller/suborders/{id}/transition  (Bearer, approved seller)
  → ownership check → state-machine check → advance
```

## Concurrency

The oversell guarantee is exercised by a real test that spins up an actual uvicorn server and fires parallel HTTP requests at the last unit of stock (a shared `TestClient` is not thread-safe, so the test uses per-thread `httpx` clients). SQLite WAL + a 30s busy timeout serialise writers without failing under contention.

## Frontend structure

- `src/pages/Storefront.tsx` — catalog, search/filters, product detail.
- `src/pages/Cart.tsx` — cart + checkout (sends `Idempotency-Key`).
- `src/pages/Orders.tsx` — buyer history, cancels, returns; shared by seller/admin/support views with role-aware actions.
- `src/pages/Seller.tsx` — dashboard, product form, fulfilment advance.
- `src/pages/Admin.tsx` — approvals, moderation, commission, settlements, overview.
- `src/pages/Account.tsx` — header, auth, seller-apply gate.
- `src/types.ts` — API types and `money()` / `priceOf()` helpers (unit-tested).

## Deployment

`docker-compose.yml` runs the backend (uvicorn, port 8010, named volume for the SQLite file) and the frontend built with Vite and served by nginx-style static hosting — in the compose file, `vite preview` on port 5173 with the same `/api` proxy. For production, point `MARKETPLACE_DATABASE_URL` at a real database and serve `dist/` behind any static host.
