import express from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  db, bootstrapDb, hashPassword, verifyPassword, getSetting, setSetting, num,
  makeOrderCode, makeReferralCode, makeClickCode, audit, notify, nowISO,
  voucherIsExpired, voucherDiscountFor, voucherLabel
} from './db.js';

bootstrapDb();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const UPLOAD_DIR = path.join(__dirname, '..', 'uploads');
const CLIENT_DIST = path.join(__dirname, '..', '..', 'client', 'dist');
const PORT = process.env.PORT || 3001;

const app = express();
app.disable('x-powered-by');

/* ---------------------------------------------------------------- */
/* CORS: the preview runs this app inside a sandboxed iframe with an  */
/* opaque/cross-site origin. Allow credentialed requests from any      */
/* origin (this is a JSON API guarded by session tokens, not cookies  */
/* alone) so the preview works whether fetches are same-origin or not. */
/* ---------------------------------------------------------------- */
app.use((req, res, next) => {
  const origin = req.headers.origin;
  if (origin) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Credentials', 'true');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
    res.setHeader('Access-Control-Max-Age', '600');
  }
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
});

app.use(express.json({ limit: '3mb' }));

/* ================================================================== */
/* AUTH INFRASTRUCTURE                                                 */
/* ================================================================== */
const SESSION_DAYS = 30;
const ADMIN_EMAIL = 'abuhuzaifasnote@gmail.com'; // authorization is by DB role, not email; this is seed identity only

function parseCookies(req) {
  const out = {};
  (req.headers.cookie || '').split(';').forEach(p => {
    const i = p.indexOf('=');
    if (i > -1) out[p.slice(0, i).trim()] = decodeURIComponent(p.slice(i + 1).trim());
  });
  return out;
}
function createSession(userId, res) {
  const token = crypto.randomBytes(32).toString('hex');
  const exp = new Date(Date.now() + SESSION_DAYS * 864e5).toISOString().replace('T', ' ').slice(0, 19);
  db.prepare('INSERT INTO sessions(token,user_id,expires_at) VALUES(?,?,?)').run(token, userId, exp);
  res.setHeader('Set-Cookie', `lnx_session=${token}; Path=/; HttpOnly; SameSite=None; Secure; Max-Age=${SESSION_DAYS * 86400}`);
  // Returned so the client can use an Authorization: Bearer token when the
  // preview iframe blocks cookies (opaque origin / third-party storage).
  return token;
}
function currentUser(req) {
  let token = parseCookies(req).lnx_session;
  if (!token) {
    const h = String(req.headers.authorization || '');
    if (h.startsWith('Bearer ')) token = h.slice(7).trim();
  }
  if (!token) token = String(req.headers['x-lnx-session'] || '').trim();
  if (!token) return null;
  const row = db.prepare(`SELECT u.*, s.expires_at FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token = ?`).get(token);
  if (!row || row.expires_at < nowISO()) return null;
  return row;
}
function attachUser(req, _res, next) { req.user = currentUser(req); next(); }
app.use(attachUser);

const requireUser = (req, res, next) => req.user ? next() : res.status(401).json({ error: 'Authentication required' });
/* Server-side admin authorization — role read from DB each request, never from the client */
const requireAdmin = (req, res, next) => {
  if (!req.user) return res.status(401).json({ error: 'Authentication required' });
  const fresh = db.prepare('SELECT role FROM users WHERE id = ?').get(req.user.id);
  if (!fresh || fresh.role !== 'admin') return res.status(403).json({ error: 'Admin access only' });
  next();
};

function publicUser(u) {
  if (!u) return null;
  const wallet = walletSummary(u.id);
  return {
    id: u.id, full_name: u.full_name, email: u.email, mobile: u.mobile,
    pay_number: u.pay_number, pay_type: u.pay_type, referral_code: u.referral_code,
    role: u.role, email_verified: !!u.email_verified, provider: u.provider,
    created_at: u.created_at,
    wallet: { available: wallet.available, pending: wallet.pending }
  };
}

/* ================================================================== */
/* WALLET / CASHBACK LEDGER (single source of truth, server-side)      */
/* ================================================================== */
function walletSummary(userId) {
  const rows = db.prepare('SELECT source_type, status, SUM(amount) s FROM wallet_transactions WHERE user_id = ? GROUP BY source_type, status').all(userId);
  let credits = { pending: 0, confirmed: 0, paid: 0 };
  let reserved = 0, paidOut = 0;
  for (const r of rows) {
    if (r.source_type === 'withdrawal') {
      if (['pending', 'approved', 'paid'].includes(r.status)) reserved += r.s;
      if (r.status === 'paid') paidOut += r.s;
    } else {
      if (r.status === 'pending') credits.pending += r.s;
      if (r.status === 'confirmed') credits.confirmed += r.s;
    }
  }
  const available = Math.max(0, Math.round((credits.confirmed - reserved) * 100) / 100);
  return {
    pending: Math.round(credits.pending * 100) / 100,
    confirmed: Math.round(credits.confirmed * 100) / 100,
    paid: Math.round(paidOut * 100) / 100,
    available
  };
}

/* Create a ledger entry exactly once per (user, source_type, source_id). Idempotent. */
function walletCredit(userId, sourceType, sourceId, amount, status, note) {
  const info = db.prepare(`INSERT INTO wallet_transactions(user_id,source_type,source_id,amount,status,note,confirmed_at)
    VALUES(?,?,?,?,?,?, CASE WHEN ? = 'confirmed' THEN datetime('now') ELSE NULL END)
    ON CONFLICT DO NOTHING`)
    .run(userId, sourceType, sourceId, Math.round(amount * 100) / 100, status, note || null, status);
  return info.changes > 0;
}
function walletSetStatus(sourceTypeQuery, sourceId, userId, newStatus) {
  db.prepare(`UPDATE wallet_transactions SET status = ?, confirmed_at = CASE WHEN ? = 'confirmed' THEN datetime('now') ELSE confirmed_at END
    WHERE source_type = ? AND source_id = ? AND user_id = ? AND status IN ('pending','confirmed')`)
    .run(newStatus, newStatus, sourceTypeQuery, sourceId, userId);
}

/* Release direct cashback to pending when a direct order is delivered */
function releaseDirectCashback(order) {
  const items = db.prepare('SELECT * FROM order_items WHERE order_id = ?').all(order.id);
  const total = items.reduce((s, i) => s + i.cashback_each * i.qty, 0);
  if (total <= 0) return;
  const created = walletCredit(order.user_id, 'direct', order.id, total, 'pending', `Cashback for order ${order.code} (pending until return period ends)`);
  if (created) {
    notify(order.user_id, 'Cashback pending', 'ক্যাশব্যাক পেন্ডিং',
      `৳${total} cashback for order ${order.code} is pending. It will be confirmed after the return period.`,
      `অর্ডার ${order.code} এর ৳${total} ক্যাশব্যাক পেন্ডিং আছে। রিটার্ন সময় শেষে নিশ্চিত হবে।`, '/dashboard/wallet');
  }
  // Referral reward becomes pending (eligibility checked at settlement)
  maybeCreateReferralReward(order);
}

function maybeCreateReferralReward(order) {
  const buyer = db.prepare('SELECT * FROM users WHERE id = ?').get(order.user_id);
  if (!buyer || !buyer.referred_by) return;
  const amount = num(getSetting('referral_bonus', 30), 30);
  const info = db.prepare(`INSERT INTO referral_rewards(referrer_id,referee_id,order_id,amount,status) VALUES(?,?,?,?, 'pending')
    ON CONFLICT DO NOTHING`).run(buyer.referred_by, buyer.id, order.id, amount);
  if (info.changes > 0) {
    notify(buyer.referred_by, 'Referral reward pending', 'রেফারেল রিওয়ার্ড পেন্ডিং',
      `A referral reward of ৳${amount} is pending from a referred friend's delivered order.`,
      `রেফার করা বন্ধুর ডেলিভারি অর্ডার থেকে ৳${amount} রেফারেল রিওয়ার্ড পেন্ডিং আছে।`, '/dashboard/referral');
  }
}

/* Settlement pass: confirm matured pending cashback + referral rewards. Idempotent. */
export function settle() {
  const days = num(getSetting('return_period_days', 7), 7);
  const matureOrders = db.prepare(`SELECT * FROM orders WHERE status = 'delivered' AND delivered_at IS NOT NULL
      AND datetime(delivered_at, '+' || ? || ' days') <= datetime('now') AND cashback_released_at IS NOT NULL`).all(days);
  for (const o of matureOrders) {
    const pend = db.prepare(`SELECT * FROM wallet_transactions WHERE source_type='direct' AND source_id=? AND user_id=? AND status='pending'`).get(o.id, o.user_id);
    if (pend) {
      walletSetStatus('direct', o.id, o.user_id, 'confirmed');
      notify(o.user_id, 'Cashback confirmed', 'ক্যাশব্যাক নিশ্চিত',
        `৳${pend.amount} cashback from order ${o.code} is now confirmed in your wallet.`,
        `অর্ডার ${o.code} এর ৳${pend.amount} ক্যাশব্যাক এখন আপনার ওয়ালেটে নিশ্চিত হয়েছে।`, '/dashboard/wallet');
    }
    // referral rewards for this order
    const rw = db.prepare(`SELECT * FROM referral_rewards WHERE order_id=? AND status='pending'`).get(o.id);
    if (rw) {
      const referrerOk = db.prepare(`SELECT COUNT(*) c FROM orders WHERE user_id = ? AND status='delivered' AND id != ?`).get(rw.referrer_id, o.id).c > 0;
      const buyerOk = o.user_id !== rw.referrer_id;
      if (referrerOk && buyerOk) {
        db.prepare(`UPDATE referral_rewards SET status='confirmed' WHERE id=?`).run(rw.id);
        walletCredit(rw.referrer_id, 'referral', rw.id, rw.amount, 'confirmed', `Referral reward from a referred friend's order ${o.code}`);
        notify(rw.referrer_id, 'Referral reward confirmed', 'রেফারেল রিওয়ার্ড নিশ্চিত',
          `৳${rw.amount} referral reward has been confirmed in your wallet.`,
          `৳${rw.amount} রেফারেল রিওয়ার্ড আপনার ওয়ালেটে নিশ্চিত হয়েছে।`, '/dashboard/referral');
      } else {
        db.prepare(`UPDATE referral_rewards SET status='rejected' WHERE id=?`).run(rw.id);
      }
    }
  }
}
setInterval(() => { try { settle(); } catch (e) { console.error('settle error', e.message); } }, 60_000);

/* ================================================================== */
/* PUBLIC HELPERS                                                      */
/* ================================================================== */
const parseImages = p => { try { return JSON.parse(p.images || '[]'); } catch { return []; } };
/* Photo provenance label: a product counts as an "actual" (real) photo only
   when at least one image was uploaded to this site (/media/ or /uploads/).
   Supplier illustrations and Daraz images stay labelled "supplier". */
const mediaLabel = (images) => (Array.isArray(images) && images.some(im => typeof im === 'string' && (im.startsWith('/media/') || im.startsWith('/uploads/')))) ? 'actual' : 'supplier';
const parseVariants = p => { try { return JSON.parse(p.variants || '[]'); } catch { return []; } };

function publicProduct(p, opts = {}) {
  const cat = p.category_id ? db.prepare('SELECT slug, name_en, name_bn FROM categories WHERE id = ?').get(p.category_id) : null;
  const base = {
    id: p.id, slug: p.slug, product_type: p.product_type,
    name_en: p.name_en, name_bn: p.name_bn,
    desc_en: p.desc_en, desc_bn: p.desc_bn,
    category: cat ? { slug: cat.slug, name_en: cat.name_en, name_bn: cat.name_bn } : null,
    images: parseImages(p).map(im => (im.startsWith('/uploads/') ? im : im)),
    price: p.price, old_price: p.old_price,
    rating: p.rating, sold: p.sold, featured: !!p.featured,
    status: p.status
  };
  if (p.product_type === 'direct') {
    return { ...base, stock: p.stock, cashback: p.cashback, variants: parseVariants(p), delivery_info_en: p.delivery_info_en, delivery_info_bn: p.delivery_info_bn };
  }
  return {
    ...base,
    merchant: p.merchant, original_url: p.original_url,
    cashback_eligible: p.cashback_eligible,
    affiliate_cashback_pct: num(getSetting('affiliate_cashback_pct', 40), 40)
  };
}

function listProducts(query) {
  const { type, category, q, sort, min, max, merchant, avail, cashback, featured, limit } = query;
  const where = ["p.status = 'active'"];
  const args = [];
  if (type === 'direct' || type === 'affiliate') { where.push('p.product_type = ?'); args.push(type); }
  if (category) { where.push('c.slug = ?'); args.push(category); }
  if (merchant) { where.push('p.merchant = ?'); args.push(merchant); }
  if (featured) where.push('p.featured = 1');
  if (min) { where.push('p.price >= ?'); args.push(num(min)); }
  if (max) { where.push('p.price <= ?'); args.push(num(max)); }
  if (avail === 'in') where.push("(p.product_type = 'affiliate' OR p.stock > 0)");
  if (avail === 'out') where.push("p.product_type = 'direct' AND p.stock = 0");
  if (cashback === 'yes') where.push("(p.product_type = 'direct' AND p.cashback > 0) OR p.product_type = 'affiliate'");
  if (q) {
    where.push('(p.name_en LIKE ? OR p.name_bn LIKE ? OR p.desc_en LIKE ? OR c.name_en LIKE ? OR c.name_bn LIKE ? OR p.merchant LIKE ?)');
    const like = `%${q}%`;
    args.push(like, like, like, like, like, like);
  }
  const orderBy = {
    newest: 'p.created_at DESC', price_asc: 'p.price ASC', price_desc: 'p.price DESC',
    popular: 'p.sold DESC', cashback: 'p.cashback DESC', featured: 'p.featured DESC, p.sold DESC'
  }[sort] || 'p.sold DESC';
  const rows = db.prepare(`SELECT p.* FROM products p LEFT JOIN categories c ON c.id = p.category_id
    WHERE ${where.join(' AND ')} ORDER BY ${orderBy} LIMIT ?`).all(...args, Math.min(num(limit, 60), 120));
  return rows.map(r => publicProduct(r));
}

/* ================================================================== */
/* PUBLIC API                                                          */
/* ================================================================== */
app.get('/api/health', (_req, res) => res.json({ ok: true, name: 'RibhLife API', time: nowISO() }));

app.get('/api/public/bootstrap', (_req, res) => {
  const settings = db.prepare('SELECT key, value FROM settings').all();
  const s = {};
  for (const r of settings) { try { s[r.key] = JSON.parse(r.value); } catch { s[r.key] = r.value; } }
  // only expose non-sensitive settings publicly
  const publicKeys = ['site_name', 'delivery_dhaka', 'delivery_outside', 'affiliate_cashback_pct',
    'min_withdrawal', 'referral_bonus', 'demo_mode', 'payment_numbers', 'contact', 'flash_sale',
    'affiliate_disclosure_en', 'affiliate_disclosure_bn', 'direct_cashback_note_en', 'direct_cashback_note_bn', 'return_period_days'];
  const pub = {};
  publicKeys.forEach(k => { if (s[k] !== undefined) pub[k] = s[k]; });
  // Only categories that are visible AND actually contain products reach the storefront.
  const categories = db.prepare(`SELECT slug,name_en,name_bn,icon,banner,featured,is_offer,sort_order
    FROM categories c
    WHERE c.visible = 1 AND EXISTS (SELECT 1 FROM products p WHERE p.category_id = c.id)
    ORDER BY c.sort_order`).all();
  res.json({ settings: pub, categories });
});

