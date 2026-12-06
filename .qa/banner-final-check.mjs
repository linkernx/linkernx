import { chromium } from 'playwright';
const BASE = 'http://localhost:3001';
const OUT = '/home/user/linkernx/.qa/shots';
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 950 } });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', e => errors.push(String(e).slice(0, 120)));
page.on('response', r => { if (r.url().includes('/api/') && r.status() >= 400) errors.push(r.status() + ' ' + r.url()); });

await page.goto(BASE + '/login', { waitUntil: 'networkidle' });
await page.locator('form input[type=email]').fill('abuhuzaifasnote@gmail.com');
await page.locator('form input[type=password]').fill('@Link-7x@');
await page.locator('form button').last().click();
await page.waitForTimeout(1600);

await page.goto(BASE + '/admin/content', { waitUntil: 'networkidle' });
await page.waitForTimeout(1000);
await page.locator('button:has-text("Banners")').first().click();
await page.waitForTimeout(900);
await page.screenshot({ path: OUT + '/banner-admin-tab-final.png' });

// verify all three banners expose Edit + upload
console.log('banner cards:', await page.locator('button:has-text("Edit")').count());
await page.locator('button:has-text("Edit")').first().click();
await page.waitForTimeout(700);
const hasFile = await page.locator('input[type=file]').count();
const hasLayout = await page.locator('select').count();
const imgSrc = await page.locator('img[src*="hero-daraz"]').first().getAttribute('src').catch(() => null);
console.log('edit modal -> file input:', hasFile, '| layout select:', hasLayout, '| preview:', imgSrc);
await page.keyboard.press('Escape');
await page.waitForTimeout(500);

// homepage unchanged
await page.goto(BASE + '/', { waitUntil: 'networkidle' });
await page.waitForTimeout(1400);
const hero = await page.locator('section[aria-roledescription="carousel"] img').first().getAttribute('src');
console.log('homepage slide 1:', hero);
const prod = await page.locator('a[href^="/product/"]').count();
console.log('product links:', prod);
await page.screenshot({ path: OUT + '/banner-homepage-restored.png', clip: { x: 0, y: 0, width: 1440, height: 560 } });
console.log('errors:', errors.length, errors.slice(0, 3));
await browser.close();
