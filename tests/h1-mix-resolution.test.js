import {U} from './h1/fixtures.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture} from './h1/mix-source-fixture.js';
import {verifyRead} from './browser-h1/mix-read.mjs';
import {createHash} from 'node:crypto';

const raw=JSON.stringify,hash=x=>createHash('sha256').update(raw(x)).digest('hex');
test('MIX resolution cannot replace unknown observation, append twice or bypass the original frontier',async()=>{
 const f=await fixture(),a=f.operation(1),b=f.operation(2);
 await b.run('admission');await a.run('admission');
 const prior=f.h.snapshot();
 await a.run('stage',0,'unknown');
 const original=f.h.snapshot(),c=JSON.parse(original);
 const extension=raw({frontier:c.frontier,events:[],objects:[]});
 for(const before of [prior,original]){
  await assert.rejects(f.h.integrate(before,extension,()=> 'successor'));
  assert.equal(f.h.snapshot(),original);
 }
 await assert.rejects(b.run('stage'));
 assert.equal(f.h.snapshot(),original);
 assert((await f.h.verify(original)).outstanding);
});

test('MIX readback refuses a forged successor even with a recomputed terminal digest',()=>{
 const frontier=['run',3,'dispatch',4],vs=[U(20)],scope=['s','p','r'];
 const image={registry:{},['pwa-core-h1-v1-vault:'+vs[0]]:[]};
 const successor={...image,registry:{changed:true}};
 const subject={frontier,scope,intent:'i',vs,attempt:'a',link:'dispatch',session:'observer',read:'read',
  prior:raw(image),successor:raw(successor),foreign:'[]'};
 const events=[],objects=new Map();
 function keep(x){objects.set(hash(x),raw(x));return hash(x);}
 let last='dispatch';
 function add(kind,payload){
  const row=['pwa-core','h1-mix-fixture-event',1,'run',4+events.length,last,kind,
   scope,'observer','i',vs,'resolve-readback','read',payload];
  events.push(raw(row));last=hash(row);
 }
 const a=keep(image),b=keep(successor);
 add('prepare',['a','dispatch',frontier,a,b]);subject.prepare=last;
 add('approve',[last,'a','dispatch','observer','read-only','allow']);
 add('observe',[last,'a','dispatch','observer','settled',keep({}),[[vs[0],keep([])]],keep([])]);
 const observation=last;
 add('resolve',[last,'a','dispatch','observer',a,b,'prior']);
 const valid=raw({events,objects:[...objects],frontier:['run',7,last,8]});
 assert.equal(verifyRead(valid,subject,raw([image,[]])),'prior');
 assert.throws(()=>verifyRead(valid,subject,raw([image,[['foreign',[]]]])));
 assert.throws(()=>verifyRead(valid,subject,raw([successor,[]])));
 events.pop();last=observation;
 add('resolve',[last,'a','dispatch','observer',a,b,'successor']);
 const bytes=raw({events,objects:[...objects],frontier:['run',7,last,8]});
 assert.throws(()=>verifyRead(bytes,subject,raw([image,[]])));

});

