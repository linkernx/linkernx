import { chromium } from 'playwright';
const BASE='http://localhost:3001';
const b=await chromium.launch();
const ctx=await b.newContext({viewport:{width:1440,height:950}});
await ctx.route('**/*', async r=>{const res=await r.fetch();const h={...res.headers()};delete h['set-cookie'];return r.fulfill({response:res,headers:h});});
const p=await ctx.newPage(); const fails=[];
p.on('response', r=>{ if(r.url().includes('/api/')&&r.status()>=400) fails.push(r.status()+' '+r.url().replace(BASE,'')); });
p.on('pageerror', e=>fails.push('JS '+String(e).slice(0,80)));
// public
for(const path of ['/cashback','/how-it-works','/referral','/legal/terms','/legal/privacy']){
  await p.goto(BASE+path,{waitUntil:'networkidle'}); await p.waitForTimeout(600);
  console.log(path.padEnd(16), 'h1=', (await p.locator('h1').first().textContent().catch(()=>'?')).trim().slice(0,34), '| err=', await p.locator('text=/could not load|unreachable/i').count());
}
// login as customer, then real dashboard routes
await p.goto(BASE+'/login',{waitUntil:'networkidle'});
await p.locator('form input[type=email]').fill('customer@demo.linkernx.com');
await p.locator('form input[type=password]').fill('Demo@1234');
await p.locator('form button').last().click(); await p.waitForTimeout(1600);
for(const path of ['/dashboard/referral','/dashboard/withdrawals','/dashboard/profile','/dashboard/daraz-tracking']){
  await p.goto(BASE+path,{waitUntil:'networkidle'}); await p.waitForTimeout(900);
  console.log(path.padEnd(26), 'h1=', (await p.locator('h1').first().textContent().catch(()=>'?')).trim().slice(0,30), '| spinner=', await p.locator('text=/^Loading…?$/').count(), '| err=', await p.locator('text=/Failed to load|unreachable/i').count());
}
console.log('\nAPI failures:', fails.length, fails.slice(0,5));
await b.close();
