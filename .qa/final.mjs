import { chromium } from 'playwright';
const BASE='http://localhost:3001', OUT='/home/user/linkernx/.qa/shots';
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport:{width:1366,height:900} });
const page = await ctx.newPage();
await page.goto(BASE+'/',{waitUntil:'networkidle'});
await page.waitForTimeout(800);
await page.screenshot({ path:`${OUT}/home-final.png` });
// scroll to store section
await page.evaluate(()=>window.scrollTo(0, 1500));
await page.waitForTimeout(400);
await page.screenshot({ path:`${OUT}/home-mid.png` });
await page.evaluate(()=>window.scrollTo(0, 2800));
await page.waitForTimeout(400);
await page.screenshot({ path:`${OUT}/home-lower.png` });
// mobile store
const mctx = await browser.newContext({ viewport:{width:390,height:844}, isMobile:true, hasTouch:true });
const mp = await mctx.newPage();
await mp.goto(BASE+'/store',{waitUntil:'networkidle'});
await mp.waitForTimeout(600);
await mp.screenshot({ path:`${OUT}/store-mobile.png` });
// desktop store
await page.goto(BASE+'/store',{waitUntil:'networkidle'});
await page.waitForTimeout(600);
await page.screenshot({ path:`${OUT}/store-final.png` });
await browser.close();
console.log('done');