// Exercise the same controller and host boundaries with a deterministic
// transport. Only the Playwright run establishes actual locks and IDB.
import {controller,recoverySteps,groupFault,crossHost,anomalies,laterGroup,sourcePaths,sourceFault,driftCases,driftFault} from './browser-h1/mix-native.mjs';
import {createProfileCatalog,sessionLockNames,physicalVaultName} from '../js/core/h1/profile.js';
function model(){
 const db={},writes=[];
 const setupWrites=[];
 function mutate({name,store,key,value,replace},catalog){
  const snapshot=()=>structuredClone(Object.fromEntries(Object.keys(catalog).map(k=>[k,db[k]])));
  const before=snapshot();
  const rows=db[name][store];
  if(value===null){
   const index=rows.findIndex(([k])=>k===key);
   assert(index>=0);rows.splice(index,1);
  }else{
   if(replace)rows.splice(rows.findIndex(([k])=>k===key),1);
   assert(!rows.some(([k])=>k===key));
   rows.push([key,value]);rows.sort(([a],[b])=>a<b?-1:1);
  }
  setupWrites.push([name,store,key,value]);
  return [before,snapshot()];
 }
 return {writes,setupWrites,mutate,async newPage(){
  let closed=false,gate=false,revoked=false,generation=0;
  const frame={isDetached:()=>closed,evaluate:(fn,args)=>fn(args.map(x=>x.value))};
  return {goto(){},mainFrame:()=>frame,isClosed:()=>closed,close(){closed=true;},
   evaluateHandle(fn,{profiles,index,seed,reader,identity}){
    Object.assign(db,structuredClone(seed));
    const profile=createProfileCatalog(profiles).resolve(profiles[index]),key={};
    const names=profile.domains.map(d=>physicalVaultName(d.vaultId)).reverse();
    const api={
     check(){if(revoked)throw Error('niet meer geldig');},
     generation:()=>gate?generation:null,enter(){gate=true;generation++;},leave(){gate=false;},open(){},close(){},revoke(){revoked=true;},
     witness:()=>key,attest(k){
      api.check();assert.equal(k,key);
      return [profile,sessionLockNames(profile),gate,identity];
     },
     scan:()=>structuredClone(Object.fromEntries([...names,'registry'].map(k=>[k,db[k]])))
    };
    if(!reader)api.write=({name,delta,before,fault})=>{
     assert(gate);api.check();assert.deepEqual(db[name],before);
     writes.push([name,structuredClone(delta)]);
     if(!['abort','revoke'].includes(fault))for(const [store,k,old,value] of delta){
      const rows=db[name][store],i=rows.findIndex(([a])=>raw(a)===raw(k));
      assert.deepEqual(rows[i]?.[1]??null,old);
      if(i>=0)rows.splice(i,1);
      if(value!==null)rows.push([k,value]);
      rows.sort(([a],[b])=>raw(a)<raw(b)?-1:1);
     }
     return {image:before,revoked:fault==='revoke',requests:delta.length,outcome:['abort','revoke'].includes(fault)?'abort':'complete'};
    };
    return {value:api,evaluate:(f,x)=>f(api,x),evaluateHandle:f=>({value:f(api)})};
   }};
 }};
}
for(const [fault,result] of [['loss','successor'],['revoke','prior'],['withhold','blocked']]){
 test('MIX model: live dispatch rejects substituted, forged and stale proof before '+result,async()=>{
  const ctx=model(),h=await controller(ctx,'model',true),a=h.operation(1),b=h.operation(2);
  await b.run('admission');await a.run('admission');
  h.inject(fault);await assert.rejects(a.run('stage'),/owner lost/);
  assert.equal(ctx.writes.length,3);
  assert.equal(await h.resolve(),result);
  if(result!=='blocked')await h.inspect();
  assert.equal(ctx.writes.length,3);
  if(result==='successor'){
   await h.acknowledge(a);
   assert.equal(ctx.writes.length,4);
   const [target,delta]=ctx.writes[3];
   assert.equal(target,'registry');assert.equal(delta.length,1);
   assert.deepEqual(delta[0].slice(0,2),['journal',a.id]);
  }else await assert.rejects(h.acknowledge(a));
 });
}
test('MIX model: revoked successor reaches reserved ACK without a fourth write',async()=>{
 const ctx=model(),h=await controller(ctx,'model',true),a=h.operation(1),b=h.operation(2);
 await b.run('admission');await a.run('admission');
 h.inject('loss');await assert.rejects(a.run('stage'),/owner lost/);
 assert.equal(await h.resolve(),'successor');
 await h.inspect();await h.acknowledge(a,true);
 assert.equal(ctx.writes.length,3);
});

for(const phase of recoverySteps)for(const fault of ['loss','revoke','withhold']){
 test('MIX model: group '+phase+' '+fault,async()=>{
  const ctx=model(),h=await controller(ctx,'model',true);
  const original=await groupFault(h,phase,fault);
  const ack=phase==='promote'&&fault==='loss';
  assert.equal(ctx.writes.length,original+Number(ack));
  if(ack){
   const [db,delta]=ctx.writes.at(-1);
   assert.equal(db,'registry');
   assert.equal(delta.length,1);
   assert.equal(delta[0][0],'journal');
  }
 });
}
test('MIX model: two hosts reject exchanged tickets and changed gates',async()=>{
 const contexts=[model(),model()];
 await crossHost(...await Promise.all(contexts.map(ctx=>controller(ctx,'model',true))));
 assert.deepEqual(contexts.map(ctx=>ctx.writes.length),[3,3]);
});
test('MIX model: revoked promotion successor cannot dispatch its commit ACK',async()=>{
 const ctx=model(),h=await controller(ctx,'model',true);
 assert.equal(await groupFault(h,'promote','loss',true),ctx.writes.length);
});