app.get('/api/home', (_req, res) => {
  const sections = db.prepare('SELECT * FROM homepage_sections WHERE enabled = 1 ORDER BY sort_order').all();
  const now = nowISO();
  const banners = db.prepare(`SELECT * FROM promotional_banners WHERE enabled = 1
      AND (starts_at IS NULL OR starts_at <= ?) AND (ends_at IS NULL OR ends_at >= ?) ORDER BY sort_order`).all(now, now);
  const vouchers = db.prepare('SELECT * FROM vouchers WHERE active = 1 ORDER BY id DESC').all();
  const out = [];
  for (const s of sections) {
    let config = {}; try { config = JSON.parse(s.config || '{}'); } catch {}
    let items = [];
    switch (s.kind) {
      case 'hero': items = banners; break;
      case 'vouchers': items = vouchers.map(v => ({ ...v, label: voucherLabel(v), expired: voucherIsExpired(v) })); break;
      case 'daily': items = listProducts({ sort: 'popular', limit: '8' }); break;
      case 'flash': items = listProducts({ featured: '1', sort: 'cashback', limit: '6' }); break;
      case 'featured': items = listProducts({ featured: '1', limit: '8' }); break;
      case 'store': items = listProducts({ type: 'direct', limit: '8' }); break;
      case 'partner': items = listProducts({ type: 'affiliate', limit: '8' }); break;
      case 'category': items = config.category ? listProducts({ category: config.category, limit: '8' }) : []; break;
      case 'recommended': items = listProducts({ sort: 'popular', limit: '8' }); break;
      default: items = [];
    }
    out.push({ key: s.section_key, kind: s.kind, title_en: s.title_en, title_bn: s.title_bn, config, items });
  }
  res.json({ sections: out });
});

app.get('/api/public/voucher', (req, res) => {
  const code = String(req.query.code || '').toUpperCase().trim();
  const v = db.prepare('SELECT * FROM vouchers WHERE code = ? AND active = 1').get(code);
  if (!v) return res.json({ valid: false, reason: 'not_found' });
  if (voucherIsExpired(v)) return res.json({ valid: false, reason: 'expired', expires_at: v.expires_at });
  const spend = num(req.query.spend, 0);
  if (num(v.min_spend, 0) > 0 && spend && spend < num(v.min_spend, 0)) {
    return res.json({ valid: false, reason: 'min_spend', min_spend: num(v.min_spend, 0) });
  }
  res.json({
    valid: true, code: v.code, label: voucherLabel(v),
    discount_pct: num(v.discount_pct, 0), discount_amount: num(v.discount_amount, 0),
    min_spend: num(v.min_spend, 0), expires_at: v.expires_at,
    // exact money off for the subtotal the caller sent; null when they sent none
    discount: spend ? voucherDiscountFor(v, spend) : null
  });
});

app.get('/api/categories', (_req, res) => {
  res.json(db.prepare(`SELECT c.*, (SELECT COUNT(*) FROM products p WHERE p.category_id = c.id AND p.status='active') product_count
    FROM categories c WHERE c.visible = 1 ORDER BY c.sort_order`).all());
});

app.get('/api/products', (req, res) => res.json(listProducts(req.query)));

app.get('/api/products/:slug', (req, res) => {
  const p = db.prepare("SELECT * FROM products WHERE slug = ? AND status = 'active'").get(req.params.slug);
  if (!p) return res.status(404).json({ error: 'Product not found' });
  res.json(publicProduct(p));
});

app.get('/api/search', (req, res) => {
  const q = String(req.query.q || '').trim();
  if (!q) return res.json({ products: [], suggestions: [] });
  const products = listProducts({ q, limit: '30' });
  const cats = db.prepare('SELECT slug,name_en,name_bn FROM categories WHERE (name_en LIKE ? OR name_bn LIKE ?) AND visible=1 LIMIT 5')
    .all(`%${q}%`, `%${q}%`);
  const suggestions = [...products.slice(0, 6).map(p => ({ type: 'product', label: p.name_en, label_bn: p.name_bn, slug: p.slug, product_type: p.product_type })),
    ...cats.map(c => ({ type: 'category', label: c.name_en, label_bn: c.name_bn, slug: c.slug }))];
  res.json({ products, suggestions });
});

app.post('/api/newsletter', (req, res) => {  const email = String(req.body?.email || '').trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return res.status(400).json({ error: 'Invalid email' });
  try { db.prepare('INSERT INTO subscribers(email) VALUES(?)').run(email); } catch { /* duplicate ok */ }
  res.json({ ok: true });
});

/* ---------------- /go/[slug] — tracked affiliate redirect ----------------
   Two kinds of destination share this route:
   - an affiliate PRODUCT slug -> its tracking_url, logged in daraz_clicks;
   - a partner STORE slug (daraz, rokomari, ...) -> the store homepage,
     logged in store_clicks.
   Both require sign-in (login gate for signed-out visitors) so the click
   can be linked to a customer account. */
const PARTNER_STORE_URLS = {
  daraz: ['Daraz', 'https://www.daraz.com.bd'],
  fabrilife: ['FabriLife', 'https://fabrilife.com/r/LINKERNX10'],
  rokomari: ['Rokomari', 'https://www.rokomari.com'],
  ajkerdeal: ['AjkerDeal', 'https://ajkerdeal.com'],
  othoba: ['Othoba', 'https://www.othoba.com'],
  foodpanda: ['Foodpanda', 'https://www.foodpanda.com.bd'],
  chaldal: ['Chaldal', 'https://chaldal.com']
};
app.get('/go/:slug', (req, res) => {
  const p = db.prepare("SELECT * FROM products WHERE slug = ? AND product_type='affiliate' AND status='active'").get(req.params.slug);
  if (p && p.tracking_url) {
    if (!req.user) {
      return res.redirect(`/login?next=${encodeURIComponent('/go/' + p.slug)}&reason=affiliate_login`);
    }
    const clickCode = makeClickCode();
    db.prepare(`INSERT INTO daraz_clicks(click_code,customer_id,product_id,product_name,product_price,destination_url)
      VALUES(?,?,?,?,?,?)`).run(clickCode, req.user.id, p.id, p.name_en, p.price, p.tracking_url);
    // Internal tracking only. No invented Sub-ID parameters are appended to the merchant URL.
    return res.redirect(p.tracking_url);
  }
  const store = PARTNER_STORE_URLS[req.params.slug];
  if (store) {
    if (!req.user) {
      return res.redirect(`/login?next=${encodeURIComponent('/go/' + req.params.slug)}&reason=affiliate_login`);
    }
    const clickCode = makeClickCode();
    db.prepare(`INSERT INTO store_clicks(click_code,customer_id,store_slug,store_name,destination_url)
      VALUES(?,?,?,?,?)`).run(clickCode, req.user.id, req.params.slug, store[0], store[1]);
    return res.redirect(store[1]);
  }
  return res.status(404).send('Product not found');
});

/* ================================================================== */
/* AUTH ROUTES                                                         */
/* ================================================================== */
function validPhone(v) { return /^01[3-9]\d{8}$/.test(String(v || '')); }

app.post('/api/auth/register', (req, res) => {
  const { full_name, email, mobile, password, confirm_password, pay_number, confirm_pay_number, pay_type, referral_code } = req.body || {};
  const errs = {};
  if (!full_name || String(full_name).trim().length < 3) errs.full_name = 'Enter your full name';
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(String(email || ''))) errs.email = 'Enter a valid email';
  if (!validPhone(mobile)) errs.mobile = 'Enter a valid BD mobile number (01XXXXXXXXX)';
  if (!password || String(password).length < 8) errs.password = 'Password must be at least 8 characters';
  if (password !== confirm_password) errs.confirm_password = 'Passwords do not match';
  if (!validPhone(pay_number)) errs.pay_number = 'Enter a valid bKash/Nagad number';
  if (pay_number !== confirm_pay_number) errs.confirm_pay_number = 'Payment numbers do not match';
  if (!['bkash', 'nagad'].includes(pay_type)) errs.pay_type = 'Select bKash or Nagad';
  if (Object.keys(errs).length) return res.status(400).json({ errors: errs });

  const dupEmail = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
  if (dupEmail) return res.status(409).json({ errors: { email: 'An account already exists with this email' } });
  const dupMobile = db.prepare('SELECT id FROM users WHERE mobile = ?').get(mobile);
  if (dupMobile) return res.status(409).json({ errors: { mobile: 'An account already exists with this mobile number' } });

  let referredBy = null;
  if (referral_code) {
    const ref = db.prepare('SELECT id FROM users WHERE referral_code = ?').get(String(referral_code).toUpperCase().trim());
    if (!ref) return res.status(400).json({ errors: { referral_code: 'Invalid referral code' } });
    referredBy = ref.id;
  }
  let code = makeReferralCode();
  while (db.prepare('SELECT 1 FROM users WHERE referral_code=?').get(code)) code = makeReferralCode();
  const vcode = String(crypto.randomInt(100000, 999999));
  const info = db.prepare(`INSERT INTO users(full_name,email,mobile,password_hash,pay_number,pay_type,referral_code,referred_by,verify_code)
    VALUES(?,?,?,?,?,?,?,?,?)`).run(String(full_name).trim(), String(email).toLowerCase(), mobile, hashPassword(password), pay_number, pay_type, code, referredBy, vcode);
  const registerToken = createSession(info.lastInsertRowid, res);
  notify(info.lastInsertRowid, 'Welcome to RibhLife', 'রিবহলাইফে স্বাগতম', 'Your account is ready. Start shopping or explore partner deals.', 'আপনার অ্যাকাউন্ট প্রস্তুত। কেনাকাটা শুরু করুন বা পার্টনার ডিল দেখুন।', '/');
  const demo = getSetting('demo_mode', false);
  res.json({
    token: registerToken,
    user: publicUser(db.prepare('SELECT * FROM users WHERE id=?').get(info.lastInsertRowid)),
    verification: { required: true, demo_mode: !!demo, code: demo ? vcode : undefined, note: demo ? 'Demo Mode: no email provider is connected, so the verification code is shown here. Connect an email provider for production.' : 'Check your inbox for the verification code.' }
  });
});

app.post('/api/auth/login', (req, res) => {
  const { email, password } = req.body || {};
  const u = db.prepare('SELECT * FROM users WHERE email = ?').get(String(email || '').toLowerCase().trim());
  if (!u || !verifyPassword(password, u.password_hash)) return res.status(401).json({ error: 'Invalid email or password' });
  const loginToken = createSession(u.id, res);
  res.json({ token: loginToken, user: publicUser(u) });
});

app.post('/api/auth/logout', (req, res) => {
  let token = parseCookies(req).lnx_session;
  const h = String(req.headers.authorization || '');
  if (!token && h.startsWith('Bearer ')) token = h.slice(7).trim();
  if (!token) token = String(req.headers['x-lnx-session'] || '').trim();
  if (token) db.prepare('DELETE FROM sessions WHERE token = ?').run(token);
  res.setHeader('Set-Cookie', 'lnx_session=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0');
  res.json({ ok: true });
});

app.get('/api/auth/me', (req, res) => res.json({ user: publicUser(req.user) }));

app.post('/api/auth/verify-email', requireUser, (req, res) => {
  const { code } = req.body || {};
  const u = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
  if (u.email_verified) return res.json({ ok: true });
  if (!u.verify_code || String(code) !== u.verify_code) return res.status(400).json({ error: 'Incorrect verification code' });
  db.prepare("UPDATE users SET email_verified = 1, verify_code = NULL WHERE id = ?").run(u.id);
  res.json({ ok: true });
});

app.post('/api/auth/resend-code', requireUser, (req, res) => {
  const vcode = String(crypto.randomInt(100000, 999999));
  db.prepare('UPDATE users SET verify_code = ? WHERE id = ?').run(vcode, req.user.id);
  const demo = getSetting('demo_mode', false);
  res.json({ ok: true, demo_mode: !!demo, code: demo ? vcode : undefined });
});

/* Google Sign-In — only available when real OAuth credentials are configured */
app.get('/api/auth/google-status', (_req, res) => {
  res.json({ configured: !!process.env.GOOGLE_CLIENT_ID });
});
app.post('/api/auth/google', (_req, res) => {
  res.status(501).json({
    error: 'Google Sign-In is not configured on this deployment. It requires a Google OAuth Client ID + Secret (free to create) set as environment variables on the server. This is an identified external integration — the UI will enable it automatically once credentials are added.'
  });
});

app.put('/api/auth/profile', requireUser, (req, res) => {
  const { full_name, email } = req.body || {};
  if (!full_name || String(full_name).trim().length < 3) return res.status(400).json({ error: 'Enter your full name' });
  if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return res.status(400).json({ error: 'Invalid email' });
  if (email && String(email).toLowerCase() !== req.user.email) {
    const dup = db.prepare('SELECT id FROM users WHERE email = ? AND id != ?').get(String(email).toLowerCase(), req.user.id);
    if (dup) return res.status(409).json({ error: 'Email already in use' });
    db.prepare('UPDATE users SET email_verified = 0 WHERE id = ?').run(req.user.id);
  }
  db.prepare('UPDATE users SET full_name = ?, email = COALESCE(?, email) WHERE id = ?').run(String(full_name).trim(), email ? String(email).toLowerCase() : null, req.user.id);
  res.json({ user: publicUser(db.prepare('SELECT * FROM users WHERE id=?').get(req.user.id)) });
});

app.put('/api/auth/pay-number', requireUser, (req, res) => {
  const { pay_number, confirm_pay_number, pay_type } = req.body || {};
  if (!validPhone(pay_number)) return res.status(400).json({ error: 'Enter a valid bKash/Nagad number' });
  if (pay_number !== confirm_pay_number) return res.status(400).json({ error: 'Payment numbers do not match' });
  if (!['bkash', 'nagad'].includes(pay_type)) return res.status(400).json({ error: 'Select bKash or Nagad' });
  if (req.user.pay_number !== pay_number) {
    db.prepare('INSERT INTO payment_number_changes(user_id,old_number,new_number) VALUES(?,?,?)').run(req.user.id, req.user.pay_number, pay_number);
  }
  db.prepare('UPDATE users SET pay_number = ?, pay_type = ? WHERE id = ?').run(pay_number, pay_type, req.user.id);
  res.json({ ok: true, user: publicUser(db.prepare('SELECT * FROM users WHERE id=?').get(req.user.id)) });
});

app.put('/api/auth/password', requireUser, (req, res) => {
  const { current, next, confirm } = req.body || {};
  const u = db.prepare('SELECT * FROM users WHERE id=?').get(req.user.id);
  if (!verifyPassword(current, u.password_hash)) return res.status(400).json({ error: 'Current password is incorrect' });
  if (!next || String(next).length < 8) return res.status(400).json({ error: 'New password must be at least 8 characters' });
  if (next !== confirm) return res.status(400).json({ error: 'Passwords do not match' });
  db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(hashPassword(next), u.id);
  res.json({ ok: true });
});

