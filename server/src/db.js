import Database from 'better-sqlite3';
import LibsqlDatabase from 'libsql';
import crypto from 'node:crypto';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.join(__dirname, '..', 'data');
fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(path.join(__dirname, '..', 'uploads'), { recursive: true });

/*
 * Storage driver selection.
 *  - DATABASE_URL set  -> hosted Turso / libSQL (production; same sync API,
 *                         so every prepared statement below is unchanged)
 *  - otherwise         -> local SQLite file (development / sandbox)
 */
const REMOTE_URL = process.env.DATABASE_URL;
const REMOTE_TOKEN = process.env.DATABASE_AUTH_TOKEN;

export const db = REMOTE_URL
  ? new LibsqlDatabase(REMOTE_URL, { authToken: REMOTE_TOKEN })
  : new Database(path.join(DATA_DIR, 'linkernx.db'));

export const usingRemoteDb = !!REMOTE_URL;
if (!REMOTE_URL) {
  db.pragma('journal_mode = DELETE');
  db.pragma('foreign_keys = ON');
}

/* ------------------------------------------------------------------ */
/* PASSWORD HASHING (scrypt, never plaintext)                          */
/* ------------------------------------------------------------------ */
export function hashPassword(pw) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(String(pw), salt, 64).toString('hex');
  return `scrypt:${salt}:${hash}`;
}
export function verifyPassword(pw, stored) {
  if (!stored) return false;
  const [algo, salt, hash] = stored.split(':');
  if (algo !== 'scrypt' || !salt || !hash) return false;
  const test = crypto.scryptSync(String(pw), salt, 64).toString('hex');
  try { return crypto.timingSafeEqual(Buffer.from(hash, 'hex'), Buffer.from(test, 'hex')); } catch { return false; }
}

/* ------------------------------------------------------------------ */
/* SCHEMA                                                              */
/* ------------------------------------------------------------------ */
db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  full_name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE COLLATE NOCASE,
  mobile TEXT UNIQUE,
  password_hash TEXT,
  pay_number TEXT,
  pay_type TEXT CHECK (pay_type IN ('bkash','rocket') OR pay_type IS NULL),
  referral_code TEXT UNIQUE,
  referred_by INTEGER REFERENCES users(id),
  role TEXT NOT NULL DEFAULT 'customer' CHECK (role IN ('customer','admin')),
  email_verified INTEGER NOT NULL DEFAULT 0,
  verify_code TEXT,
  provider TEXT NOT NULL DEFAULT 'password',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS sessions (
  token TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  expires_at TEXT NOT NULL
);

/* Email password reset (2026-12-08): one active 6-digit code per user,
   single use, 30-minute expiry. Only the sha256 hash of the code is
   stored, never the code itself. (Before 2026-12-08 this table held a
   reset-link token hash; the code flow reuses the same column.) */
CREATE TABLE IF NOT EXISTS password_resets (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TEXT NOT NULL,
  used_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS payment_number_changes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id),
  old_number TEXT,
  new_number TEXT,
  changed_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS counters (name TEXT PRIMARY KEY, value INTEGER NOT NULL DEFAULT 0);

