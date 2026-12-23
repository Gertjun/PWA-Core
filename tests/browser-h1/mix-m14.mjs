import {compareCategories,interleavings} from '../h1/mix-transition-host.js';
import {classify,applicable,sha} from '../h1/mix-r6.mjs';
import {randomUUID} from 'node:crypto';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {readFile,appendFile,mkdir} from 'node:fs/promises';
import {existsSync} from 'node:fs';
import {createReadStream} from 'node:fs';
import {positions} from '../h1/mix-r2.mjs';
import {capacityLimits,requireCapacity,pendingNativeCases,pendingControls} from '../h1/mix-r3.mjs';
import {controller,sourcePaths,reexaminationCases} from './mix-native.mjs';

const emit=x=>console.log(JSON.stringify(x));
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const origin='http://localhost/';
const order=process.env.M14_ORDER;
if(order)assert(['AB','BA','stale'].includes(order));
// Frozen from a separate calibration of group2-1-stage. One reservation
// across both terminals and all four challenges. No release on abort.
const integral=process.argv.includes('--r6');
const proof=integral||process.argv.includes('--proof');
const diagnostics=process.argv.includes('--diagnose');
if(diagnostics)assert(!order&&!process.env.ID);
const boundary=process.argv.includes('--boundary');
const fixed={AB:[2,18,22,1012497],BA:[2,18,22,1010933],stale:[2,21,22,1023461]};
const realized=[0,0,0,0];
if(boundary){
 assert(order&&process.env.ID==='group2-1-stage');
 assert(!process.argv.includes('--plan')&&!process.argv.includes('--join'));
}
// Fixed test ceilings for the observed subset, before opening any DB.
// A stale stage adds prepare/approve/observe, never another dispatch.
function sampledRoute(steps){
 const ceiling=requireCapacity(boundary?fixed[order]:[2,1+5*steps+4+(order==='stale'?3:0),
  16+10*steps,(6+steps)*1024*1024]);
 const rows=[],peak=[0,0,0,0];
 let booked=null;
 return {
  reserve(held){
   assert(!booked);
   booked=requireCapacity(ceiling.map((v,k)=>v+held[k]),ceiling);
  },
  record(row){
   requireCapacity(row.used,booked);
   row.used.forEach((v,k)=>peak[k]=Math.max(v,peak[k]));
   rows.push(row);
  },
  finish(){
   for(const name of ['host reserve','host prepare','host integrate','ticket issued',
    'ticket rejected-issued','ticket consumed','resolve'])
    assert(rows.some(r=>r.point===name),name);
   const future=[0,0,0,0];
   for(const row of rows.slice().reverse()){
    row.used.forEach((v,k)=>future[k]=Math.max(v,future[k]));
    row.remaining=row.used.map((v,k)=>future[k]-v);
   }
   peak.forEach((v,k)=>realized[k]=Math.max(v,realized[k]));
   return {ceiling,peak,rows};
  }
 };
}
// Stream the complete traces. Keep only the per-key summary after hashing.
async function* canonical(path){
 let rest='';
 for await(const chunk of createReadStream(path,{encoding:'utf8'})){
  const lines=(rest+chunk).split('\n');
  rest=lines.pop();
  for(const line of lines){
   const row=JSON.parse(line);
   assert.equal(JSON.stringify(row),line);
   yield row;
  }
 }
 assert.equal(rest,'','missing final LF');
}
const sources=['mix-m14.mjs','mix-native.mjs','mix-r6.mjs','mix-read.mjs','mix-realm.mjs',
 '../h1/mix-transition-host.js','../h1/mix-source-fixture.js','../h1/mix-r6.mjs','../h1/mix-r3.mjs'];