for(const [phase,kind] of anomalies)for(const fault of ['loss','revoke']){
 test('MIX model: settled blocked '+phase+' '+kind+' '+fault,async()=>{
  const ctx=model(),h=await controller(ctx,'model',true);
  const original=await groupFault(h,phase,fault,false,{kind,mutate:ctx.mutate});
  assert.equal(ctx.setupWrites.length,1);
  assert.equal(ctx.writes.length,original);
 });
}

for(const target of laterGroup)for(const fault of ['loss','revoke','withhold'])
 test('MIX later group '+target+' '+fault,async()=>{
  const ctx=model(),h=await controller(ctx,'model',true);
  const count=await groupFault(h,target,fault);
  assert.equal(ctx.writes.length,count+Number(fault==='loss'&&['stage#2','promote#2'].includes(target)));
 });
test('MIX missing second promotion receipt denies valid ACK',async()=>{
 const ctx=model(),h=await controller(ctx,'model',true);
 assert.equal(await groupFault(h,'promote#2','loss',ctx.mutate),ctx.writes.length);
 assert.equal(ctx.setupWrites.length,1);
});
for(const [mode,path] of Object.entries(sourcePaths))for(const target of path)for(const fault of ['loss','revoke','withhold'])
 test('MIX source recovery '+mode+' '+target+' '+fault,async()=>{
  const ctx=model(),h=await controller(ctx,'model',2);
  assert.equal(await sourceFault(h,mode,target,fault),ctx.writes.length);
 });
for(const changed of [true,false])for(const mode of ['committing','unknown','abort'])
 test('MIX forbidden cancel '+changed+' '+mode,async()=>{
  const ctx=model(),h=await controller(ctx,'model',false);
  await h.forbidden(changed,mode);
  assert.equal(ctx.writes.length,3+2*Number(changed)+Number(mode!=='committing'));
 });
for(const [mode,target] of driftCases)
 test('MIX foreign drift '+mode+' '+target,async()=>{
  const ctx=model(),h=await controller(ctx,'model',mode==='group'?true:2);
  assert.equal(await driftFault(h,mode,target,ctx.mutate),ctx.writes.length);
  assert.equal(ctx.setupWrites.length,1);
 });
for(const fault of ['loss','revoke','withhold'])
 test('MIX mixed predecessors abandon-retire '+fault,async()=>{
  const ctx=model(),h=await controller(ctx,'model',2);
  assert.equal(await sourceFault(h,'mixed','abandon-retire',fault),ctx.writes.length);
 });

import {extraFaults} from './browser-h1/mix-native.mjs';
for(const [phase,kind] of extraFaults)
 test('M11 model blocked '+phase+' '+kind,async()=>{
  const ctx=model(),h=await controller(ctx,'model',true);
  assert.equal(await groupFault(h,phase,'loss',false,{kind,mutate:ctx.mutate}),ctx.writes.length);
  assert.equal(ctx.setupWrites.length,1);
 });
for(const changed of [true,false])
 test('M11 model prior promotion denies cancellation allocation '+changed,async()=>{
  const ctx=model(),h=await controller(ctx,'model',2);
  await h.priorCancel(changed);
  assert.equal(ctx.writes.at(-1)[1].some(([store])=>store==='source-receipt'),true);
  assert.equal(ctx.setupWrites.length,0);
 });

import {inventoryFaults} from './browser-h1/mix-native.mjs';
for(const kind of inventoryFaults)
 test('M12 model blocked stage '+kind,async()=>{
  const ctx=model(),h=await controller(ctx,'model',true);
  assert.equal(await groupFault(h,'stage','loss',false,{kind,mutate:ctx.mutate}),ctx.writes.length);
  assert.equal(ctx.setupWrites.length,1);
 });