CREATE TABLE IF NOT EXISTS categories (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT NOT NULL UNIQUE,
  name_en TEXT NOT NULL,
  name_bn TEXT NOT NULL,
  icon TEXT,
  banner TEXT,
  visible INTEGER NOT NULL DEFAULT 1,
  featured INTEGER NOT NULL DEFAULT 0,
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_offer INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS suppliers (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  contact TEXT,
  note TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS affiliate_merchants (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  website TEXT,
  notes TEXT,
  active INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS products (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT NOT NULL UNIQUE,
  product_type TEXT NOT NULL CHECK (product_type IN ('direct','affiliate')),
  name_en TEXT NOT NULL,
  name_bn TEXT NOT NULL,
  desc_en TEXT NOT NULL DEFAULT '',
  desc_bn TEXT NOT NULL DEFAULT '',
  category_id INTEGER REFERENCES categories(id),
  images TEXT NOT NULL DEFAULT '[]',
  supplier_id INTEGER REFERENCES suppliers(id),
  supplier_cost REAL,                        -- PRIVATE, admin only
  price REAL NOT NULL DEFAULT 0,
  old_price REAL,
  stock INTEGER NOT NULL DEFAULT 0,
  cashback REAL NOT NULL DEFAULT 0,
  variants TEXT NOT NULL DEFAULT '[]',
  delivery_info_en TEXT,
  delivery_info_bn TEXT,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','hidden','archived')),
  merchant TEXT,
  original_url TEXT,
  tracking_url TEXT,
  subid_param TEXT,
  est_commission REAL,                       -- PRIVATE, admin only
  cashback_eligible TEXT NOT NULL DEFAULT 'manual_verification',
  rating REAL NOT NULL DEFAULT 4.5,
  sold INTEGER NOT NULL DEFAULT 0,
  featured INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS homepage_sections (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  section_key TEXT NOT NULL UNIQUE,
  title_en TEXT NOT NULL,
  title_bn TEXT NOT NULL,
  kind TEXT NOT NULL,             -- hero | trust | shortcuts | vouchers | daily | flash | featured | store | partner | category | recommended | recently_viewed | howitworks | newsletter
  config TEXT NOT NULL DEFAULT '{}',
  sort_order INTEGER NOT NULL DEFAULT 0,
  enabled INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS promotional_banners (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title_en TEXT NOT NULL,
  title_bn TEXT NOT NULL,
  subtitle_en TEXT,
  subtitle_bn TEXT,
  image TEXT,
  link TEXT,
  cta_en TEXT,
  cta_bn TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  enabled INTEGER NOT NULL DEFAULT 1,
  starts_at TEXT,
  ends_at TEXT
);

CREATE TABLE IF NOT EXISTS media_assets (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  filename TEXT NOT NULL,
  mime TEXT NOT NULL,
  bytes INTEGER NOT NULL,
  data BLOB NOT NULL,
  uploaded_by INTEGER,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS vouchers (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  code TEXT NOT NULL UNIQUE,
  title_en TEXT NOT NULL,
  title_bn TEXT NOT NULL,
  desc_en TEXT,
  desc_bn TEXT,
  -- A voucher is EITHER a percentage (discount_pct) OR a flat money amount
  -- (discount_amount). discount_amount wins when it is set.
  discount_pct REAL NOT NULL DEFAULT 0,
  discount_amount REAL NOT NULL DEFAULT 0,
  max_discount REAL,
  min_spend REAL NOT NULL DEFAULT 0,
  active INTEGER NOT NULL DEFAULT 1,
  expires_at TEXT
);

CREATE TABLE IF NOT EXISTS subscribers (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT NOT NULL UNIQUE COLLATE NOCASE,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS orders (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  code TEXT NOT NULL UNIQUE,
  user_id INTEGER NOT NULL REFERENCES users(id),
  status TEXT NOT NULL DEFAULT 'pending_payment',
  subtotal REAL NOT NULL,
  delivery_charge REAL NOT NULL,
  total REAL NOT NULL,
  advance_amount REAL NOT NULL DEFAULT 0,
  pay_method TEXT NOT NULL,
  trx_id TEXT,
  pay_number TEXT,
  ship_name TEXT NOT NULL,
  ship_phone TEXT NOT NULL,
  ship_address TEXT NOT NULL,
  ship_area TEXT NOT NULL CHECK (ship_area IN ('dhaka','outside')),
  customer_note TEXT,
  admin_note TEXT,
  supplier_id INTEGER REFERENCES suppliers(id),
  supplier_order_ref TEXT,
  delivered_at TEXT,
  cashback_released_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS order_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id INTEGER NOT NULL REFERENCES products(id),
  name_en TEXT NOT NULL,
  name_bn TEXT NOT NULL,
  price REAL NOT NULL,
  qty INTEGER NOT NULL,
  cashback_each REAL NOT NULL DEFAULT 0,
  variant TEXT
);

CREATE TABLE IF NOT EXISTS payments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id INTEGER NOT NULL REFERENCES orders(id),
  method TEXT NOT NULL,
  amount REAL NOT NULL,
  trx_id TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','verified','rejected')),
  verified_by INTEGER REFERENCES users(id),
  verified_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS wallet_transactions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id),
  source_type TEXT NOT NULL CHECK (source_type IN ('direct','affiliate','referral','withdrawal','adjustment')),
  source_id INTEGER,
  amount REAL NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('pending','confirmed','paid','rejected','cancelled','reversed')),
  note TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  confirmed_at TEXT,
  paid_at TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_wallet_source ON wallet_transactions(user_id, source_type, source_id) WHERE source_type != 'adjustment';

CREATE TABLE IF NOT EXISTS daraz_clicks (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  click_code TEXT NOT NULL UNIQUE,
  customer_id INTEGER NOT NULL REFERENCES users(id),
  product_id INTEGER NOT NULL REFERENCES products(id),
  product_name TEXT NOT NULL,
  product_price REAL,
  destination_url TEXT NOT NULL,
  clicked_at TEXT NOT NULL DEFAULT (datetime('now')),
  status TEXT NOT NULL DEFAULT 'recorded' CHECK (status IN ('recorded','converted','expired'))
);

/* Partner-store clicks from /go/:slug (e.g. /go/fabrilife). Kept separate from
   daraz_clicks because a store click has no product_id. */
CREATE TABLE IF NOT EXISTS store_clicks (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  click_code TEXT NOT NULL UNIQUE,
  customer_id INTEGER NOT NULL REFERENCES users(id),
  store_slug TEXT NOT NULL,
  store_name TEXT NOT NULL,
  destination_url TEXT NOT NULL,
  clicked_at TEXT NOT NULL DEFAULT (datetime('now')),
  status TEXT NOT NULL DEFAULT 'recorded' CHECK (status IN ('recorded','converted','expired'))
);

CREATE TABLE IF NOT EXISTS daraz_order_submissions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id),
  daraz_order_id TEXT NOT NULL UNIQUE,
  click_id INTEGER REFERENCES daraz_clicks(id),
  product_id INTEGER REFERENCES products(id),
  purchase_date TEXT,
  screenshot_path TEXT,
  customer_note TEXT,
  status TEXT NOT NULL DEFAULT 'pending_verification',
  admin_note TEXT,
  verified_commission REAL,
  cashback_amount REAL,
  verified_by INTEGER REFERENCES users(id),
  verified_at TEXT,
  submitted_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS daraz_verification_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  submission_id INTEGER NOT NULL REFERENCES daraz_order_submissions(id),
  admin_id INTEGER NOT NULL REFERENCES users(id),
  previous_status TEXT,
  new_status TEXT,
  verification_note TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS daraz_report_imports (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  filename TEXT,
  report_from TEXT,
  report_to TEXT,
  rows_total INTEGER NOT NULL DEFAULT 0,
  matched INTEGER NOT NULL DEFAULT 0,
  unmatched INTEGER NOT NULL DEFAULT 0,
  imported_by INTEGER NOT NULL REFERENCES users(id),
  imported_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS daraz_conversion_reports (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  import_id INTEGER NOT NULL REFERENCES daraz_report_imports(id),
  daraz_order_id TEXT,
  product_id TEXT,
  product_name TEXT,
  sub_id TEXT,
  order_status TEXT,
  sales_amount REAL,
  commission REAL,
  match_status TEXT NOT NULL DEFAULT 'unmatched',
  matched_submission_id INTEGER REFERENCES daraz_order_submissions(id),
  raw JSON
);

CREATE TABLE IF NOT EXISTS referral_rewards (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  referrer_id INTEGER NOT NULL REFERENCES users(id),
  referee_id INTEGER NOT NULL REFERENCES users(id),
  order_id INTEGER REFERENCES orders(id),
  amount REAL NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_referral_referee_order ON referral_rewards(referee_id, order_id);

/* Book requests — a book that is NOT listed on the site.
   Flow: pending (customer asked) -> quoted (admin checked the bookstores and
   set a price) -> confirmed (customer accepted the price) -> ordered
   (a normal direct order was created from it) -> delivered, or
   not_available (no bookstore had it). No price, delivery date or cashback
   is ever promised before the admin quotes. Cashback is 40% of the margin:
   buy_cost is admin-only (never sent to customers); cashback_amount is the
   computed whole-taka amount shown to the customer once quoted. */
CREATE TABLE IF NOT EXISTS book_requests (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id),
  title TEXT NOT NULL,
  author TEXT NOT NULL,
  publisher TEXT,
  edition TEXT,
  phone TEXT NOT NULL,
  notes TEXT,
  ship_name TEXT,
  ship_address TEXT,
  ship_area TEXT CHECK (ship_area IN ('dhaka','outside') OR ship_area IS NULL),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','quoted','confirmed','ordered','delivered','not_available')),
  quoted_price REAL,
  store_name TEXT,
  delivery_estimate TEXT,
  admin_note TEXT,
  order_id INTEGER REFERENCES orders(id),
  order_code TEXT,
  product_id INTEGER REFERENCES products(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS book_request_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  request_id INTEGER NOT NULL REFERENCES book_requests(id),
  actor_id INTEGER REFERENCES users(id),
  actor_role TEXT,
  previous_status TEXT,
  new_status TEXT NOT NULL,
  note TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS ix_bookreq_user ON book_requests(user_id, created_at);
CREATE INDEX IF NOT EXISTS ix_bookreq_status ON book_requests(status);
CREATE INDEX IF NOT EXISTS ix_bookreq_order ON book_requests(order_id);

CREATE TABLE IF NOT EXISTS withdrawal_requests (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id),
  amount REAL NOT NULL,
  method TEXT NOT NULL CHECK (method IN ('bkash','rocket')),
  pay_number TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','paid','rejected')),
  admin_note TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  processed_at TEXT
);

CREATE TABLE IF NOT EXISTS notifications (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id),
  title_en TEXT NOT NULL,
  title_bn TEXT NOT NULL,
  body_en TEXT,
  body_bn TEXT,
  link TEXT,
  is_read INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS admin_audit_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  admin_id INTEGER NOT NULL REFERENCES users(id),
  action TEXT NOT NULL,
  entity TEXT,
  entity_id TEXT,
  detail TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

/* Reviews — verified-purchase only. A row is written only when the
   customer has a DELIVERED order containing the product (enforced in
   POST /api/reviews), so the review lists can never show invented
   names. One review per customer per product; re-submitting edits it. */
CREATE TABLE IF NOT EXISTS reviews (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  product_id INTEGER NOT NULL REFERENCES products(id),
  user_id INTEGER NOT NULL REFERENCES users(id),
  order_id INTEGER REFERENCES orders(id),
  rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'approved' CHECK (status IN ('approved','pending','hidden')),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE UNIQUE INDEX IF NOT EXISTS ix_reviews_user_product ON reviews(user_id, product_id);
CREATE INDEX IF NOT EXISTS ix_reviews_product ON reviews(product_id, created_at);

CREATE INDEX IF NOT EXISTS ix_products_type ON products(product_type, status);
CREATE INDEX IF NOT EXISTS ix_products_cat ON products(category_id);
CREATE INDEX IF NOT EXISTS ix_orders_user ON orders(user_id, created_at);
CREATE INDEX IF NOT EXISTS ix_wallet_user ON wallet_transactions(user_id, status);
CREATE INDEX IF NOT EXISTS ix_clicks_user ON daraz_clicks(customer_id, clicked_at);
CREATE INDEX IF NOT EXISTS ix_subs_status ON daraz_order_submissions(status);
CREATE INDEX IF NOT EXISTS ix_subs_user ON daraz_order_submissions(user_id);
`);

/* ------------------------------------------------------------------ */
/* MIGRATIONS — idempotent, safe to run on every boot                  */
/* ------------------------------------------------------------------ */
function columnExists(table, column) {
  try { return db.prepare(`PRAGMA table_info(${table})`).all().some(c => c.name === column); }
  catch { return false; }
}
function addColumn(table, column, ddl) {
  if (!columnExists(table, column)) {
    try { db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${ddl}`); return true; }
    catch { return false; }
  }
  return false;
}
// Flat-amount vouchers ("৳50 off") alongside percentage ones.
addColumn('vouchers', 'discount_amount', 'REAL NOT NULL DEFAULT 0');
addColumn('vouchers', 'max_discount', 'REAL');

// Book-request cashback: 40% of (quoted price − buy cost). buy_cost is
// admin-only and is never sent to customers; cashback_amount is the
// computed whole-taka amount shown to the customer once quoted.
addColumn('book_requests', 'buy_cost', 'REAL');
addColumn('book_requests', 'cashback_amount', 'REAL NOT NULL DEFAULT 0');

// TrxID receipt checker fields on orders
addColumn('orders', 'trx_id', 'TEXT');
addColumn('orders', 'sender_number', 'TEXT');
addColumn('orders', 'advance_amount', 'REAL NOT NULL DEFAULT 0');
addColumn('orders', 'payment_status', "TEXT NOT NULL DEFAULT 'pending_verification'");

// Price sanity-check, budget collections, and real photo/video gallery fields on products
addColumn('products', 'checked_price_bdt', 'REAL');

// Reset-code wrong attempts (2026-12-08): 5 wrong tries void the code.
addColumn('password_resets', 'attempts', 'INTEGER NOT NULL DEFAULT 0');
addColumn('products', 'checked_date', 'TEXT');
addColumn('products', 'deal_note', 'TEXT');
addColumn('products', 'collection_tag', 'TEXT');
addColumn('products', 'gallery_json', 'TEXT');
addColumn('products', 'video_url', 'TEXT');
addColumn('products', 'media_source_label', "TEXT DEFAULT 'supplier'");

/* ------------------------------------------------------------------ */
/* HELPERS                                                             */
/* ------------------------------------------------------------------ */
export const nowISO = () => new Date().toISOString().replace('T', ' ').slice(0, 19);

/* ------------------------------------------------------------------ */
/* VOUCHERS — ONE source of truth for both checkout and display        */
/* ------------------------------------------------------------------ */

/** A voucher counts as expired only if its expiry date is strictly before today. */
export function voucherIsExpired(v, today = nowISO().slice(0, 10)) {
  if (!v || !v.expires_at) return false;
  return String(v.expires_at).slice(0, 10) < today;
}

/**
 * How much money a voucher takes off a given subtotal.
 * Flat amount wins over percentage. Returns 0 when the voucher does not apply.
 */
export function voucherDiscountFor(v, subtotal) {
  if (!v) return 0;
  if (voucherIsExpired(v)) return 0;
  if (num(v.min_spend, 0) > 0 && subtotal < num(v.min_spend, 0)) return 0;

  let off = 0;
  if (num(v.discount_amount, 0) > 0) off = num(v.discount_amount, 0);
  else if (num(v.discount_pct, 0) > 0) off = Math.round(subtotal * num(v.discount_pct, 0)) / 100;

  const cap = v.max_discount == null ? null : num(v.max_discount, 0);
  if (cap && cap > 0) off = Math.min(off, cap);

  // Never discount more than the goods are worth.
  return Math.max(0, Math.min(off, subtotal));
}

/** Human label used on cards, the vouchers page and the admin table. */
export function voucherLabel(v) {
  if (!v) return '';
  if (num(v.discount_amount, 0) > 0) return `৳${num(v.discount_amount, 0)} off`;
  if (num(v.discount_pct, 0) > 0) return `${num(v.discount_pct, 0)}% off`;
  return '';
}


export function nextCounter(name) {
  /*
   * BUG FIX: the old version used `INSERT ... RETURNING value` and read the
   * row with .get(). The libsql (Turso) sync client does not return rows for
   * RETURNING statements, so .get() came back undefined and `row.value`
   * threw — which surfaced as {"error":"Server error"} on /go/[slug]
   * (makeClickCode) and would have broken order placement (makeOrderCode)
   * the same way. Two plain statements work on both drivers.
   */
  db.prepare('INSERT INTO counters(name, value) VALUES(?,1) ON CONFLICT(name) DO UPDATE SET value = value + 1').run(name);
  const row = db.prepare('SELECT value FROM counters WHERE name=?').get(name);
  return row ? row.value : 1;
}
export function makeOrderCode() {
  return 'LNX-' + String(nextCounter('order')).padStart(6, '0');
}
export function makeReferralCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let s = '';
  for (let i = 0; i < 6; i++) s += chars[crypto.randomInt(chars.length)];
  return 'LNX' + s;
}
export function makeClickCode() {
  const d = new Date();
  const day = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
  const n = nextCounter('click_' + day);
  return `LNXCLK-${day}-${String(n).padStart(6, '0')}`;
}

export function getSetting(key, fallback = null) {
  const row = db.prepare('SELECT value FROM settings WHERE key = ?').get(key);
  if (!row) return fallback;
  try { return JSON.parse(row.value); } catch { return row.value; }
}
export function setSetting(key, value) {
  db.prepare('INSERT INTO settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value = excluded.value')
    .run(key, JSON.stringify(value));
}
export function num(v, d = 0) {
  const n = Number(v);
  return Number.isFinite(n) ? n : d;
}
export function audit(adminId, action, entity, entityId, detail) {
  db.prepare('INSERT INTO admin_audit_logs(admin_id,action,entity,entity_id,detail) VALUES(?,?,?,?,?)')
    .run(adminId, action, entity || null, entityId != null ? String(entityId) : null, detail ? (typeof detail === 'string' ? detail : JSON.stringify(detail)) : null);
}
export function notify(userId, title_en, title_bn, body_en, body_bn, link = null) {
  db.prepare('INSERT INTO notifications(user_id,title_en,title_bn,body_en,body_bn,link) VALUES(?,?,?,?,?,?)')
    .run(userId, title_en, title_bn, body_en || null, body_bn || null, link);
}

/* ------------------------------------------------------------------ */
/* FABRILIFE — partner store + 20 affiliate products                   */
/* Verified live 2026-12-07: FabriSquad affiliate, coupon LINKERNX10  */
/* (10% off for customers, lifetime valid ONCE the account is          */
/* activated — activation was still pending, "Account Inactive", on    */
/* 2026-12-07, so no copy here may claim the code works right now).   */
/* Commission flat 5% on fully delivered orders only. Product prices   */
/* and og:image photo URLs were verified on fabrilife.com the same day;*/
/* the images load with a RibhLife referer (no hotlink protection).    */
/* First 4 added 2026-12-07 (commit 92051ad); 8 hoodies added 2026-12-07*/
/* evening after Huzaif asked for products from FabriLife too; 8 more */
/* non-hoodie items (panjabi, shirt, polo, jeans, cargo, 3 t-shirts)  */
/* added the same night — those carry cat 'mens-fashion', hoodies stay */
/* in 'winter-collection' (per-product cat, see migrateFabriLife).     */
/* Used by seed() (fresh DBs) and migrateFabriLife() (live DB, every   */
/* boot, idempotent — never touches existing rows).                    */
/* ------------------------------------------------------------------ */
const FABRILIFE_PRODUCTS = [
  {
    slug: 'fabrilife-mens-premium-urban-hoodie-lilypad',
    name_en: 'Mens Premium Urban Hoodie - LilyPad', name_bn: 'মেনস প্রিমিয়াম আর্বান হুডি - লিলিপ্যাড',
    price: 2149, old: 2800, kind: 'hoodie',
    img: 'https://fabrilife.com/products/6ae9bfc0bbd30-square.jpg?v=2',
    url: 'https://fabrilife.com/product/74307-mens-premium-urban-hoodie-lilypad'
  },
  {
    slug: 'fabrilife-mens-premium-hoodie-repoyard',
    name_en: 'Mens Premium Hoodie - Repoyard', name_bn: 'মেনস প্রিমিয়াম হুডি - রেপোইয়ার্ড',
    price: 2190, old: 2900, kind: 'hoodie',
    img: 'https://fabrilife.com/products/6aefff7ce6ad0-square.jpg?v=2',
    url: 'https://fabrilife.com/product/74288-mens-premium-hoodie-repoyard'
  },
  {
    slug: 'fabrilife-mens-premium-sweatshirt-jedai',
    name_en: 'Mens Premium Sweatshirt - Jedai', name_bn: 'মেনস প্রিমিয়াম সোয়েটশার্ট - জেডাই',
    price: 1690, old: 2000, kind: 'sweatshirt',
    img: 'https://fabrilife.com/products/69146027f0545-square.jpg?v=2',
    url: 'https://fabrilife.com/product/73647-mens-premium-sweatshirt-jedai'
  },
  {
    slug: 'fabrilife-mens-premium-hoodie-driftstone',
    name_en: 'Mens Premium Hoodie - Driftstone', name_bn: 'মেনস প্রিমিয়াম হুডি - ড্রিফটস্টোন',
    price: 2090, old: 2500, kind: 'hoodie',
    img: 'https://fabrilife.com/products/6937f40d7e7b8-square.jpg?v=2',
    url: 'https://fabrilife.com/product/73785-mens-premium-hoodie-driftstone'
  },
  {
    slug: 'fabrilife-mens-premium-hoodie-frost-echo',
    name_en: 'Mens Premium Hoodie - Frost Echo', name_bn: 'মেনস প্রিমিয়াম হুডি - ফ্রস্ট ইকো',
    price: 2190, old: null, kind: 'hoodie',
    img: 'https://fabrilife.com/products/6afd87a705b32-square.jpeg?v=20',
    url: 'https://fabrilife.com/product/74287-mens-premium-hoodie-frost-echo'
  },
  {
    slug: 'fabrilife-mens-premium-hoodie-froid-neige',
    name_en: 'Mens Premium Hoodie - Froid Neige', name_bn: 'মেনস প্রিমিয়াম হুডি - ফ্রয়েড নেইজ',
    price: 1750, old: 2400, kind: 'hoodie',
    img: 'https://fabrilife.com/products/6ae99a17ef0c7-square.jpg?v=20',
    url: 'https://fabrilife.com/product/74289-mens-premium-hoodie-froid-neige'
  },
  {
    slug: 'fabrilife-mens-premium-hoodie-snow-circuit',
    name_en: 'Mens Premium Hoodie - Snow Circuit', name_bn: 'মেনস প্রিমিয়াম হুডি - স্নো সার্কিট',
    price: 1790, old: 2450, kind: 'hoodie',
    img: 'https://fabrilife.com/products/6af02e71ee4f9-square.jpg?v=20',
    url: 'https://fabrilife.com/product/74436-mens-premium-hoodie-snow-circuit'
  },
  {
    slug: 'fabrilife-mens-premium-hoodie-winterbound',
    name_en: 'Mens Premium Hoodie - Winterbound', name_bn: 'মেনস প্রিমিয়াম হুডি - উইন্টারবাউন্ড',
    price: 1850, old: 2100, kind: 'hoodie',
    img: 'https://fabrilife.com/products/693a68ade658a-square.png?v=20',
    url: 'https://fabrilife.com/product/73787-mens-premium-hoodie-winterbound'
  },
  {
    slug: 'fabrilife-mens-premium-hoodie-air-black',
    name_en: 'Mens Premium Hoodie - Air Black', name_bn: 'মেনস প্রিমিয়াম হুডি - এয়ার ব্ল্যাক',
    price: 2090, old: 2600, kind: 'hoodie',
    img: 'https://fabrilife.com/products/6956896f2db42-square.jpg?v=20',
    url: 'https://fabrilife.com/product/73789-mens-premium-hoodie-air-black'
  },
  {
    slug: 'fabrilife-mens-premium-hoodie-metro-split',
    name_en: 'Mens Premium Hoodie - Metro Split', name_bn: 'মেনস প্রিমিয়াম হুডি - মেট্রো স্প্লিট',
    price: 1990, old: 2400, kind: 'hoodie',
    img: 'https://fabrilife.com/products/68e5e88b9c458-square.jpg?v=20',
    url: 'https://fabrilife.com/product/73604-mens-premium-hoodie-metro-split'
  },
  {
    slug: 'fabrilife-mens-multi-shades-hoodie-maroon',
    name_en: 'Mens Multi-Shades Hoodie - Maroon', name_bn: 'মেনস মাল্টি-শেডস হুডি - মেরুন',
    price: 1690, old: 2000, kind: 'hoodie',
    img: 'https://fabrilife.com/products/657468008793a-square.jpg?v=20',
    url: 'https://fabrilife.com/product/72698-mens-multi-shades-hoodie-maroon'
  },
  {
    slug: 'fabrilife-mens-multi-shades-hoodie-navy',
    name_en: 'Mens Multi-Shades Hoodie - Navy', name_bn: 'মেনস মাল্টি-শেডস হুডি - নেভি',
    price: 1690, old: 2000, kind: 'hoodie',
    img: 'https://fabrilife.com/products/6927eab73f701-square.jpg?v=20',
    url: 'https://fabrilife.com/product/72702-mens-multi-shades-hoodie-navy'
  },
  {
    slug: 'fabrilife-mens-premium-panjabi-darshan',
    name_en: 'Mens Premium Panjabi - Darshan', name_bn: 'মেনস প্রিমিয়াম পাঞ্জাবি - দর্শন',
    price: 2490, old: 5500, kind: 'panjabi', cat: 'mens-fashion',
    img: 'https://fabrilife.com/products/69b55daf51411-square.jpg?v=20',
    url: 'https://fabrilife.com/product/74067-mens-premium-panjabi-darshan'
  },
  {
    slug: 'fabrilife-mens-premium-casual-shirt-pinstripe',
    name_en: 'Mens Premium Casual Shirt - Pinstripe', name_bn: 'মেনস প্রিমিয়াম ক্যাজুয়াল শার্ট - পিনস্ট্রাইপ',
    price: 1390, old: 1900, kind: 'shirt', cat: 'mens-fashion',
    img: 'https://fabrilife.com/products/6a43577b45e77.jpg?v=20',
    url: 'https://fabrilife.com/product/74251-mens-premium-casual-shirt-pinstripe'
  },
  {
    slug: 'fabrilife-mens-premium-luxe-polo-altius',
    name_en: 'Mens Premium Luxe Polo - Altius', name_bn: 'মেনস প্রিমিয়াম লাক্স পোলো - আলটিয়াস',
    price: 890, old: 1490, kind: 'polo', cat: 'mens-fashion',
    img: 'https://fabrilife.com/products/6ac35ee860c5e-square.jpg?v=20',
    url: 'https://fabrilife.com/product/74292-mens-premium-luxe-polo-altius'
  },
  {
    slug: 'fabrilife-mens-denim-jeans-indigo',
    name_en: 'Mens Denim Jeans - Indigo', name_bn: 'মেনস ডেনিম জিন্স - ইন্ডিগো',
    price: 1690, old: 2200, kind: 'jeans', cat: 'mens-fashion',
    img: 'https://fabrilife.com/products/651830ea2edad-square.png?v=20',
    url: 'https://fabrilife.com/product/72610-mens-denim-jeans-indigo'
  },
  {
    slug: 'fabrilife-premium-cargo-pant-v-pocket-gray',
    name_en: 'Premium Cargo Pant [V Pocket] - Gray', name_bn: 'প্রিমিয়াম কার্গো প্যান্ট [ভি পকেট] - গ্রে',
    price: 1890, old: 2590, kind: 'pant', cat: 'mens-fashion',
    img: 'https://fabrilife.com/products/66bca8b8eba11-square.jpg?v=20',
    url: 'https://fabrilife.com/product/73050-premium-cargo-pant-v-pocket-gray'
  },
  {
    slug: 'fabrilife-mens-urban-edition-premium-full-sleeve-tshirt-sophistication',
    name_en: 'Mens Urban Edition Premium Full Sleeve T-shirt - Sophistication', name_bn: 'মেনস আর্বান এডিশন প্রিমিয়াম ফুল স্লিভ টি-শার্ট - সফিস্টিকেশন',
    price: 750, old: 980, kind: 'tshirt', cat: 'mens-fashion',
    img: 'https://fabrilife.com/products/65a9195b086d8-square.jpg?v=20',
    url: 'https://fabrilife.com/product/72780-mens-urban-edition-premium-full-sleeve-t-shirt-sophistication'
  },
  {
    slug: 'fabrilife-mens-urban-edition-premium-tshirt-live-it-large',
    name_en: 'Mens Urban Edition Premium T-shirt - Live It Large', name_bn: 'মেনস আর্বান এডিশন প্রিমিয়াম টি-শার্ট - লিভ ইট লার্জ',
    price: 750, old: 980, kind: 'tshirt', cat: 'mens-fashion',
    img: 'https://fabrilife.com/products/676a5e39e6686-square.png?v=20',
    url: 'https://fabrilife.com/product/73167-mens-urban-edition-premium-t-shirt-live-it-large'
  },
  {
    slug: 'fabrilife-mens-premium-tshirt-more',
    name_en: 'Mens Premium T-Shirt - More', name_bn: 'মেনস প্রিমিয়াম টি-শার্ট - মোর',
    price: 649, old: 850, kind: 'tshirt', cat: 'mens-fashion',
    img: 'https://fabrilife.com/products/66c4ab5549a22-square.jpg?v=20',
    url: 'https://fabrilife.com/product/72986-mens-premium-t-shirt-more'
  }
];
const FAB_KIND_NOUN = {
  hoodie: ['hoodie', 'হুডি'],
  sweatshirt: ['sweatshirt', 'সোয়েটশার্ট'],
  panjabi: ['panjabi', 'পাঞ্জাবি'],
  shirt: ['casual shirt', 'ক্যাজুয়াল শার্ট'],
  polo: ['polo shirt', 'পোলো শার্ট'],
  jeans: ['denim jeans', 'ডেনিম জিন্স'],
  pant: ['cargo pant', 'কার্গো প্যান্ট'],
  tshirt: ['t-shirt', 'টি-শার্ট']
};
const fabDesc = kind => {
  const [en, bn] = FAB_KIND_NOUN[kind] || FAB_KIND_NOUN.hoodie;
  return {
    en: `Premium men's ${en} from FabriLife. Check the size, colour and current price on FabriLife before buying.`,
    bn: `ফ্যাব্রিলাইফের প্রিমিয়াম পুরুষদের ${bn}। কেনার আগে ফ্যাব্রিলাইফে সাইজ, রঙ ও বর্তমান দাম দেখে নিন।`
  };
};

/* ------------------------------------------------------------------ */
/* SEED — only runs when tables are empty (never destroys data)        */
/* ------------------------------------------------------------------ */
export function seed() {
  const hasUsers = db.prepare('SELECT COUNT(*) c FROM users').get().c > 0;
  if (hasUsers) return { seeded: false };

  const tx = db.transaction(() => {
    /* settings */
    setSetting('site_name', 'RibhLife');
    setSetting('delivery_dhaka', 80);
    setSetting('delivery_outside', 130);
    setSetting('affiliate_cashback_pct', 40);
    setSetting('direct_cashback_note_en', 'Cashback is paid from actual profit and confirmed after the return period.');
    setSetting('direct_cashback_note_bn', 'ক্যাশব্যাক প্রকৃত লাভ থেকে দেওয়া হয় এবং রিটার্ন সময় শেষে নিশ্চিত হয়।');
    setSetting('min_withdrawal', 500);
    setSetting('referral_bonus', 30);
    setSetting('return_period_days', 7);
    // Fresh installs start in PRODUCTION mode with NO invented payment numbers.
    setSetting('demo_mode', false);
    setSetting('payment_numbers', {
      bkash: { number: '', label: 'bKash' },
      rocket: { number: '', label: 'Rocket' }
    });
    setSetting('contact', {
      phone: '', whatsapp: '', email: 'ribhlife@gmail.com',
      hours_en: 'Sat–Thu, 10:00 AM – 8:00 PM', hours_bn: 'শনি–বৃহস্পতি, সকাল ১০টা – রাত ৮টা',
      support_note_en: 'Email us — we reply during support hours.',
      support_note_bn: 'ইমেইল করুন — সাপোর্ট সময়ের মধ্যে উত্তর দেবো।'
    });
    setSetting('flash_sale', { title_en: 'Flash Sale', title_bn: 'ফ্ল্যাশ সেল', start_at: nowISO(), end_at: nextFlashSaleEndISO(), enabled: true });
    setSetting('affiliate_disclosure_en', 'Partner Deals are completed on the merchant\u2019s own website. RibhLife may earn a commission. Cashback depends on the merchant\u2019s verified commission and is never guaranteed before confirmation.');
    setSetting('affiliate_disclosure_bn', 'পার্টনার ডিল কেনাকাটা মার্চেন্টের নিজস্ব ওয়েবসাইটে সম্পন্ন হয়। রিবহলাইফ কমিশন পেতে পারে। ক্যাশব্যাক মার্চেন্টের যাচাইকৃত কমিশনের উপর নির্ভর করে এবং নিশ্চিত হওয়ার আগে কখনো গ্যারান্টি দেওয়া হয় না।');

    /* admin only — real customers register themselves. No seed accounts.
       The admin account is seeded ONLY when ADMIN_SEED_PASSWORD is set in the
       environment (min 8 chars). No password is ever written in this code. */
    const adminSeedPw = process.env.ADMIN_SEED_PASSWORD;
    if (adminSeedPw && adminSeedPw.length >= 8) {
      db.prepare(`INSERT INTO users(full_name,email,mobile,password_hash,referral_code,role,email_verified)
        VALUES(?,?,?,?,?, 'admin',1)`).run('Huzaif (Admin)', 'abuhuzaifasnote@gmail.com', null, hashPassword(adminSeedPw), 'LNXADMIN');
    } else {
      console.warn('[seed] ADMIN_SEED_PASSWORD not set — skipping admin seed');
    }

    /* categories */
    const cats = [
      ['mens-fashion', "Men's Fashion", 'পুরুষদের ফ্যাশন', '👔'],
      ['womens-fashion', "Women's Fashion", 'নারীদের ফ্যাশন', '👗'],
      ['kids-baby', 'Kids & Baby', 'শিশু ও বেবি', '🧸'],
      ['winter-collection', 'Winter Collection', 'শীতকালীন কালেকশন', '❄️'],
      ['electronics', 'Electronics & Gadgets', 'ইলেকট্রনিক্স ও গ্যাজেট', '🔌'],
      ['mobile-accessories', 'Mobile Accessories', 'মোবাইল এক্সেসরিজ', '📱'],
      ['home-kitchen', 'Home & Kitchen', 'হোম ও কিচেন', '🍳'],
      ['home-appliances', 'Home Appliances', 'হোম অ্যাপ্লায়েন্স', '🧺'],
      ['beauty-care', 'Beauty & Personal Care', 'বিউটি ও পার্সোনাল কেয়ার', '💄'],
      ['health-fitness', 'Health & Fitness', 'স্বাস্থ্য ও ফিটনেস', '💪'],
      ['watches', 'Watches & Accessories', 'ঘড়ি ও এক্সেসরিজ', '⌚'],
      ['bags', 'Bags & Lifestyle', 'ব্যাগ ও লাইফস্টাইল', '👜'],
      ['shoes', 'Shoes & Footwear', 'জুতা ও ফুটওয়্যার', '👟'],
      ['islamic', 'Islamic Lifestyle', 'ইসলামিক লাইফস্টাইল', '🕌'],
      ['books', 'Books & Stationery', 'বই ও স্টেশনারি', '📚'],
      ['sports', 'Sports & Outdoor', 'স্পোর্টস ও আউটডোর', '⚽'],
      ['daily', 'Daily Essentials', 'দৈনন্দিন প্রয়োজনীয়তা', '🧴'],
      ['special', 'Special Offers', 'বিশেষ অফার', '🏷️']
    ];
    const insCat = db.prepare('INSERT INTO categories(slug,name_en,name_bn,icon,sort_order,featured,is_offer) VALUES(?,?,?,?,?,?,?)');
    cats.forEach((c, i) => insCat.run(c[0], c[1], c[2], c[3], i, [3, 4, 5].includes(i) ? 1 : 0, c[0] === 'special' ? 1 : 0));
    const catId = slug => db.prepare('SELECT id FROM categories WHERE slug=?').get(slug).id;

    /* suppliers + merchants */
    const sup = db.prepare('INSERT INTO suppliers(name,contact,note) VALUES(?,?,?)').run('Dhaka Winter Suppliers', 'Contact via admin', 'Primary winter goods supplier (demo seed)');
    db.prepare('INSERT INTO affiliate_merchants(name,slug,website,notes) VALUES(?,?,?,?)')
      .run('FabriLife', 'fabrilife', 'https://fabrilife.com/r/LINKERNX10', 'FabriSquad affiliate — code LINKERNX10 (10% off for customers), flat 5% commission on fully delivered orders. Account activation pending as of 2026-12-07; the code works once FabriLife activates the account.');

    /* ---------------- DIRECT PRODUCTS ---------------- */
    const direct = [
      {
        slug: 'padding-jacket', name_en: 'Padding Jacket', name_bn: 'প্যাডিং জ্যাকেট',
        desc_en: 'Premium warm padding jacket with a water-resistant shell, quilted lining and two zip pockets. Lightweight but toasty — ideal for winter commuting and travel.',
        desc_bn: 'প্রিমিয়াম উষ্ণ প্যাডিং জ্যাকেট — ওয়াটার-রেজিস্ট্যান্ট শেল, কুইল্টেড লাইনিং ও দুটি জিপ পকেট। হালকা অথচ উষ্ণ — শীতের যাতায়াত ও ভ্রমণের জন্য আদর্শ।',
        cat: 'winter-collection', price: 950, old: 1200, stock: 25, cb: 100, cost: 620,
        imgs: ['/products/padding-jacket.jpg'],
        variants: [['Size', ['M', 'L', 'XL', 'XXL']], ['Color', ['Black', 'Navy Blue', 'Olive']]],
        feat: 1
      },
      {
        slug: 'cotton-comforter-single', name_en: 'Cotton Comforter (Single)', name_bn: 'কটন কমফোর্টার (সিঙ্গেল)',
        desc_en: 'Soft 100% cotton single comforter with breathable filling. Machine washable, lightweight and perfect for Bangladeshi winters.',
        desc_bn: 'নরম ১০০% কটন সিঙ্গেল কমফোর্টার, শ্বাসপ্রশ্বাসযোগ্য ফিলিং সহ। মেশিনে ধোয়া যায়, হালকা ও বাংলাদেশের শীতের জন্য উপযুক্ত।',
        cat: 'winter-collection', price: 1250, old: 1600, stock: 18, cb: 100, cost: 880,
        imgs: ['/products/comforter-single.jpg'],
        variants: [['Color', ['Ivory', 'Sky Blue', 'Grey']]],
        feat: 1
      },
      {
        slug: 'winter-hoodie', name_en: 'Winter Hoodie', name_bn: 'শীতকালীন হুডি',
        desc_en: 'Heavy-weight fleece hoodie with kangaroo pocket and adjustable drawstrings. Warm, durable and easy to style for everyday winter wear.',
        desc_bn: 'হেভি-ওয়েট ফ্লিস হুডি — ক্যাঙ্গারু পকেট ও অ্যাডজাস্টেবল ড্রস্ট্রিং। উষ্ণ, টেকসই ও প্রতিদিনের শীতের পোশাকের জন্য সহজ ম্যাচ।',
        cat: 'winter-collection', price: 800, old: 1100, stock: 40, cb: 100, cost: 520,
        imgs: ['/products/winter-hoodie.jpg'],
        variants: [['Size', ['M', 'L', 'XL']], ['Color', ['Grey', 'Black', 'Maroon']]],
        feat: 1
      },
      {
        slug: 'ladies-zipper-hoodie', name_en: 'Ladies Zipper Hoodie', name_bn: 'লেডিস জিপার হুডি',
        desc_en: 'Fashionable slim-fit zipper hoodie for women with soft inner fleece. Full zip front, two side pockets and a cozy hood.',
        desc_bn: 'মহিলাদের ফ্যাশনেবল স্লিম-ফিট জিপার হুডি, নরম ইনার ফ্লিস সহ। ফুল জিপ সামনে, দুটি সাইড পকেট ও আরামদায়ক হুড।',
        cat: 'womens-fashion', price: 750, old: 1000, stock: 30, cb: 80, cost: 480,
        imgs: ['/products/ladies-hoodie.jpg'],
        variants: [['Size', ['S', 'M', 'L']], ['Color', ['Pink', 'Purple', 'Beige']]],
        feat: 1
      },
      {
        slug: 'kids-hoodie-set', name_en: 'Kids Hoodie Set', name_bn: 'কিডস হুডি সেট',
        desc_en: 'Two-piece winter set for kids — hooded sweatshirt with matching jogger pants. Soft cotton blend, gentle on skin and easy to wash.',
        desc_bn: 'শিশুদের দুই পিসের শীতের সেট — হুডসহ সোয়েটশার্ট ও ম্যাচিং জগার প্যান্ট। নরম কটন ব্লেন্ড, ত্বকের জন্য আরামদায়ক ও সহজে ধোয়া যায়।',
        cat: 'kids-baby', price: 750, old: 950, stock: 22, cb: 100, cost: 450,
        imgs: ['/products/kids-hoodie.jpg'],
        variants: [['Size', ['2-3Y', '4-5Y', '6-7Y', '8-9Y']], ['Color', ['Blue', 'Red', 'Grey']]],
        feat: 0
      },
      {
        slug: 'comforter-set-5-pieces', name_en: '5 Pieces Comforter Set', name_bn: '৫ পিস কমফোর্টার সেট',
        desc_en: 'Complete 5-piece bedding set: one comforter, two pillow covers and two cushion covers in a coordinated winter design.',
        desc_bn: 'সম্পূর্ণ ৫ পিস বেডিং সেট: একটি কমফোর্টার, দুটি বালিশের কভার ও দুটি কুশন কভার — মিলিত শীতকালীন ডিজাইনে।',
        cat: 'home-kitchen', price: 3400, old: 4200, stock: 10, cb: 200, cost: 2450,
        imgs: ['/products/comforter-set.jpg'],
        variants: [['Color', ['Royal Blue', 'Maroon', 'Golden']]],
        feat: 1
      }
    ];
    const insProd = db.prepare(`INSERT INTO products(slug,product_type,name_en,name_bn,desc_en,desc_bn,category_id,images,supplier_id,supplier_cost,price,old_price,stock,cashback,variants,delivery_info_en,delivery_info_bn,status,rating,sold,featured)
      VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?, 'active',?,?,?)`);
    direct.forEach((p, i) => {
      insProd.run(p.slug, 'direct', p.name_en, p.name_bn, p.desc_en, p.desc_bn, catId(p.cat), JSON.stringify(p.imgs), sup.lastInsertRowid, p.cost, p.price, p.old, p.stock, p.cb,
        JSON.stringify(p.variants.map(v => ({ name: v[0], options: v[1] }))),
        'Delivered within 2–4 days inside Dhaka, 3–6 days outside Dhaka. Cash on delivery available.',
        'ঢাকার ভিতরে ২–৪ দিনে, ঢাকার বাইরে ৩–৬ দিনে ডেলিভারি। ক্যাশ অন ডেলিভারি সুবিধা আছে।',
        4.4 + (i % 4) * 0.1, 40 + i * 17, p.feat);
    });


    /* ---------------- AFFILIATE PRODUCTS (FabriLife) ---------------- */
    const insFab = db.prepare(`INSERT INTO products(slug,product_type,name_en,name_bn,desc_en,desc_bn,category_id,images,price,old_price,stock,variants,delivery_info_en,delivery_info_bn,status,merchant,original_url,tracking_url,subid_param,est_commission,cashback_eligible,rating,sold,featured)
      VALUES(?,?,?,?,?,?,?,?,?,?,0,'[]',?,?, 'active','FabriLife',?,?,NULL,5,'manual_verification',4.5,0,0)`);
    FABRILIFE_PRODUCTS.forEach(p => {
      const d = fabDesc(p.kind);
      insFab.run(p.slug, 'affiliate', p.name_en, p.name_bn, d.en, d.bn, catId(p.cat || 'winter-collection'), JSON.stringify([p.img]), p.price, p.old,
        'Delivery, returns and warranty are handled by FabriLife.',
        'ডেলিভারি, রিটার্ন ও ওয়ারেন্টি ফ্যাব্রিলাইফ পরিচালনা করে।',
        p.url, p.url + '?ref=LINKERNX10');
    });

    /* ---------------- HOMEPAGE SECTIONS ---------------- */
    const sections = [
      ['hero', 'Featured Offers', 'ফিচার্ড অফার', 'hero'],
      ['trust', 'Why RibhLife', 'কেন রিবহলাইফ', 'trust'],
      ['shortcuts', 'Quick Access', 'কুইক অ্যাক্সেস', 'shortcuts'],
      ['vouchers', 'Special Offers & Vouchers', 'বিশেষ অফার ও ভাউচার', 'vouchers'],
      ['daily', 'Daily Best Deals', 'ডেইলি বেস্ট ডিল', 'daily'],
      ['flash', 'Flash Sale', 'ফ্ল্যাশ সেল', 'flash'],
      ['featured', 'Featured Products', 'ফিচার্ড প্রোডাক্ট', 'featured'],
      ['store', 'RibhLife Store', 'রিবহলাইফ স্টোর', 'store'],
      ['partner', 'Partner Deals', 'পার্টনার ডিল', 'partner'],
      ['cat_winter', 'Winter Collection', 'শীতকালীন কালেকশন', 'category'],
      ['cat_electronics', 'Electronics & Gadgets', 'ইলেকট্রনিক্স ও গ্যাজেট', 'category'],
      ['cat_beauty', 'Beauty & Personal Care', 'বিউটি ও পার্সোনাল কেয়ার', 'category'],
      ['recommended', 'Recommended For You', 'আপনার জন্য রেকমেন্ডেড', 'recommended'],
      ['howitworks', 'How RibhLife Works', 'রিবহলাইফ কীভাবে কাজ করে', 'howitworks'],
      ['newsletter', 'Stay in the Loop', 'আপডেট পেতে যুক্ত থাকুন', 'newsletter']
    ];
    const insSec = db.prepare('INSERT INTO homepage_sections(section_key,title_en,title_bn,kind,config,sort_order) VALUES(?,?,?,?,?,?)');
    sections.forEach((s, i) => insSec.run(s[0], s[1], s[2], s[3], JSON.stringify(s[0].startsWith('cat_') ? { category: s[0].slice(4) } : {}), i));

    /* ---------------- BANNERS ---------------- */
    const insBan = db.prepare('INSERT INTO promotional_banners(title_en,title_bn,subtitle_en,subtitle_bn,image,link,cta_en,cta_bn,sort_order) VALUES(?,?,?,?,?,?,?,?,?)');
    insBan.run('Winter Comfort Sale', 'শীতের আরামদায়ক সেল', 'Up to 20% off winter essentials — plus cashback on every delivered order.',
      'শীতের প্রয়োজনীয় সামগ্রীতে ২০% পর্যন্ত ছাড় — সাথে প্রতিটি ডেলিভারি অর্ডারে ক্যাশব্যাক।', '/banners/hero-winter.svg', '/store', 'Shop Winter Deals', 'শীতের ডিল দেখুন', 0);
    insBan.run('Partner Deals with Cashback', 'ক্যাশব্যাকসহ পার্টনার ডিল', 'Shop at FabriLife through RibhLife and earn up to 40% of the confirmed commission.',
      'রিবহলাইফের মাধ্যমে ফ্যাব্রিলাইফে কেনাকাটা করুন এবং নিশ্চিত কমিশনের ৪০% পর্যন্ত ক্যাশব্যাক নিন।', '/banners/hero-partner.svg', '/partner-deals', 'Explore Partner Deals', 'পার্টনার ডিল দেখুন', 1);

    /* ---------------- VOUCHERS ---------------- */
    const insV = db.prepare(`INSERT INTO vouchers(code,title_en,title_bn,desc_en,desc_bn,discount_pct,discount_amount,max_discount,min_spend,expires_at)
      VALUES(?,?,?,?,?,?,?,?,?,?)`);
    insV.run('WINTER10', '10% off winter orders', 'শীতের অর্ডারে ১০% ছাড়',
      '10% off orders of ৳1000 or more, up to ৳200 off.', '৳১০০০ বা তার বেশি অর্ডারে ১০% ছাড়, সর্বোচ্চ ৳২০০।',
      10, 0, 200, 1000, '2027-12-31');
    insV.run('FIRST50', '৳50 off your first order', 'প্রথম অর্ডারে ৳৫০ ছাড়',
      'Flat ৳50 off any order of ৳500 or more. No percentage games — ৳50 is ৳50.',
      '৳৫০০ বা তার বেশি যেকোনো অর্ডারে সোজা ৳৫০ ছাড়।',
      0, 50, null, 500, '2027-12-31');

  });
  tx();
  return { seeded: true };
}

export const bootstrapDb = () => { seed(); migrateBrand(); migrateFabriLife(); migrateEmailVerified(); migrateNagadToRocket(); migrateMensFashionVisible(); migrateSupportEmail(); migrateRemoveDaraz(); migrateRemoveSupportPhone(); migrateSupplierUrl(); migrateRenameSupplierShopBase(); };

/* ------------------------------------------------------------------ */
/* RENAME SUPPLIER (2026-12-08, Huzaif) — the seed supplier was named */
/* "Dhaka Winter Suppliers" (demo name from the original build); the  */
/* real supplier is ShopBase. Idempotent: only renames rows still     */
/* carrying the old demo name, so later renames are untouched. Runs   */
/* on EVERY boot. Products reference suppliers by id, so the rename   */
/* does not change any product's supplier assignment.                 */
/* ------------------------------------------------------------------ */
export function migrateRenameSupplierShopBase() {
  try {
    db.prepare("UPDATE suppliers SET name='ShopBase', note='ShopBase reselling supplier' WHERE name='Dhaka Winter Suppliers'").run();
  } catch (e) { console.error('migrateRenameSupplierShopBase error', e.message); }
}

/* ------------------------------------------------------------------ */
/* SUPPLIER LINK (2026-12-08, Huzaif) — when a ShopBase product is    */
/* added to RibhLife, its ShopBase product URL is stored here so the   */
/* admin can jump to the supplier page from an order card and confirm  */
/* the order there. Admin-only: public endpoints never return it (the  */
/* publicProduct mapper builds an explicit field list). Idempotent:    */
/* adds the column only if missing. No backfill — existing products    */
/* keep NULL. Runs on EVERY boot.                                     */
/* ------------------------------------------------------------------ */
export function migrateSupplierUrl() {
  try { addColumn('products', 'supplier_url', 'TEXT'); }
  catch (e) { console.error('migrateSupplierUrl error', e.message); }
}

/* ------------------------------------------------------------------ */
/* REMOVE SUPPORT PHONE (2026-12-08, Huzaif: website theke phone      */
/* number remove koro, shudhu Gmail thakbe) — only the email stays as */
/* the contact method. Idempotent: only clears the exact removed      */
/* number, so a different number set later by the admin is untouched. */
/* ------------------------------------------------------------------ */
export function migrateRemoveSupportPhone() {
  try {
    const c = getSetting('contact', null) || {};
    let changed = false;
    if (String(c.phone || '').trim() === '01942172123') { c.phone = ''; changed = true; }
    if (String(c.whatsapp || '').trim() === '01942172123') { c.whatsapp = ''; changed = true; }
    if (typeof c.support_note_en === 'string' && /call|whatsapp/i.test(c.support_note_en)) {
      c.support_note_en = 'Email us — we reply during support hours.'; changed = true;
    }
    if (typeof c.support_note_bn === 'string' && /কল|হোয়াটসঅ্যাপ/.test(c.support_note_bn)) {
      c.support_note_bn = 'ইমেইল করুন — সাপোর্ট সময়ের মধ্যে উত্তর দেবো।'; changed = true;
    }
    if (changed) setSetting('contact', c);
  } catch (e) { console.error('migrateRemoveSupportPhone error', e.message); }
}

/* ------------------------------------------------------------------ */
/* MEN'S FASHION VISIBILITY — the category was hidden (visible=0) when  */
/* it was empty. It now has a product (Premium Trendy Denim Shirt,      */
/* added 2026-12-07), so show it on the storefront. Idempotent: only    */
/* touches that one row, and only while it is still hidden. Runs on     */
/* EVERY boot.                                                          */
/* ------------------------------------------------------------------ */
export function migrateMensFashionVisible() {
  try {
    db.prepare("UPDATE categories SET visible = 1 WHERE slug = 'mens-fashion' AND visible = 0").run();
  } catch (e) { console.error('migrateMensFashionVisible error', e.message); }
}

/* ------------------------------------------------------------------ */
/* DARAZ REMOVAL — the owner removed the Daraz affiliate program on     */
/* 2026-12-07 because Daraz payouts need a bank account he does not    */
/* have. Deletes the 6 Daraz affiliate products and the Daraz merchant  */
/* row, and rewrites the "Partner Deals" banner text to FabriLife.      */
/* Idempotent: DELETE/UPDATE only touch rows that still mention Daraz,  */
/* so it is a no-op on the second boot. Runs on EVERY boot. The         */
/* daraz_* audit tables are kept for history (they hold 0 submissions   */
/* and 1 test click). Orphaned /media rows are left alone.              */
/* ------------------------------------------------------------------ */
export function migrateRemoveDaraz() {
  try {
    // The owner's own test click on the book references that product via
    // daraz_clicks.product_id (NOT NULL FK, no ON DELETE CASCADE), so the
    // product DELETE would throw a foreign-key error and abort the whole
    // migration. Remove only the click rows for the Daraz products first;
    // clicks on other (e.g. FabriLife) products are untouched.
    db.prepare("DELETE FROM daraz_clicks WHERE product_id IN (SELECT id FROM products WHERE merchant = 'Daraz')").run();
    db.prepare("UPDATE book_requests SET product_id = NULL WHERE product_id IN (SELECT id FROM products WHERE merchant = 'Daraz')").run();
    db.prepare("DELETE FROM products WHERE merchant = 'Daraz'").run();
    db.prepare("DELETE FROM affiliate_merchants WHERE slug = 'daraz'").run();
    db.prepare("UPDATE promotional_banners SET subtitle_en = REPLACE(subtitle_en, 'Daraz', 'FabriLife'), subtitle_bn = REPLACE(subtitle_bn, 'ডারাজ', 'ফ্যাব্রিলাইফ') WHERE subtitle_en LIKE '%Daraz%' OR subtitle_bn LIKE '%ডারাজ%'").run();
    const left = db.prepare("SELECT COUNT(*) c FROM products WHERE merchant = 'Daraz'").get().c;
    console.log(`migrateRemoveDaraz: Daraz products remaining after cleanup: ${left}`);
  } catch (e) { console.error('migrateRemoveDaraz error', e.message); }
}

/* ------------------------------------------------------------------ */
/* SUPPORT EMAIL — ribhlife@gmail.com (created 2026-12-07) is the      */
/* store's support email, shown everywhere the phone is: homepage      */
/* Support & trust block, footer support strip, Help/About/legal       */
/* ContactSupport card, and the FAQ. Idempotent: only sets the email   */
/* while it is missing, and only replaces the support note while it    */
/* still carries the old "details will be published" placeholder, so   */
/* an admin's later edits are never overwritten. Runs on EVERY boot.   */
/* ------------------------------------------------------------------ */
export function migrateSupportEmail() {
  try {
    const c = getSetting('contact', null) || {};
    let changed = false;
    if (!String(c.email || '').trim()) { c.email = 'ribhlife@gmail.com'; changed = true; }
    if (typeof c.support_note_en === 'string' && (c.support_note_en.includes('Real contact details will be published') || c.support_note_en === 'Order support is available from your dashboard and order pages.')) {
      c.support_note_en = 'Call, WhatsApp or email us — we reply during support hours.'; changed = true;
    }
    if (typeof c.support_note_bn === 'string' && (c.support_note_bn.includes('প্রকৃত যোগাযোগের তথ্য অ্যাডমিন প্রকাশ করবেন') || c.support_note_bn === 'অর্ডার সংক্রান্ত সহায়তা ড্যাশবোর্ড ও অর্ডার পেজ থেকে পাওয়া যায়।')) {
      c.support_note_bn = 'কল, হোয়াটসঅ্যাপ বা ইমেইল করুন — সাপোর্ট সময়ের মধ্যে উত্তর দেবো।'; changed = true;
    }
    if (changed) setSetting('contact', c);
  } catch (e) { console.error('migrateSupportEmail error', e.message); }
}

/* ------------------------------------------------------------------ */
/* BRAND MIGRATION — RibhLife rename + honest flash-sale deadline       */
/* Runs on EVERY boot (seed() only runs on a fresh empty DB, so it can  */
/* never rename the live database). Idempotent: only touches rows that  */
/* still carry the old name, so an admin's later edits are never       */
/* overwritten.                                                        */
/* ------------------------------------------------------------------ */
function nextFlashSaleEndISO() {
  // Next 23:59:59 Dhaka time (UTC+6, no DST), returned as UTC "YYYY-MM-DD HH:MM:SS".
  const now = Date.now();
  const dhaka = new Date(now + 6 * 3600 * 1000);
  let end = Date.UTC(dhaka.getUTCFullYear(), dhaka.getUTCMonth(), dhaka.getUTCDate(), 17, 59, 59);
  if (end <= now) end += 864e5; // tonight already passed -> tomorrow night
  return new Date(end).toISOString().replace('T', ' ').slice(0, 19);
}

function replaceBrandText(s) {
  if (typeof s !== 'string') return s;
  return s.replaceAll('Linkernx', 'RibhLife').replaceAll('লিংকারনেক্স', 'রিবহলাইফ');
}

export function migrateBrand() {
  try {
    // 1. Display name stored in settings (the header/footer read this).
    if (getSetting('site_name', null) === 'Linkernx') setSetting('site_name', 'RibhLife');
    // 2. Affiliate disclosure copy.
    for (const k of ['affiliate_disclosure_en', 'affiliate_disclosure_bn']) {
      const v = getSetting(k, null);
      if (typeof v === 'string' && (v.includes('Linkernx') || v.includes('লিংকারনেক্স'))) setSetting(k, replaceBrandText(v));
    }
    // 3. Homepage section titles ("Why Linkernx", "Linkernx Store", ...).
    db.prepare("UPDATE homepage_sections SET title_en = REPLACE(title_en, 'Linkernx', 'RibhLife'), title_bn = REPLACE(title_bn, 'লিংকারনেক্স', 'রিবহলাইফ') WHERE title_en LIKE '%Linkernx%' OR title_bn LIKE '%লিংকারনেক্স%'").run();
    // 4. Banner subtitles ("Shop at Daraz through Linkernx ...").
    db.prepare("UPDATE promotional_banners SET subtitle_en = REPLACE(subtitle_en, 'Linkernx', 'RibhLife'), subtitle_bn = REPLACE(subtitle_bn, 'লিংকারনেক্স', 'রিবহলাইফ') WHERE subtitle_en LIKE '%Linkernx%' OR subtitle_bn LIKE '%লিংকারনেক্স%'").run();
    // 4b. "Up to 20% off" on the Winter Comfort Sale banner was wrong: the
    //    biggest real discount among own-store products is 27% (Winter
    //    Hoodie ৳800, was ৳1100 — verified from live product data
    //    2026-12-07). Correct it once; an admin can edit the copy any time
    //    in Admin → Homepage Sections · Banners.
    db.prepare("UPDATE promotional_banners SET subtitle_en = REPLACE(subtitle_en, 'Up to 20% off', 'Up to 27% off') WHERE subtitle_en LIKE '%Up to 20% off%'").run();
    db.prepare("UPDATE promotional_banners SET subtitle_bn = REPLACE(subtitle_bn, '২০% পর্যন্ত', '২৭% পর্যন্ত') WHERE subtitle_bn LIKE '%২০% পর্যন্ত%'").run();
    // 5. Flash sale: a real deadline. The old seed set end_at = now + 3 days,
    //    and the client capped any countdown over 24h at 23:59:59 — which is
    //    why the timer looked frozen. Normalize to tonight 23:59:59 Dhaka
    //    whenever the stored end is missing, past, or more than 24h away.
    const fs = getSetting('flash_sale', null);
    const endMs = fs?.end_at ? new Date(String(fs.end_at).replace(' ', 'T') + 'Z').getTime() : NaN;
    const bad = !fs || !Number.isFinite(endMs) || endMs <= Date.now() || (endMs - Date.now() > 24 * 3600 * 1000);
    if (bad) {
      setSetting('flash_sale', {
        title_en: fs?.title_en || 'Flash Sale', title_bn: fs?.title_bn || 'ফ্ল্যাশ সেল',
        start_at: nowISO(), end_at: nextFlashSaleEndISO(), enabled: fs?.enabled !== false
      });
    }
  } catch (e) { console.error('migrateBrand error', e.message); }
}

/* ------------------------------------------------------------------ */
/* FABRILIFE MIGRATION — add the FabriLife partner store + 20 products */
/* Runs on EVERY boot (seed() only runs on a fresh empty DB, so it can  */
/* never add rows to the live database). Idempotent: INSERT ... WHERE   */
/* NOT EXISTS on the unique slug, so it adds missing rows once and     */
/* never overwrites an admin's later edits or other products.          */
/* Per-product category: p.cat (e.g. 'mens-fashion') or 'winter-       */
/* collection' for the hoodies.                                        */
/* ------------------------------------------------------------------ */
export function migrateFabriLife() {
  try {
    const catBySlug = slug => db.prepare('SELECT id FROM categories WHERE slug=?').get(slug);
    const winterCat = catBySlug('winter-collection');
    if (!winterCat) { console.error('migrateFabriLife: winter-collection category missing, skipping'); return; }
    db.prepare(`INSERT INTO affiliate_merchants(name,slug,website,notes)
      SELECT 'FabriLife','fabrilife','https://fabrilife.com/r/LINKERNX10',
        'FabriSquad affiliate — code LINKERNX10 (10% off for customers), flat 5% commission on fully delivered orders. Account activation pending as of 2026-12-07; the code works once FabriLife activates the account.'
      WHERE NOT EXISTS (SELECT 1 FROM affiliate_merchants WHERE slug='fabrilife')`).run();
    const ins = db.prepare(`INSERT INTO products(slug,product_type,name_en,name_bn,desc_en,desc_bn,category_id,images,price,old_price,stock,variants,delivery_info_en,delivery_info_bn,status,merchant,original_url,tracking_url,subid_param,est_commission,cashback_eligible,rating,sold,featured)
      SELECT ?, 'affiliate', ?, ?, ?, ?, ?, ?, ?, ?, 0, '[]', ?, ?, 'active', 'FabriLife', ?, ?, NULL, 5, 'manual_verification', 4.5, 0, 0
      WHERE NOT EXISTS (SELECT 1 FROM products WHERE slug = ?)`);
    for (const p of FABRILIFE_PRODUCTS) {
      const d = fabDesc(p.kind);
      const catId = p.cat ? (catBySlug(p.cat) || winterCat).id : winterCat.id;
      ins.run(p.slug, p.name_en, p.name_bn, d.en, d.bn, catId, JSON.stringify([p.img]), p.price, p.old,
        'Delivery, returns and warranty are handled by FabriLife.',
        'ডেলিভারি, রিটার্ন ও ওয়ারেন্টি ফ্যাব্রিলাইফ পরিচালনা করে।',
        p.url, p.url + '?ref=LINKERNX10', p.slug);
    }
  } catch (e) { console.error('migrateFabriLife error', e.message); }
}

/* ------------------------------------------------------------------ */
/* EMAIL-VERIFIED MIGRATION — no email provider is connected, so no    */
/* verification code can ever be delivered. New signups are verified   */
/* at registration; this one-time fix marks every existing account     */
/* verified (and clears any stale stored code) so nobody is stuck on   */
/* the verify screen. Idempotent: only touches rows that are still     */
/* unverified. Runs on EVERY boot.                                     */
/* ------------------------------------------------------------------ */
export function migrateEmailVerified() {
  try {
    db.prepare("UPDATE users SET email_verified = 1, verify_code = NULL WHERE email_verified = 0").run();
  } catch (e) { console.error('migrateEmailVerified error', e.message); }
}

/* ------------------------------------------------------------------ */
/* NAGAD REMOVAL (2026-12-09, Huzaif: "Nagat remove koro") — payout  */
/* method is now bKash / Rocket everywhere. SQLite cannot ALTER a     */
/* CHECK constraint, so both tables are rebuilt with the new CHECK    */
/* and any stored 'nagad' value becomes 'rocket' (number unchanged).  */
/* Idempotent: skips when the stored table SQL no longer mentions     */
/* 'nagad'. Runs on EVERY boot. FK enforcement is switched off only   */
/* for the rebuild (a pragma change inside a transaction is a no-op,  */
/* so it happens before BEGIN) and verified afterwards.               */
/* ------------------------------------------------------------------ */
export function migrateNagadToRocket() {
  try {
    const usersSql = db.prepare("SELECT sql FROM sqlite_master WHERE type='table' AND name='users'").get()?.sql || '';
    const wrSql = db.prepare("SELECT sql FROM sqlite_master WHERE type='table' AND name='withdrawal_requests'").get()?.sql || '';
    if (!usersSql.includes("'nagad'") && !wrSql.includes("'nagad'")) return;
    db.pragma('foreign_keys = OFF');
    try {
      db.exec('BEGIN');
      if (usersSql.includes("'nagad'")) {
        db.exec(`CREATE TABLE users_new (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          full_name TEXT NOT NULL,
          email TEXT NOT NULL UNIQUE COLLATE NOCASE,
          mobile TEXT UNIQUE,
          password_hash TEXT,
          pay_number TEXT,
          pay_type TEXT CHECK (pay_type IN ('bkash','rocket') OR pay_type IS NULL),
          referral_code TEXT UNIQUE,
          referred_by INTEGER REFERENCES users_new(id),
          role TEXT NOT NULL DEFAULT 'customer' CHECK (role IN ('customer','admin')),
          email_verified INTEGER NOT NULL DEFAULT 0,
          verify_code TEXT,
          provider TEXT NOT NULL DEFAULT 'password',
          created_at TEXT NOT NULL DEFAULT (datetime('now'))
        )`);
        db.exec(`INSERT INTO users_new (id, full_name, email, mobile, password_hash, pay_number, pay_type, referral_code, referred_by, role, email_verified, verify_code, provider, created_at)
          SELECT id, full_name, email, mobile, password_hash, pay_number, CASE WHEN pay_type='nagad' THEN 'rocket' ELSE pay_type END, referral_code, referred_by, role, email_verified, verify_code, provider, created_at FROM users`);
        db.exec('DROP TABLE users');
        db.exec('ALTER TABLE users_new RENAME TO users');
      }
      if (wrSql.includes("'nagad'")) {
        db.exec(`CREATE TABLE withdrawal_requests_new (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          user_id INTEGER NOT NULL REFERENCES users(id),
          amount REAL NOT NULL,
          method TEXT NOT NULL CHECK (method IN ('bkash','rocket')),
          pay_number TEXT NOT NULL,
          status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','paid','rejected')),
          admin_note TEXT,
          created_at TEXT NOT NULL DEFAULT (datetime('now')),
          processed_at TEXT
        )`);
        db.exec(`INSERT INTO withdrawal_requests_new (id, user_id, amount, method, pay_number, status, admin_note, created_at, processed_at)
          SELECT id, user_id, amount, CASE WHEN method='nagad' THEN 'rocket' ELSE method END, pay_number, status, admin_note, created_at, processed_at FROM withdrawal_requests`);
        db.exec('DROP TABLE withdrawal_requests');
        db.exec('ALTER TABLE withdrawal_requests_new RENAME TO withdrawal_requests');
      }
      db.exec('COMMIT');
      const bad = db.pragma('foreign_key_check');
      if (bad.length) console.error('migrateNagadToRocket: foreign_key_check violations', bad);
      else console.log('migrateNagadToRocket: Nagad removed, payout method is now bKash/Rocket');
    } catch (e) {
      try { db.exec('ROLLBACK'); } catch {}
      throw e;
    } finally {
      db.pragma('foreign_keys = ON');
    }
  } catch (e) { console.error('migrateNagadToRocket error', e.message); }
}
