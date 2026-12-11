// Standalone isolated native H1 runner. No existing CI workflow is changed.
// Usage: PLAYWRIGHT_MODULE=/absolute/path/to/playwright-core/index.mjs node tests/browser-h1/smoke.mjs
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
const root=fileURLToPath(new URL('../../',import.meta.url));
const origin='http://localhost:4176';
const pages=['admission','vault-transaction','physical-journal','source-lifecycle','archive-lifecycle'];
const pageFiles=new Set(pages.flatMap(n=>['/tests/browser-h1/'+n+'.html','/tests/browser-h1/'+n+'.js']));
const fixturePaths=new Set(['/tests/browser-h1/native-fixtures.js','/tests/h1/fixtures.js','/tests/h1/admission-fixtures.js','/tests/h1/vault-transaction-fixture.js']);
assert.ok(process.env.PLAYWRIGHT_MODULE,'existing pinned Playwright module required');
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE);
const browser=await chromium.launch(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE?{executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE}:{channel:'chrome'});
const results=[];
async function context(){
 const ctx=await browser.newContext({serviceWorkers:'block'});
 await ctx.route('**/*',async route=>{
  const u=new URL(route.request().url()),p=u.pathname;
  if(u.origin!==origin||route.request().method()!=='GET')return route.abort();
  if(p==='/')return route.fulfill({contentType:'text/html',body:'<!doctype html><title>Isolated H1 synthetic owner fixture</title>'});
  if(!(pageFiles.has(p)||fixturePaths.has(p)||/^\/js\/core\/h1\/[a-z0-9-]+\.js$/.test(p)))return route.abort();
  return route.fulfill({contentType:p.endsWith('.html')?'text/html':'text/javascript',body:await readFile(resolve(root,'.'+p),'utf8')});
 });
 return ctx;
}
async function fixture(name,query='',seed){
 const ctx=await context();
 try{
  if(seed!==undefined)await ctx.addInitScript(value=>{globalThis.__h1NativeSeed=value;},seed);
  const page=await ctx.newPage(),errors=[];
  page.on('pageerror',error=>errors.push(String(error)));
  await page.goto(origin+'/tests/browser-h1/'+name+'.html'+query);
  await page.waitForFunction(()=>{const r=document.getElementById('result');return !!r&&r.textContent!=='RUNNING';},null,{timeout:120000});
  const data=JSON.parse(await page.locator('#result').textContent());
  assert.equal(data.status,'PASS',name+query+': '+(data.error||'invalid status'));
  assert.ok(Array.isArray(data.checks)&&data.checks.length>0,name+query+': missing checks');
  assert.deepEqual(errors,[],name+query+': unhandled page errors');
  results.push({fixture:name+query,checks:data.checks.length});
  return name==='source-lifecycle'?await page.evaluate(()=>globalThis.__h1NativeSeed):undefined;
 }finally{await ctx.close();}
}
try{
 for(const name of pages.slice(0,3))await fixture(name);
 // Independent realms in the same context must share the actual Web Lock.
 const ctx=await context();
 try{
  const a=await ctx.newPage(),b=await ctx.newPage();await a.goto(origin);await b.goto(origin);
  const names=await a.evaluate(async()=>{
   const {makeProfile}=await import('/tests/browser-h1/native-fixtures.js');
   const {createOwnerCoordinator}=await import('/js/core/h1/owner.js');
   const {sessionLockNames}=await import('/js/core/h1/profile.js');
   const profile=makeProfile(),owner=createOwnerCoordinator(navigator.locks),handle=await owner.acquire(profile);
   globalThis.__h1Held={owner,handle};
   return sessionLockNames(profile);
  });
  const blocked=await b.evaluate(async()=>{
   const {makeProfile}=await import('/tests/browser-h1/native-fixtures.js');
   const {createOwnerCoordinator}=await import('/js/core/h1/owner.js');
   const owner=createOwnerCoordinator(navigator.locks);
   try{const h=await owner.acquire(makeProfile());await owner.close(h);return false;}catch{return true;}
  });
  assert.equal(blocked,true,'second browser realm must be refused');
  await a.close();
  await b.waitForFunction(async names=>!(await navigator.locks.query()).held.some(l=>names.includes(l.name)),names,{timeout:15000});
  await b.evaluate(async()=>{
   const {makeProfile}=await import('/tests/browser-h1/native-fixtures.js');
   const {createOwnerCoordinator}=await import('/js/core/h1/owner.js');
   const owner=createOwnerCoordinator(navigator.locks),h=await owner.acquire(makeProfile());await owner.close(h);
  });
  results.push({fixture:'native two-tab owner exclusion and release',checks:2});
 }finally{await ctx.close();}
 for(const outcomes of ['cc','cn','nc','nn']){
  const seed=await fixture('source-lifecycle','?outcomes='+outcomes);
  assert.ok(seed?.captures?.length===2,'missing isolated source capture');
  if(outcomes==='cn')await fixture('archive-lifecycle','?outcome=changed',seed);
  if(outcomes==='nc')await fixture('archive-lifecycle','?outcome=no-change',seed);
 }
 assert.equal(results.length,10,'all native fixture scenarios must run');
 console.log('H1_NATIVE_RESULT '+JSON.stringify({status:'PASS',browser:browser.version(),scenarios:results}));
}finally{await browser.close();}
