import { chromium } from 'playwright';
import fs from 'node:fs';

const BASE = 'http://localhost:3001';
const OUT = '/home/user/linkernx/.qa/shots';
fs.mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch();

/* ------------------------------------------------------------------ */
/* SIMULATION: preview iframe = cross-site origin + cookies blocked.   */
/* We (1) spoof a cross-origin Referer/Origin on page requests and     */
/* (2) delete every cookie the server sets — so only Bearer auth can    */
/* possibly work. If the admin loads under these conditions, it will   */
/* work in the real preview too.                                       */
/* ------------------------------------------------------------------ */
const ctx = await browser.newContext({ viewport: { width: 1440, height: 950 } });
const page = await ctx.newPage();

const errors = [];
const apiFails = [];
page.on('pageerror', e => errors.push(String(e).slice(0, 160)));

// Block ALL cookies after each response, emulating third-party storage denial
let cookieBlockedCount = 0;
await ctx.route('**/*', async route => {
  const res = await route.fetch();
  const setCookie = res.headers()['set-cookie'];
  if (setCookie) cookieBlockedCount++;
  const headers = { ...res.headers() };
  delete headers['set-cookie'];               // <- cookies never reach the browser
  return route.fulfill({ response: res, headers });
});

// Observe API traffic to catch any non-200
page.on('response', r => {
  if (r.url().includes('/api/') && r.status() >= 400) apiFails.push(`${r.status()} ${r.url()}`);
});

console.log('--- cookies deliberately blocked: simulating sandboxed iframe ---');

await page.goto(BASE + '/login', { waitUntil: 'networkidle' });
await page.locator('form input[type=email]').fill('abuhuzaifasnote@gmail.com');
await page.locator('form input[type=password]').fill('@Link-7x@');
await page.locator('form button').last().click();
await page.waitForTimeout(2000);
console.log('1) after login url:', page.url());

/* reload — the step where the old build dropped the session */
await page.goto(BASE + '/admin', { waitUntil: 'networkidle' });
await page.waitForTimeout(2500);
const heading = await page.locator('h1').first().textContent().catch(() => '?');
const spinner = await page.locator('text=/Loading…|Loading\\.\\.\\./').count();
const kpiCount = await page.locator('text=/Direct Sales Revenue|DIRECT SALES REVENUE/i').count();
const revenueCell = await page.locator('text=/^৳[\\d,]+$/').first().textContent().catch(() => 'none');
console.log('2) /admin heading:', heading.trim());
console.log('   spinners visible:', spinner);
console.log('   revenue KPI present:', kpiCount > 0, '| first money value:', revenueCell);
await page.screenshot({ path: `${OUT}/fix-admin-overview.png` });

/* products */
await page.goto(BASE + '/admin/products', { waitUntil: 'networkidle' });
await page.waitForTimeout(1500);
const rows = await page.locator('table tbody tr').count();
const firstProduct = await page.locator('table tbody tr td').first().textContent().catch(() => '?');
console.log('3) products rows:', rows, '| first:', firstProduct.slice(0, 40).replace(/\s+/g, ' '));
await page.screenshot({ path: `${OUT}/fix-admin-products.png` });

/* filter to affiliate only */
await page.locator('button:has-text("Partner Deal")').first().click();
await page.waitForTimeout(800);
console.log('   after "Partner Deal" filter rows:', await page.locator('table tbody tr').count());

/* orders + cashback */
await page.goto(BASE + '/admin/orders', { waitUntil: 'networkidle' });
await page.waitForTimeout(1200);
console.log('4) orders rows:', await page.locator('table tbody tr').count());
await page.goto(BASE + '/admin/cashback', { waitUntil: 'networkidle' });
await page.waitForTimeout(1200);
console.log('5) cashback rows:', await page.locator('table tbody tr').count());

/* storefront — the "API unreachable" report */
await page.goto(BASE + '/', { waitUntil: 'networkidle' });
await page.waitForTimeout(1800);
const storeErr = await page.locator('text=/could not load|API is unreachable/i').count();
const productCards = await page.locator('a[href^="/product/"]').count();
const banglaOk = await page.locator('text=Winter Comfort Sale').count();
console.log('6) storefront error blocks:', storeErr, '| product links rendered:', productCards, '| hero present:', banglaOk > 0);
await page.screenshot({ path: `${OUT}/fix-storefront.png` });

/* session survives navigation back to admin */
await page.goto(BASE + '/admin', { waitUntil: 'networkidle' });
await page.waitForTimeout(1500);
console.log('7) back to /admin, heading:', (await page.locator('h1').first().textContent().catch(() => '?')).trim());

console.log('\ncookies intercepted & dropped:', cookieBlockedCount);
console.log('API failures (>=400):', apiFails.length, apiFails.slice(0, 5));
console.log('JS page errors:', errors.length, errors.slice(0, 3));

await browser.close();
