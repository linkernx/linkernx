import { chromium } from 'playwright';
import fs from 'node:fs';
const BASE='http://localhost:3001', OUT='/home/user/linkernx/.qa/shots';
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport:{width:1366,height:900} });
const page = await ctx.newPage();
const errors=[];
page.on('pageerror', e=>errors.push(String(e).slice(0,160)));
await page.goto(BASE+'/login',{waitUntil:'networkidle'});
await page.locator('form input[type=email]').fill('customer@demo.linkernx.com');
await page.locator('form input[type=password]').fill('Demo@1234');
await page.locator('form button').last().click();
await page.waitForURL(BASE+'/', { timeout: 10000 });
for (const [p,n] of [['/dashboard','dashboard'],['/dashboard/wallet','wallet'],['/dashboard/daraz-orders','daraz-submit'],['/dashboard/daraz-tracking','daraz-tracking'],['/dashboard/referral','referral']]) {
  await page.goto(BASE+p,{waitUntil:'networkidle'});
  await page.waitForTimeout(700);
  await page.screenshot({ path:`${OUT}/${n}.png` });
}
// checkout UI test
await page.goto(BASE+'/product/winter-hoodie',{waitUntil:'networkidle'});
await page.waitForTimeout(600);
await page.locator('button:has-text("Add to Cart")').first().click();
await page.waitForTimeout(400);
await page.goto(BASE+'/cart',{waitUntil:'networkidle'});
await page.screenshot({ path:`${OUT}/cart-filled.png` });
await page.goto(BASE+'/checkout',{waitUntil:'networkidle'});
await page.waitForTimeout(500);
await page.locator('textarea').first().fill('House 5, Road 2, Gazipur Sadar, Gazipur');
await page.locator('input[placeholder="e.g. 8N7A2K9XYZ"]').fill('UITESTTRX1');
await page.screenshot({ path:`${OUT}/checkout.png` });
await page.locator('button:has-text("Place Order")').click();
await page.waitForTimeout(1800);
await page.screenshot({ path:`${OUT}/order-success.png` });
console.log('success page text:', (await page.locator('h1').first().textContent().catch(()=>'?')));
console.log('ERRORS:', errors.length, errors);
await browser.close();
