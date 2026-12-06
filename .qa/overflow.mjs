import { chromium } from 'playwright';
const BASE='http://localhost:3001';
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport:{width:390,height:844}, isMobile:true, hasTouch:true });
const page = await ctx.newPage();
await page.goto(BASE+'/login',{waitUntil:'networkidle'});
await page.locator('form input[type=email]').fill('customer@demo.linkernx.com');
await page.locator('form input[type=password]').fill('Demo@1234');
await page.locator('form button').last().click();
await page.waitForURL(BASE+'/', { timeout: 10000 });

for (const path of ['/', '/store', '/dashboard', '/product/winter-hoodie', '/dashboard/daraz-tracking']) {
  await page.goto(BASE+path,{waitUntil:'networkidle'});
  await page.waitForTimeout(500);
  const res = await page.evaluate(() => {
    const d = document.documentElement;
    const over = [];
    document.querySelectorAll('body *').forEach(el => {
      const r = el.getBoundingClientRect();
      if (r.right > window.innerWidth + 1 && r.width > 0 && el.children.length < 30) {
        over.push(`${el.tagName.toLowerCase()}.${String(el.className).split(' ').slice(0,3).join('.')} right=${Math.round(r.right)} w=${Math.round(r.width)}`);
      }
    });
    return { scrollW: d.scrollWidth, innerW: window.innerWidth, over: over.slice(0, 8) };
  });
  console.log(path, '→ scrollWidth', res.scrollW, 'inner', res.innerW);
  res.over.forEach(o => console.log('   ', o));
}
await browser.close();
