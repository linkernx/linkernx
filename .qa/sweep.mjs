import { chromium } from 'playwright';

const BASE = 'http://localhost:3001';
const browser = await chromium.launch();

async function ctxNoCookies() {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 950 } });
  await ctx.route('**/*', async route => {
    const res = await route.fetch();
    const headers = { ...res.headers() };
    delete headers['set-cookie'];
    return route.fulfill({ response: res, headers });
  });
  return ctx;
}

async function login(ctx, email, pw) {
  const p = await ctx.newPage();
  const fails = [];
  p.on('pageerror', e => fails.push('JS:' + String(e).slice(0, 100)));
  p.on('response', r => { if (r.url().includes('/api/') && r.status() >= 400) fails.push(r.status() + ' ' + r.url().replace(BASE, '')); });
  await p.goto(BASE + '/login', { waitUntil: 'networkidle' });
  await p.locator('form input[type=email]').fill(email);
  await p.locator('form input[type=password]').fill(pw);
  await p.locator('form button').last().click();
  await p.waitForTimeout(1800);
  return { p, fails };
}

async function visit(p, fails, path, label) {
  await p.goto(BASE + path, { waitUntil: 'networkidle' });
  await p.waitForTimeout(1200);
  const spinning = await p.locator('text=/^Loading…?$/').count();
  const errBlock = await p.locator('text=/Failed to load|Could not reach the API|Session expired/i').count();
  const h1 = (await p.locator('h1').first().textContent().catch(() => '?')).trim().slice(0, 30);
  const newFails = fails.length;
  console.log(`${label.padEnd(26)} h1="${h1}" spinner=${spinning} error=${errBlock} apiFails=${newFails}`);
  return { spinning, errBlock, h1 };
}

console.log('=== ADMIN (cookies blocked) ===');
{
  const ctx = await ctxNoCookies();
  const { p, fails } = await login(ctx, 'abuhuzaifasnote@gmail.com', '@Link-7x@');
  const routes = [
    ['/admin', 'Dashboard'],
    ['/admin/products', 'Products'],
    ['/admin/categories', 'Categories · Suppliers'],
    ['/admin/orders', 'Orders'],
    ['/admin/clicks', 'Click Tracking'],
    ['/admin/daraz-orders', 'Daraz Submissions'],
    ['/admin/daraz-reports', 'Daraz Report Import'],
    ['/admin/cashback', 'Cashback Mgmt'],
    ['/admin/customers', 'Customers · Referrals'],
    ['/admin/withdrawals', 'Withdrawals'],
    ['/admin/content', 'Sections · Banners'],
    ['/admin/logs', 'Financial Reports'],
    ['/admin/audit', 'Audit Logs'],
  ];
  let bad = 0;
  for (const [path, label] of routes) {
    const r = await visit(p, fails, path, label);
    if (r.spinning > 0 || r.errBlock > 0) bad++;
  }
  console.log(`\nStuck/error pages: ${bad}/${routes.length}`);
  console.log('API failures:', fails.length, fails.slice(0, 4));
  await ctx.close();
}

console.log('\n=== CUSTOMER (cookies blocked) ===');
{
  const ctx = await ctxNoCookies();
  const { p, fails } = await login(ctx, 'customer@demo.linkernx.com', 'Demo@1234');
  const routes = [['/dashboard', 'Dashboard'], ['/dashboard/orders', 'My Orders'], ['/dashboard/daraz-orders', 'Daraz Orders'], ['/dashboard/cashback', 'Cashback'], ['/dashboard/wallet', 'Wallet'], ['/dashboard/referrals', 'Referrals'], ['/dashboard/notifications', 'Notifications'], ['/dashboard/security', 'Security']];
  let bad = 0;
  for (const [path, label] of routes) {
    const r = await visit(p, fails, path, label);
    if (r.spinning > 0 || r.errBlock > 0) bad++;
  }
  console.log(`\nStuck/error pages: ${bad}/${routes.length}`);
  console.log('API failures:', fails.length, fails.slice(0, 4));
  await ctx.close();
}

console.log('\n=== PUBLIC (no session) ===');
{
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 950 } });
  const p = await ctx.newPage();
  const fails = [];
  p.on('response', r => { if (r.url().includes('/api/') && r.status() >= 400) fails.push(r.status() + ' ' + r.url().replace(BASE, '')); });
  for (const path of ['/', '/store', '/partner-deals', '/products', '/categories', '/how-cashback-works', '/vouchers', '/referral-program']) {
    await p.goto(BASE + path, { waitUntil: 'networkidle' });
    await p.waitForTimeout(700);
    const err = await p.locator('text=/could not load|API is unreachable|error/i').count();
    const h1 = (await p.locator('h1').first().textContent().catch(() => '?')).trim().slice(0, 26);
    console.log(`${path.padEnd(22)} h1="${h1}" errBlocks=${err}`);
  }
  console.log('API failures:', fails.length, fails.slice(0, 4));
  await ctx.close();
}

await browser.close();