/* ================================================================== */
/* CUSTOMER — CHECKOUT & ORDERS                                        */
/* ================================================================== */
app.post('/api/checkout', requireUser, (req, res) => {
  const { items, ship, pay_method, trx_id, pay_number, customer_note, voucher_code } = req.body || {};
  if (!Array.isArray(items) || !items.length) return res.status(400).json({ error: 'Your cart is empty' });
  if (!ship || !ship.name || !ship.phone || !ship.address) return res.status(400).json({ error: 'Delivery information is required' });
  if (!validPhone(ship.phone)) return res.status(400).json({ error: 'Invalid delivery phone number' });
  if (!['dhaka', 'outside'].includes(ship.area)) return res.status(400).json({ error: 'Select delivery area' });
  if (!['bkash', 'nagad', 'cod'].includes(pay_method)) return res.status(400).json({ error: 'Select a payment method' });
  if ((pay_method === 'bkash' || pay_method === 'nagad') && !trx_id) return res.status(400).json({ error: 'Enter the advance payment transaction ID' });

  const resolved = [];
  for (const it of items) {
    const p = db.prepare("SELECT * FROM products WHERE id = ? AND product_type='direct' AND status='active'").get(num(it.productId));
    if (!p) return res.status(400).json({ error: 'A product in your cart is no longer available' });
    const qty = Math.max(1, Math.min(20, num(it.qty, 1)));
    if (p.stock < qty) return res.status(400).json({ error: `Insufficient stock for ${p.name_en}` });
    resolved.push({ p, qty, variant: it.variant ? JSON.stringify(it.variant) : null });
  }
  const subtotal = resolved.reduce((s, r) => s + r.p.price * r.qty, 0);
  let discount = 0;
  let voucherUsed = null;
  if (voucher_code) {
    const code = String(voucher_code).toUpperCase().trim();
    const v = db.prepare('SELECT * FROM vouchers WHERE code = ? AND active = 1').get(code);
    if (!v) return res.status(400).json({ error: `Voucher code "${code}" does not exist.` });
    if (voucherIsExpired(v)) {
      return res.status(400).json({ error: `Voucher "${code}" expired on ${String(v.expires_at).slice(0, 10)}.` });
    }
    if (num(v.min_spend, 0) > 0 && subtotal < num(v.min_spend, 0)) {
      return res.status(400).json({ error: `Voucher "${code}" needs a minimum order of ৳${num(v.min_spend, 0)}. Your subtotal is ৳${subtotal}.` });
    }
    discount = voucherDiscountFor(v, subtotal);
    if (discount <= 0) return res.status(400).json({ error: `Voucher "${code}" gives no discount on this order.` });
    voucherUsed = v.code;
  }
  const delivery = num(getSetting(ship.area === 'dhaka' ? 'delivery_dhaka' : 'delivery_outside', ship.area === 'dhaka' ? 80 : 130), 80);
  const total = Math.round((subtotal - discount + delivery) * 100) / 100;
  const advance = pay_method === 'cod' ? 0 : delivery;
  const status = pay_method === 'cod' ? 'confirmed' : 'payment_verification';

  const place = db.transaction(() => {
    const code = makeOrderCode();
    const o = db.prepare(`INSERT INTO orders(code,user_id,status,subtotal,delivery_charge,total,advance_amount,pay_method,trx_id,pay_number,ship_name,ship_phone,ship_address,ship_area,customer_note)
      VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(code, req.user.id, status, subtotal, delivery, total, advance, pay_method,
      trx_id ? String(trx_id).trim() : null, pay_number || req.user.pay_number, ship.name, ship.phone, ship.address, ship.area,
      customer_note ? String(customer_note).slice(0, 500) : null);
    for (const r of resolved) {
      db.prepare('INSERT INTO order_items(order_id,product_id,name_en,name_bn,price,qty,cashback_each,variant) VALUES(?,?,?,?,?,?,?,?)')
        .run(o.lastInsertRowid, r.p.id, r.p.name_en, r.p.name_bn, r.p.price, r.qty, r.p.cashback, r.variant);
      db.prepare('UPDATE products SET stock = stock - ?, sold = sold + ? WHERE id = ?').run(r.qty, r.qty, r.p.id);
    }
    if (pay_method !== 'cod') {
      db.prepare("INSERT INTO payments(order_id,method,amount,trx_id,status) VALUES(?,?,?,?, 'pending')")
        .run(o.lastInsertRowid, pay_method, advance, String(trx_id).trim());
    } else {
      db.prepare("INSERT INTO payments(order_id,method,amount,trx_id,status) VALUES(?,?,?,?, 'verified')")
        .run(o.lastInsertRowid, 'cod', 0, null);
    }
    notify(req.user.id, 'Order received', 'অর্ডার গৃহীত',
      `Order ${code} has been created${pay_method !== 'cod' ? ' and is awaiting payment verification' : ''}.`,
      `অর্ডার ${code} তৈরি হয়েছে${pay_method !== 'cod' ? ' এবং পেমেন্ট যাচাইয়ের অপেক্ষায় আছে' : ''}।`, `/dashboard/orders/${code}`);
    return { code, id: o.lastInsertRowid };
  });
  const result = place();
  res.json({ ok: true, order_code: result.code, status, voucher_used: voucherUsed });
});

const ORDER_STATUSES = ['pending_payment', 'payment_verification', 'confirmed', 'processing', 'shipped', 'delivered', 'returned', 'cancelled'];

app.get('/api/orders', requireUser, (req, res) => {
  const rows = db.prepare(`SELECT o.*, (SELECT SUM(qty) FROM order_items WHERE order_id = o.id) items_count,
    (SELECT COALESCE(SUM(qty * cashback_each), 0) FROM order_items WHERE order_id = o.id) cashback_total
    FROM orders o WHERE o.user_id = ? ORDER BY o.created_at DESC`).all(req.user.id);
  // Attach the cashback state so the customer can see exactly where their money is.
  const wtx = db.prepare("SELECT source_id, amount, status FROM wallet_transactions WHERE user_id = ? AND source_type = 'direct'").all(req.user.id);
  const byOrder = new Map(wtx.map(w => [w.source_id, w]));
  const days = num(getSetting('return_period_days', 7), 7);
  res.json(rows.map(o => ({ ...o, cashback_state: cashbackStateFor(o, byOrder.get(o.id), days) })));
});

/**
 * Maps an order + its wallet entry onto the three customer-facing stages:
 *   awaiting_delivery -> delivered (pending, inside return window) -> available
 * Returns null when the order can never earn cashback (cancelled, or no cashback set).
 */
function cashbackStateFor(order, walletTx, returnDays) {
  if (!order) return null;
  if (['cancelled', 'refunded'].includes(order.status)) {
    return { stage: 'cancelled', amount: 0, note_en: 'Cancelled orders earn no cashback.', note_bn: 'বাতিল অর্ডারে ক্যাশব্যাক হয় না।' };
  }
  /* Orders with no cashback attached at all (e.g. a book-request order
     quoted with no margin, whose cashback is 0) can never earn cashback —
     show no tracker rather than a note that implies cashback will start
     after delivery. cashback_total is only present on rows that selected
     it; when it is absent the old behaviour is kept. */
  const total = order.cashback_total === undefined ? null : num(order.cashback_total, 0);
  if (total !== null && total <= 0 && !walletTx) return null;
  const amount = walletTx ? num(walletTx.amount, 0) : 0;
  if (order.status !== 'delivered') {
    return {
      stage: 'awaiting_delivery', amount,
      eligible_at: null,
      note_en: 'Cashback starts only after this order is delivered.',
      note_bn: 'এই অর্ডার ডেলিভারি হওয়ার পরেই ক্যাশব্যাক শুরু হয়।'
    };
  }
  const eligible = order.delivered_at ? addDays(order.delivered_at, returnDays) : null;
  if (walletTx && walletTx.status === 'confirmed') {
    return { stage: 'available', amount, eligible_at: eligible, note_en: 'Confirmed — available in your wallet.', note_bn: 'নিশ্চিত — আপনার ওয়ালেটে উপলব্ধ।' };
  }
  if (walletTx && walletTx.status === 'pending') {
    return {
      stage: 'return_window', amount, eligible_at: eligible,
      note_en: `Pending until the ${returnDays}-day return window ends${eligible ? ` on ${String(eligible).slice(0, 10)}` : ''}.`,
      note_bn: `${returnDays} দিনের রিটার্ন সময় শেষ হলে নিশ্চিত হবে${eligible ? ` (${String(eligible).slice(0, 10)})` : ''}।`
    };
  }
  return {
    stage: 'awaiting_delivery', amount: 0, eligible_at: eligible,
    note_en: 'Delivery recorded — cashback will appear once the return window starts.',
    note_bn: 'ডেলিভারি রেকর্ড হয়েছে — রিটার্ন সময় শুরু হলে ক্যাশব্যাক দেখা যাবে।'
  };
}

function addDays(iso, days) {
  try {
    const d = new Date(String(iso).replace(' ', 'T') + (String(iso).includes('Z') ? '' : 'Z'));
    if (isNaN(d.getTime())) return null;
    d.setUTCDate(d.getUTCDate() + Number(days || 0));
    return d.toISOString().replace('T', ' ').slice(0, 19);
  } catch { return null; }
}
app.get('/api/orders/:code', requireUser, (req, res) => {
  const o = db.prepare('SELECT * FROM orders WHERE code = ? AND user_id = ?').get(req.params.code, req.user.id);
  if (!o) return res.status(404).json({ error: 'Order not found' });
  o.items = db.prepare('SELECT oi.*, p.slug, p.images FROM order_items oi JOIN products p ON p.id = oi.product_id WHERE oi.order_id = ?').all(o.id);
  o.items = o.items.map(i => ({ ...i, images: parseImages(i) }));
  o.payments = db.prepare('SELECT method,amount,trx_id,status,verified_at,created_at FROM payments WHERE order_id = ?').all(o.id);
  const cb = db.prepare("SELECT amount,status FROM wallet_transactions WHERE source_type='direct' AND source_id=? AND user_id=?").get(o.id, req.user.id) || null;
  o.cashback = cb;
  o.cashback_total = o.items.reduce((s, i) => s + num(i.cashback_each, 0) * num(i.qty, 0), 0);
  o.cashback_state = cashbackStateFor(o, cb, num(getSetting('return_period_days', 7), 7));
  res.json(o);
});

/* ================================================================== */
/* CUSTOMER — WALLET / REFERRAL / WITHDRAWALS                          */
/* ================================================================== */
app.get('/api/wallet', requireUser, (req, res) => {
  settle();
  const summary = walletSummary(req.user.id);
  const txns = db.prepare(`SELECT * FROM wallet_transactions WHERE user_id = ? ORDER BY created_at DESC, id DESC LIMIT 100`).all(req.user.id);
  // enrich with source info (own records only)
  const enriched = txns.map(t => {
    let source = null;
    if (t.source_type === 'direct' || t.source_type === 'referral') {
      const o = db.prepare('SELECT code FROM orders WHERE id = ?').get(t.source_id);
      if (o && t.source_type === 'direct') source = { type: 'order', code: o.code };
      if (t.source_type === 'referral') {
        const rw = db.prepare('SELECT order_id FROM referral_rewards WHERE id = ?').get(t.source_id);
        const ro = rw ? db.prepare('SELECT code FROM orders WHERE id = ?').get(rw.order_id) : null;
        source = { type: 'referral', order: ro?.code || null };
      }
    }
    if (t.source_type === 'affiliate') {
      const s = db.prepare('SELECT daraz_order_id FROM daraz_order_submissions WHERE id = ?').get(t.source_id);
      source = { type: 'daraz_order', daraz_order_id: s?.daraz_order_id || null };
    }
    if (t.source_type === 'withdrawal') {
      const w = db.prepare('SELECT method, pay_number, status FROM withdrawal_requests WHERE id = ?').get(t.source_id);
      source = w ? { type: 'withdrawal', ...w } : null;
    }
    return { ...t, source };
  });
  res.json({ summary, transactions: enriched });
});

/* ================================================================== */
/* CUSTOMER — DARAZ CLICKS, ORDER SUBMISSIONS, TRACKING                */
/* ================================================================== */
app.get('/api/daraz-clicks', requireUser, (req, res) => {
  res.json(db.prepare('SELECT * FROM daraz_clicks WHERE customer_id = ? ORDER BY clicked_at DESC LIMIT 100').all(req.user.id));
});

app.get('/api/daraz-stats', requireUser, (req, res) => {
  const uid = req.user.id;
  const clicks = db.prepare('SELECT COUNT(*) c FROM daraz_clicks WHERE customer_id = ?').get(uid).c;
  const byStatus = db.prepare('SELECT status, COUNT(*) c, SUM(COALESCE(cashback_amount,0)) cb FROM daraz_order_submissions WHERE user_id = ? GROUP BY status').all(uid);
  const get = s => byStatus.find(r => r.status === s)?.c || 0;
  const cashbackConfirmed = db.prepare(`SELECT COALESCE(SUM(amount),0) s FROM wallet_transactions WHERE user_id=? AND source_type='affiliate' AND status IN ('confirmed','paid')`).get(uid).s;
  const cashbackPending = db.prepare(`SELECT COALESCE(SUM(amount),0) s FROM wallet_transactions WHERE user_id=? AND source_type='affiliate' AND status='pending'`).get(uid).s;
  res.json({
    total_clicks: clicks,
    submitted_orders: byStatus.reduce((s, r) => s + r.c, 0),
    pending_verification: get('pending_verification') + get('submitted'),
    under_review: get('under_review'),
    confirmed_orders: get('commission_confirmed') + get('cashback_approved') + get('cashback_credited'),
    approved_cashback: db.prepare(`SELECT COALESCE(SUM(cashback_amount),0) s FROM daraz_order_submissions WHERE user_id=? AND status IN ('cashback_approved','cashback_credited')`).get(uid).s,
    credited_cashback: cashbackConfirmed,
    pending_cashback: cashbackPending,
    rejected: get('rejected') + get('cancelled') + get('unable_to_verify'),
    status_breakdown: byStatus
  });
});

app.post('/api/daraz-orders', requireUser, (req, res) => {
  const { daraz_order_id, product_id, click_code, purchase_date, screenshot, customer_note } = req.body || {};
  const orderId = String(daraz_order_id || '').trim();
  if (!orderId || orderId.length < 5 || orderId.length > 60) return res.status(400).json({ error: 'Enter a valid Daraz Order ID' });
  const dup = db.prepare('SELECT id FROM daraz_order_submissions WHERE UPPER(daraz_order_id) = ?').get(orderId.toUpperCase());
  if (dup) return res.status(409).json({ error: 'This Daraz Order ID has already been submitted. Duplicate submissions are not allowed.' });

  let click = null;
  if (click_code) {
    click = db.prepare('SELECT * FROM daraz_clicks WHERE click_code = ? AND customer_id = ?').get(String(click_code).trim(), req.user.id);
  }
  let screenshotPath = null;
  if (screenshot && typeof screenshot === 'string' && screenshot.startsWith('data:image/')) {
    const m = screenshot.match(/^data:image\/(png|jpe?g|webp);base64,(.+)$/);
    if (!m) return res.status(400).json({ error: 'Screenshot must be PNG/JPG/WebP' });
    const buf = Buffer.from(m[2], 'base64');
    if (buf.length > 2 * 1024 * 1024) return res.status(400).json({ error: 'Screenshot must be under 2 MB' });
    const name = `shot_${req.user.id}_${Date.now()}_${crypto.randomBytes(4).toString('hex')}.${m[1] === 'jpeg' ? 'jpg' : m[1]}`;
    fs.writeFileSync(path.join(UPLOAD_DIR, name), buf);
    screenshotPath = `uploads/${name}`;
  }
  let pid = num(product_id) || null;
  if (!pid && click) pid = click.product_id;
  const info = db.prepare(`INSERT INTO daraz_order_submissions(user_id,daraz_order_id,click_id,product_id,purchase_date,screenshot_path,customer_note)
    VALUES(?,?,?,?,?,?,?)`).run(req.user.id, orderId, click ? click.id : null, pid,
    purchase_date || null, screenshotPath, customer_note ? String(customer_note).slice(0, 800) : null);
  if (click) db.prepare("UPDATE daraz_clicks SET status='converted' WHERE id=?").run(click.id);
  notify(req.user.id, 'Daraz order submitted', 'ডারাজ অর্ডার জমা হয়েছে',
    `Order ${orderId} received. Status: Pending Verification. Our team will verify the commission before any cashback is approved.`,
    `অর্ডার ${orderId} পাওয়া গেছে। স্ট্যাটাস: যাচাই পেন্ডিং। ক্যাশব্যাক অনুমোদনের আগে আমাদের টিম কমিশন যাচাই করবে।`, '/dashboard/daraz-orders');
  res.json({ ok: true, id: info.lastInsertRowid, status: 'pending_verification' });
});

app.get('/api/daraz-orders', requireUser, (req, res) => {
  const rows = db.prepare(`SELECT s.*, c.click_code, c.clicked_at, p.slug, p.name_en, p.name_bn
    FROM daraz_order_submissions s
    LEFT JOIN daraz_clicks c ON c.id = s.click_id
    LEFT JOIN products p ON p.id = s.product_id
    WHERE s.user_id = ? ORDER BY s.submitted_at DESC`).all(req.user.id);
  res.json(rows);
});

app.get('/api/daraz-orders/:id/screenshot', requireUser, (req, res) => {
  const s = db.prepare('SELECT * FROM daraz_order_submissions WHERE id = ?').get(num(req.params.id));
  if (!s) return res.status(404).send('Not found');
  const isOwner = s.user_id === req.user.id;
  const isAdmin = db.prepare('SELECT role FROM users WHERE id=?').get(req.user.id)?.role === 'admin';
  if (!isOwner && !isAdmin) return res.status(403).send('Forbidden');
  if (!s.screenshot_path) return res.status(404).send('No screenshot');
  const fp = path.join(__dirname, '..', s.screenshot_path);
  if (!fs.existsSync(fp)) return res.status(404).send('File missing');
  res.sendFile(fp);
});

/* ================================================================== */
/* CUSTOMER — BOOK REQUESTS                                            */
/* A book that is not listed: the customer requests it, the admin      */
/* checks the bookstores and quotes a price, the customer               */
/* confirms, and the request becomes a normal direct order. No price,  */
/* delivery date or cashback is ever promised before the admin quotes. */
/* ================================================================== */
function bookRequestEvent(requestId, actorId, actorRole, prev, next, note) {
  db.prepare('INSERT INTO book_request_events(request_id,actor_id,actor_role,previous_status,new_status,note) VALUES(?,?,?,?,?,?)')
    .run(requestId, actorId || null, actorRole || null, prev || null, next, note || null);
}
function publicBookRequest(r) {
  return {
    id: r.id, title: r.title, author: r.author, publisher: r.publisher, edition: r.edition,
    phone: r.phone, notes: r.notes,
    ship_name: r.ship_name, ship_address: r.ship_address, ship_area: r.ship_area,
    status: r.status, quoted_price: r.quoted_price, store_name: r.store_name,
    delivery_estimate: r.delivery_estimate, admin_note: r.admin_note,
    /* cashback_amount is customer-visible; buy_cost is admin-only and is
       NEVER included here (profit privacy). */
    cashback_amount: r.cashback_amount ?? 0,
    order_id: r.order_id, order_code: r.order_code,
    created_at: r.created_at, updated_at: r.updated_at
  };
}

/* Create a normal direct order from a CONFIRMED book request.
   Mirrors /api/checkout exactly: delivery charge from settings by area,
   advance delivery charge for bkash/nagad, COD confirmed immediately.
   The book is not a catalogue product, so a hidden direct product is
   created for it. Its cashback is the amount computed at quote time:
   40% of (quoted price − buy cost), rounded to whole taka — so the order
   earns cashback through the normal path (pending on delivery, confirmed
   after the 7-day return period) exactly like any direct order. The
   product is reused if the request was ordered before (e.g. the first
   order was cancelled and its stock was restored). */
function createOrderFromBookRequest(r, actorUser, ship, pay_method, trx_id, pay_number) {
  if (r.status !== 'confirmed') throw Object.assign(new Error('Only a confirmed request can be turned into an order'), { http: 400 });
  if (!ship || !ship.name || !ship.phone || !ship.address) throw Object.assign(new Error('Delivery information is required'), { http: 400 });
  if (!validPhone(ship.phone)) throw Object.assign(new Error('Invalid delivery phone number'), { http: 400 });
  if (!['dhaka', 'outside'].includes(ship.area)) throw Object.assign(new Error('Select delivery area'), { http: 400 });
  if (!['bkash', 'nagad', 'cod'].includes(pay_method)) throw Object.assign(new Error('Select a payment method'), { http: 400 });
  if ((pay_method === 'bkash' || pay_method === 'nagad') && !trx_id) throw Object.assign(new Error('Enter the advance payment transaction ID'), { http: 400 });
  const price = num(r.quoted_price, 0);
  if (!(price > 0)) throw Object.assign(new Error('This request has no quoted price yet'), { http: 400 });

  const run = db.transaction(() => {
    // Re-check status inside the transaction so two confirms cannot double-order.
    const fresh = db.prepare('SELECT * FROM book_requests WHERE id = ?').get(r.id);
    if (!fresh || fresh.status !== 'confirmed') throw Object.assign(new Error('This request is no longer confirmed'), { http: 400 });

    let productId = fresh.product_id;
    const cb = Math.max(0, Math.round(num(fresh.cashback_amount, 0)));
    if (productId) {
      const p = db.prepare('SELECT * FROM products WHERE id = ?').get(productId);
      if (!p || p.stock < 1) throw Object.assign(new Error('The book for this request is no longer available'), { http: 400 });
      // Keep the hidden product's cashback in sync with the current quote.
      db.prepare('UPDATE products SET cashback = ? WHERE id = ?').run(cb, productId);
    } else {
      const cat = db.prepare("SELECT id FROM categories WHERE slug = 'books'").get();
      const slug = `book-request-${fresh.id}-${crypto.randomBytes(3).toString('hex')}`;
      const desc = `Book requested by a customer. Author: ${fresh.author}.${fresh.store_name ? ` Found at: ${fresh.store_name}.` : ''}`;
      const info = db.prepare(`INSERT INTO products(slug,product_type,name_en,name_bn,desc_en,desc_bn,category_id,images,price,stock,cashback,variants,status,rating,sold,featured)
        VALUES(?,?,?,?,?,?,?,'[]',?,1,?,'[]','hidden',4.5,0,0)`)
        .run(slug, 'direct', fresh.title, fresh.title, desc, desc, cat ? cat.id : null, price, cb);
      productId = info.lastInsertRowid;
    }

    const delivery = num(getSetting(ship.area === 'dhaka' ? 'delivery_dhaka' : 'delivery_outside', ship.area === 'dhaka' ? 80 : 130), 80);
    const subtotal = price;
    const total = Math.round((subtotal + delivery) * 100) / 100;
    const advance = pay_method === 'cod' ? 0 : delivery;
    const status = pay_method === 'cod' ? 'confirmed' : 'payment_verification';
    const code = makeOrderCode();
    const o = db.prepare(`INSERT INTO orders(code,user_id,status,subtotal,delivery_charge,total,advance_amount,pay_method,trx_id,pay_number,ship_name,ship_phone,ship_address,ship_area,customer_note)
      VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(code, fresh.user_id, status, subtotal, delivery, total, advance, pay_method,
      trx_id ? String(trx_id).trim() : null, pay_number || null, ship.name, ship.phone, ship.address, ship.area,
      `Book request #${fresh.id}: ${fresh.title} by ${fresh.author}`);
    db.prepare('INSERT INTO order_items(order_id,product_id,name_en,name_bn,price,qty,cashback_each,variant) VALUES(?,?,?,?,?,1,?,NULL)')
      .run(o.lastInsertRowid, productId, fresh.title, fresh.title, price, cb);
    db.prepare('UPDATE products SET stock = stock - 1, sold = sold + 1 WHERE id = ?').run(productId);
    if (pay_method !== 'cod') {
      db.prepare("INSERT INTO payments(order_id,method,amount,trx_id,status) VALUES(?,?,?,?, 'pending')")
        .run(o.lastInsertRowid, pay_method, advance, String(trx_id).trim());
    } else {
      db.prepare("INSERT INTO payments(order_id,method,amount,trx_id,status) VALUES(?,?,?,?, 'verified')")
        .run(o.lastInsertRowid, 'cod', 0, null);
    }
    db.prepare("UPDATE book_requests SET status='ordered', order_id=?, order_code=?, product_id=?, updated_at=datetime('now') WHERE id=?")
      .run(o.lastInsertRowid, code, productId, fresh.id);
    bookRequestEvent(fresh.id, actorUser.id, actorUser.role, 'confirmed', 'ordered', `Order ${code} created`);
    notify(fresh.user_id, 'Book order placed', 'বইয়ের অর্ডার হয়েছে',
      `Order ${code} for "${fresh.title}" has been created${pay_method !== 'cod' ? ' and is awaiting payment verification' : ''}.`,
      `“${fresh.title}” বইয়ের অর্ডার ${code} তৈরি হয়েছে${pay_method !== 'cod' ? ' এবং পেমেন্ট যাচাইয়ের অপেক্ষায় আছে' : ''}।`, `/dashboard/orders/${code}`);
    return { code, status };
  });
  return run();
}

app.post('/api/book-requests', requireUser, (req, res) => {
  const b = req.body || {};
  const title = String(b.title || '').trim();
  const author = String(b.author || '').trim();
  const phone = String(b.phone || '').trim();
  if (title.length < 2 || title.length > 200) return res.status(400).json({ error: 'Enter the book title' });
  if (author.length < 2 || author.length > 200) return res.status(400).json({ error: 'Enter the author name' });
  if (!validPhone(phone)) return res.status(400).json({ error: 'Enter a valid BD mobile number (01XXXXXXXXX)' });
  const publisher = String(b.publisher || '').trim().slice(0, 200) || null;
  const edition = String(b.edition || '').trim().slice(0, 100) || null;
  const notes = String(b.notes || '').trim().slice(0, 800) || null;
  const ship_name = String(b.ship_name || '').trim().slice(0, 200) || null;
  const ship_address = String(b.ship_address || '').trim().slice(0, 500) || null;
  const ship_area = ['dhaka', 'outside'].includes(b.ship_area) ? b.ship_area : null;
  const info = db.prepare(`INSERT INTO book_requests(user_id,title,author,publisher,edition,phone,notes,ship_name,ship_address,ship_area)
    VALUES(?,?,?,?,?,?,?,?,?,?)`).run(req.user.id, title, author, publisher, edition, phone, notes, ship_name, ship_address, ship_area);
  bookRequestEvent(info.lastInsertRowid, req.user.id, 'customer', null, 'pending', null);
  notify(req.user.id, 'Book request received', 'বইয়ের অনুরোধ পাওয়া গেছে',
    `Your request for "${title}" was received. We will check the bookstores and quote you a price in your dashboard.`,
    `“${title}” বইয়ের অনুরোধ পাওয়া গেছে। আমরা বইয়ের দোকানগুলো চেক করে আপনার ড্যাশবোর্ডে দাম জানাবো।`, '/dashboard/book-requests');
  res.json({ ok: true, id: info.lastInsertRowid, status: 'pending' });
});

app.get('/api/book-requests', requireUser, (req, res) => {
  res.json(db.prepare('SELECT * FROM book_requests WHERE user_id = ? ORDER BY created_at DESC, id DESC').all(req.user.id).map(r => publicBookRequest(r)));
});

app.post('/api/book-requests/:id/confirm', requireUser, (req, res) => {
  const r = db.prepare('SELECT * FROM book_requests WHERE id = ? AND user_id = ?').get(num(req.params.id), req.user.id);
  if (!r) return res.status(404).json({ error: 'Request not found' });
  if (r.status !== 'quoted') return res.status(400).json({ error: 'Only a quoted request can be confirmed' });
  db.prepare("UPDATE book_requests SET status='confirmed', updated_at=datetime('now') WHERE id=?").run(r.id);
  bookRequestEvent(r.id, req.user.id, 'customer', 'quoted', 'confirmed', null);
  res.json({ ok: true, status: 'confirmed' });
});

app.post('/api/book-requests/:id/place-order', requireUser, (req, res) => {
  const r = db.prepare('SELECT * FROM book_requests WHERE id = ? AND user_id = ?').get(num(req.params.id), req.user.id);
  if (!r) return res.status(404).json({ error: 'Request not found' });
  const { ship, pay_method, trx_id, pay_number } = req.body || {};
  try {
    const result = createOrderFromBookRequest(r, req.user, ship, pay_method, trx_id, pay_number);
    res.json({ ok: true, order_code: result.code, status: result.status });
  } catch (e) { return res.status(e.http || 500).json({ error: e.message }); }
});

/* ================================================================== */
/* CUSTOMER — REFERRALS & WITHDRAWALS                                  */
/* ================================================================== */
app.get('/api/referral', requireUser, (req, res) => {
  settle();
  const me = req.user;
  const rewards = db.prepare(`SELECT r.*, u.full_name referee_name FROM referral_rewards r JOIN users u ON u.id = r.referee_id WHERE r.referrer_id = ? ORDER BY r.created_at DESC`).all(me.id);
  const signups = db.prepare('SELECT full_name, created_at FROM users WHERE referred_by = ? ORDER BY created_at DESC').all(me.id);
  const myDelivered = db.prepare("SELECT COUNT(*) c FROM orders WHERE user_id = ? AND status='delivered'").get(me.id).c;
  res.json({
    code: me.referral_code,
    bonus: num(getSetting('referral_bonus', 30), 30),
    eligible_referrer: myDelivered > 0,
    referred_signups: signups,
    rewards: rewards.map(r => ({ ...r, referee_name: r.referee_name }))
  });
});

app.get('/api/withdrawals', requireUser, (req, res) => {
  res.json(db.prepare('SELECT * FROM withdrawal_requests WHERE user_id = ? ORDER BY created_at DESC').all(req.user.id));
});

app.post('/api/withdrawals', requireUser, (req, res) => {
  settle();
  const { amount, method, pay_number } = req.body || {};
  const min = num(getSetting('min_withdrawal', 500), 500);
  const amt = Math.round(num(amount) * 100) / 100;
  if (!validPhone(pay_number)) return res.status(400).json({ error: 'Enter a valid bKash/Nagad number' });
  if (!['bkash', 'nagad'].includes(method)) return res.status(400).json({ error: 'Select bKash or Nagad' });
  if (amt < min) return res.status(400).json({ error: `Minimum withdrawal is ৳${min}` });
  const summary = walletSummary(req.user.id);
  if (amt > summary.available) return res.status(400).json({ error: 'Insufficient confirmed cashback. Pending cashback cannot be withdrawn.' });
  const pendingExists = db.prepare("SELECT id FROM withdrawal_requests WHERE user_id = ? AND status IN ('pending','approved')").get(req.user.id);
  if (pendingExists) return res.status(409).json({ error: 'You already have a withdrawal request in progress. Please wait until it is processed.' });
  const run = db.transaction(() => {
    const w = db.prepare('INSERT INTO withdrawal_requests(user_id,amount,method,pay_number) VALUES(?,?,?,?)').run(req.user.id, amt, method, pay_number);
    db.prepare("INSERT INTO wallet_transactions(user_id,source_type,source_id,amount,status,note) VALUES(?,?,?,?, 'pending', ?)")
      .run(req.user.id, 'withdrawal', w.lastInsertRowid, amt, `Withdrawal request to ${method} ${pay_number}`);
    return w.lastInsertRowid;
  });
  const id = run();
  res.json({ ok: true, id });
});

/* ================================================================== */
/* CUSTOMER — NOTIFICATIONS                                            */
/* ================================================================== */
app.get('/api/notifications', requireUser, (req, res) => {
  res.json(db.prepare('SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 60').all(req.user.id));
});
app.post('/api/notifications/read-all', requireUser, (req, res) => {
  db.prepare('UPDATE notifications SET is_read = 1 WHERE user_id = ?').run(req.user.id);
  res.json({ ok: true });
});
app.post('/api/notifications/:id/read', requireUser, (req, res) => {
  db.prepare('UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?').run(num(req.params.id), req.user.id);
  res.json({ ok: true });
});

/* ================================================================== */
/* ADMIN API                                                           */
/* ================================================================== */
app.get('/api/admin/overview', requireAdmin, (_req, res) => {
  settle();
  const q = (sql, ...a) => db.prepare(sql).get(...a);
  // Revenue and profit must exclude the delivery charge: the courier fee is
  // collected from the customer and paid out to the courier, so it is not income.
  const directDelivered = q("SELECT COALESCE(SUM(subtotal),0) s, COUNT(*) c FROM orders WHERE status='delivered'");
  const deliveryCollected = q("SELECT COALESCE(SUM(delivery_charge),0) s FROM orders WHERE status='delivered'");
  const allOrders = q('SELECT COUNT(*) c FROM orders');
  const supplierCost = q(`SELECT COALESCE(SUM(oi.qty * p.supplier_cost),0) s FROM order_items oi
    JOIN orders o ON o.id = oi.order_id JOIN products p ON p.id = oi.product_id WHERE o.status='delivered'`);
  const affCommission = q("SELECT COALESCE(SUM(verified_commission),0) s FROM daraz_order_submissions WHERE status IN ('commission_confirmed','cashback_approved','cashback_credited')");
  const affCashback = q("SELECT COALESCE(SUM(cashback_amount),0) s FROM daraz_order_submissions WHERE status IN ('cashback_approved','cashback_credited')");
  const walletRow = st => q(`SELECT COALESCE(SUM(amount),0) s FROM wallet_transactions WHERE status = ?`, st).s;
  const subs = db.prepare('SELECT status, COUNT(*) c FROM daraz_order_submissions GROUP BY status').all();
  const recentOrders = db.prepare(`SELECT o.id,o.code,o.status,o.total,o.created_at,u.full_name FROM orders o JOIN users u ON u.id=o.user_id ORDER BY o.created_at DESC LIMIT 8`).all();
  const recentSubs = db.prepare(`SELECT s.id,s.daraz_order_id,s.status,s.submitted_at,u.full_name FROM daraz_order_submissions s JOIN users u ON u.id=s.user_id ORDER BY s.submitted_at DESC LIMIT 8`).all();
  const clicksToday = q("SELECT COUNT(*) c FROM daraz_clicks WHERE date(clicked_at) = date('now')").c;
  res.json({
    revenue: {
      direct_delivered_revenue: directDelivered.s, direct_orders_delivered: directDelivered.c,
      total_orders: allOrders.c,
      supplier_cost_delivered: supplierCost.s,
      direct_gross_profit: Math.round((directDelivered.s - supplierCost.s) * 100) / 100,
      delivery_fee_collected: deliveryCollected.s,
      affiliate_confirmed_commission: affCommission.s,
      affiliate_customer_cashback: affCashback.s,
      affiliate_linkernx_share: Math.round((affCommission.s - affCashback.s) * 100) / 100,
      cashback_pending_liability: walletRow('pending'),
      cashback_confirmed_liability: walletRow('confirmed'),
      withdrawals_paid: q("SELECT COALESCE(SUM(amount),0) s FROM withdrawal_requests WHERE status='paid'").s,
      referral_pending: q("SELECT COALESCE(SUM(amount),0) s FROM referral_rewards WHERE status='pending'").s
    },
    counts: {
      customers: q("SELECT COUNT(*) c FROM users WHERE role='customer'").c,
      products: q("SELECT COUNT(*) c FROM products WHERE status='active'").c,
      affiliate_clicks_today: clicksToday,
      pending_submissions: q("SELECT COUNT(*) c FROM daraz_order_submissions WHERE status IN ('submitted','pending_verification','under_review')").c,
      pending_withdrawals: q("SELECT COUNT(*) c FROM withdrawal_requests WHERE status='pending'").c,
      subscribers: q('SELECT COUNT(*) c FROM subscribers').c
    },
    submissions_by_status: subs,
    recent_orders: recentOrders,
    recent_submissions: recentSubs
  });
});

/* ---------- categories CRUD ---------- */
app.get('/api/admin/categories', requireAdmin, (_req, res) => {
  res.json(db.prepare(`SELECT c.*, (SELECT COUNT(*) FROM products p WHERE p.category_id=c.id) product_count FROM categories c ORDER BY c.sort_order`).all());
});
app.post('/api/admin/categories', requireAdmin, (req, res) => {
  const b = req.body || {};
  if (!b.name_en || !b.name_bn) return res.status(400).json({ error: 'English and Bangla names are required' });
  const slug = String(b.slug || b.name_en).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  try {
    const info = db.prepare('INSERT INTO categories(slug,name_en,name_bn,icon,banner,visible,featured,sort_order,is_offer) VALUES(?,?,?,?,?,?,?,?,?)')
      .run(slug, b.name_en, b.name_bn, b.icon || null, b.banner || null, b.visible === false ? 0 : 1, b.featured ? 1 : 0, num(b.sort_order, 99), b.is_offer ? 1 : 0);
    audit(req.user.id, 'category.create', 'category', info.lastInsertRowid, { name_en: b.name_en });
    res.json({ ok: true, id: info.lastInsertRowid, slug });
  } catch (e) { res.status(400).json({ error: 'Slug already exists' }); }
});
app.put('/api/admin/categories/:id', requireAdmin, (req, res) => {
  const b = req.body || {};
  const c = db.prepare('SELECT * FROM categories WHERE id=?').get(num(req.params.id));
  if (!c) return res.status(404).json({ error: 'Not found' });
  db.prepare('UPDATE categories SET name_en=?,name_bn=?,icon=?,visible=?,featured=?,sort_order=? WHERE id=?')
    .run(b.name_en ?? c.name_en, b.name_bn ?? c.name_bn, b.icon ?? c.icon, b.visible == null ? c.visible : (b.visible ? 1 : 0),
      b.featured == null ? c.featured : (b.featured ? 1 : 0), b.sort_order == null ? c.sort_order : num(b.sort_order), c.id);
  audit(req.user.id, 'category.update', 'category', c.id, b);
  res.json({ ok: true });
});
app.delete('/api/admin/categories/:id', requireAdmin, (req, res) => {
  const c = db.prepare('SELECT * FROM categories WHERE id=?').get(num(req.params.id));
  if (!c) return res.status(404).json({ error: 'Not found' });
  const used = db.prepare('SELECT COUNT(*) n FROM products WHERE category_id=?').get(c.id).n;
  if (used > 0) return res.status(409).json({ error: `Cannot delete: ${used} product(s) still belong to this category. Reassign them first.` });
  db.prepare('DELETE FROM categories WHERE id=?').run(c.id);
  audit(req.user.id, 'category.delete', 'category', c.id, { name_en: c.name_en });
  res.json({ ok: true });
});

/* ---------- products CRUD (admin view includes private fields) ---------- */
function adminProduct(p) { return { ...p, images: parseImages(p), variants: parseVariants(p) }; }
app.get('/api/admin/products', requireAdmin, (_req, res) => {
  res.json(db.prepare(`SELECT p.*, c.name_en cat_name FROM products p LEFT JOIN categories c ON c.id=p.category_id ORDER BY p.id DESC`).all().map(adminProduct));
});
app.post('/api/admin/products', requireAdmin, (req, res) => {
  const b = req.body || {};
  if (!b.name_en || !b.name_bn || !b.product_type) return res.status(400).json({ error: 'Product name (EN & BN) and type are required' });
  if (!['direct', 'affiliate'].includes(b.product_type)) return res.status(400).json({ error: 'Invalid product type' });
  const slug = String(b.slug || b.name_en).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') + '-' + crypto.randomBytes(2).toString('hex');
  const images = Array.isArray(b.images) ? b.images : (b.images ? [b.images] : []);
  const info = db.prepare(`INSERT INTO products(slug,product_type,name_en,name_bn,desc_en,desc_bn,category_id,images,supplier_id,supplier_cost,price,old_price,stock,cashback,variants,delivery_info_en,delivery_info_bn,status,merchant,original_url,tracking_url,subid_param,est_commission,cashback_eligible,featured,media_source_label)
    VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(
    slug, b.product_type, b.name_en, b.name_bn, b.desc_en || '', b.desc_bn || '', num(b.category_id) || null, JSON.stringify(images),
    num(b.supplier_id) || null, b.supplier_cost != null ? num(b.supplier_cost) : null,
    num(b.price), b.old_price != null ? num(b.old_price) : null, num(b.stock), num(b.cashback),
    JSON.stringify(Array.isArray(b.variants) ? b.variants : []),
    b.delivery_info_en || null, b.delivery_info_bn || null,
    ['active', 'hidden', 'archived'].includes(b.status) ? b.status : 'active',
    b.merchant || null, b.original_url || null, b.tracking_url || null, b.subid_param || null,
    b.est_commission != null ? num(b.est_commission) : null,
    b.cashback_eligible === 'eligible' ? 'eligible' : 'manual_verification',
    b.featured ? 1 : 0, mediaLabel(images));
  audit(req.user.id, 'product.create', 'product', info.lastInsertRowid, { name: b.name_en, type: b.product_type });
  res.json({ ok: true, id: info.lastInsertRowid, slug });
});
app.put('/api/admin/products/:id', requireAdmin, (req, res) => {
  const b = req.body || {};
  const p = db.prepare('SELECT * FROM products WHERE id=?').get(num(req.params.id));
  if (!p) return res.status(404).json({ error: 'Not found' });
  db.prepare(`UPDATE products SET name_en=?,name_bn=?,desc_en=?,desc_bn=?,category_id=?,images=?,supplier_id=?,supplier_cost=?,price=?,old_price=?,stock=?,cashback=?,variants=?,delivery_info_en=?,delivery_info_bn=?,status=?,merchant=?,original_url=?,tracking_url=?,subid_param=?,est_commission=?,cashback_eligible=?,featured=?,media_source_label=? WHERE id=?`).run(
    b.name_en ?? p.name_en, b.name_bn ?? p.name_bn, b.desc_en ?? p.desc_en, b.desc_bn ?? p.desc_bn,
    b.category_id === undefined ? p.category_id : (num(b.category_id) || null),
    JSON.stringify(Array.isArray(b.images) ? b.images : parseImages(p)),
    b.supplier_id === undefined ? p.supplier_id : (num(b.supplier_id) || null),
    b.supplier_cost === undefined ? p.supplier_cost : (b.supplier_cost === null ? null : num(b.supplier_cost)),
    b.price === undefined ? p.price : num(b.price),
    b.old_price === undefined ? p.old_price : (b.old_price === null ? null : num(b.old_price)),
    b.stock === undefined ? p.stock : num(b.stock),
    b.cashback === undefined ? p.cashback : num(b.cashback),
    JSON.stringify(Array.isArray(b.variants) ? b.variants : parseVariants(p)),
    b.delivery_info_en ?? p.delivery_info_en, b.delivery_info_bn ?? p.delivery_info_bn,
    ['active', 'hidden', 'archived'].includes(b.status) ? b.status : p.status,
    b.merchant ?? p.merchant, b.original_url ?? p.original_url, b.tracking_url ?? p.tracking_url,
    b.subid_param === undefined ? p.subid_param : (b.subid_param || null),
    b.est_commission === undefined ? p.est_commission : (b.est_commission === null ? null : num(b.est_commission)),
    b.cashback_eligible === undefined ? p.cashback_eligible : (b.cashback_eligible === 'eligible' ? 'eligible' : 'manual_verification'),
    b.featured === undefined ? p.featured : (b.featured ? 1 : 0),
    Array.isArray(b.images) ? mediaLabel(b.images) : (p.media_source_label || 'supplier'), p.id);
  audit(req.user.id, 'product.update', 'product', p.id, { name: b.name_en || p.name_en });
  res.json({ ok: true });
});
app.delete('/api/admin/products/:id', requireAdmin, (req, res) => {
  const p = db.prepare('SELECT * FROM products WHERE id=?').get(num(req.params.id));
  if (!p) return res.status(404).json({ error: 'Not found' });
  const used = db.prepare('SELECT COUNT(*) n FROM order_items WHERE product_id=?').get(p.id).n;
  if (used > 0) {
    db.prepare("UPDATE products SET status='archived' WHERE id=?").run(p.id);
    audit(req.user.id, 'product.archive', 'product', p.id, { reason: 'has orders' });
    return res.json({ ok: true, archived: true, message: 'Product has order history, so it was archived instead of deleted.' });
  }
  db.prepare('DELETE FROM products WHERE id=?').run(p.id);
  audit(req.user.id, 'product.delete', 'product', p.id, { name: p.name_en });
  res.json({ ok: true });
});

/* ---------- suppliers & merchants ---------- */
app.get('/api/admin/suppliers', requireAdmin, (_req, res) => res.json(db.prepare('SELECT * FROM suppliers ORDER BY id').all()));
app.post('/api/admin/suppliers', requireAdmin, (req, res) => {
  const b = req.body || {};
  if (!b.name) return res.status(400).json({ error: 'Name required' });
  const info = db.prepare('INSERT INTO suppliers(name,contact,note) VALUES(?,?,?)').run(b.name, b.contact || null, b.note || null);
  audit(req.user.id, 'supplier.create', 'supplier', info.lastInsertRowid, { name: b.name });
  res.json({ ok: true, id: info.lastInsertRowid });
});
app.put('/api/admin/suppliers/:id', requireAdmin, (req, res) => {
  const b = req.body || {};
  db.prepare('UPDATE suppliers SET name=COALESCE(?,name),contact=COALESCE(?,contact),note=COALESCE(?,note) WHERE id=?')
    .run(b.name, b.contact, b.note, num(req.params.id));
  audit(req.user.id, 'supplier.update', 'supplier', req.params.id, b);
  res.json({ ok: true });
});
app.get('/api/admin/merchants', requireAdmin, (_req, res) => res.json(db.prepare('SELECT * FROM affiliate_merchants ORDER BY id').all()));
app.post('/api/admin/merchants', requireAdmin, (req, res) => {
  const b = req.body || {};
  if (!b.name) return res.status(400).json({ error: 'Name required' });
  const slug = String(b.name).toLowerCase().replace(/[^a-z0-9]+/g, '-');
  try {
    const info = db.prepare('INSERT INTO affiliate_merchants(name,slug,website,notes) VALUES(?,?,?,?)').run(b.name, slug, b.website || null, b.notes || null);
    audit(req.user.id, 'merchant.create', 'merchant', info.lastInsertRowid, { name: b.name });
    res.json({ ok: true, id: info.lastInsertRowid });
  } catch { res.status(400).json({ error: 'Merchant already exists' }); }
});

/* ---------- orders admin ---------- */
app.get('/api/admin/orders', requireAdmin, (req, res) => {
  const { status, q } = req.query;
  const where = ['1=1']; const args = [];
  if (status) { where.push('o.status = ?'); args.push(status); }
  if (q) { where.push('(o.code LIKE ? OR o.ship_phone LIKE ? OR u.full_name LIKE ? OR o.trx_id LIKE ?)'); const l = `%${q}%`; args.push(l, l, l, l); }
  res.json(db.prepare(`SELECT o.*, u.full_name, u.email FROM orders o JOIN users u ON u.id=o.user_id WHERE ${where.join(' AND ')} ORDER BY o.created_at DESC LIMIT 200`).all(...args));
});
app.get('/api/admin/orders/:id', requireAdmin, (req, res) => {
  const o = db.prepare('SELECT o.*, u.full_name, u.email, u.mobile FROM orders o JOIN users u ON u.id=o.user_id WHERE o.id=?').get(num(req.params.id));
  if (!o) return res.status(404).json({ error: 'Not found' });
  o.items = db.prepare('SELECT oi.*, p.supplier_cost, p.slug FROM order_items oi JOIN products p ON p.id=oi.product_id WHERE oi.order_id=?').all(o.id);
  o.payments = db.prepare('SELECT * FROM payments WHERE order_id=?').all(o.id);
  o.wallet = db.prepare("SELECT amount,status FROM wallet_transactions WHERE source_type='direct' AND source_id=? AND user_id=?").get(o.id, o.user_id) || null;
  res.json(o);
});
app.post('/api/admin/orders/:id/status', requireAdmin, (req, res) => {
  const { status, admin_note, supplier_id, supplier_order_ref } = req.body || {};
  if (!ORDER_STATUSES.includes(status)) return res.status(400).json({ error: 'Invalid status' });
  const o = db.prepare('SELECT * FROM orders WHERE id=?').get(num(req.params.id));
  if (!o) return res.status(404).json({ error: 'Not found' });
  const run = db.transaction(() => {
    const deliveredAt = status === 'delivered' ? (o.delivered_at || nowISO()) : o.delivered_at;
    db.prepare(`UPDATE orders SET status=?, admin_note=COALESCE(?,admin_note), supplier_id=COALESCE(?,supplier_id), supplier_order_ref=COALESCE(?,supplier_order_ref),
      delivered_at=?, cashback_released_at=CASE WHEN ?='delivered' AND cashback_released_at IS NULL THEN datetime('now') ELSE cashback_released_at END,
      updated_at=datetime('now') WHERE id=?`)
      .run(status, admin_note || null, supplier_id ? num(supplier_id) : null, supplier_order_ref || null, deliveredAt, status, o.id);
    if (status === 'delivered') {
      const fresh = db.prepare('SELECT * FROM orders WHERE id=?').get(o.id);
      releaseDirectCashback(fresh);
      notify(o.user_id, 'Order delivered', 'অর্ডার ডেলিভার হয়েছে', `Order ${o.code} has been delivered. Eligible cashback is pending until the return period ends.`, `অর্ডার ${o.code} ডেলিভার হয়েছে। রিটার্ন সময় শেষ পর্যন্ত যোগ্য ক্যাশব্যাক পেন্ডিং থাকবে।`, `/dashboard/orders/${o.code}`);
    }
    if (status === 'cancelled' || status === 'returned') {
      const items = db.prepare('SELECT * FROM order_items WHERE order_id=?').all(o.id);
      for (const it of items) db.prepare('UPDATE products SET stock = stock + ? WHERE id = ?').run(it.qty, it.product_id);
      const pend = db.prepare("SELECT status FROM wallet_transactions WHERE source_type='direct' AND source_id=? AND user_id=?").get(o.id, o.user_id);
      if (pend) walletSetStatus('direct', o.id, o.user_id, pend.status === 'confirmed' ? 'reversed' : 'cancelled');
      notify(o.user_id, 'Order ' + status, status === 'cancelled' ? 'অর্ডার বাতিল' : 'অর্ডার রিটার্ন',
        `Order ${o.code} has been ${status}. Cashback for this order is not payable.`,
        status === 'cancelled' ? `অর্ডার ${o.code} বাতিল হয়েছে। এই অর্ডারের ক্যাশব্যাক প্রযোজ্য নয়।` : `অর্ডার ${o.code} রিটার্ন হয়েছে। এই অর্ডারের ক্যাশব্যাক প্রযোজ্য নয়।`, `/dashboard/orders/${o.code}`);
    }
    if (status === 'confirmed' || status === 'processing' || status === 'shipped')
      notify(o.user_id, 'Order updated', 'অর্ডার আপডেট', `Order ${o.code} status: ${status.replace('_', ' ')}.`, `অর্ডার ${o.code} স্ট্যাটাস আপডেট হয়েছে।`, `/dashboard/orders/${o.code}`);
    /* Book requests: keep the linked request in sync with its order. A
       cancelled/returned order sends the request back to 'confirmed' so the
       customer can place the order again (its stock was restored above). */
    const br = db.prepare('SELECT id, status FROM book_requests WHERE order_id = ?').get(o.id);
    if (br && br.status === 'ordered') {
      if (status === 'delivered') {
        db.prepare("UPDATE book_requests SET status='delivered', updated_at=datetime('now') WHERE id=?").run(br.id);
        bookRequestEvent(br.id, req.user.id, 'admin', 'ordered', 'delivered', `Order ${o.code} delivered`);
      } else if (status === 'cancelled' || status === 'returned') {
        db.prepare("UPDATE book_requests SET status='confirmed', updated_at=datetime('now') WHERE id=?").run(br.id);
        bookRequestEvent(br.id, req.user.id, 'admin', 'ordered', 'confirmed', `Order ${o.code} ${status} — customer can order again`);
      }
    }
  });
  run();
  audit(req.user.id, 'order.status', 'order', o.id, { from: o.status, to: status, note: admin_note || null });
  res.json({ ok: true });
});
app.post('/api/admin/orders/:id/verify-payment', requireAdmin, (req, res) => {
  const { approve } = req.body || {};
  const o = db.prepare('SELECT * FROM orders WHERE id=?').get(num(req.params.id));
  if (!o) return res.status(404).json({ error: 'Not found' });
  if (!['payment_verification', 'pending_payment'].includes(o.status)) return res.status(400).json({ error: 'Order is not awaiting payment verification' });
  const run = db.transaction(() => {
    db.prepare("UPDATE payments SET status=?, verified_by=?, verified_at=datetime('now') WHERE order_id=? AND status='pending'")
      .run(approve ? 'verified' : 'rejected', req.user.id, o.id);
    if (approve) {
      db.prepare("UPDATE orders SET status='confirmed', updated_at=datetime('now') WHERE id=?").run(o.id);
      notify(o.user_id, 'Payment verified', 'পেমেন্ট যাচাই হয়েছে', `Advance payment for order ${o.code} is verified. Your order is confirmed.`, `অর্ডার ${o.code} এর অ্যাডভান্স পেমেন্ট যাচাই হয়েছে। আপনার অর্ডার নিশ্চিত হয়েছে।`, `/dashboard/orders/${o.code}`);
    } else {
      notify(o.user_id, 'Payment rejected', 'পেমেন্ট বাতিল', `The transaction ID for order ${o.code} could not be verified. Please contact support from your dashboard.`, `অর্ডার ${o.code} এর ট্রানজেকশন আইডি যাচাই করা যায়নি। ড্যাশবোর্ড থেকে সাপোর্টে যোগাযোগ করুন।`, `/dashboard/orders/${o.code}`);
    }
  });
  run();
  audit(req.user.id, 'order.verify_payment', 'order', o.id, { approve: !!approve, trx_id: o.trx_id });
  res.json({ ok: true });
});

/* ---------- clicks ---------- */
app.get('/api/admin/clicks', requireAdmin, (req, res) => {
  const { q } = req.query;
  const where = ['1=1']; const args = [];
  if (q) { where.push('(c.click_code LIKE ? OR c.product_name LIKE ? OR u.full_name LIKE ?)'); const l = `%${q}%`; args.push(l, l, l); }
  res.json(db.prepare(`SELECT c.*, u.full_name, u.email FROM daraz_clicks c JOIN users u ON u.id=c.customer_id WHERE ${where.join(' AND ')} ORDER BY c.clicked_at DESC LIMIT 300`).all(...args));
});

/* ---------- daraz submissions & verification ---------- */
const SUB_STATUSES = ['submitted', 'pending_verification', 'under_review', 'commission_confirmed', 'cashback_approved', 'cashback_credited', 'rejected', 'cancelled', 'commission_reversed', 'unable_to_verify'];
app.get('/api/admin/daraz-orders', requireAdmin, (req, res) => {
  const { status, q } = req.query;
  const where = ['1=1']; const args = [];
  if (status) { where.push('s.status = ?'); args.push(status); }
  if (q) { where.push('(s.daraz_order_id LIKE ? OR u.full_name LIKE ? OR u.email LIKE ? OR u.id = ?)'); const l = `%${q}%`; args.push(l, l, l, num(q, -1)); }
  res.json(db.prepare(`SELECT s.*, u.full_name, u.email, c.click_code, p.name_en product_name
    FROM daraz_order_submissions s JOIN users u ON u.id=s.user_id
    LEFT JOIN daraz_clicks c ON c.id=s.click_id LEFT JOIN products p ON p.id=s.product_id
    WHERE ${where.join(' AND ')} ORDER BY s.submitted_at DESC LIMIT 300`).all(...args));
});
app.get('/api/admin/daraz-orders/:id', requireAdmin, (req, res) => {
  const s = db.prepare(`SELECT s.*, u.full_name, u.email, u.mobile, c.click_code, c.product_price click_price, c.destination_url, p.name_en product_name
    FROM daraz_order_submissions s JOIN users u ON u.id=s.user_id
    LEFT JOIN daraz_clicks c ON c.id=s.click_id LEFT JOIN products p ON p.id=s.product_id WHERE s.id=?`).get(num(req.params.id));
  if (!s) return res.status(404).json({ error: 'Not found' });
  s.logs = db.prepare(`SELECT l.*, a.full_name admin_name FROM daraz_verification_logs l JOIN users a ON a.id=l.admin_id WHERE l.submission_id=? ORDER BY l.created_at DESC`).all(s.id);
  s.report_rows = db.prepare('SELECT * FROM daraz_conversion_reports WHERE matched_submission_id=? OR daraz_order_id=? ORDER BY id DESC').all(s.id, s.daraz_order_id);
  res.json(s);
});
app.post('/api/admin/daraz-orders/:id/action', requireAdmin, (req, res) => {
  const { action, commission, note } = req.body || {};
  const s = db.prepare('SELECT * FROM daraz_order_submissions WHERE id=?').get(num(req.params.id));
  if (!s) return res.status(404).json({ error: 'Not found' });
  const pct = num(getSetting('affiliate_cashback_pct', 40), 40);
  const map = { under_review: 'under_review', rejected: 'rejected', cancelled: 'cancelled', unable_to_verify: 'unable_to_verify', commission_reversed: 'commission_reversed' };
  const run = db.transaction(() => {
    let newStatus = map[action];
    let verifiedCommission = s.verified_commission;
    let cashbackAmount = s.cashback_amount;

    if (action === 'commission_confirmed') {
      const c = Math.round(num(commission) * 100) / 100;
      if (!(c > 0)) throw Object.assign(new Error('Enter the verified eligible commission amount'), { http: 400 });
      verifiedCommission = c;
      cashbackAmount = Math.round(c * pct) / 100;
      newStatus = 'commission_confirmed';
    } else if (action === 'cashback_approved') {
      if (!s.verified_commission || s.verified_commission <= 0) throw Object.assign(new Error('Confirm the eligible commission before approving cashback'), { http: 400 });
      newStatus = 'cashback_approved';
      walletCredit(s.user_id, 'affiliate', s.id, s.cashback_amount, 'pending', `Daraz cashback for order ${s.daraz_order_id} (approved, awaiting credit)`);
    } else if (action === 'cashback_credited') {
      if (s.status !== 'cashback_approved') throw Object.assign(new Error('Approve cashback before marking it credited'), { http: 400 });
      newStatus = 'cashback_credited';
      walletSetStatus('affiliate', s.id, s.user_id, 'confirmed');
    } else if (!newStatus) {
      throw Object.assign(new Error('Unknown action'), { http: 400 });
    }

    db.prepare('UPDATE daraz_order_submissions SET status=?, verified_commission=?, cashback_amount=?, admin_note=COALESCE(?,admin_note), verified_by=?, verified_at=datetime(\'now\') WHERE id=?')
      .run(newStatus, verifiedCommission, cashbackAmount, note || null, req.user.id, s.id);
    db.prepare('INSERT INTO daraz_verification_logs(submission_id,admin_id,previous_status,new_status,verification_note) VALUES(?,?,?,?,?)')
      .run(s.id, req.user.id, s.status, newStatus, note || null);

    if (['rejected', 'cancelled', 'unable_to_verify', 'commission_reversed'].includes(newStatus)) {
      const existing = db.prepare("SELECT status FROM wallet_transactions WHERE source_type='affiliate' AND source_id=? AND user_id=?").get(s.id, s.user_id);
      if (existing) walletSetStatus('affiliate', s.id, s.user_id, existing.status === 'confirmed' ? 'reversed' : 'rejected');
    }
    const messages = {
      under_review: ['Under review', 'পর্যালোচনাধীন'], commission_confirmed: ['Commission confirmed', 'কমিশন নিশ্চিত'],
      cashback_approved: ['Cashback approved', 'ক্যাশব্যাক অনুমোদিত'], cashback_credited: ['Cashback credited', 'ক্যাশব্যাক ক্রেডিট হয়েছে'],
      rejected: ['Submission rejected', 'সাবমিশন বাতিল'], cancelled: ['Submission cancelled', 'সাবমিশন বাতিল'],
      unable_to_verify: ['Unable to verify', 'যাচাই করা সম্ভব হয়নি'], commission_reversed: ['Commission reversed', 'কমিশন রিভার্স হয়েছে']
    };
    const [en, bn] = messages[newStatus] || ['Status updated', 'স্ট্যাটাস আপডেট'];
    notify(s.user_id, en, bn, `Daraz Order ${s.daraz_order_id}: ${en}. ${note ? 'Note: ' + note : ''}`, `ডারাজ অর্ডার ${s.daraz_order_id}: ${bn}।`, '/dashboard/daraz-orders');
  });
  try { run(); } catch (e) { return res.status(e.http || 500).json({ error: e.message }); }
  audit(req.user.id, 'daraz.submission.' + action, 'daraz_submission', s.id, { from: s.status, commission: commission ?? null, note: note || null });
  const fresh = db.prepare('SELECT * FROM daraz_order_submissions WHERE id=?').get(s.id);
  res.json({ ok: true, status: fresh.status, cashback_amount: fresh.cashback_amount });
});

/* ---------- daraz report import ---------- */
const REPORT_FIELDS = ['daraz_order_id', 'product_id', 'product_name', 'sub_id', 'order_date', 'order_status', 'sales_amount', 'commission'];
function classifyRow(row) {
  const rid = String(row.daraz_order_id || '').trim();
  if (!rid) return { match_status: 'unable_to_verify', reason: 'No Order ID in report row — cannot match a customer automatically.' };
  const sub = db.prepare('SELECT s.* FROM daraz_order_submissions s WHERE UPPER(s.daraz_order_id) = ?').get(rid.toUpperCase());
  if (sub) return { match_status: 'matched', submission: sub };
  let subIdNote = null;
  if (row.sub_id) {
    const click = db.prepare('SELECT * FROM daraz_clicks WHERE click_code = ?').get(String(row.sub_id).trim());
    if (click) subIdNote = 'Sub-ID matches internal Click ID, but no customer Order ID submission matches yet.';
  }
  return { match_status: 'unmatched', reason: subIdNote || 'No matching customer submission found for this Order ID.' };
}
app.post('/api/admin/daraz-reports/preview', requireAdmin, (req, res) => {
  const rows = Array.isArray(req.body?.rows) ? req.body.rows.slice(0, 5000) : [];
  if (!rows.length) return res.status(400).json({ error: 'No rows to preview' });
  const out = rows.map(r => {
    const c = classifyRow(r);
    const dup = r.daraz_order_id && db.prepare('SELECT id FROM daraz_conversion_reports WHERE UPPER(daraz_order_id)=?').get(String(r.daraz_order_id).toUpperCase());
    return {
      row: r, match_status: c.match_status, reason: c.reason || null, duplicate: !!dup,
      submission_id: c.submission?.id || null, submission_status: c.submission?.status || null,
      current_verified_commission: c.submission?.verified_commission ?? null
    };
  });
  res.json({
    total: out.length,
    matched: out.filter(r => r.match_status === 'matched').length,
    unmatched: out.filter(r => r.match_status === 'unmatched').length,
    unable_to_verify: out.filter(r => r.match_status === 'unable_to_verify').length,
    duplicates: out.filter(r => r.duplicate).length,
    rows: out
  });
});
app.post('/api/admin/daraz-reports/commit', requireAdmin, (req, res) => {
  const { filename, report_from, report_to, rows } = req.body || {};
  if (!Array.isArray(rows) || !rows.length) return res.status(400).json({ error: 'No rows to import' });
  const run = db.transaction(() => {
    const imp = db.prepare('INSERT INTO daraz_report_imports(filename,report_from,report_to,rows_total,imported_by) VALUES(?,?,?,?,?)')
      .run(filename || 'manual-entry', report_from || null, report_to || null, rows.length, req.user.id);
    let matched = 0, unmatched = 0;
    for (const r of rows.slice(0, 5000)) {
      const c = classifyRow(r);
      const dup = r.daraz_order_id && db.prepare('SELECT id FROM daraz_conversion_reports WHERE UPPER(daraz_order_id)=?').get(String(r.daraz_order_id).toUpperCase());
      if (dup) continue;
      db.prepare(`INSERT INTO daraz_conversion_reports(import_id,daraz_order_id,product_id,product_name,sub_id,order_status,sales_amount,commission,match_status,matched_submission_id,raw)
        VALUES(?,?,?,?,?,?,?,?,?,?,?)`).run(imp.lastInsertRowid, r.daraz_order_id || null, r.product_id || null, r.product_name || null,
        r.sub_id || null, r.order_status || null, r.sales_amount != null ? num(r.sales_amount) : null, r.commission != null ? num(r.commission) : null,
        c.match_status, c.submission?.id || null, JSON.stringify(r));
      if (c.match_status === 'matched') matched++; else unmatched++;
    }
    db.prepare('UPDATE daraz_report_imports SET matched=?, unmatched=? WHERE id=?').run(matched, unmatched, imp.lastInsertRowid);
    return { id: imp.lastInsertRowid, matched, unmatched };
  });
  const result = run();
  audit(req.user.id, 'daraz.report.import', 'daraz_report', result.id, { filename, rows: rows.length, ...result });
  res.json({ ok: true, ...result });
});
app.get('/api/admin/daraz-reports', requireAdmin, (_req, res) => {
  const imports = db.prepare(`SELECT i.*, u.full_name admin_name FROM daraz_report_imports i JOIN users u ON u.id=i.imported_by ORDER BY i.imported_at DESC LIMIT 50`).all();
  const records = db.prepare(`SELECT r.*, s.status submission_status FROM daraz_conversion_reports r
    LEFT JOIN daraz_order_submissions s ON s.id=r.matched_submission_id ORDER BY r.id DESC LIMIT 300`).all();
  res.json({ imports, records });
});

/* ---------- book requests ---------- */
app.get('/api/admin/book-requests', requireAdmin, (req, res) => {
  const { status, q } = req.query;
  const where = ['1=1']; const args = [];
  if (status) { where.push('r.status = ?'); args.push(status); }
  if (q) { where.push('(r.title LIKE ? OR r.author LIKE ? OR r.phone LIKE ? OR u.full_name LIKE ? OR u.email LIKE ?)'); const l = `%${q}%`; args.push(l, l, l, l, l); }
  res.json(db.prepare(`SELECT r.*, u.full_name, u.email FROM book_requests r JOIN users u ON u.id=r.user_id WHERE ${where.join(' AND ')} ORDER BY r.created_at DESC, r.id DESC LIMIT 300`).all(...args));
});
app.get('/api/admin/book-requests/:id', requireAdmin, (req, res) => {
  const r = db.prepare(`SELECT r.*, u.full_name, u.email, u.mobile FROM book_requests r JOIN users u ON u.id=r.user_id WHERE r.id=?`).get(num(req.params.id));
  if (!r) return res.status(404).json({ error: 'Not found' });
  r.events = db.prepare(`SELECT e.*, a.full_name actor_name FROM book_request_events e LEFT JOIN users a ON a.id=e.actor_id WHERE e.request_id=? ORDER BY e.created_at DESC, e.id DESC`).all(r.id);
  if (r.order_id) r.order = db.prepare('SELECT code, status, total FROM orders WHERE id=?').get(r.order_id) || null;
  res.json(r);
});
app.post('/api/admin/book-requests/:id/quote', requireAdmin, (req, res) => {
  const { quoted_price, buy_cost, store_name, delivery_estimate, admin_note } = req.body || {};
  const r = db.prepare('SELECT * FROM book_requests WHERE id=?').get(num(req.params.id));
  if (!r) return res.status(404).json({ error: 'Not found' });
  if (!['pending', 'quoted'].includes(r.status)) return res.status(400).json({ error: 'Only a pending request can be quoted' });
  const price = Math.round(num(quoted_price) * 100) / 100;
  if (!(price > 0) || price > 1000000) return res.status(400).json({ error: 'Enter a valid quoted price' });
  /* Buy cost is required: cashback is 40% of the margin, so a quote without
     a known cost cannot promise a real cashback amount. */
  if (buy_cost === undefined || buy_cost === null || buy_cost === '')
    return res.status(400).json({ error: 'Enter the buy cost (what the book costs us)' });
  const costRaw = Number(buy_cost);
  if (!Number.isFinite(costRaw) || costRaw < 0 || costRaw > 1000000)
    return res.status(400).json({ error: 'Enter a valid buy cost' });
  const cost = Math.round(costRaw * 100) / 100;
  /* Cashback = 40% of (quoted price − buy cost), rounded to whole taka.
     A quote at or below cost leaves no margin: cashback is ৳0 and the
     admin is told so explicitly (margin_warning) — never silent. */
  const cashback = Math.max(0, Math.round(0.4 * (price - cost)));
  const marginWarning = cost >= price;
  const store = String(store_name || '').trim();
  if (!store || store.length > 120) return res.status(400).json({ error: 'Enter the store where the book was found' });
  const est = String(delivery_estimate || '').trim().slice(0, 200) || null;
  db.prepare(`UPDATE book_requests SET status='quoted', quoted_price=?, buy_cost=?, cashback_amount=?, store_name=?, delivery_estimate=?, admin_note=COALESCE(?,admin_note), updated_at=datetime('now') WHERE id=?`)
    .run(price, cost, cashback, store, est, admin_note ? String(admin_note).slice(0, 800) : null, r.id);
  bookRequestEvent(r.id, req.user.id, 'admin', r.status, 'quoted', admin_note ? String(admin_note).slice(0, 800) : `Quoted ৳${price} at ${store}, cashback ৳${cashback}`);
  audit(req.user.id, 'book_request.quote', 'book_request', r.id, { price, buy_cost: cost, cashback, store });
  notify(r.user_id, 'Price quoted for your book', 'আপনার বইয়ের দাম জানানো হয়েছে',
    cashback > 0
      ? `“${r.title}” is available at ${store} for ৳${price}. You will earn ৳${cashback} cashback after delivery and the return period. Confirm in your dashboard if you want to order it.`
      : `“${r.title}” is available at ${store} for ৳${price}. Confirm in your dashboard if you want to order it.`,
    cashback > 0
      ? `“${r.title}” বইটি ${store} এ ৳${price} এ পাওয়া গেছে। ডেলিভারি ও রিটার্ন সময় শেষে ৳${cashback} ক্যাশব্যাক পাবেন। অর্ডার করতে চাইলে ড্যাশবোর্ডে নিশ্চিত করুন।`
      : `“${r.title}” বইটি ${store} এ ৳${price} এ পাওয়া গেছে। অর্ডার করতে চাইলে ড্যাশবোর্ডে নিশ্চিত করুন।`, '/dashboard/book-requests');
  res.json({ ok: true, status: 'quoted', quoted_price: price, cashback_amount: cashback, margin_warning: marginWarning });
});
app.post('/api/admin/book-requests/:id/not-available', requireAdmin, (req, res) => {
  const { admin_note } = req.body || {};
  const r = db.prepare('SELECT * FROM book_requests WHERE id=?').get(num(req.params.id));
  if (!r) return res.status(404).json({ error: 'Not found' });
  if (!['pending', 'quoted'].includes(r.status)) return res.status(400).json({ error: 'Only a pending request can be marked not available' });
  db.prepare(`UPDATE book_requests SET status='not_available', admin_note=COALESCE(?,admin_note), updated_at=datetime('now') WHERE id=?`)
    .run(admin_note ? String(admin_note).slice(0, 800) : null, r.id);
  bookRequestEvent(r.id, req.user.id, 'admin', r.status, 'not_available', admin_note ? String(admin_note).slice(0, 800) : null);
  audit(req.user.id, 'book_request.not_available', 'book_request', r.id, null);
  notify(r.user_id, 'Book not available', 'বইটি পাওয়া যায়নি',
    `We could not find “${r.title}” at any of our bookstores.`,
    `“${r.title}” বইটি আমাদের কোনো বইয়ের দোকানে খুঁজে পাওয়া যায়নি।`, '/dashboard/book-requests');
  res.json({ ok: true, status: 'not_available' });
});
app.post('/api/admin/book-requests/:id/create-order', requireAdmin, (req, res) => {
  const r = db.prepare('SELECT * FROM book_requests WHERE id=?').get(num(req.params.id));
  if (!r) return res.status(404).json({ error: 'Not found' });
  const { ship, pay_method, trx_id, pay_number } = req.body || {};
  try {
    const result = createOrderFromBookRequest(r, req.user, ship, pay_method, trx_id, pay_number);
    audit(req.user.id, 'book_request.create_order', 'book_request', r.id, { order_code: result.code });
    res.json({ ok: true, order_code: result.code, status: result.status });
  } catch (e) { return res.status(e.http || 500).json({ error: e.message }); }
});

/* ---------- cashback management ---------- */
app.get('/api/admin/cashback', requireAdmin, (_req, res) => {
  settle();
  const txns = db.prepare(`SELECT w.*, u.full_name, u.email FROM wallet_transactions w JOIN users u ON u.id=w.user_id
    WHERE w.source_type != 'withdrawal' ORDER BY w.created_at DESC LIMIT 300`).all();
  res.json(txns);
});
app.get('/api/admin/cashback/config', requireAdmin, (_req, res) => res.json({
  affiliate_cashback_pct: num(getSetting('affiliate_cashback_pct', 40), 40),
  referral_bonus: num(getSetting('referral_bonus', 30), 30),
  min_withdrawal: num(getSetting('min_withdrawal', 500), 500),
  return_period_days: num(getSetting('return_period_days', 7), 7)
}));

/* ---------- referral management ---------- */
app.get('/api/admin/referrals', requireAdmin, (_req, res) => {
  settle();
  const rewards = db.prepare(`SELECT r.*, a.full_name referrer_name, b.full_name referee_name, o.code order_code
    FROM referral_rewards r JOIN users a ON a.id=r.referrer_id JOIN users b ON b.id=r.referee_id LEFT JOIN orders o ON o.id=r.order_id ORDER BY r.created_at DESC`).all();
  const pairs = db.prepare(`SELECT a.id referrer_id, a.full_name referrer, COUNT(b.id) signups FROM users a JOIN users b ON b.referred_by=a.id GROUP BY a.id ORDER BY signups DESC`).all();
  res.json({ rewards, pairs, total_pending: rewards.filter(r => r.status === 'pending').reduce((s, r) => s + r.amount, 0) });
});

/* ---------- customers & wallet admin ---------- */
app.get('/api/admin/customers', requireAdmin, (_req, res) => {
  const users = db.prepare("SELECT id,full_name,email,mobile,pay_number,pay_type,referral_code,referred_by,email_verified,created_at FROM users WHERE role='customer' ORDER BY id DESC").all();
  const out = users.map(u => ({ ...u, wallet: walletSummary(u.id) }));
  res.json(out);
});
app.get('/api/admin/withdrawals', requireAdmin, (_req, res) => {
  res.json(db.prepare(`SELECT w.*, u.full_name, u.email FROM withdrawal_requests w JOIN users u ON u.id=w.user_id ORDER BY w.created_at DESC`).all());
});
app.post('/api/admin/withdrawals/:id/action', requireAdmin, (req, res) => {
  const { action, note } = req.body || {};
  const w = db.prepare('SELECT * FROM withdrawal_requests WHERE id=?').get(num(req.params.id));
  if (!w) return res.status(404).json({ error: 'Not found' });
  const run = db.transaction(() => {
    if (action === 'approve') {
      if (w.status !== 'pending') throw Object.assign(new Error('Only pending requests can be approved'), { http: 400 });
      db.prepare("UPDATE withdrawal_requests SET status='approved', admin_note=COALESCE(?,admin_note) WHERE id=?").run(note || null, w.id);
      db.prepare("UPDATE wallet_transactions SET status='approved' WHERE source_type='withdrawal' AND source_id=?").run(w.id);
    } else if (action === 'pay') {
      if (!['pending', 'approved'].includes(w.status)) throw Object.assign(new Error('Request must be pending or approved'), { http: 400 });
      db.prepare("UPDATE withdrawal_requests SET status='paid', admin_note=COALESCE(?,admin_note), processed_at=datetime('now') WHERE id=?").run(note || null, w.id);
      db.prepare("UPDATE wallet_transactions SET status='paid', paid_at=datetime('now') WHERE source_type='withdrawal' AND source_id=?").run(w.id);
      notify(w.user_id, 'Withdrawal paid', 'উইথড্র পেমেন্ট সম্পন্ন', `Your withdrawal of ৳${w.amount} to ${w.method} ${w.pay_number} has been paid.`, `৳${w.amount} উইথড্র ${w.method} ${w.pay_number} এ পরিশোধ হয়েছে।`, '/dashboard/withdrawals');
    } else if (action === 'reject') {
      if (w.status === 'paid') throw Object.assign(new Error('Paid withdrawals cannot be rejected'), { http: 400 });
      db.prepare("UPDATE withdrawal_requests SET status='rejected', admin_note=COALESCE(?,admin_note), processed_at=datetime('now') WHERE id=?").run(note || null, w.id);
      db.prepare("UPDATE wallet_transactions SET status='rejected' WHERE source_type='withdrawal' AND source_id=?").run(w.id);
      notify(w.user_id, 'Withdrawal rejected', 'উইথড্র বাতিল', `Your withdrawal request of ৳${w.amount} was rejected.${note ? ' Reason: ' + note : ''}`, `আপনার ৳${w.amount} উইথড্র অনুরোধ বাতিল হয়েছে।`, '/dashboard/withdrawals');
    } else throw Object.assign(new Error('Unknown action'), { http: 400 });
  });
  try { run(); } catch (e) { return res.status(e.http || 500).json({ error: e.message }); }
  audit(req.user.id, 'withdrawal.' + action, 'withdrawal', w.id, { amount: w.amount, user: w.user_id, note: note || null });
  res.json({ ok: true });
});

/* ---------- homepage sections / banners / vouchers ---------- */
app.get('/api/admin/sections', requireAdmin, (_req, res) => res.json(db.prepare('SELECT * FROM homepage_sections ORDER BY sort_order').all()));
app.post('/api/admin/sections', requireAdmin, (req, res) => {
  const b = req.body || {};
  if (!b.title_en || !b.title_bn || !b.kind) return res.status(400).json({ error: 'Title (EN/BN) and kind are required' });
  const key = 'custom_' + crypto.randomBytes(3).toString('hex');
  const info = db.prepare('INSERT INTO homepage_sections(section_key,title_en,title_bn,kind,config,sort_order,enabled) VALUES(?,?,?,?,?,?,?)')
    .run(key, b.title_en, b.title_bn, b.kind, JSON.stringify(b.config || {}), num(b.sort_order, 99), b.enabled ? 1 : 0);
  audit(req.user.id, 'section.create', 'homepage_section', info.lastInsertRowid, { kind: b.kind });
  res.json({ ok: true, id: info.lastInsertRowid, key });
});
app.put('/api/admin/sections/:id', requireAdmin, (req, res) => {
  const b = req.body || {};
  const s = db.prepare('SELECT * FROM homepage_sections WHERE id=?').get(num(req.params.id));
  if (!s) return res.status(404).json({ error: 'Not found' });
  db.prepare('UPDATE homepage_sections SET title_en=?, title_bn=?, enabled=?, sort_order=?, config=? WHERE id=?')
    .run(b.title_en ?? s.title_en, b.title_bn ?? s.title_bn, b.enabled == null ? s.enabled : (b.enabled ? 1 : 0),
      b.sort_order == null ? s.sort_order : num(b.sort_order), b.config === undefined ? s.config : JSON.stringify(b.config), s.id);
  audit(req.user.id, 'section.update', 'homepage_section', s.id, b);
  res.json({ ok: true });
});
app.delete('/api/admin/sections/:id', requireAdmin, (req, res) => {
  db.prepare('DELETE FROM homepage_sections WHERE id=?').run(num(req.params.id));
  audit(req.user.id, 'section.delete', 'homepage_section', req.params.id, null);
  res.json({ ok: true });
});
app.get('/api/admin/banners', requireAdmin, (_req, res) => res.json(db.prepare('SELECT * FROM promotional_banners ORDER BY sort_order').all()));
app.post('/api/admin/banners', requireAdmin, (req, res) => {
  const b = req.body || {};
  if (!b.title_en || !b.title_bn) return res.status(400).json({ error: 'Title (EN/BN) required' });
  const info = db.prepare('INSERT INTO promotional_banners(title_en,title_bn,subtitle_en,subtitle_bn,image,link,cta_en,cta_bn,sort_order,enabled,starts_at,ends_at,layout) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)')
    .run(b.title_en, b.title_bn, b.subtitle_en || null, b.subtitle_bn || null, b.image || null, b.link || null, b.cta_en || null, b.cta_bn || null, num(b.sort_order), b.enabled === false ? 0 : 1, b.starts_at || null, b.ends_at || null, b.layout || null);
  audit(req.user.id, 'banner.create', 'banner', info.lastInsertRowid, { title: b.title_en });
  res.json({ ok: true, id: info.lastInsertRowid });
});
app.put('/api/admin/banners/:id', requireAdmin, (req, res) => {
  const b = req.body || {}; const id = num(req.params.id);
  const cur = db.prepare('SELECT * FROM promotional_banners WHERE id=?').get(id);
  if (!cur) return res.status(404).json({ error: 'Not found' });
  db.prepare('UPDATE promotional_banners SET title_en=?,title_bn=?,subtitle_en=?,subtitle_bn=?,image=?,link=?,cta_en=?,cta_bn=?,sort_order=?,enabled=?,starts_at=?,ends_at=?,layout=? WHERE id=?')
    .run(b.title_en ?? cur.title_en, b.title_bn ?? cur.title_bn, b.subtitle_en ?? cur.subtitle_en, b.subtitle_bn ?? cur.subtitle_bn,
      b.image ?? cur.image, b.link ?? cur.link, b.cta_en ?? cur.cta_en, b.cta_bn ?? cur.cta_bn,
      b.sort_order == null ? cur.sort_order : num(b.sort_order), b.enabled == null ? cur.enabled : (b.enabled ? 1 : 0),
      b.starts_at === undefined ? cur.starts_at : (b.starts_at || null), b.ends_at === undefined ? cur.ends_at : (b.ends_at || null),
      b.layout === undefined ? cur.layout : (b.layout || null), id);
  audit(req.user.id, 'banner.update', 'banner', id, b);
  res.json({ ok: true });
});
app.delete('/api/admin/banners/:id', requireAdmin, (req, res) => {
  db.prepare('DELETE FROM promotional_banners WHERE id=?').run(num(req.params.id));
  audit(req.user.id, 'banner.delete', 'banner', req.params.id, null);
  res.json({ ok: true });
});
app.get('/api/admin/vouchers', requireAdmin, (_req, res) => res.json(db.prepare('SELECT * FROM vouchers ORDER BY id DESC').all()));
app.post('/api/admin/vouchers', requireAdmin, (req, res) => {
  const b = req.body || {};
  if (!b.code || !b.title_en || !b.title_bn) return res.status(400).json({ error: 'Code and titles required' });
  try {
    const info = db.prepare(`INSERT INTO vouchers(code,title_en,title_bn,desc_en,desc_bn,discount_pct,discount_amount,max_discount,min_spend,active,expires_at)
        VALUES(?,?,?,?,?,?,?,?,?,?,?)`)
      .run(String(b.code).toUpperCase().trim(), b.title_en, b.title_bn, b.desc_en || null, b.desc_bn || null,
        num(b.discount_pct), num(b.discount_amount), b.max_discount == null || b.max_discount === '' ? null : num(b.max_discount),
        num(b.min_spend), b.active === false ? 0 : 1, b.expires_at || null);
    audit(req.user.id, 'voucher.create', 'voucher', info.lastInsertRowid, { code: b.code });
    res.json({ ok: true, id: info.lastInsertRowid });
  } catch { res.status(400).json({ error: 'Voucher code already exists' }); }
});
app.put('/api/admin/vouchers/:id', requireAdmin, (req, res) => {
  const b = req.body || {}; const id = num(req.params.id);
  const cur = db.prepare('SELECT * FROM vouchers WHERE id=?').get(id);
  if (!cur) return res.status(404).json({ error: 'Not found' });
  db.prepare(`UPDATE vouchers SET title_en=?,title_bn=?,desc_en=?,desc_bn=?,discount_pct=?,discount_amount=?,max_discount=?,min_spend=?,active=?,expires_at=? WHERE id=?`)
    .run(b.title_en ?? cur.title_en, b.title_bn ?? cur.title_bn, b.desc_en ?? cur.desc_en, b.desc_bn ?? cur.desc_bn,
      b.discount_pct == null ? cur.discount_pct : num(b.discount_pct),
      b.discount_amount == null ? cur.discount_amount : num(b.discount_amount),
      b.max_discount === undefined ? cur.max_discount : (b.max_discount === null || b.max_discount === '' ? null : num(b.max_discount)),
      b.min_spend == null ? cur.min_spend : num(b.min_spend),
      b.active == null ? cur.active : (b.active ? 1 : 0), b.expires_at === undefined ? cur.expires_at : (b.expires_at || null), id);
  audit(req.user.id, 'voucher.update', 'voucher', id, b);
  res.json({ ok: true });
});
app.delete('/api/admin/vouchers/:id', requireAdmin, (req, res) => {
  db.prepare('DELETE FROM vouchers WHERE id=?').run(num(req.params.id));
  audit(req.user.id, 'voucher.delete', 'voucher', req.params.id, null);
  res.json({ ok: true });
});

/* ---------- settings ---------- */
app.get('/api/admin/settings', requireAdmin, (_req, res) => {
  const rows = db.prepare('SELECT key,value FROM settings').all();
  const out = {};
  for (const r of rows) { try { out[r.key] = JSON.parse(r.value); } catch { out[r.key] = r.value; } }
  res.json(out);
});
app.put('/api/admin/settings', requireAdmin, (req, res) => {
  const allowed = ['delivery_dhaka', 'delivery_outside', 'affiliate_cashback_pct', 'min_withdrawal', 'referral_bonus', 'return_period_days',
    'payment_numbers', 'contact', 'flash_sale', 'affiliate_disclosure_en', 'affiliate_disclosure_bn', 'direct_cashback_note_en', 'direct_cashback_note_bn', 'demo_mode'];
  const b = req.body || {};
  const applied = {};
  for (const k of allowed) {
    if (b[k] === undefined) continue;
    if (['affiliate_cashback_pct'].includes(k)) {
      const v = num(b[k], 40);
      if (v <= 0 || v > 100) return res.status(400).json({ error: 'Cashback percentage must be between 1 and 100' });
      applied[k] = v;
    } else if (['delivery_dhaka', 'delivery_outside', 'min_withdrawal', 'referral_bonus', 'return_period_days'].includes(k)) {
      applied[k] = num(b[k], 0);
    } else applied[k] = b[k];
  }
  for (const [k, v] of Object.entries(applied)) setSetting(k, v);
  audit(req.user.id, 'settings.update', 'settings', null, applied);
  res.json({ ok: true, applied });
});


/* Diagnostics for the admin panel — proves API/DB health end-to-end */
app.get('/api/admin/diagnostics', requireAdmin, (req, res) => {
  res.json({
    ok: true,
    now: nowISO(),
    db: {
      users: db.prepare('SELECT COUNT(*) c FROM users').get().c,
      products: db.prepare('SELECT COUNT(*) c FROM products').get().c,
      orders: db.prepare('SELECT COUNT(*) c FROM orders').get().c,
      categories: db.prepare('SELECT COUNT(*) c FROM categories').get().c
    },
    auth: { transport: req.headers.authorization ? 'bearer' : 'cookie', user_id: req.user.id }
  });
});

/* ---------- audit logs & reports ---------- */
app.get('/api/admin/audit-logs', requireAdmin, (_req, res) => {
  res.json(db.prepare(`SELECT l.*, u.full_name admin_name FROM admin_audit_logs l JOIN users u ON u.id=l.admin_id ORDER BY l.created_at DESC LIMIT 400`).all());
});
app.get('/api/admin/reports/financial', requireAdmin, (_req, res) => {
  const q = (sql, ...a) => db.prepare(sql).get(...a);
  res.json({
    direct: {
      revenue_delivered: q("SELECT COALESCE(SUM(total),0) s FROM orders WHERE status='delivered'").s,
      supplier_cost: q(`SELECT COALESCE(SUM(oi.qty*p.supplier_cost),0) s FROM order_items oi JOIN orders o ON o.id=oi.order_id JOIN products p ON p.id=oi.product_id WHERE o.status='delivered'`).s,
      orders_by_status: db.prepare('SELECT status, COUNT(*) c, COALESCE(SUM(total),0) value FROM orders GROUP BY status').all()
    },
    affiliate: {
      confirmed_commission: q("SELECT COALESCE(SUM(verified_commission),0) s FROM daraz_order_submissions WHERE status IN ('commission_confirmed','cashback_approved','cashback_credited')").s,
      customer_cashback: q("SELECT COALESCE(SUM(cashback_amount),0) s FROM daraz_order_submissions WHERE status IN ('cashback_approved','cashback_credited')").s,
      clicks_total: q('SELECT COUNT(*) c FROM daraz_clicks').c,
      submissions_by_status: db.prepare('SELECT status, COUNT(*) c FROM daraz_order_submissions GROUP BY status').all(),
      imports: db.prepare('SELECT id, filename, rows_total, matched, unmatched, imported_at FROM daraz_report_imports ORDER BY imported_at DESC LIMIT 20').all()
    },
    liabilities: {
      cashback_pending: q("SELECT COALESCE(SUM(amount),0) s FROM wallet_transactions WHERE status='pending' AND source_type!='withdrawal'").s,
      cashback_confirmed: q("SELECT COALESCE(SUM(amount),0) s FROM wallet_transactions WHERE status='confirmed' AND source_type!='withdrawal'").s,
      referral_pending: q("SELECT COALESCE(SUM(amount),0) s FROM referral_rewards WHERE status='pending'").s,
      withdrawals_paid: q("SELECT COALESCE(SUM(amount),0) s FROM withdrawal_requests WHERE status='paid'").s
    }
  });
});

/* ================================================================== */
/* STATIC + SPA                                                        */
/* ================================================================== */
/* ---------- media library: banner/product images stored in the DB ---------- */
/* Render's free filesystem is ephemeral, so uploads live in the database and  */
/* are streamed back out here. Survives redeploys and works with Turso.        */

const MEDIA_MAX_BYTES = 5 * 1024 * 1024;
const MEDIA_TYPES = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/gif': 'gif' };

app.post('/api/admin/media', requireAdmin, (req, res) => {
  const { filename, data_url } = req.body || {};
  if (!data_url || typeof data_url !== 'string' || !data_url.startsWith('data:image/')) {
    return res.status(400).json({ error: 'Upload a PNG, JPG, WebP or GIF image' });
  }
  const m = data_url.match(/^data:(image\/[a-z+]+);base64,(.+)$/);
  if (!m) return res.status(400).json({ error: 'Malformed image data' });
  const mime = m[1].toLowerCase();
  const ext = MEDIA_TYPES[mime];
  if (!ext) return res.status(400).json({ error: 'Supported formats: PNG, JPG, WebP, GIF' });

  const buf = Buffer.from(m[2], 'base64');
  if (!buf.length) return res.status(400).json({ error: 'Empty image file' });
  if (buf.length > MEDIA_MAX_BYTES) {
    return res.status(413).json({ error: `Image is ${(buf.length / 1048576).toFixed(1)} MB — maximum is 5 MB` });
  }

  const clean = String(filename || 'image').replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 60);
  const info = db.prepare('INSERT INTO media_assets(filename,mime,bytes,data,uploaded_by) VALUES(?,?,?,?,?)')
    .run(clean, mime, buf.length, buf, req.user.id);
  const id = info.lastInsertRowid;
  audit(req.user.id, 'media.upload', 'media', id, { filename: clean, bytes: buf.length });
  res.json({ ok: true, id, url: `/media/${id}`, bytes: buf.length, mime });
});

app.get('/media/:id', (req, res) => {
  const row = db.prepare('SELECT mime, data FROM media_assets WHERE id=?').get(num(req.params.id));
  if (!row) return res.status(404).send('Not found');
  res.setHeader('Content-Type', row.mime);
  res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
  res.send(Buffer.from(row.data));
});

app.get('/api/admin/media', requireAdmin, (_req, res) => {
  res.json(db.prepare('SELECT id, filename, mime, bytes, created_at FROM media_assets ORDER BY id DESC').all()
    .map(m => ({ ...m, url: `/media/${m.id}` })));
});

app.delete('/api/admin/media/:id', requireAdmin, (req, res) => {
  const row = db.prepare('SELECT id FROM media_assets WHERE id=?').get(num(req.params.id));
  if (!row) return res.status(404).json({ error: 'Not found' });
  db.prepare('DELETE FROM media_assets WHERE id=?').run(num(req.params.id));
  audit(req.user.id, 'media.delete', 'media', req.params.id, null);
  res.json({ ok: true });
});

app.use('/uploads', express.static(UPLOAD_DIR));
app.use('/banners', express.static(path.join(CLIENT_DIST, 'banners')));
if (fs.existsSync(CLIENT_DIST)) {
  app.use(express.static(CLIENT_DIST));

  /*
   * SPA shell with per-page OpenGraph tags.
   *
   * Crawlers (Facebook, WhatsApp, Messenger, Slack) do not run JavaScript, so
   * client-side tags would never be seen. We read the base index.html once and
   * inject og/twitter tags for the requested product before sending it.
   * Any unknown path still returns the app shell (200), so refreshing a deep
   * link never 404s.
   */
  let indexHtml = '';
  try { indexHtml = fs.readFileSync(path.join(CLIENT_DIST, 'index.html'), 'utf8'); } catch { indexHtml = ''; }

  const esc = (v) => String(v == null ? '' : v)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

  /* Render terminates TLS at its proxy, so req.protocol is 'http' here.
     Trust x-forwarded-proto so og:url / og:image are real https URLs for crawlers. */
  const siteOrigin = (req) => {
    const proto = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim() || req.protocol;
    return `${proto}://${req.get('host')}`;
  };

  function renderShell(req, res, og) {
    if (!indexHtml) return res.status(500).send('Client build missing');
    const origin = siteOrigin(req);
    const tags = [
      `<meta property="og:type" content="${esc(og.type || 'website')}" />`,
      `<meta property="og:site_name" content="RibhLife" />`,
      `<meta property="og:title" content="${esc(og.title)}" />`,
      `<meta property="og:description" content="${esc(og.description)}" />`,
      `<meta property="og:url" content="${esc(origin + req.originalUrl)}" />`,
      og.image ? `<meta property="og:image" content="${esc(origin + og.image)}" />` : '',
      og.image ? `<meta property="og:image:alt" content="${esc(og.title)}" />` : '',
      `<meta name="twitter:card" content="${og.image ? 'summary_large_image' : 'summary'}" />`,
      `<meta name="twitter:title" content="${esc(og.title)}" />`,
      `<meta name="twitter:description" content="${esc(og.description)}" />`,
      og.image ? `<meta name="twitter:image" content="${esc(origin + og.image)}" />` : '',
      `<link rel="canonical" href="${esc(origin + req.originalUrl)}" />`,
      `<title>${esc(og.title)}</title>`
    ].filter(Boolean).join('\n    ');

    // swap the default <title> out and inject our tags before </head>
    const html = indexHtml
      .replace(/<title>[\s\S]*?<\/title>/, '')
      .replace('</head>', `    ${tags}\n  </head>`);
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.send(html);
  }

  const money = (n) => `৳${Number(n || 0).toLocaleString('en-US')}`;

  app.get('/product/:slug', (req, res, next) => {
    try {
      const p = db.prepare("SELECT * FROM products WHERE slug = ? AND status = 'active'").get(req.params.slug);
      if (!p) return next();
      const imgs = parseImages(p);
      const first = imgs[0] || '';
      const desc = (p.desc_en || '').replace(/\s+/g, ' ').slice(0, 180);
      renderShell(req, res, {
        type: 'product',
        title: `${p.name_en} — ${money(p.price)} | RibhLife`,
        description: p.product_type === 'affiliate'
          ? `${desc} Partner deal via ${p.merchant || 'Daraz'} — cashback is a share of the commission the merchant confirms, not a discount on the price.`
          : `${desc} Cash on delivery. Delivery ${money(getSetting('delivery_dhaka', 80))} in Dhaka, ${money(getSetting('delivery_outside', 130))} outside Dhaka.`,
        image: first
      });
    } catch { next(); }
  });

  app.get(/^\/(?!api|go|uploads|media).*/, (req, res) => {
    const path_ = req.path;
    const base = {
      title: 'RibhLife — Shop Smart, Earn Cashback',
      description: 'RibhLife — Profit in Every Step. Bangladesh hybrid shopping platform: buy direct with cash on delivery, or shop Daraz partner deals and earn tracked cashback in your wallet.',
      image: '/banners/hero-daraz-campaign.jpg',
      type: 'website'
    };
    if (path_ === '/' || path_ === '') return renderShell(req, res, base);
    if (path_.startsWith('/store')) return renderShell(req, res, { ...base, title: 'RibhLife Store — cash on delivery | RibhLife' });
    if (path_.startsWith('/partner-deals')) return renderShell(req, res, { ...base, title: 'Daraz Partner Deals with cashback | RibhLife' });
    if (path_.startsWith('/vouchers')) return renderShell(req, res, { ...base, title: 'Vouchers & offers | RibhLife' });
    if (path_.startsWith('/products')) return renderShell(req, res, { ...base, title: 'All products | RibhLife' });
    return renderShell(req, res, base);
  });
}

/* global error handler */
app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ error: 'Server error' });
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`RibhLife API listening on 0.0.0.0:${PORT}`);
  try { settle(); } catch (e) { console.error('settle error', e.message); }
});
