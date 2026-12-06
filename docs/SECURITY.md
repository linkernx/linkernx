# Linkernx — Security Model

## Authentication
- Passwords hashed with **scrypt** (unique per-user salt), never stored or logged in plaintext.
- Sessions: 32-byte random token in an **HttpOnly, SameSite=Lax** cookie; server-side `sessions` table with expiry. Logout deletes the session row.
- One account per mobile number and per email enforced by DB UNIQUE constraints.
- Payment-number changes are written to `payment_number_changes` for auditability.

## Authorization (RLS-equivalent)
- `requireUser` — validates the session on every request.
- `requireAdmin` — re-reads `role` **from the database on every request**; the client can never assert admin.
- Every customer query is scoped by `user_id = req.user.id` (orders, wallet, clicks, submissions, referrals, withdrawals, notifications, screenshots).
- Admin-only APIs return **401** when unauthenticated and **403** for customers (verified by test).
- The admin UI route is additionally lazy-loaded and gated in the SPA; server enforcement is authoritative.
- The authorized administrator identity is `abuhuzaifasnote@gmail.com` — seeded with the `admin` role. Role changes require a direct DB update; no API can self-assign admin.

## Financial integrity
- All money calculations are **server-side only** (checkout totals, discounts, cashback, referral amounts, withdrawals). Client values are ignored.
- Affiliate cashback = `verified_eligible_commission × affiliate_cashback_pct/100` computed when an admin confirms the commission; the browser only displays a preview.
- `wallet_transactions` has a partial **UNIQUE** index on `(user_id, source_type, source_id)` → an order or Daraz submission can be credited **at most once**.
- Status transitions are guarded: cashback cannot be marked credited unless approved; withdrawals can't be rejected after paid; pending cashback cannot be withdrawn.
- Cancelling/returning an order cancels pending cashback and **reverses** already-confirmed cashback; stock is restored exactly once per transition.

## Data exposure rules
- Public product responses **strip** `supplier_cost`, `est_commission` and any internal profit.
- Admin responses keep private fields but are only reachable with an admin session.
- Uploaded screenshots are stored outside the web root and served through an endpoint that checks owner-or-admin.
- The API never returns other customers' personal data or wallet records.

## Fraud & abuse prevention
- Duplicate Daraz Order IDs → 409.
- Duplicate referral rewards for the same referee+order → blocked by unique index.
- Self-referral blocked; referrer must have ≥1 own delivered order before rewards confirm.
- One open withdrawal request per customer at a time.
- Report imports detect duplicates and never auto-credit uncertain matches.

## Auditability
- `admin_audit_logs` records admin, action, entity, entity id and detail for: product/category/banner/voucher changes, order status and payment verification, Daraz verification actions, report imports, withdrawal decisions, settings changes.
- `daraz_verification_logs` keeps every status transition with the acting admin and note.
- Wallet transactions link to their source record (order / submission / referral / withdrawal).

## Known gaps to close before public launch
1. Add rate limiting on auth + submission endpoints (e.g. express-rate-limit) at the edge/host.
2. Configure a real email provider so verification codes are not displayed in the UI.
3. Rotate the seeded demo passwords.
4. If migrating to Supabase, apply the RLS policies in `docs/SUPABASE_MIGRATION.md` and keep service-role usage server-side only.
