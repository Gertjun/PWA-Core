// Standalone isolated native H1 runner. No existing CI workflow is changed.
// Usage: PLAYWRIGHT_MODULE=/absolute/path/to/playwright-core/index.mjs node tests/browser-h1/smoke.mjs
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
const root=fileURLToPath(new URL('../../',import.meta.url));
const origin='http://localhost:4176';
const pages=['admission','vault-transaction','physical-journal','source-lifecycle','archive-lifecycle','page-loss-recovery','cancel-lifecycle','group-lifecycle'];
const pageFiles=new Set(pages.flatMap(n=>['/tests/browser-h1/'+n+'.html','/tests/browser-h1/'+n+'.js']));
const fixturePaths=new Set(['/tests/browser-h1/native-fixtures.js','/tests/h1/fixtures.js','/tests/h1/admission-fixtures.js','/tests/h1/vault-transaction-fixture.js','/tests/h1/journal-acknowledgement-fixture.js']);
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
  if(['cancel-lifecycle','group-lifecycle'].includes(name))return {checks:data.checks.length,seed:await page.evaluate(()=>globalThis.__h1NativeSeed)};
  results.push({fixture:name+query,checks:data.checks.length});
  return name==='source-lifecycle'?await page.evaluate(()=>globalThis.__h1NativeSeed):undefined;
 }finally{await ctx.close();}
}
async function pageLossFixture(outcome,selected,seed){
 const ctx=await context();
 try{
  let capture;
  const writer=await ctx.newPage(),errors=[];
  writer.on('pageerror',error=>errors.push(String(error)));
  await writer.addInitScript(value=>{globalThis.__h1NativeSeed=value;},seed);
  await writer.exposeBinding('__h1CapturePageLoss',({page,frame},value)=>{
   assert.equal(page,writer,'wrong fixture page');
   assert.equal(frame,writer.mainFrame(),'wrong fixture frame');
   assert.equal(capture,undefined,'duplicate host capture');
   assert.equal(value.outcome,outcome);assert.equal(value.selected,selected);
   assert.equal(typeof value.nextTrailRaw,'string');assert.equal(typeof value.nextRemovedRaw,'string');
   // Host memory, not browser storage or a production authority service.
   capture=structuredClone(value);return true;
  });
  await writer.goto(origin+'/tests/browser-h1/archive-lifecycle.html?outcome='+outcome+'&pageLoss='+selected);
  await writer.waitForFunction(()=>globalThis.__h1PageLossCommitted===true||
   document.getElementById('result')?.textContent!=='RUNNING',null,{timeout:120000});
  assert.equal(await writer.evaluate(()=>globalThis.__h1PageLossCommitted===true),true,'target native completion not reached: '+await writer.locator('#result').textContent());
  assert.ok(capture,'no preapproved host evidence');
  assert.deepEqual(errors,[],'writer uncaught errors');
  // No normal close of IDB/owner by the fixture; destroy its entire page.
  await writer.close();
  assert.equal(writer.isClosed(),true);
  const recovery=await ctx.newPage(),recoveryErrors=[];
  recovery.on('pageerror',e=>recoveryErrors.push(String(e)));
  await recovery.addInitScript(value=>{globalThis.__h1PageLossCapture=value;},capture);
  await recovery.goto(origin+'/tests/browser-h1/page-loss-recovery.html');
  await recovery.waitForFunction(()=>{const r=document.getElementById('result');return !!r&&r.textContent!=='RUNNING';},null,{timeout:120000});
  const result=JSON.parse(await recovery.locator('#result').textContent());
  assert.equal(result.status,'PASS','page loss '+outcome+'/'+selected+': '+(result.error||'invalid status'));
  assert.ok(result.checks.length>0,'missing recovery checks');
  assert.deepEqual(recoveryErrors,[],'recovery uncaught errors');
  results.push({fixture:'page-loss '+outcome+'/'+selected,checks:result.checks.length});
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
 let changedSeed,noChangeSeed;
 for(const outcomes of ['cc','cn','nc','nn']){
  const seed=await fixture('source-lifecycle','?outcomes='+outcomes);
  assert.ok(seed?.captures?.length===2,'missing isolated source capture');
  if(outcomes==='cn'){await fixture('archive-lifecycle','?outcome=changed',seed);changedSeed=seed;}
  if(outcomes==='nc'){await fixture('archive-lifecycle','?outcome=no-change',seed);noChangeSeed=seed;}
 }
 assert.equal(results.length,10,'all original native fixture scenarios must run');
 // Independent new cases have disposable contexts; a fixture failure must
 // not hide the outcomes of the remaining cases. Any failure is still fatal.
 const failures=[];
 for(const [outcome,selected,seed] of [
  ['changed','stage',changedSeed],['changed','receipt',changedSeed],
  ['changed','retire',changedSeed],['no-change','retire',noChangeSeed]
 ]){
  try{await pageLossFixture(outcome,selected,seed);}
  catch(error){
   failures.push({fixture:'page-loss '+outcome+'/'+selected,status:'FAIL',error:String(error)});
  }
 }
 assert.equal(results.length+failures.length,14,'all previous native fixture scenarios must run');
 // Eight independent three-phase cancellation cases. Different register
 // shapes require explicit new disposable contexts, never a migration.
 for(const scope of ['initial','subsequent'])for(const at of ['prepared-changed','prepared-no-change','stage-ahead','staged']){
  let phase='prepare',checks=0,seed=scope==='subsequent'?changedSeed:undefined;
  const stages=[];
  try{
   for(const step of ['prepare','cancel','archive']){
    phase=step;
    const result=await fixture('cancel-lifecycle','?scope='+scope+'&at='+at+'&phase='+step,seed);
    checks+=result.checks;seed=result.seed;stages.push({phase:step,checks:result.checks});
   }
   results.push({fixture:'cancel-lifecycle '+scope+'/'+at,checks,stages});
  }catch(error){
   failures.push({fixture:'cancel-lifecycle '+scope+'/'+at,status:'FAIL',phase,passedStages:stages,
    notRun:['prepare','cancel','archive'].slice(['prepare','cancel','archive'].indexOf(phase)+1),error:String(error)});
  }
 }
 assert.equal(results.length+failures.length,22,'all previous native fixture scenarios must run');
 for(const [n,mode] of [[1,'complete'],[2,'complete'],[2,'partial-ack'],[2,'second-abort']]){
  let phase='prepare',checks=0,seed;
  const stages=[];
  try{
   for(const step of ['prepare','finish']){
    phase=step;
    const result=await fixture('group-lifecycle','?n='+n+'&mode='+mode+'&phase='+step,seed);
    checks+=result.checks;seed=result.seed;stages.push({phase:step,checks:result.checks});
   }
   results.push({fixture:'group-lifecycle '+n+'/'+mode,checks,stages});
  }catch(error){
   failures.push({fixture:'group-lifecycle '+n+'/'+mode,status:'FAIL',phase,passedStages:stages,
    notRun:phase==='prepare'?['finish']:[],error:String(error)});
  }
 }
 try{
  const result=await fixture('group-lifecycle','?mode=mixed-denial',changedSeed);
  results.push({fixture:'native mixed history / strict ordinary group boundary',checks:result.checks});
 }catch(error){failures.push({fixture:'native mixed history / strict ordinary group boundary',status:'FAIL',error:String(error)});}
 assert.equal(results.length+failures.length,27,'all native fixture scenarios must run');
 console.log('H1_NATIVE_RESULT '+JSON.stringify({status:failures.length?'FAIL':'PASS',browser:browser.version(),scenarios:results,failures}));
 assert.equal(failures.length,0,'all native fixture scenarios must pass');
 await (await import("./mix-native.mjs")).runMix(context,origin);
}finally{await browser.close();}
