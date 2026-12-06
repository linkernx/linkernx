import { chromium } from 'playwright';
import fs from 'node:fs';

const BASE = 'http://localhost:3001';
const OUT = '/home/user/linkernx/.qa/shots';
fs.mkdirSync(OUT, { recursive: true });
const errors = [];
const browser = await chromium.launch();

async function login(page, email, pass) {
  await page.goto(BASE + '/login', { waitUntil: 'networkidle' });
  await page.locator('form input[type=email]').fill(email);
  await page.locator('form input[type=password]').fill(pass);
  await page.locator('form button').last().click();
  await page.waitForTimeout(1500);
}

const ctx = await browser.newContext({ viewport: { width: 1366, height: 900 } });
const page = await ctx.newPage();
page.on('pageerror', e => errors.push('pageerror: ' + String(e).slice(0, 200)));

console.log('customer login...');
await login(page, 'customer@demo.linkernx.com', 'Demo@1234');
await page.screenshot({ path: `${OUT}/dashboard.png` });
for (const [p, n] of [
  ['/dashboard/wallet', 'wallet'], ['/dashboard/daraz-orders', 'daraz-submit'],
  ['/dashboard/daraz-tracking', 'daraz-tracking'], ['/dashboard/referral', 'referral'],
  ['/dashboard/orders', 'orders-page']
]) {
  await page.goto(BASE + p, { waitUntil: 'networkidle' });
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${OUT}/${n}.png` });
}

/* add to cart + checkout flow on the same customer */
console.log('add to cart -> checkout');
await page.goto(BASE + '/product/winter-hoodie', { waitUntil: 'networkidle' });
await page.waitForTimeout(500);
await page.locator('button:has-text("Add to Cart")').first().click();
await page.waitForTimeout(400);
await page.goto(BASE + '/cart', { waitUntil: 'networkidle' });
await page.screenshot({ path: `${OUT}/cart-filled.png` });
await page.goto(BASE + '/checkout', { waitUntil: 'networkidle' });
await page.screenshot({ path: `${OUT}/checkout.png` });

/* admin in fresh context */
console.log('admin login...');
const actx = await browser.newContext({ viewport: { width: 1440, height: 950 } });
const ap = await actx.newPage();
ap.on('pageerror', e => errors.push('admin pageerror: ' + String(e).slice(0, 200)));
await login(ap, 'abuhuzaifasnote@gmail.com', 'Linkernx@2026');
await ap.goto(BASE + '/admin', { waitUntil: 'networkidle' });
await ap.waitForTimeout(700);
await ap.screenshot({ path: `${OUT}/admin-overview.png` });
for (const [p, n] of [
  ['/admin/products', 'admin-products'], ['/admin/daraz-orders', 'admin-daraz'],
  ['/admin/daraz-reports', 'admin-reports'], ['/admin/content', 'admin-content'],
  ['/admin/orders', 'admin-orders'], ['/admin/cashback', 'admin-cashback'],
  ['/admin/settings', 'admin-settings']
]) {
  await ap.goto(BASE + p, { waitUntil: 'networkidle' });
  await ap.waitForTimeout(500);
  await ap.screenshot({ path: `${OUT}/${n}.png` });
}

/* mobile home + store */
console.log('mobile...');
const mctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
const mp = await mctx.newPage();
await mp.goto(BASE, { waitUntil: 'networkidle' });
await mp.screenshot({ path: `${OUT}/home-mobile.png` });
await mp.goto(BASE + '/store', { waitUntil: 'networkidle' });
await mp.screenshot({ path: `${OUT}/store-mobile.png` });
await login(mp, 'customer@demo.linkernx.com', 'Demo@1234');
await mp.goto(BASE + '/dashboard', { waitUntil: 'networkidle' });
await mp.screenshot({ path: `${OUT}/dashboard-mobile.png` });

await browser.close();
console.log('ERRORS:', errors.length);
errors.forEach(e => console.log(' -', e));
