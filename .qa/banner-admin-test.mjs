import { chromium } from 'playwright';
import fs from 'node:fs';

const BASE = 'http://localhost:3001';
const OUT = '/home/user/linkernx/.qa/shots';
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 950 } });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', e => errors.push(String(e).slice(0, 140)));

async function login(email, pw) {
  await page.goto(BASE + '/login', { waitUntil: 'networkidle' });
  await page.locator('form input[type=email]').fill(email);
  await page.locator('form input[type=password]').fill(pw);
  await page.locator('form button').last().click();
  await page.waitForTimeout(1800);
}

await login('abuhuzaifasnote@gmail.com', '@Link-7x@');
console.log('logged in ->', page.url());

// go to Content -> Banners tab
await page.goto(BASE + '/admin/content', { waitUntil: 'networkidle' });
await page.waitForTimeout(1200);
await page.locator('button:has-text("Banners")').first().click();
await page.waitForTimeout(900);
await page.screenshot({ path: OUT + '/banner-admin-list.png', fullPage: false });

const cards = await page.locator('div.grid > div').filter({ hasText: /Winter|Collection|Partner/ }).count();
console.log('1) banner cards visible:', cards);
console.log('2) Edit buttons present:', await page.locator('button:has-text("Edit")').count());
console.log('3) image thumbnails present:', await page.locator('img[src*="/banners/"]').count());

/* ---- EDIT the campaign banner and upload a NEW image through the UI ---- */
await page.locator('button:has-text("Edit")').first().click();
await page.waitForTimeout(800);
console.log('4) edit modal opened, has file input:', await page.locator('input[type=file]').count());
await page.screenshot({ path: OUT + '/banner-admin-edit-modal.png' });

// make a distinct test image (green, so it is unmistakable)
fs.writeFileSync('/tmp/test-banner.jpg', Buffer.from(''));
const { execSync } = await import('node:child_process');
execSync(`convert -size 2400x800 gradient:'#0b5d3b'-'#052e1f' -pointsize 90 -fill white -gravity center -annotate 0 'ADMIN UPLOADED BANNER TEST' /tmp/test-banner.jpg`);
console.log('   test image:', execSync('identify -format "%wx%h %b" /tmp/test-banner.jpg').toString());

await page.locator('input[type=file]').setInputFiles('/tmp/test-banner.jpg');
await page.waitForTimeout(2500);

const previewSrc = await page.locator('img[alt=""], img').first().getAttribute('src').catch(() => null);
const mediaPreview = await page.locator('img[src*="/media/"]').count();
console.log('5) upload preview uses /media/ URL:', mediaPreview > 0, '| src:', previewSrc);
await page.screenshot({ path: OUT + '/banner-admin-uploaded-preview.png' });

// save
await page.locator('button:has-text("Save")').last().click();
await page.waitForTimeout(2200);
console.log('6) after save, modal closed:', await page.locator('input[type=file]').count() === 0);

/* ---- verify homepage now shows the uploaded image ---- */
await page.goto(BASE + '/', { waitUntil: 'networkidle' });
await page.waitForTimeout(1600);
const heroSrc = await page.locator('section[aria-roledescription="carousel"] img').first().getAttribute('src');
console.log('7) homepage hero image src:', heroSrc);
const served = await page.request.get(BASE + heroSrc);
console.log('   image serves:', served.status(), served.headers()['content-type'], (await served.body()).length, 'bytes');
await page.screenshot({ path: OUT + '/banner-homepage-after-admin-upload.png', clip: { x: 0, y: 0, width: 1440, height: 700 } });

console.log('\nJS errors:', errors.length, errors.slice(0, 3));
await browser.close();
