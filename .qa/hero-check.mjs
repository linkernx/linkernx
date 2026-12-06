import { chromium } from 'playwright';
import fs from 'node:fs';

const BASE = 'http://localhost:3001';
const OUT = '/home/user/linkernx/.qa/shots';
fs.mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch();

/* ---------- DESKTOP ---------- */
const ctx = await browser.newContext({ viewport: { width: 1440, height: 950 } });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', e => errors.push(String(e).slice(0, 120)));
page.on('response', r => { if (r.url().includes('hero-daraz')) console.log('banner response:', r.status(), r.headers()['content-type']); });

await page.goto(BASE + '/', { waitUntil: 'networkidle' });
await page.waitForTimeout(1200);

const heroImg = page.locator('section[aria-roledescription="carousel"] img[src*="hero-daraz"]');
console.log('1) campaign banner visible:', await heroImg.isVisible());
const box = await heroImg.boundingBox();
console.log('   rendered size:', Math.round(box.width) + 'x' + Math.round(box.height), '| natural:', await heroImg.evaluate(i => i.naturalWidth + 'x' + i.naturalHeight));

// confirm nothing is drawn over the banner: count text + links inside the slide container
const overlay = await page.evaluate(() => {
  const sec = document.querySelector('section[aria-roledescription="carousel"]');
  const img = sec.querySelector('img[src*="hero-daraz"]');
  const texts = [...sec.querySelectorAll('h1,h2,h3,p,span,a,button')]
    .filter(el => {
      if (el.closest('[aria-label^="Slide"]') || el.getAttribute('aria-label')?.includes('slide') || el.getAttribute('aria-label')?.includes('Next') || el.getAttribute('aria-label')?.includes('Previous')) return false;
      const r = el.getBoundingClientRect();
      return r.width > 0 && el.textContent.trim().length > 0;
    })
    .map(el => el.tagName + ':"' + el.textContent.trim().slice(0, 30) + '"');
  return { imageTop: Math.round(img.getBoundingClientRect().top), textsOverBanner: texts };
});
console.log('2) text/CTA elements over baked-in artwork:', overlay.textsOverBanner.length, overlay.textsOverBanner.slice(0, 5));

await page.screenshot({ path: OUT + '/hero-new-desktop.png', clip: { x: 0, y: 0, width: 1440, height: 700 } });

/* ---------- carousel still rotates ---------- */
await page.locator('section[aria-roledescription="carousel"] button[aria-label="Next slide"]').click();
await page.waitForTimeout(900);
const second = await page.locator('section[aria-roledescription="carousel"] img').first().getAttribute('src');
console.log('3) after Next, slide 2 =', second);
await page.screenshot({ path: OUT + '/hero-slide2-desktop.png', clip: { x: 0, y: 0, width: 1440, height: 700 } });
// back to first
await page.locator('section[aria-roledescription="carousel"] button[aria-label="Previous slide"]').click();
await page.waitForTimeout(700);

/* ---------- MOBILE ---------- */
const mctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
const mp = await mctx.newPage();
mp.on('pageerror', e => errors.push('mobile:' + String(e).slice(0, 80)));
await mp.goto(BASE + '/', { waitUntil: 'networkidle' });
await mp.waitForTimeout(1200);
const mImg = mp.locator('section[aria-roledescription="carousel"] img[src*="hero-daraz"]');
console.log('4) mobile banner visible:', await mImg.isVisible());
const mbox = await mImg.boundingBox();
console.log('   mobile size:', Math.round(mbox.width) + 'x' + Math.round(mbox.height));
const overflow = await mp.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
console.log('   horizontal overflow:', overflow + 'px');
await mp.screenshot({ path: OUT + '/hero-new-mobile.png', clip: { x: 0, y: 0, width: 390, height: 600 } });

/* ---------- rest of page intact ---------- */
const products = await page.locator('a[href^="/product/"]').count();
console.log('5) product links on page:', products);
console.log('6) JS errors:', errors.length, errors.slice(0, 3));

await browser.close();
