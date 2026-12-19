import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {readFile} from 'node:fs/promises';
import {positions} from '../h1/mix-r2.mjs';
import {pendingNativeCases,pendingControls} from '../h1/mix-r3.mjs';
import {controller,sourcePaths} from './mix-native.mjs';

const emit=x=>console.log(JSON.stringify(x));
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const origin='http://localhost/';
const cases=[...positions(sourcePaths)];
assert.equal(cases.length,77);
if(process.argv.includes('--plan')){
 const keys=new Set();
 for(const generate of [pendingNativeCases,pendingControls]){
  for await(const row of generate()){
   assert(!keys.has(row.key));
   keys.add(row.key);
   emit(row);
  }
  assert.equal(keys.size,generate===pendingNativeCases?3234:12243);
 }
}else{
 await run();
}
async function run(){
if(process.env.ID)assert(cases.some(p=>p.id===process.env.ID),'unknown position');
const {chromium}=process.env.PLAYWRIGHT_MODULE?await import(process.env.PLAYWRIGHT_MODULE):
 createRequire(import.meta.url)('playwright');
const browser=await chromium.launch({executablePath:process.env.CHROMIUM??process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE});
const cache=new Map();
async function trial({id,mode,path,prefix,at},outcome,challenge,abort){
 const ctx=await browser.newContext({serviceWorkers:'block'});
 try{
  await ctx.route('**/*',async route=>{
   const url=route.request().url();
   if(url===origin)return route.fulfill({contentType:'text/html',body:'<!doctype html>'});
   if(new URL(url).origin!==new URL(origin).origin||route.request().method()!=='GET')return route.abort();
   const file=new URL(url).pathname;
   if(!/^\/js\/core\/h1\/[\w-]+\.js$/.test(file))return route.abort();
   if(!cache.has(file))cache.set(file,await readFile(new URL('../..'+file,import.meta.url)));
   await route.fulfill({contentType:'text/javascript',body:cache.get(file)});
  });
  const requests=[];
  ctx.on('console',msg=>{
   if(msg.text().startsWith('REQ '))requests.push(JSON.parse(msg.text().slice(4)));
  });
  await ctx.addInitScript(()=>{
   for(const method of ['put','add','delete','clear']){
    const fn=IDBObjectStore.prototype[method];
    IDBObjectStore.prototype[method]=function(...args){
     const result=Reflect.apply(fn,this,args);
     console.log('REQ '+JSON.stringify([this.transaction.db.name,this.name,method,args.at(-1)]));
     return result;
    };
   }
  });
  const owner=mode==='group2'?1:2;
  const windows=[];
  const h=await controller(ctx,origin,owner,false,line=>windows.push(JSON.parse(line.slice(line.indexOf(' ')))));
  const seed=requests.length;
  assert.equal(seed,3);
  const a=h.operation(owner,!mode.startsWith('unchanged'),!mode.startsWith('group')),b=h.operation(3-owner);
  await b.run('admission');
  for(const args of [...prefix.map(x=>[x]),...path.slice(0,at)])assert((await a.run(...args)).committed);
  const before=await h.image(),start=requests.length;
  const unproved=outcome==='unproved';
  h.inject(unproved?(abort?'withhold-abort':'withhold'):abort?'revoke':'loss');
  const target=()=>a.run(...path[at]);
  await assert.rejects(target(),/owner lost/);
  const after=await h.image(),end=requests.length,dispatches=h.measure();
  assert.equal(dispatches,at+prefix.length+2);
  const stores=Object.entries(before).flatMap(([db,tables])=>Object.keys(tables).map(k=>[db,k]));
  assert.equal(stores.length,25);
  const delta=stores.filter(([db,k])=>hash(before[db][k])!==hash(after[db][k]));
  const writes=requests.slice(start,end);
  assert(writes.length);
  const affected=new Set(writes.map(r=>JSON.stringify([r[0]==='pwa-core-h1-v1-registry'?'registry':r[0],r[1]])));
  assert.deepEqual(new Set(delta.map(d=>JSON.stringify(d))),abort?new Set():affected);
  if(abort)assert.deepEqual(before,after);
  const intact=challenge==='intact';
  const altered=intact?null:await h.alter(challenge);
  const baseline=intact?after:await h.image();
  const recoveryStart=requests.length;
  assert.equal(recoveryStart-end,intact?0:1);
  const expected=abort?'prior':'successor';
  const first=await h.resolve();
  assert.equal(first,unproved||!intact?'blocked':expected);
  if(!intact){
   h.checkFault(altered);
   await assert.rejects(h.inspect());
   await assert.rejects(h.reexamine());
   await assert.rejects(h.resolve());
  }else if(unproved){
   const [one,two]=await Promise.allSettled([h.reexamine(),h.reexamine()]);
   if(one.status==='rejected')throw one.reason;
   assert.equal(one.value,expected);
   assert.equal(two.status,'rejected');
   assert.match(two.reason.message,/no new settlement/);
   assert.equal((await h.auditExtension()).result,expected);
   assert.equal(windows.length,1);
  }else await h.inspect();
  await assert.rejects(target(),/blocked/);
  await assert.rejects(b.run('stage'),/blocked/);
  const final=await h.image();
  assert.deepEqual(final,baseline);
  assert.equal(requests.length,recoveryStart);
  assert.equal(h.measure(),dispatches);
  return {windows,settlement:!intact?'blocked':expected,seed,lead:start-seed,dispatches,writes,delta,before:hash(before),after:hash(after),
   intervention:requests.slice(end,recoveryStart),baseline:hash(baseline),final:hash(final),first,
   recoveryWrites:requests.length-recoveryStart,recoveryDispatches:h.measure()-dispatches};
 }finally{await ctx.close();}
}
let failures=0;
try{
 for(const pos of cases){
  if(process.env.ID&&pos.id!==process.env.ID)continue;
  for(const abort of [true,false]){
   let control;
   for(const variant of ['intact','own','foreign-index','unproved']){
    const challenge=variant==='unproved'?'intact':variant;
    const outcome=variant==='unproved'?variant:abort?'abort':'loss';
    const key=[pos.id,outcome,challenge].join('/')+(challenge==='foreign-index'?'/missing':'');
    const meta={key,terminal:abort?'abort':'complete',browser:browser.version()};
    try{
     const result=await trial(pos,outcome,challenge,abort);
     if(variant==='intact')control=result;
     else for(const field of ['seed','lead','dispatches','writes','delta','before','after'])
      assert.deepEqual(result[field],control[field]);
     emit({...meta,...result,partial:'PASS'});
    }catch(error){
     failures++;
     emit({...meta,partial:'FAIL',error:error.stack});
    }
   }
  }
 }
}finally{await browser.close();}
if(failures)process.exitCode=1;
}
