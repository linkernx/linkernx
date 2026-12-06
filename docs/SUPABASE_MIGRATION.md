# Supabase / PostgreSQL Migration Guide

Linkernx currently runs on SQLite (better‑sqlite3) — real, ACID, zero-config. This guide translates the schema to **Supabase Postgres** if you want hosted Postgres + Supabase Auth + Storage + RLS. Nothing here is required for the app to run today.

## 1. Create the project (free tier)

1. supabase.com → New project (free tier is sufficient).
2. Note your `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and keep `SUPABASE_SERVICE_ROLE_KEY` **server-side only** (never in the client, never committed).

## 2. Core tables (translation of `server/src/db.js`)

```sql
-- users mirror (Supabase Auth keeps credentials; public profile table)
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  email text unique not null,
  mobile text unique,
  pay_number text,
  pay_type text check (pay_type in ('bkash','nagad')),
  referral_code text unique not null,
  referred_by uuid references public.profiles(id),
  role text not null default 'customer' check (role in ('customer','admin')),
  email_verified boolean default false,
  created_at timestamptz default now()
);

create table public.categories (
  id bigserial primary key, slug text unique not null,
  name_en text not null, name_bn text not null, icon text, banner text,
  visible boolean default true, featured boolean default false,
  sort_order int default 0, is_offer boolean default false
);

create table public.products (
  id bigserial primary key, slug text unique not null,
  product_type text not null check (product_type in ('direct','affiliate')),
  name_en text not null, name_bn text not null,
  desc_en text default '', desc_bn text default '',
  category_id bigint references public.categories(id),
  images jsonb default '[]', supplier_id bigint references public.suppliers(id),
  supplier_cost numeric,          -- PRIVATE
  price numeric not null default 0, old_price numeric,
  stock int default 0, cashback numeric default 0,
  variants jsonb default '[]',
  delivery_info_en text, delivery_info_bn text,
  status text default 'active' check (status in ('active','hidden','archived')),
  merchant text, original_url text, tracking_url text, subid_param text,
  est_commission numeric,         -- PRIVATE
  cashback_eligible text default 'manual_verification',
  featured boolean default false, rating numeric default 4.5, sold int default 0,
  created_at timestamptz default now()
);

-- orders / order_items / payments / wallet_transactions / daraz_clicks /
-- daraz_order_submissions / daraz_verification_logs / daraz_report_imports /
-- daraz_conversion_reports / referral_rewards / withdrawal_requests /
-- notifications / admin_audit_logs / homepage_sections / promotional_banners /
-- vouchers / suppliers / affiliate_merchants / settings
-- follow the same columns as server/src/db.js (1:1 names).

-- Duplicate-credit protection
create unique index ux_wallet_source
  on public.wallet_transactions (user_id, source_type, source_id)
  where source_type <> 'adjustment';

create unique index ux_daraz_sub_order on public.daraz_order_submissions (daraz_order_id);
create unique index ux_referee_order on public.referral_rewards (referee_id, order_id);
```

## 3. Row Level Security (the app already enforces equivalent rules in Express)

```sql
alter table public.profiles enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.wallet_transactions enable row level security;
alter table public.daraz_clicks enable row level security;
alter table public.daraz_order_submissions enable row level security;
alter table public.referral_rewards enable row level security;
alter table public.withdrawal_requests enable row level security;
alter table public.notifications enable row level security;

-- helper: current user's role
create or replace function public.is_admin() returns boolean
language sql stable as $$
  select exists(select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin');
$$;

-- customers only see their own rows
create policy "own profile"   on public.profiles            for select using (id = auth.uid() or public.is_admin());
create policy "own orders"    on public.orders              for all    using (user_id = auth.uid() or public.is_admin());
create policy "own items"     on public.order_items         for select using (exists(select 1 from public.orders o where o.id = order_id and (o.user_id = auth.uid() or public.is_admin())));
create policy "own wallet"    on public.wallet_transactions for select using (user_id = auth.uid() or public.is_admin());
create policy "own clicks"    on public.daraz_clicks        for select using (customer_id = auth.uid() or public.is_admin());
create policy "own subs"      on public.daraz_order_submissions for select using (user_id = auth.uid() or public.is_admin());
create policy "own rewards"   on public.referral_rewards    for select using (referrer_id = auth.uid() or public.is_admin());
create policy "own wd"        on public.withdrawal_requests for select using (user_id = auth.uid() or public.is_admin());
create policy "own notifs"    on public.notifications       for select using (user_id = auth.uid() or public.is_admin());

-- public catalog read
create policy "public catalog" on public.products  for select using (status = 'active');
create policy "public cats"    on public.categories for select using (visible = true);
```

**Writes that affect money must never run client-side.** Keep them in Edge Functions /
the Node server with the service-role key, exactly like the current Express handlers
(`/api/checkout`, `/api/daraz-orders`, admin actions). A `before update` trigger that blocks
`role` changes except by an admin is recommended:

```sql
create or replace function public.guard_role() returns trigger language plpgsql as $$
begin
  if new.role <> old.role and not public.is_admin() then
    raise exception 'role changes require admin';
  end if;
  return new;
end $$;
create trigger t_guard_role before update on public.profiles
  for each row execute function public.guard_role();
```

## 4. Auth & Storage

- Enable Email and Google providers in Supabase Auth. Registration fields map to `profiles`
  (Google users get a row created by a trigger on `auth.users` insert; prompt them to add
  mobile + payment number — same flow the current app implements).
- Bucket `daraz-screenshots` (private). Screenshot access: signed URLs only, RLS policy
  `bucket_id='daraz-screenshots' and (owner = auth.uid() or public.is_admin())`.

## 5. Porting the server logic

The Express handlers in `server/src/index.js` are plain SQL — swapping `better-sqlite3`
prepared statements for `@supabase/supabase-js` calls or a `pg` pool is mechanical.
The **business rules stay identical**:

- Affiliate cashback = eligible commission × 40% (server-side constant, configurable)
- Direct cashback pending → confirmed after return period; cancelled/returned ⇒ no cashback
- One withdrawal open at a time; pending not withdrawable
- Duplicate wallet credits prevented by the unique index
- Admin manual verification before any Daraz cashback is approved
