# Linkernx — Implementation Report

**Project:** Linkernx Hybrid E-Commerce + Affiliate + Customer Tracking + Cashback Platform
**Owner:** Huzaif · **Currency:** BDT (৳) · **Default language:** English · **Secondary:** বাংলা (Hind Siliguri)
**Build date:** 6 December 2026 · **Version:** 1.0.0

---

## 1. Important audit note — no prior project was accessible

Arena cannot access any existing Linkernx codebase, repository, database or hosting account.
**No existing project was inspected** because none was reachable from this environment.
Accordingly:

- This is a **fresh, from-scratch build** implementing the full brief.
- There was no existing data or working feature to preserve, and **nothing existing was deleted or destructively modified**.
- No payment has been requested or made anywhere; everything runs on free tooling.

If a previous Linkernx repo/database exists on GitHub/Supabase, it can be migrated into this
schema (see `docs/SCHEMA_AND_MIGRATION.md`).

---

## 2. What was actually built (not a mock)

| Area | Status | Evidence |
|---|---|---|
| Real authentication | ✅ Working | scrypt password hashing, HTTP-only session cookies, one account per mobile (DB UNIQUE), duplicate email/mobile rejected, payment-number change log, email-verification flow (demo code shown because no email provider is configured) |
| Customer accounts + RLS-equivalent authorization | ✅ Working | `requireUser` / `requireAdmin` middleware read role from DB on **every** request; all customer queries are scoped to `user_id = session user`; admin routes return 401/403 |
| Direct store: catalog → cart → checkout → order | ✅ Working | Server recomputes prices from DB, validates stock, decrements inventory, creates order `LNX-000001`, payment row, notification |
| Manual payment verification | ✅ Working | TrxID captured, admin approve/reject, order moves `payment_verification → confirmed` |
| Cashback wallet (one wallet, separate ledgers) | ✅ Working | `wallet_transactions` typed `direct / affiliate / referral / withdrawal`, statuses pending→confirmed→paid and rejected/cancelled/reversed; **unique index prevents duplicate credits** |
| Direct cashback lifecycle | ✅ Working | Pending on delivery → confirmed after return period (settlement job); cancelled/returned ⇒ cancelled/reversed |
| Partner deals + tracked redirect | ✅ Working | `/go/:slug` creates `LNXCLK-YYYYMMDD-000001`, records customer/product/price/URL/time, redirects; **no invented Sub-ID appended** |
| Login-gated affiliate tracking | ✅ Working | Unauthenticated `/go/:slug` → `/login?next=/go/slug` so destination is preserved |
| Daraz Order ID submission | ✅ Working | Required ID, optional product/click/date/screenshot/note; duplicate Order ID blocked (409); screenshot stored privately, accessible only to owner + admin |
| Admin verification workflow | ✅ Working | Statuses submitted→…→credited; `Cashback = Commission × 40%` computed **server-side only**; verification log per action; commission entry impossible from customer side |
| Daraz report import | ✅ Working | CSV parser, **manual column mapping** (never assumes fixed Daraz format), duplicate detection, matched/unmatched/unable-to-verify classification, admin review before commit; unmatched rows never auto-credit |
| Referral system | ✅ Working | Unique code per user, self-referral blocked, referrer needs ≥1 own delivered order, pending until settled, unique `(referee_id, order_id)` prevents duplicates |
| Withdrawals | ✅ Working | Min ৳500 (configurable), pending cashback not withdrawable (server check), one open request at a time, full payment record |
| Homepage section manager | ✅ Working | All sections driven by `homepage_sections` table with enable/disable/reorder; banners & vouchers CRUD in Admin |
| Dynamic categories | ✅ Working | Full CRUD, EN/BN names, visibility, ordering, safe-delete (blocked when products exist) |
| Bilingual EN/BN | ✅ Working | ~450-key dictionary; product/category/banner fields bilingual; language persisted; Hind Siliguri for Bangla |
| Admin dashboard & financial reports | ✅ Working | Revenue, supplier cost, profit, affiliate commission/cashback, liabilities, withdrawals — all from verified DB records |
| Audit logs | ✅ Working | Every sensitive admin action written to `admin_audit_logs` |
| Security | ✅ Working | 401/403 verified, private fields stripped from public API responses, no service keys in client, screenshots access-controlled |

### Verified automated checks (executed against the running server)

```
POST /api/auth/register         → 200, new customer
duplicate mobile                → 409
POST /api/checkout              → 200 { order_code: "LNX-000002", status: "payment_verification" }
GET  /go/:slug (logged in)      → 302 + daraz_clicks row LNXCLK-20261206-000002
GET  /go/:slug (logged out)     → 302 /login?next=/go/...&reason=affiliate_login
POST /api/daraz-orders          → 200 pending_verification
duplicate Daraz Order ID        → 409
admin commission_confirmed 100  → cashback_amount: 40   (40% rule verified)
admin cashback_approved         → wallet pending +40
admin cashback_credited         → wallet confirmed 40
withdraw 100 (<min 500)         → 400 "Minimum withdrawal is ৳500"
withdraw 500 (only 40 available)→ 400 "Insufficient confirmed cashback…"
customer → /api/admin/customers → 403
customer order list             → only own orders (scoped)
report preview                  → matched 1 / unmatched 1 / unable_to_verify 1
audit-logs                      → all admin actions present
UI E2E (Playwright)             → login → cart → checkout → "Order placed successfully!", 0 runtime errors
```

---

