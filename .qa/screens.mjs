import { chromium } from 'playwright';
import fs from 'node:fs';

const BASE = 'http://localhost:3001';
const OUT = '/home/user/linkernx/.qa/shots';
fs.mkdirSync(OUT, { recursive: true });

const errors = [];
const browser = await chromium.launch();

async function shoot(ctx, path, name, opts = {}) {
  const page = await ctx.newPage();
  page.on('console', m => { if (m.type() === 'error') errors.push(`[${name}] console: ${m.text().slice(0, 200)}`); });
  page.on('pageerror', e => errors.push(`[${name}] pageerror: ${String(e).slice(0, 200)}`));
  await page.goto(BASE + path, { waitUntil: 'networkidle' });
  if (opts.wait) await page.waitForTimeout(opts.wait);
  await page.screenshot({ path: `${OUT}/${name}.png`, fullPage: opts.full ?? false });
  return page;
}

/* desktop contexts */
const desk = await browser.newContext({ viewport: { width: 1366, height: 900 } });
const mob = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

console.log('home (desktop)');
await shoot(desk, '/', 'home-desktop', { full: false });
console.log('home (mobile)');
await shoot(mob, '/', 'home-mobile');
console.log('store');
await shoot(desk, '/store', 'store');
console.log('partner deals');
await shoot(desk, '/partner-deals', 'partner');
console.log('all products');
await shoot(desk, '/products', 'products');
console.log('product direct');
await shoot(desk, '/product/padding-jacket', 'product-direct', { wait: 500 });
console.log('product affiliate');
await shoot(desk, '/product/lenovo-he05x-neckband', 'product-affiliate', { wait: 500 });
console.log('login');
await shoot(desk, '/login', 'login');
console.log('register');
await shoot(desk, '/register', 'register');
console.log('vouchers');
await shoot(desk, '/vouchers', 'vouchers');
console.log('legal');
await shoot(desk, '/legal/cashback', 'legal');

/* customer dashboard (logged in) */
console.log('customer login + dashboard');
const sp = await desk.newPage();
await sp.goto(BASE + '/login', { waitUntil: 'networkidle' });
await sp.fill('input[type=email]', 'customer@demo.linkernx.com');
await sp.fill('input[type=password]', 'Demo@1234');
await sp.click('button:has-text("Log in")');
await sp.waitForTimeout(1200);
await sp.screenshot({ path: `${OUT}/dashboard.png` });
await sp.goto(BASE + '/dashboard/wallet', { waitUntil: 'networkidle' });
await sp.screenshot({ path: `${OUT}/wallet.png` });
await sp.goto(BASE + '/dashboard/daraz-orders', { waitUntil: 'networkidle' });
await sp.screenshot({ path: `${OUT}/daraz-submit.png` });
await sp.goto(BASE + '/dashboard/daraz-tracking', { waitUntil: 'networkidle' });
await sp.screenshot({ path: `${OUT}/daraz-tracking.png` });
await sp.goto(BASE + '/cart', { waitUntil: 'networkidle' });
await sp.screenshot({ path: `${OUT}/cart-empty.png` });

/* mobile dashboard */
console.log('mobile dashboard');
const mp = await mob.newPage();
await mp.goto(BASE + '/login', { waitUntil: 'networkidle' });
await mp.fill('input[type=email]', 'customer@demo.linkernx.com');
await mp.fill('input[type=password]', 'Demo@1234');
await mp.click('button:has-text("Log in")');
await mp.waitForTimeout(1200);
await mp.goto(BASE + '/dashboard', { waitUntil: 'networkidle' });
await mp.screenshot({ path: `${OUT}/dashboard-mobile.png` });

/* bangla */
console.log('bangla home');
const bp = await desk.newPage();
await bp.goto(BASE, { waitUntil: 'networkidle' });
await bp.click('button:has-text("বাংলা")');
await bp.waitForTimeout(600);
await bp.screenshot({ path: `${OUT}/home-bangla.png` });
await bp.goto(BASE + '/store', { waitUntil: 'networkidle' });
await bp.screenshot({ path: `${OUT}/store-bangla.png` });

/* admin */
console.log('admin panel');
const ap = await desk.newPage();
await ap.goto(BASE + '/login', { waitUntil: 'networkidle' });
await ap.fill('input[type=email]', 'abuhuzaifasnote@gmail.com');
await ap.fill('input[type=password]', 'Linkernx@2026');
await ap.click('button:has-text("Log in")');
await ap.waitForTimeout(1200);
await ap.goto(BASE + '/admin', { waitUntil: 'networkidle' });
await ap.waitForTimeout(600);
await ap.screenshot({ path: `${OUT}/admin-overview.png` });
for (const [path, name] of [['/admin/products', 'admin-products'], ['/admin/daraz-orders', 'admin-daraz'], ['/admin/daraz-reports', 'admin-reports'], ['/admin/content', 'admin-content'], ['/admin/orders', 'admin-orders']]) {
  await ap.goto(BASE + path, { waitUntil: 'networkidle' });
  await ap.waitForTimeout(400);
  await ap.screenshot({ path: `${OUT}/${name}.png` });
}

await browser.close();
console.log('\n=== CONSOLE/PAGE ERRORS:', errors.length);
errors.forEach(e => console.log(' -', e));
