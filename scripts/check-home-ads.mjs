import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
const {chromium}=createRequire(import.meta.url)('playwright');
const browser=await chromium.launch({channel:'chrome'});
const origin='https://playmorefree.netlify.app';
try {
  for(const [width,state] of [[390,'filled'],[768,'filled'],[1024,'filled'],[1440,'filled'],[1440,'unfilled'],[1440,'blocked']]){
    const page=await browser.newPage({viewport:{width,height:850},reducedMotion:'reduce'});
    await page.route('**/*',route=>{
      const u=new URL(route.request().url());
      if(u.hostname==='pagead2.googlesyndication.com' && state!=='blocked')
        return route.fulfill({contentType:'application/javascript',headers:{'Access-Control-Allow-Origin':'*'},body:`
          window.adsbygoogle={push(){
            const ad=document.querySelector('ins.adsbygoogle:not([data-ad-status])');
            ad.dataset.adStatus='${state}';
            if(ad.dataset.adFormat==='autorelaxed')ad.style.height='330px';
            ad.style.background='#2f3443';
          }};`});
      const file='site'+(u.pathname==='/'?'/index.html':u.pathname);
      return u.origin===origin && existsSync(file)?route.fulfill({path:file}):route.abort();
    });
    await page.goto(origin);
    const slots=page.locator('[data-placement].ad-ready:visible');
    if(state!=='blocked'){
      for(const item of await page.locator('[data-placement]').all()){
        if(!await item.isVisible()) continue;
        await item.scrollIntoViewIfNeeded();
        await item.locator('ins[data-ad-status]').waitFor({state:'attached',timeout:4000});
      }
    }
    assert.equal(await slots.count(),state==='filled'?(width<768?6:3):0);
    if(width>=768 && state==='filled'){
      const rows=await slots.evaluateAll(items=>items.map(el=>{
        const ad=el.querySelector('ins').getBoundingClientRect();
        const prev=el.previousElementSibling,next=el.nextElementSibling;
        return [prev.id,ad.height,ad.top>=prev.getBoundingClientRect().bottom &&
          ad.bottom<=next.getBoundingClientRect().top && Math.abs(ad.x+ad.width/2-document.body.getBoundingClientRect().width/2)<2];
      }));
      assert.deepEqual(rows,[['features',90,true],['aertune',90,true],['faq',330,true]]);
    }
    assert(await page.evaluate(()=>document.body.scrollWidth<=innerWidth+1));
    console.log(width,state,'passed');
    await page.close();
  }
}finally{await browser.close()}
