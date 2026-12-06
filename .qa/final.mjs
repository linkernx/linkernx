import { chromium } from 'playwright';
const B='https://linkernx.onrender.com';
const P=(ok,l)=>console.log(ok?'PASS':'FAIL',l);
const login=await fetch(B+'/api/auth/login',{method:'POST',headers:{'Content-Type':'application/json'},
  body:JSON.stringify({email:'abuhuzaifasnote@gmail.com',password:'@Link-7x@'})}).then(r=>r.json());
const b=await chromium.launch();
const ctx=await b.newContext({viewport:{width:1440,height:1000}});
await ctx.addInitScript(t=>localStorage.setItem('lnx_token',t),login.token);
const p=await ctx.newPage();
const errs=[]; p.on('pageerror',e=>errs.push(e.message));

await p.goto(B+'/admin/settings',{waitUntil:'networkidle',timeout:60000}); await p.waitForTimeout(2200);
const t=await p.innerText('body');
P(/OFF \(production\)/.test(t), 'settings shows demo mode OFF (production)');
P(!/demo numbers/i.test(t), 'no "demo numbers" text');
P(/not set yet/.test(t), 'blank-field warning accurate');
await p.screenshot({path:'shots/F-settings.png'});

// full public sweep
for (const path of ['/','/products','/vouchers','/cart','/how-it-works']) {
  await p.goto(B+path,{waitUntil:'networkidle'}); await p.waitForTimeout(1400);
  const s=await p.innerText('body');
  const bad=/will be published|lorem ipsum|placeholder|TODO|01700000000|Demo Customer|demo@linkernx/i.test(s);
  P(!bad, `public ${path} free of placeholder/demo text`);
}
console.log('errors:', errs.slice(0,3));
await b.close();
