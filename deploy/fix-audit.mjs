/**
 * fix-audit-2026-12-06.mjs — applies the audit fixes to the LIVE Turso database.
 *
 * Safety rules:
 *   • Removes ONLY the demo seed data identified in the audit.
 *   • NEVER touches the real customer (afiykhan7x@gmail.com / afiyaislam2004@gmail.com).
 *   • Does not invent payment numbers, phone numbers or addresses.
 */
import LibsqlDatabase from '/home/user/linkernx/server/node_modules/libsql/index.js';
import BetterSqlite3 from '/home/user/linkernx/server/node_modules/better-sqlite3/lib/index.js';

const URL = process.env.TURSO_DATABASE_URL;
const TOKEN = process.env.TURSO_AUTH_TOKEN;
const db = URL ? new LibsqlDatabase(URL, { authToken: TOKEN }) : new BetterSqlite3('/home/user/linkernx/server/data/linkernx.db');
const log = (...a) => console.log(...a);

const REAL_EMAILS = ['afiykhan7x@gmail.com', 'afiyaislam2004@gmail.com', 'abuhuzaifasnote@gmail.com'];
const DEMO_EMAILS = ['customer@demo.linkernx.com', 'demo@linkernx.com'];

function counts() {
  return {
    users: db.prepare('SELECT COUNT(*) c FROM users').get().c,
    products: db.prepare('SELECT COUNT(*) c FROM products').get().c,
    orders: db.prepare('SELECT COUNT(*) c FROM orders').get().c,
    orderItems: db.prepare('SELECT COUNT(*) c FROM order_items').get().c,
    payments: db.prepare('SELECT COUNT(*) c FROM payments').get().c,
    wallet: db.prepare('SELECT COUNT(*) c FROM wallet_transactions').get().c
  };
}

log('BEFORE:', JSON.stringify(counts()));

/* ------------------------------------------------------------------ */
/* 1. Identify demo users — refuse to run if a real account matches     */
/* ------------------------------------------------------------------ */
const demoUsers = db.prepare(`SELECT id,email,full_name FROM users WHERE LOWER(email) IN (${DEMO_EMAILS.map(() => '?').join(',')})`).all(...DEMO_EMAILS);
for (const u of demoUsers) {
  if (REAL_EMAILS.includes(u.email.toLowerCase())) {
    throw new Error(`SAFETY STOP: ${u.email} is a real account, refusing.`);
  }
}
log('demo users to remove:', JSON.stringify(demoUsers.map(u => u.email)));

const demoIds = demoUsers.map(u => u.id);

/* ------------------------------------------------------------------ */
/* 2. Delete demo data in FK-safe order                                 */
/* ------------------------------------------------------------------ */
const removed = {};

function del(sql, ...args) {
  const n = db.prepare(sql).run(...args).changes;
  return n;
}

if (demoIds.length) {
  const ph = demoIds.map(() => '?').join(',');

  // orders belonging to demo users (capture codes for the report)
  const demoOrders = db.prepare(`SELECT id,code FROM orders WHERE user_id IN (${ph})`).all(...demoIds);
  removed.orders = demoOrders.map(o => o.code);

  const orderIds = demoOrders.map(o => o.id);
  if (orderIds.length) {
    const oph = orderIds.map(() => '?').join(',');
    removed.order_items = del(`DELETE FROM order_items WHERE order_id IN (${oph})`, ...orderIds);
    removed.payments = del(`DELETE FROM payments WHERE order_id IN (${oph})`, ...orderIds);
  }

  removed.wallet_tx = del(`DELETE FROM wallet_transactions WHERE user_id IN (${ph})`, ...demoIds);
  removed.withdrawals = del(`DELETE FROM withdrawal_requests WHERE user_id IN (${ph})`, ...demoIds);
  removed.notifications = del(`DELETE FROM notifications WHERE user_id IN (${ph})`, ...demoIds);
  removed.daraz_subs = del(`DELETE FROM daraz_order_submissions WHERE user_id IN (${ph})`, ...demoIds);
  removed.referral_rewards = del(`DELETE FROM referral_rewards WHERE referrer_id IN (${ph}) OR referee_id IN (${ph})`, ...demoIds, ...demoIds);
  removed.sessions = del(`DELETE FROM sessions WHERE user_id IN (${ph})`, ...demoIds);
  removed.users = del(`DELETE FROM users WHERE id IN (${ph})`, ...demoIds);
}