## 3. Demo / environment-dependent items (clearly identified)

| Item | State | What's needed for production |
|---|---|---|
| **Email verification delivery** | Demo Mode – code displayed in UI | SMTP/API key (e.g. Resend, free tier) in server env |
| **Google Sign-In** | Button visible, returns 501 | `GOOGLE_CLIENT_ID` + `GOOGLE_CLIENT_SECRET` (free to create) |
| **Payment gateway auto-verification** | ❌ Not present (by design) | bKash/Nagad merchant API or SSLCommerz approval — manual TrxID verification is active in the meantime |
| **Daraz affiliate tracking** | Demo seed uses Daraz **search URL** as destination | Replace each `tracking_url` in Admin → Products with your approved affiliate tracking link; upload commission reports in Admin → Daraz Report Import |
| **Daraz Sub-ID** | **Not used** — no parameter is invented or appended | Only if Daraz officially confirms a supported parameter; then fill `subid_param` |
| **Cashback settlement speed** | Runs every ~60 s (demo) | Set `return_period_days` as intended; in production run the same idempotent settlement on a schedule |
| **2 product images** | SVG illustrations (generated as placeholder art) | Replace in Admin → Products with real photos (model limit hit this session, or upload via image URL) |
| **Payment numbers** | `01700000000` demo values | Admin → Settings → set real bKash/Nagad numbers |
| **Legal texts** | Practical summaries, bilingual | Have reviewed by a qualified lawyer before launch |

---

## 4. Daraz tracking limitations (stated plainly, per brief)

1. Linkernx **does not claim** the internal Click ID is sent to Daraz. It is stored only in
   `daraz_clicks` and used internally for auditing.
2. Linkernx **does not assume** Daraz supports Sub-ID, API, webhook or postback. None is implemented.
3. No undocumented URL modification: the stored `tracking_url` is redirected to **verbatim**.
4. A customer-submitted Order ID or screenshot **never** approves cashback by itself — commission
   must be confirmed by an admin from report data or merchant verification.
5. Report rows without an Order ID become **"Unable to verify automatically"** — Linkernx never
   invents a customer match.

---

## 5. External integrations & credentials required

| Service | Purpose | Free? | Status |
|---|---|---|---|
| Email provider (SMTP/API) | Real verification emails | Yes (free tiers) | Not configured |
| Google OAuth | Google Sign-In | Yes | Not configured |
| Daraz affiliate program | Valid tracking link + reports | Apply/approve | Seeded with demo search URLs |
| Payment gateway | Auto-verify bKash/Nagad | Requires approval | Manual verification used |
| ~~Paid plans~~ | — | — | **No paid plan was required at any step** |

---

## 6. Database schema (27 tables)

`users, sessions, payment_number_changes, settings, counters, categories, suppliers,
affiliate_merchants, products, homepage_sections, promotional_banners, vouchers, subscribers,
orders, order_items, payments, wallet_transactions, daraz_clicks, daraz_order_submissions,
daraz_verification_logs, daraz_report_imports, daraz_conversion_reports, referral_rewards,
withdrawal_requests, notifications, admin_audit_logs`

Key integrity rules:

- `users.email` UNIQUE, `users.mobile` UNIQUE, `users.referral_code` UNIQUE
- `orders.code` UNIQUE (`LNX-000001`), FKs to users/order_items/payments
- `wallet_transactions` partial **UNIQUE (user_id, source_type, source_id)** → duplicate credits impossible
- `daraz_order_submissions.daraz_order_id` UNIQUE → duplicate submissions blocked
- `referral_rewards (referee_id, order_id)` UNIQUE → duplicate bonuses blocked
- `daraz_conversion_reports` unique-by-order-id check at import
- FK constraints enabled (`PRAGMA foreign_keys = ON`), indexes on hot paths, CHECK constraints on every enum column

> The app ships on SQLite (zero-config, real ACID data at `server/data/linkernx.db`).
> The schema maps 1:1 to PostgreSQL/Supabase; see `docs/SUPABASE_MIGRATION.md` for the
> table/RLS translation if you want to move it to Supabase later.

---

## 7. Tested flows

**Registration & login** ✓ · **Product browsing/filtering/search** ✓ · **Direct checkout** ✓ ·
**Affiliate redirect + Click ID** ✓ (logged-in gate) ✓ · **Order-ID submission + duplicate block** ✓ ·
**Admin verification & 40% math** ✓ · **Report import preview/commit** ✓ ·
**Wallet ledger transitions** ✓ · **Referral gating** ✓ · **Withdrawal minimum & pending-block** ✓ ·
**RLS-equivalent access (403/own-only)** ✓ · **Mobile responsiveness** ✓ (390 px tested) ·
**Bangla UI** ✓

---

## 8. Known limitations

1. Google Sign-In and email delivery need credentials (see §3).
2. SQLite is single-file; for multi-instance production deploy, migrate to Supabase Postgres (see `docs/SUPABASE_MIGRATION.md`).
3. No automated payment gateway (intentional — manual TrxID verification per brief).
4. Two product images are SVG placeholders pending photography.
5. No app-store mobile app; site is mobile-first responsive (Android tested at 390 px).

---

## 9. Credentials (DEMO — change before any real deployment)

```
Admin:    abuhuzaifasnote@gmail.com    /  @Link-7x@
Customer: customer@demo.linkernx.com   /  Demo@1234
```

Set these via Admin → Settings and the account Security page. The admin role is bound to the
seeded account; promote/demote only by direct DB update with an audit entry.
