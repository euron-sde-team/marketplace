# Marketplace

> A multi-vendor marketplace where one checkout fans out to many independent sellers — each with their own products, stock, shipping and fulfilment — with stock-safe checkout, idempotent orders, payment webhooks, returns and commission settlements.

![React](https://img.shields.io/badge/React-19-61dafb) ![TypeScript](https://img.shields.io/badge/TypeScript-5-3178c6) ![FastAPI](https://img.shields.io/badge/FastAPI-0.168-009688) ![Python](https://img.shields.io/badge/Python-3.12-3776ab) ![Tailwind CSS](https://img.shields.io/badge/Tailwind-4-38bdf8) ![SQLite](https://img.shields.io/badge/SQLite-WAL-003550)

## Why this exists

Most demo marketplaces stop at "list products and place an order". A real multi-vendor platform has to answer harder questions:

- **One cart, many sellers.** Checkout must split a single order into per-seller suborders, each with its own shipping rule and fulfilment state.
- **The last unit cannot be oversold.** Two buyers racing for the final item must produce exactly one success.
- **Retries must not double-charge.** A network retry of checkout has to replay the same order, not create a second one.
- **Money must reconcile.** Coupons, discounts, commission and refunds have to add up to the cent — in every suborder, not just the order total.

Marketplace is built around those four problems and shows them solved end to end.

## Features

### Buying
- Storefront with debounced search, category filters and price/name sorting.
- Product pages with size/colour variants, per-variant stock, sale badges and discounted pricing.
- Persistent cart (localStorage) with stock-capped quantities.
- Checkout with per-seller shipping, free-shipping thresholds and percentage coupons (`SAVE10`, `WELCOME20`).
- Idempotency-Key checkout — replaying the same key returns the original order with `200`, never a duplicate.
- Order history with suborder-level status, buyer cancel and return requests.

### Selling
- Seller application → admin approval flow; only approved stores publish products.
- Product CRUD with variants (SKU, size, colour, price, discount, stock) and publish/unpublish.
- Fulfilment state machine: `confirmed → preparing → shipped → delivered` (illegal jumps are `409`).
- Seller reports: gross sales, commission, refunds, net payout.

### Platform
- Admin console: seller approvals, product moderation, commission rate, one-click settlement runs, platform overview.
- Simulated payment provider via a secret-authenticated webhook (`payment.captured` / `payment.failed`), duplicate events are no-ops.
- Settlements pay every seller's unsettled, paid suborders in one batch; re-running with nothing pending returns a zero-amount batch.
- Roles: buyer, seller, support (read-only), admin. Seller endpoints are scoped to the caller's own store.

## Demo accounts

Seeded automatically on first start (webhook secret: `test-secret`):

| Role | Email | Password |
|---|---|---|
| Admin | `admin@demo.test` | `admin1234` |
| Seller | `seller1@demo.test` | `password123` |
| Seller | `seller2@demo.test` | `password123` |

Register your own accounts from the UI — role is chosen at registration (buyer, seller, support).

## Screenshots

<table>
  <tr>
    <td width="50%"><img src="docs/assets/screenshots/01-storefront.png" alt="Storefront"><br><sub><b>Storefront.</b> Hero search, category filters and the product grid with sale badges and per-variant pricing.</sub></td>
    <td width="50%"><img src="docs/assets/screenshots/02-sign-in.png" alt="Sign in"><br><sub><b>Sign in.</b> One account system for buyers, sellers, support and admins — the role decides what you see.</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/assets/screenshots/03-seller-dashboard.png" alt="Seller dashboard"><br><sub><b>Seller dashboard.</b> Your store's products, fulfilment queue and payout report — scoped to your store only.</sub></td>
    <td width="50%"><img src="docs/assets/screenshots/04-admin-console.png" alt="Admin console"><br><sub><b>Admin console.</b> Seller approvals, product moderation, commission rate and settlement runs.</sub></td>
  </tr>
</table>

## Quick start

Requires Node 20+ and Python 3.12+.

**Backend** (port 8010):

```bash
cd backend
python -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
.venv/bin/python -m uvicorn app.main:app --port 8010
```

**Frontend** (port 5173, proxies `/api` to the backend):

```bash
npm install
npm run dev
```

Open <http://localhost:5173>. Health check: <http://localhost:8010/api/health>.

**Docker** (backend + frontend, no local install):

```bash
docker compose up
```

## How checkout works

1. The cart is validated against live stock. Every variant is decremented with a **conditional UPDATE** — `UPDATE variants SET stock = stock - ? WHERE id = ? AND stock >= ?` — inside one transaction. If any line cannot be satisfied, the whole checkout rolls back (`409`).
2. Items are grouped by seller into **suborders**. Each suborder gets its own shipping charge (flat fee, waived above the seller's free-shipping threshold) and its own commission (default 5% of the post-discount subtotal).
3. A coupon's discount is **allocated across suborders by gross weight**, so per-seller totals still reconcile.
4. The order is created as `pending_payment`. Only the payment webhook can move it to `paid` (suborders → `confirmed`) — the frontend never marks an order paid.
5. All money is stored as **integer cents**; discounts are applied at the variant level, then rounded per suborder.

## API at a glance

Base path `/api`. Auth is a bearer token from `POST /api/auth/login`.

| Area | Endpoints |
|---|---|
| Auth | `POST /auth/register`, `POST /auth/login`, `GET /auth/me` |
| Sellers | `POST /sellers/apply`, `GET /sellers/me` |
| Catalog | `GET /catalog/products`, `GET /catalog/products/{id}`, `GET /catalog/sellers/{id}/storefront`, `GET /catalog/categories` |
| Products (seller) | `POST /products`, `GET /products/mine`, `PATCH /products/{id}`, `DELETE /products/{id}` |
| Orders | `POST /orders` (checkout), `GET /orders`, `GET /orders/{id}`, `POST /orders/{id}/cancel`, `POST /orders/{id}/suborders/{id}/cancel`, `POST /orders/{id}/suborders/{id}/return` |
| Seller ops | `POST /seller/suborders/{id}/transition`, `POST /seller/returns/{id}/decide`, `GET /seller/reports` |
| Webhooks | `POST /webhooks/payments` (header `X-Webhook-Secret`) |
| Admin | `GET /admin/sellers`, `POST /admin/sellers/{id}/approve\|reject`, `POST /admin/products/{id}/moderate`, `PUT /admin/commission`, `POST /admin/settlements/run`, `GET /admin/overview` |

Interactive docs: <http://localhost:8010/docs> when the backend is running.

## Testing

```bash
cd backend && .venv/bin/python -m pytest tests -q   # 36 tests
npm test                                            # 7 tests (pricing/money helpers)
npm run build                                       # production build (tsc + vite)
```

The backend suite covers auth/isolation, checkout splitting and coupon allocation, oversell under concurrency (real HTTP server, parallel clients), payment webhook idempotency, returns/refunds, seller transitions and admin settlements.

## Project layout

```
marketplace/
├── src/                  # React + TypeScript frontend
│   ├── pages/            # Storefront, Cart, Orders, Seller, Admin, Auth…
│   ├── components/       # Shared UI primitives
│   └── types.ts          # API types + money helpers
├── backend/
│   ├── app/
│   │   ├── main.py       # Application factory + CORS + seeding
│   │   ├── models.py     # ORM schema (money in integer cents)
│   │   ├── domain/       # Pricing, state machines, allocation
│   │   ├── services/     # Checkout (stock reservation, seller split)
│   │   └── routers/      # HTTP layer
│   └── tests/
└── docs/ARCHITECTURE.md  # Data model, invariants, request flow
```

## Design decisions

- **SQLite with WAL + `busy_timeout`** for a zero-setup dev database that still handles concurrent checkout under test; the storage layer is a single `Database` class, so swapping in Postgres is a connection-string change.
- **In-memory bearer sessions** keep auth dependency-free for the demo; tokens are opaque and only stored server-side.
- **State machines in one domain module** (`domain/pricing.py`) so fulfilment and order transitions are declared once and enforced everywhere.
- **Warm paper/ink UI** with Fraunces display type; product artwork is generated gradient art keyed off the title — no external image assets to break.
- **Payments are a deterministic simulation** (webhook adapter), matching the brief's allowance: no real gateway credentials, but the same idempotency and amount-verification rules a real provider would enforce.

## Contributing

Issues and pull requests welcome. Keep changes small and focused; run the backend tests, frontend tests and `npm run build` before opening a PR.

## Licence

MIT — see [LICENSE](LICENSE).

---

<h3 align="center">Built with Euron Code</h3>

<p align="center">This repository was built with <b><a href="https://euron.one/code-agent">Euron Code</a></b>, the terminal coding agent for Euron students — from the people who build these platforms. If you like how this repository is built, come and see what we build with it.</p>

<p align="center">
  <a href="https://euron.one"><img src="https://img.shields.io/badge/Euron-learn_with_industry_experts-6d28d9?style=flat" alt="Euron"></a>
  <a href="https://www.instagram.com/euron_official"><img src="https://img.shields.io/badge/Instagram-E4405F?style=flat-square&logo=instagram&logoColor=white" alt="Instagram"></a>
</p>