const revision=sha(await Promise.all(sources.map(async file=>sha(await readFile(new URL(file,import.meta.url),'utf8')))));
const cases=[...positions(sourcePaths)];
assert.equal(cases.length,77);
if(process.argv.includes('--accept')||process.argv.includes('--register')){
 await register(process.argv[2]==='--accept',process.argv[3]??'.');
}else if(process.argv.includes('--plan')||process.argv.includes('--join')){
 const index=new Map(),joined=process.argv.includes('--join');
 if(joined){
  const file=await readFile(process.argv[process.argv.indexOf('--join')+1],'utf8');
  const expected=[];
  for(const {id} of cases)for(const terminal of ['abort','complete']){
   const outcome=terminal==='abort'?'abort':'loss';
   for(const suffix of [outcome+'/intact',outcome+'/own',outcome+'/foreign-index/missing','unproved/intact'])
    expected.push([id+'/'+suffix,terminal]);
  }
  assert.equal(file.split('\n').length,617);
  assert(file.endsWith('\n'));
  let n=0;
  for(const line of file.trimEnd().split('\n')){
   const r=JSON.parse(line);
   assert.deepEqual([r.key,r.terminal],expected[n++]);
   assert.equal(JSON.stringify(r),line);
   assert(!('browser' in r)&&!('order' in r));
   assert.equal(r.partial,'PASS');
   assert.equal(r.final,r.baseline);
   assert.equal(r.recoveryWrites,0);
   assert.equal(r.recoveryDispatches,0);
   const rows=index.get(r.key)??[];
   assert(!rows.some(x=>x.terminal===r.terminal));
   rows.push(r);
   index.set(r.key,rows);
  }
  assert.equal(n,616);
  assert.equal(index.size,539);
  const paths=process.argv.slice(process.argv.indexOf('--join')+2);
  const full=process.argv.includes('--full');
  if(full)assert.equal(paths.length,3);
  for(const [i,path] of paths.entries()){
   const order=['AB','BA','stale'][i],counts=new Map();
   const sequence=full?cases.flatMap(({id,phase},j)=>
    phase==='admission'&&order!=='BA'?[[id,null]]:expected.slice(j*8,j*8+8)):[];
   let position=0,control;
   for await(const r of canonical(path)){
    if(full){
     assert.equal(r.order,order);
     const expected=sequence[position++];
     assert(expected);
     assert.equal(r.reachability==='N/A',expected[1]===null);
     assert.deepEqual([r.key??r.id,r.terminal??null],expected);
    }
    if(r.reachability==='N/A'){
     assert(cases.some(p=>p.id===r.id&&p.phase==='admission'));
     assert(['AB','stale'].includes(r.order));
     continue;
    }
    const rows=index.get(r.key);
    assert(rows&&['AB','BA','stale'].includes(r.order));
    assert(!rows.some(x=>x.order===r.order&&x.terminal===r.terminal));
    const base=rows.find(x=>!x.order&&x.terminal===r.terminal);
    for(const k of ['partial','first','settlement','recoveryWrites','recoveryDispatches'])
     assert.equal(r[k],base[k]);
    assert.equal(r.baseline,r.final);
    assert.equal(r.resolveEvent,r.targetEvent+4);
    assert.equal(r.firstDeviation,r.first==='blocked'?r.resolveEvent:null);
    assert.equal(r.stale.length,Number(r.order==='stale'));
    const group=r.key.split('/')[0]+'/'+r.order;
    counts.set(group,(counts.get(group)??0)+1);
    if(full){
     if(/\/(abort|loss)\/intact$/.test(r.key))control=r;
     for(const k of ['seed','lead','dispatches','writes','delta','before','after','targetEvent'])
      assert.deepEqual(r[k],control[k]);
     const peak=[0,0,0,0];
     for(const {used,remaining,parts} of r.capacity.rows.slice().reverse()){
      assert.equal(Object.values(parts).reduce((a,b)=>a+b,0),used[3]);
      requireCapacity(used,r.capacity.ceiling);
      used.forEach((v,k)=>peak[k]=Math.max(v,peak[k]));
      assert.deepEqual(remaining,used.map((v,k)=>peak[k]-v));
     }
     assert.deepEqual(peak,r.capacity.peak);
    }
    rows.push({...r,evidence:hash(r),capacity:{peak:r.capacity.peak}});
   }
   if(full)assert.equal(position,sequence.length);
   for(const count of counts.values())assert.equal(count,8);
  }
 }
 const keys=new Set();
 for(const generate of [pendingNativeCases,pendingControls]){
  for await(const row of generate()){
   assert(!keys.has(row.key));
   keys.add(row.key);
   if(joined){
    const source=!row.id.startsWith('group');
    const evidence=index.get(row.key)??[];
    index.delete(row.key);
    row.diagnosis=source?{
     basis:evidence.length?'writer loss in partial trials only':'planned writer loss, unmeasured',
     owner:'gap: A writer closed, B and reader have separate identities',
     gate:'gap: reader lease cannot attest the original writer generation'
    }:{owner:'N/A: no source intent',gate:'N/A: no source diagnosis'};
    row.partial=evidence.map(r=>({
     order:r.order??'base',terminal:r.terminal,reachability:'executed',originalDB:true,
     firstFailure:r.first==='blocked'?'resolve: blocked':null,eventNumber:r.firstDeviation??null,
     dispatchEvent:r.targetEvent??null,sampledPeak:r.capacity?.peak??null,
     intactControl:row.id+'/'+(r.terminal==='abort'?'abort':'loss')+'/intact',
     dbDiff:{target:r.delta,intervention:r.intervention,recovery:[]},
     dispatches:r.dispatches,measuredWrites:r.writes.length,recoveryWrites:r.recoveryWrites,
     evidence:r.order?r.evidence:hash(r)
    }));
   }
   emit(row);
  }
  assert.equal(keys.size,generate===pendingNativeCases?3234:12243);
 }
 assert.equal(index.size,0);
}else{
 await run();
}
async function run(){
if(process.env.ID)assert(cases.some(p=>p.id===process.env.ID),'unknown position');
const {chromium}=process.env.PLAYWRIGHT_MODULE?await import(process.env.PLAYWRIGHT_MODULE):
 createRequire(import.meta.url)('playwright');
const browser=await chromium.launch({executablePath:process.env.CHROMIUM??process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE});
const cache=new Map();
async function context(){
 const ctx=await browser.newContext({serviceWorkers:'block'});

  await ctx.route('**/*',async route=>{
   const url=route.request().url();
   if(url===origin)return route.fulfill({contentType:'text/html',body:'<!doctype html>'});
   if(new URL(url).origin!==new URL(origin).origin||route.request().method()!=='GET')return route.abort();
   const file=new URL(url).pathname;
   if(!/^\/js\/core\/h1\/[\w-]+\.js$/.test(file))return route.abort();
   if(!cache.has(file))cache.set(file,await readFile(new URL('../..'+file,import.meta.url)));
   await route.fulfill({contentType:'text/javascript',body:cache.get(file)});
  });
 return ctx;
}
async function trial({id,mode,path,prefix,at},outcome,challenge,abort,row){
 const accounting=proof?[]:null;
 const samples=order&&!proof?sampledRoute(at+prefix.length+2):null;
 if(boundary){
  // Exercise the same admission before opening a context or creating a DB.
  for(const mask of [1,2,4,8,15])
   assert.throws(()=>samples.reserve(fixed[order].map((_,k)=>Number(!!(mask&(1<<k))))),/capacity/);
 }
 samples?.reserve([0,0,0,0]);
 const ctx=await context();
 try{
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
  const h=await controller(ctx,origin,owner,false,line=>windows.push(JSON.parse(line.slice(line.indexOf(' ')))),samples?.record,accounting);
  const seed=requests.length;
  assert.equal(seed,3);
  const a=h.operation(owner,!mode.startsWith('unchanged'),!mode.startsWith('group')),b=h.operation(3-owner);
  const lead=[...prefix.map(x=>[x]),...path.slice(0,at)];
  const admit=async op=>assert((await op.run('admission')).committed);
  if(order==='AB'||order==='stale'){
   assert.deepEqual(lead.shift(),['admission']);
   if(order==='AB'){
    await admit(a);await admit(b);
   }else{
    // Interleave the other admission with a group stage approval.
    const [group,other]=owner===1?[a,b]:[b,a];
    await admit(group);
    h.between(()=>admit(other));
    assert((await group.run('stage')).stale);
   }
  }else await admit(b);
  for(const args of lead)assert((await a.run(...args)).committed);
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
  const probe=row?.control??row?.challenge;
  const refusal=row&&['original','attestation','owner','gate','frontier','target'].includes(row.challenge);
  const intact=refusal||challenge==='intact';
  const altered=intact?null:await h.alter(challenge);
  const baseline=intact?after:await h.image();
  if(altered?.unreachable){
   assert.deepEqual(baseline,after);
   assert.equal(requests.length,end);
   assert.equal(h.measure(),dispatches);
   return {key:row.key,order,unreachable:altered,context:sha(randomUUID()),after:hash(after),
    originalDB:true,dispatches,recoveryWrites:0};
  }
  const recoveryStart=requests.length;
  assert.equal(recoveryStart-end,intact?0:challenge==='both'?2:1);
  const expected=abort?'prior':'successor';
  const first=await h.resolve(refusal?{reject:probe}:undefined);
  assert.equal(first,refusal||unproved||!intact?'blocked':expected);
  const contradiction=h.contradiction();
  if(contradiction){
   assert(!intact&&!unproved);
   assert.deepEqual(JSON.parse(contradiction).slice(1),abort?['abort','successor']:['complete','prior']);
   assert.equal(h.events().at(-1)[6],'dispatch');
   await assert.rejects(h.inspect());
   await assert.rejects(h.reexamine());
   await assert.rejects(h.resolve());
  }else if(refusal){
   assert.equal(h.events().at(-1)[6],'dispatch');
  }else if(!intact){
   if(!unproved)h.checkFault(altered);
   await assert.rejects(h.inspect());
   await assert.rejects(h.reexamine());
   await assert.rejects(h.resolve());
  }else if(unproved){
   const [one,two]=await Promise.allSettled([h.reexamine(undefined,0,probe?.startsWith('P-')?probe.slice(2):undefined),h.reexamine()]);
   if(one.status==='rejected')throw one.reason;
   assert.equal(one.value,expected);
   assert.equal(two.status,'rejected');
   assert.match(two.reason.message,/no new settlement/);
   assert.equal((await h.auditExtension()).result,expected);
   assert.equal(windows.length,1);
  }else await h.inspect(probe?.startsWith('P-')?probe.slice(2):undefined);
  if(probe==='B-before-A'){
   await assert.rejects(b.run('stage'),/blocked/);
   await assert.rejects(target(),/blocked/);
  }else{
   await assert.rejects(target(),/blocked/);
   await assert.rejects(b.run('stage'),/blocked/);
  }
  const final=await h.image();
  assert.deepEqual(final,baseline);
  assert.equal(requests.length,recoveryStart);
  assert.equal(h.measure(),dispatches);
  let extra=diagnostics?{diagnosis:await h.diagnoseClassification(false)}:{};
  if(diagnostics)assert.equal(requests.length,recoveryStart);
  if(order){
   const events=h.events(),last=events.at(-1),dispatch=events.at(refusal||contradiction?-1:-5);
   assert.equal(last[6],refusal||contradiction?'dispatch':'resolve');
   assert.equal(dispatch[6],'dispatch');
   const stale=events.filter(e=>e[6]==='observe'&&e[13][1]==='not-dispatched');
   assert.equal(stale.length,Number(order==='stale'));
   extra={order,contradiction,stale:stale.map(e=>e[4]),targetEvent:dispatch[4],resolveEvent:last[4],
    firstDeviation:first==='blocked'?last[4]:null,...(proof?{accounting}: {capacity:samples.finish()})};
  }
  if(row){
   const intervention=requests.slice(end,recoveryStart);
   Object.assign(extra,{inventory:stores.map(([n,k])=>[n,k,k==='unresolved-index'?after[n][k].map(([key])=>key):after[n][k].length]),context:sha(randomUUID()),key:row.key,probe,originalDB:true,
    measuredWrites:writes.length,unauthorizedWrites:requests.length-recoveryStart,
    dbDiff:{target:delta,intervention,recovery:[]},refusal:!!refusal});
  }
  return {...extra,windows,settlement:!intact?'blocked':expected,seed,lead:start-seed,dispatches,writes,delta,before:hash(before),after:hash(after),
   intervention:requests.slice(end,recoveryStart),baseline:hash(baseline),final:hash(final),first,
   recoveryWrites:requests.length-recoveryStart,recoveryDispatches:h.measure()-dispatches};
 }finally{await ctx.close();}
}
const matrix=new Set(),controls=new Set(),pairs=new Set();
for await(const {key} of pendingNativeCases())matrix.add(key);
for await(const {key} of pendingControls())controls.add(key);
const seen=new Set();
console.error(JSON.stringify({browser:browser.version(),node:process.version}));
let failures=0;
try{
 if(process.argv.includes('--d7')){
  const coverage=interleavings();
  assert(coverage.includes('stage/registry/stage-ack/stale'));
  emit({coverage});
  for(const name of (process.env.D7?.split(',')??['no-allocate','deny','timeout','revoke','debt','overtake','abort','ack','loss','recheck',
   ...['foreign','index'].flatMap(field=>['growth','shrink','replace'].map(op=>'scan-'+field+'-'+op))])){
   const ctx=await context(),accounting=[],pressure={};
   try{
    const h=await controller(ctx,origin,1,false,()=>{},null,accounting,pressure);
    const a=h.operation(1),b=h.operation(2);
    const snapshot=async()=>[...h.state().map(sha),sha(await h.image())];
    const start=await snapshot();
    let result,checks=[];
    if(['timeout','revoke'].includes(name)){
     pressure.interrupt=()=>{
      if(name==='timeout')pressure.signal=AbortSignal.timeout(10);
      else{const c=new AbortController();pressure.signal=c.signal;c.abort();}
      return pressure.signal;
     };
     await assert.rejects(a.run('admission'),/interrupted booking/);
     assert(pressure.result&&pressure.signal.aborted);
     result=pressure.result;
    }else if(name==='deny'){
     h.inject('deny-plan');
     assert((await a.run('admission')).denied);
     assert.equal(h.measure(),0);
     assert.equal((await snapshot()).at(-1),start.at(-1));
     assert.deepEqual(h.events().map(e=>e[6]),['genesis','allocate','prepare','approve','observe']);
     result='D-12(i)';
    }else{
     await a.run('admission');
     await b.run('admission');
     if(name==='no-allocate'){
      const offset=h.events().length,index=accounting.length;
      assert((await a.run('stage')).committed);
      assert.deepEqual(h.events().slice(offset).map(e=>e[6]),['prepare','approve','dispatch','observe']);
      const booked=accounting.slice(index);
      assert.deepEqual(booked.map(b=>b.point),['reserve','dispatch']);
      const [plan,dispatch]=booked;
      assert.equal(plan.binding,dispatch.binding);
      assert.equal(plan.step,'stage');
      assert.deepEqual(plan.points.map(p=>p[0]),['prepare','approve','dispatch','observe','readback']);
      assert.deepEqual(plan.points[0][9].ceilingBefore,plan.peak);
      assert.deepEqual(plan.points.at(-1)[2],[0,0,0,0]);
      result='D-12(h)';
     }else if(name==='debt'||name==='overtake'){
      await b.run('stage');
      h.between(async()=>{
       const original=await snapshot();
       if(name==='debt'){
        pressure.point='stale';
        await assert.rejects(b.run('stage-ack'),/capacity/);
        assert.deepEqual(await snapshot(),original);
        assert(pressure.test);
        throw Error('B refused before allocation');
       }
       assert((await b.run('stage-ack')).committed);
      });
      if(name==='debt'){
       await assert.rejects(a.run('stage'),/B refused/);
       result=pressure.test;
      }else{
       assert((await a.run('stage')).stale);
       assert.equal(accounting.at(-1).route,'stage/registry/stage-ack/stale');
       assert(accounting.at(-1).points.at(-1)[9].closes);
       result=accounting.at(-1).route;
      }
     }else{
      const before=await h.image(),event=h.events().length;
      h.inject(name==='abort'?'revoke':name==='recheck'?'withhold':'loss');
      await assert.rejects(a.run('stage'),/owner lost/);
      assert.deepEqual(h.events().slice(event).map(e=>e[6]),['prepare','approve','dispatch']);
      if(name==='abort')assert.deepEqual(before,await h.image());
      const changed=name.startsWith('scan-')&&await h.alter(name);
      const db=await h.image(),count=h.measure();
      result=await h.resolve();
      assert.equal(result,changed||name==='recheck'?'blocked':name==='abort'?'prior':'successor');
      if(changed)h.checkFault(changed);
      if(name==='recheck'){
       assert.equal(await h.reexamine(),'successor');
       result=await h.auditExtension();
      }
      assert.equal(count,h.measure());
      assert.deepEqual(await h.image(),db);
      if(name==='ack'){
       await h.inspect();
       await h.acknowledge(a);
       assert.equal(h.measure(),count+1);
      }
      if(name==='loss'){
       const {limits,points}=accounting.at(-1);
       const actual=points.at(-1)[9].actual;
       for(const key of Object.keys(limits)){
        for(const target of ['forecast','measurement']){
         const pair=structuredClone([limits,actual]);
         delete pair[Number(target==='measurement')][key];
         assert.throws(()=>compareCategories(...pair),/capacity/);
         checks.push([target,key,'detected']);
        }
       }
       assert.deepEqual(points.at(-1)[2],[0,0,0,0]);
      }
     }
    }
    emit({name,result,checks,start,end:await snapshot(),dispatches:h.measure(),accounting});
   }catch(error){failures++;console.error(name,error);emit({name,failure:error.message});}
   finally{await ctx.close();}
  }
  if(failures)process.exitCode=1;
  return;
 }
 if(process.argv.includes('--pressure')){
  for(const point of ['reserve','dispatch'])for(let mask=1;mask<16;mask++){
   const ctx=await context();
   try{
    const host=await controller(ctx,origin,1,false,console.log,null,[],{point,mask});
    emit(await host.shortage());
   }finally{await ctx.close();}
  }
  return;
 }
 if(proof){
  assert(order&&!boundary&&!diagnostics);
  const selected=process.env.ID?[process.env.ID]:process.env.IDS?.split(',');
  if(selected)assert(selected.length&&new Set(selected).size===selected.length&&
   selected.every(id=>cases.some(p=>p.id===id)));
  const positions=selected?cases.filter(x=>selected.includes(x.id)):cases;
  if(integral){
   const dir=process.env.M14_SHARDS;
   if(dir)await mkdir(dir,{recursive:true});
   const scheduled=[];
   for(const generate of [pendingNativeCases,pendingControls])
    for await(const row of generate())scheduled.push(row);
   for(const pos of positions){
    if(!applicable(pos).includes(order))continue;
    const controls=new Map(),done=new Set();
    const file=dir&&dir+'/R7-'+order+'-'+pos.id+'.jsonl';
    const rows=scheduled.filter(x=>x.id===pos.id);
    if(file&&existsSync(file))for await(const pair of canonical(file)){
     const {key}=pair.trial;
     assert(pair.revision===revision&&pair.trial.order===order&&!done.has(key));
     const item=rows.find(x=>x.key===key);
     assert(item);
     if(pair.failure)failures++;
     else classify(pos,item,[pair]);
     done.add(key);
    }
    for(const row of rows){
     if(done.has(row.key))continue;
     if(process.env.KEY&&!process.env.KEY.split(',').includes(row.key))continue;
     const {key,outcome,challenge,control}=row,abort=outcome==='abort';
     const record=async pair=>{
      const line={revision,...pair};
      if(file)await appendFile(file,JSON.stringify(line)+'\n');
      else emit(line);
     };
     try{
     const base=pos.id+'/'+outcome+'/intact';
     if(!controls.has(base)){
      const intact=scheduled.find(x=>x.key===base);
      controls.set(base,await trial(pos,outcome,'intact',abort,intact));
     }
     const reference=controls.get(base);
     const variant=challenge==='foreign'?'B':challenge==='mixed'?'both':
      challenge==='intact'?'intact':control?challenge+'/'+control:challenge;
     const result=await trial(pos,outcome,process.env.R7_ORIGINAL&&challenge==='retained-artifact'?variant.replace(challenge,challenge+'-original'):variant,abort,row);
     const pair={control:reference,controlHash:sha(reference),trial:result};
     classify(pos,row,[pair]);
     await record(pair);
     }catch(error){
      failures++;
      console.error(key,error);
      await record({trial:{key,order},failure:String(error.stack??error)});
     }
    }
   }
   return;
  }
  for(const pos of positions){
   if(pos.phase==='admission'&&order!=='BA'){
    emit({id:pos.id,order,reachability:'N/A',reason:'A admission is the lost target, B must already be live'});
    continue;
   }
   for(const abort of [true,false]){
    const outcome=abort?'abort':'loss',intactControl=pos.id+'/'+outcome+'/intact';
    let control;
    for(const challenge of ['intact','foreign','own-index']){
     const key=pos.id+'/'+outcome+'/'+challenge+(challenge==='own-index'?
      (abort&&pos.phase==='admission'||!abort&&['retire','abandon-retire'].includes(pos.phase)?'/unexpected':'/missing'):'');
     assert(matrix.has(key)!==controls.has(key));
     const r=await trial(pos,outcome,challenge==='foreign'?(process.env.M14_GROW?'growth':'B'):challenge,abort);
     if(!control)control=r;
     for(const k of ['seed','lead','dispatches','writes','delta','before','after','targetEvent'])
      assert.deepEqual(r[k],control[k]);
     emit({key,intactControl,controlHash:hash(control),...r});
    }
   }
  }
  return;
 }
 if(process.argv.includes('--recheck')){
  await reexaminationCases(context,origin);
  return;
 }
 if(diagnostics){
  let count=0;
  for(const pos of cases.filter(p=>!p.mode.startsWith('group'))){
   for(const abort of [true,false]){
    const result=await trial(pos,'unproved','intact',abort);
    assert.equal(result.diagnosis.outcomes.length,8);
    emit({id:pos.id,terminal:abort?'abort':'complete',...result});
    count++;
   }
  }
  assert.equal(count,68);
  return;
 }
 for(const pos of cases){
  if(process.env.ID&&pos.id!==process.env.ID)continue;
  if(pos.phase==='admission'&&['AB','stale'].includes(order)){
   emit({id:pos.id,order,reachability:'N/A',reason:'A admission is the lost target, B must already be live'});
   continue;
  }
  const start=pairs.size;
  for(const abort of [true,false]){
   let control;
   for(const variant of ['intact','own','foreign-index','unproved']){
    const challenge=variant==='unproved'?'intact':variant;
    const outcome=variant==='unproved'?variant:abort?'abort':'loss';
    const key=[pos.id,outcome,challenge].join('/')+(challenge==='foreign-index'?'/missing':'');
    const meta={key,terminal:abort?'abort':'complete'};
    const pair=JSON.stringify(meta);
    assert(!pairs.has(pair)&&matrix.has(key)!==controls.has(key));
    pairs.add(pair);
    seen.add(key);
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
  assert.equal(pairs.size-start,8);
 }
 const n=cases.filter(p=>(!process.env.ID||p.id===process.env.ID)&&
  !(p.phase==='admission'&&['AB','stale'].includes(order))).length;
 assert.equal(pairs.size,n*8);
 if(boundary)assert.deepEqual(realized,fixed[order]);
 assert.equal([...seen].filter(k=>matrix.has(k)).length,n*5);
 assert.equal([...seen].filter(k=>controls.has(k)).length,n*2);
}finally{await browser.close();}
if(failures)process.exitCode=1;
}

// A hash identifies an input, never a successful trial. Reconstruct the
// register from canonical rows, with no imported status or reachability.
async function register(accept,dir){
 const paired=new Map(),planned=new Map(),index=new Map(),seen=new Set(),files=new Map();
 for(const generate of [pendingNativeCases,pendingControls]){
  for await(const row of generate()){
   assert(!planned.has(row.key));
   planned.set(row.key,row);
  }
  assert.equal(planned.size,generate===pendingNativeCases?3234:12243);
 }
 const manifest=await readFile(dir+'/SHA256SUMS','utf8');
 assert(manifest.endsWith('\n'));
 for(const line of manifest.trimEnd().split('\n')){
  const [,digest,file]=line.match(/^([a-f0-9]{64})  ([a-zA-Z0-9_-]+\.(?:jsonl|log))$/)??[];
  assert(file&&!files.has(file),'invalid manifest');
  const sum=createHash('sha256');
  for await(const part of createReadStream(dir+'/'+file))sum.update(part);
  assert.equal(sum.digest('hex'),digest,file);
  files.set(file,digest);
  if(file.startsWith('R7-')||file.startsWith('R6-')){
   for await(const pair of canonical(dir+'/'+file)){
    const {key,order}=pair.trial;
    assert.equal(pair.revision,revision,'incompatible host');
    assert(planned.has(key)&&file.slice(3).startsWith(order+'-'));
    const row=planned.get(key),pos=cases.find(p=>p.id===row.id);
    const list=paired.get(key)??[];
    assert(applicable(pos).includes(order)&&!list.some(item=>item.order===order));
    if(pair.failure)list.push({order,failure:pair.failure});
    else list.push(classify(pos,row,[pair]).evidence[0]);
    paired.set(key,list);
   }
   continue;
  }
  if(file==='pressure.jsonl'||file==='a.log'||file==='native-C.jsonl')continue;
  assert(/^(AB|BA|stale)(-[\w-]+)?\.jsonl$/.test(file),file);
  const order=file.split(/[.-]/)[0];
  let control,n=0,previous=-1;
  for await(const row of canonical(dir+'/'+file)){
   assert.equal(row.order,order);
   const id=row.id??row.key.split('/')[0],position=cases.findIndex(p=>p.id===id);
   assert(position>=0);
   const pos=cases[position];
   if(n%6===0){
    assert(position>previous&&!seen.has(order+'/'+id));
    seen.add(order+'/'+id);
    previous=position;
   }else assert.equal(previous,position);
   if(pos.phase==='admission'&&order!=='BA'){
    assert.deepEqual(row,{id,order,reachability:'N/A',reason:'A admission is the lost target, B must already be live'});
    continue;
   }
   const abort=n%6<3,outcome=abort?'abort':'loss',variant=n%3;
   const absent=abort&&pos.phase==='admission'||!abort&&['retire','abandon-retire'].includes(pos.phase);
   const suffix=['intact','foreign','own-index/'+(absent?'unexpected':'missing')][variant];
   const key=id+'/'+outcome+'/'+suffix;
   assert(planned.has(key));
   assert.equal(row.key,key);
   assert.equal(row.intactControl,id+'/'+outcome+'/intact');
   const {key:k,intactControl,controlHash,...trial}=row;
   if(!variant)control=trial;
   assert.equal(controlHash,hash(control));
   for(const field of ['seed','lead','dispatches','writes','delta','before','after','targetEvent'])
    assert.deepEqual(trial[field],control[field]);
   assert.equal(row.dispatches,pos.at+pos.prefix.length+2);
   assert(row.writes.length>0&&row.targetEvent>0);
   assert.equal(row.resolveEvent,row.targetEvent+4);
   assert.equal(row.firstDeviation,variant?row.resolveEvent:null);
   assert.equal(row.first,variant?'blocked':abort?'prior':'successor');
   assert.equal(row.settlement,row.first);
   assert.equal(row.stale.length,Number(order==='stale'));
   assert.equal(row.intervention.length,Number(variant!==0));
   assert.equal(row.baseline===row.after,!variant);
   assert.equal(row.before===row.after,abort);
   assert.equal(row.final,row.baseline);
   assert.equal(row.recoveryWrites,0);
   assert.equal(row.recoveryDispatches,0);
   assert.equal(row.accounting.filter(x=>x.point==='dispatch').length,row.dispatches);
   assert.equal(row.accounting.filter(x=>x.point==='reserve').length,row.dispatches+row.stale.length);
   for(const {peak,points,masks,branches} of row.accounting){
    requireCapacity(peak);
    assert.equal(masks,15);
    assert(branches.length>=8&&points.length);
    for(const [,actual,remaining] of points){
     requireCapacity(actual,peak);
     requireCapacity(actual.map((n,i)=>n+remaining[i]),peak);
    }
   }
   assert.equal(row.accounting.at(-1).points.at(-1)[0],'read');
   const trials=index.get(key)??[];
   trials.push({order,originalDB:true,firstDeviation:row.firstDeviation,intactControl,controlHash,
    dbDiff:{target:row.delta,intervention:row.intervention,recovery:[]},
    dispatches:row.dispatches,measuredWrites:row.writes.length,recoveryWrites:row.recoveryWrites,
    evidence:hash(row),file});
   index.set(key,trials);
   n++;
  }
  assert.equal(n%6,0,'incomplete control set');
 }
 if(files.has('pressure.jsonl')){
  let i=0;
  for await(const r of canonical(dir+'/pressure.jsonl')){
   assert.equal(r.point,i<15?'reserve':'dispatch');
   assert.equal(r.mask,i%15+1);
   if(r.mask===8)assert.equal(r.padding+r.peak[3],capacityLimits[3]+1);
   assert.equal(r.last,i<15?'genesis':'approve');
   assert.equal(r.before,r.after);
   assert.equal(r.dispatches,0);
   requireCapacity(r.peak);
   i++;
  }
  assert.equal(i,30);
 }
 if(files.has('a.log')){
  const lines=(await readFile(dir+'/a.log','utf8')).trimEnd().split('\n');
  for(const [marker,count] of Object.entries({REEXAMINE:6,BUSY:6,STOP:19,REVOKED:10,CROSS:4,READ_WINDOW:7}))
   assert.equal(lines.filter(l=>l.startsWith('H1_M14_'+marker+' ')).length,count);
  for(const point of ['second-blocked','conflict','conflict-prior'])assert(lines.includes('H1_M14_STOP '+point+' PASS'));
  for(const line of lines.filter(l=>l.startsWith('H1_M14_REEXAMINE '))){
   const r=JSON.parse(line.slice(line.indexOf(' ')));
   assert.equal(r.result,r.fault==='withhold'?'successor':'prior');
   assert.equal(r.measurements.length,10);
   requireCapacity(r.peak,r.budget);
  }
 }
 if(files.has('native-C.jsonl')){
  const expected=cases.filter(x=>!x.mode.startsWith('group')).flatMap(p=>['abort','complete'].map(t=>[p.id,t]));
  let i=0;
  for await(const r of canonical(dir+'/native-C.jsonl')){
   assert.deepEqual([r.id,r.terminal],expected[i++]);
   assert.equal(r.diagnosis.outcomes.length,8);
   assert.equal(r.recoveryWrites,0);
   assert.equal(r.final,r.baseline);
  }
  assert.equal(i,68);
 }
 const totals={'PASS':0,'NOT RUN':0,'FAIL':0,'N/A':0};
 let gap;
 for(const row of planned.values()){
  row.partial=index.get(row.key)??[];
  const pos=cases.find(x=>x.id===row.id);
  const evidence=paired.get(row.key)??[],failure=evidence.find(e=>e.failure);
  const missing=applicable(pos).filter(o=>!evidence.some(e=>e.order===o));
  const status=failure?'FAIL':missing.length?'NOT RUN':evidence.every(e=>e.na)?'N/A':'PASS';
  const reason=failure?.failure??(missing.length?'missing trial/control '+missing.join(','):status==='N/A'?evidence[0].na:null);
  Object.assign(row,{status,reason,evidence});
  totals[row.status]++;
  if(!['PASS','N/A'].includes(row.status))gap??=row;
  else{
   row.originalDB=true;
   row.intactControl=row.id+'/'+row.outcome+'/intact';
   for(const k of ['dbDiff','dispatches','measuredWrites'])row[k]=row.evidence.map(e=>e[k]);
  }
  if(!accept)emit(row);
 }
 console.error(JSON.stringify({orders:seen.size,partial:index.size,paired:paired.size,totals,first:gap?.key,reason:gap?.reason}));
 if(accept){
  if(gap)throw Error(gap.status+' '+gap.key+': '+gap.reason);
  for(const file of ['pressure.jsonl','a.log','native-C.jsonl'])assert(files.has(file),'NOT RUN '+file);
 }
}
