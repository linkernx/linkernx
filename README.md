# Linkernx — Hybrid E-Commerce + Affiliate + Cashback Platform

A complete, running full-stack application built from the master brief for the Bangladesh market.
No paid services are used anywhere.

**Live (workspace preview):** port `3001` — the Express server serves the built React app AND the API.

## Run it

```bash
# 1) API + built frontend (single origin)
cd server && npm install && npm start        # http://localhost:3001

# 2) frontend dev mode (optional, proxies /api to :3001)
cd client && npm install && npm run dev      # http://localhost:5173
```

The database is created and seeded automatically on first start at `server/data/linkernx.db`
(`better-sqlite3`). Seeding is skipped if data exists, so your data is never wiped.

## Demo accounts

| Role | Email | Password |
|---|---|---|
| Admin | abuhuzaifasnote@gmail.com | @Link-7x@ |
| Customer | customer@demo.linkernx.com | Demo@1234 |

## Feature highlights

- **Two business models, one brand**: “Linkernx Store” (direct, internal checkout) vs “Partner Deal” (affiliate, external merchant) — visually labelled on every card, page and detail view.
- **Tracked affiliate clicks**: `/go/<slug>` records a unique `LNXCLK-YYYYMMDD-NNNNNN` for the logged-in customer, then redirects to the configured merchant URL verbatim. No invented Sub-IDs.
- **Daraz workflow**: order-ID submission with optional internal Click ID + screenshot → admin verification → commission entry → `cashback = commission × 40%` (server-side) → wallet credit. Duplicates blocked.
- **Unified cashback wallet** with separated direct / affiliate / referral ledgers, full status lifecycle, and a unique index that makes duplicate credits impossible.
- **CSV report import** with manual column mapping (never assumes a fixed Daraz format), duplicate detection, and matched / unmatched / unable-to-verify review before commit.
- **Bilingual** English + বাংলা across the entire site, with Hind Siliguri for Bangla.
- **Admin panel**: dashboard analytics with private cost/profit, products, categories, suppliers, merchants, orders, clicks, submissions, report import, cashback, customers, referrals, withdrawals, homepage sections, banners, vouchers, settings, audit logs, financial reports.
- **Security**: scrypt passwords, HTTP-only sessions, server-side role checks on every admin route, customer-scoped queries, private fields stripped from public responses, screenshot access control, audit logging.

## Structure

```
linkernx/
├─ server/          Express API + SQLite (schema, seed, business logic)
│  └─ src/db.js     schema, security helpers, idempotent settlement, seed
│  └─ src/index.js  all routes (public, customer, admin)
├─ client/          React 18 + Vite + TypeScript + Tailwind
│  └─ src/pages/    Home, Shop, Product, Cart, Checkout, Auth, dashboard/*, admin/*
│  └─ src/i18n.tsx  EN/BN dictionary (~450 keys)
└─ docs/            IMPLEMENTATION_REPORT.md, SUPABASE_MIGRATION.md, SECURITY.md
```

## Environment variables (all optional today)

| Variable | Purpose |
|---|---|
| `PORT` | API port (default 3001) |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | Enables Google Sign-In when configured |
| `EMAIL_API_KEY` | Send real verification emails when configured |

## What is demo-only (see docs/IMPLEMENTATION_REPORT.md §3)

Email delivery code display, Google Sign-In (needs OAuth keys), Daraz tracking links (seeded with
search URLs until you paste your approved affiliate link), payment numbers in Settings, and the
cashback settlement speed. Payments are verified **manually** — no gateway is connected.