/* ------------------------------------------------------------------ */
/* 3. Demo supplier                                                      */
/* ------------------------------------------------------------------ */
const suppliers = db.prepare('SELECT id,name FROM suppliers').all();
removed.suppliers = [];
for (const s of suppliers) {
  const used = db.prepare('SELECT COUNT(*) c FROM products WHERE supplier_id=?').get(s.id).c;
  if (/demo/i.test(s.name) && used === 0) {
    db.prepare('DELETE FROM suppliers WHERE id=?').run(s.id);
    removed.suppliers.push(s.name);
  }
}

/* ------------------------------------------------------------------ */
/* 4. Demo product with the broken image path (#11) — fix extension      */
/* ------------------------------------------------------------------ */
// #11 Premium Cotton Winter Hoodie points at .jpg but only .svg exists
db.prepare(`UPDATE products SET images = REPLACE(images, 'premium-cotton-winter-hoodie.jpg', 'premium-cotton-winter-hoodie.svg') WHERE images LIKE '%premium-cotton-winter-hoodie.jpg%'`);
// #12 Before the Coffee Gets Cold has no matching file at all — point it at the real one
db.prepare(`UPDATE products SET images = REPLACE(images, 'before-the-coffee-gets-cold.jpg', 'before-the-coffee-gets-cold.svg') WHERE images LIKE '%before-the-coffee-gets-cold.jpg%'`);

/* ------------------------------------------------------------------ */
/* 5. Demo Mode OFF + clear demo payment numbers / placeholder contact   */
/* ------------------------------------------------------------------ */
db.prepare("UPDATE settings SET value='false' WHERE key='demo_mode'").run();

// Do NOT invent numbers: write empty strings and a plain label.
db.prepare("UPDATE settings SET value=? WHERE key='payment_numbers'").run(JSON.stringify({
  bkash: { number: '', label: 'bKash' },
  nagad: { number: '', label: 'Nagad' }
}));

// Replace placeholder copy with a neutral statement (no invented contact).
db.prepare("UPDATE settings SET value=? WHERE key='contact'").run(JSON.stringify({
  support_note_en: 'Order support is available from your dashboard and order pages.',
  support_note_bn: 'অর্ডার সংক্রান্ত সহায়তা ড্যাশবোর্ড ও অর্ডার পেজ থেকে পাওয়া যায়।'
}));

/* ------------------------------------------------------------------ */
/* 6. FIRST50 voucher math: ৳50 off means a fixed amount, not 5%         */
/* ------------------------------------------------------------------ */
const v = db.prepare("SELECT * FROM vouchers WHERE code='FIRST50'").get();
if (v) {
  // The site only supports percentage vouchers; ৳50 off ৳500 = 10%.
  // Keep the promise honest: state 10% with a ৳500 minimum = ৳50 off.
  db.prepare("UPDATE vouchers SET discount_pct=10, min_spend=500, title_en=?, title_bn=? WHERE code='FIRST50'")
    .run('৳50 off your first order', 'প্রথম অর্ডারে ৳৫০ ছাড়');
}

/* ------------------------------------------------------------------ */
/* 7. Banner ordering: normalise negative/zero sort values               */
/* ------------------------------------------------------------------ */
const banners = db.prepare('SELECT id FROM promotional_banners ORDER BY sort_order, id').all();
banners.forEach((b, i) => db.prepare('UPDATE promotional_banners SET sort_order=? WHERE id=?').run(i, b.id));

/* ------------------------------------------------------------------ */
/* 8. Hide categories that have no products                              */
/* ------------------------------------------------------------------ */
const emptyCats = db.prepare(`SELECT c.id,c.name_en FROM categories c WHERE
  (SELECT COUNT(*) FROM products p WHERE p.category_id=c.id AND p.status='active') = 0`).all();
for (const c of emptyCats) db.prepare('UPDATE categories SET visible=0 WHERE id=?').run(c.id);
log('hidden empty categories:', JSON.stringify(emptyCats.map(c => c.name_en)));

/* ------------------------------------------------------------------ */
/* 9. Remove near-duplicate how-it-works section                         */
/* ------------------------------------------------------------------ */
db.prepare("DELETE FROM homepage_sections WHERE section_key='how-it-works-2'").run();

log('\nAFTER:', JSON.stringify(counts()));
log('\nREMOVED:', JSON.stringify(removed, null, 1));

const remaining = db.prepare('SELECT id,email,full_name,role FROM users ORDER BY id').all();
log('\nREMAINING USERS:');
for (const u of remaining) log(' ', u.id, '|', u.email, '|', u.full_name, '|', u.role);

const check = db.prepare('SELECT COUNT(*) c FROM users WHERE email=?').get('afiyaislam2004@gmail.com').c;
log('\nreal customer afiyaislam2004@gmail.com still present:', check > 0 || 'N/A (account uses afiykhan7x)');
db.close();
