import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
const {chromium}=await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE).href);
const apps=JSON.parse(await readFile(new URL('./t6-public-inventory.json',import.meta.url),'utf8'));
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
const failed=[];
try{
 for(const app of apps){
  const ctx=await browser.newContext({serviceWorkers:'block'});
  try{
   const base='https://gertjun.github.io/'+app.repo+'/';
   await ctx.route('**/*',r=>r.request().method()==='GET'&&r.request().url().startsWith(base)?r.continue():r.abort());
   const page=await ctx.newPage(),errors=[];
   page.on('pageerror',e=>errors.push(e.message));
   const response=await page.goto(base+'?t6='+app.sha,{waitUntil:'domcontentloaded',timeout:45000});
   assert.equal(response.status(),200);
   if(app.repo==='vaste-lasten'){
    await page.waitForFunction(v=>document.querySelector('#verBtn')?.textContent==='v'+v,app.version,{timeout:20000});
   }else if(app.repo==='Cryptotracker'){
    await page.waitForFunction(()=>window.PWACoreV1?.runtime&&document.querySelector('#core-gate'),null,{timeout:20000});
    assert.equal(await page.locator('#core-bootstrap-error').count(),0);
   }else{
    await page.locator('#screen-setup').waitFor({state:'visible',timeout:20000});
    await page.waitForFunction(v=>document.querySelector('#app-version')?.textContent===v,app.version,{timeout:20000});
   }
   assert.deepEqual(errors,[]);
   console.log('PASS PUBLIC_BOOT',app.repo,app.version,app.sha);
  }catch(e){failed.push(app.repo);console.log('FAIL PUBLIC_BOOT',app.repo,e.message)}
  finally{await ctx.close()}
 }
}finally{await browser.close()}
assert.deepEqual(failed,[]);
