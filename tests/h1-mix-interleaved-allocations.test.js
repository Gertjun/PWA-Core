import test from 'node:test';
import assert from 'node:assert/strict';
import {U,makeDomain,profile} from './h1/fixtures.js';
import {MIX_REGISTRY_STORES,MIX_PHYSICAL_STORES,mixHash} from '../js/core/h1/mix-evidence-prefix.js';
import {snapshotDigest} from '../js/core/h1/snapshot-codec.js';
import {verifyMixTransitionEvidence} from '../js/core/h1/mix-transition-evidence.js';
import {createMixTransitionHost} from './h1/mix-transition-host.js';
const raw=JSON.stringify,hash=x=>mixHash(raw(x)),empty=names=>Object.fromEntries(names.map(k=>[k,[]]));
const tuple=(tag,...tail)=>raw(['pwa-core',tag,1,...tail]);
async function fixture(two=true){
 const p=profile({domains:two?[makeDomain(10,20,'Personal'),makeDomain(11,21,'shared')]:[makeDomain(10,20,'Personal')]});
 const b=profile({scope:4,id:5,domains:[makeDomain(13,24,'unrelated')]});
 const vaults=[...p.domains,...b.domains].map((d,i)=>[d.vaultId,{...empty(MIX_PHYSICAL_STORES),'vault-record':[['current',{
  version:1,revision:U(100+i*2),state:'active',snapshot:{envelope:'synthetic-'+i,sync:null,device:null,deviceId:null},migrationId:U(101+i*2),sourceKind:'fresh'}]]}]);
 const registry=empty(MIX_REGISTRY_STORES);
 const h=await createMixTransitionHost({runId:U(700),profiles:[p,b],registry,vaults},{interleaved:true});
 const a=h.bindOwner(p,U(800),2),other=h.bindOwner(b,U(801),3);
 async function reserve(owner,profile,n,epoch){
  const intent=U(n),rev=U(n+1),refs=[intent,rev],alloc=[[intent,'intent',[null,0]],[rev,'prepared-revision',[null,0]]],domains=[],physical=[],baselines=[],candidates=[],values=[];
  for(const [i,d] of profile.domains.entries()){
   const inv=vaults.find(r=>r[0]===d.vaultId)[1],r=inv['vault-record'][0][1],candidate={...r.snapshot,envelope:'candidate-'+n+'-'+i};
   const op=U(n+10+i*10),stage=U(n+11+i*10),commit=U(n+12+i*10);
   refs.push(op,stage,commit);alloc.push([op,'operation',[i,0]],[stage,'stage-revision',[i,0]],[commit,'commit-revision',[i,0]]);
   domains.push([d.domainRef,op,'local','active',r.revision,r.migrationId,stage,commit,null,null,null,await snapshotDigest(candidate),null,0,null]);
   physical.push([d.vaultId,await hash(inv)]);baselines.push([d.vaultId,await hash(r.snapshot)]);candidates.push([d.vaultId,await hash(candidate)]);values.push(r.snapshot,candidate);
  }
  const attempt=await h.reserve(owner,intent,alloc),journal=tuple('h1-journal',intent,rev,'group-write',profile.scopeId,profile.profileId,profile.roleId,'prepared',domains);
  const index=profile.domains.map(d=>[d.vaultId,tuple('h1-unresolved-owner',d.vaultId,intent,'group',profile.scopeId,profile.profileId,profile.roleId,d.domainRef)]);
  return {owner,attempt,epoch,intent,journal,index,physical,baselines,candidates,refs,values};
 }
 const A=await reserve(a,p,1000,2),reserveB=()=>reserve(other,b,1100,3);
 async function plan(x,before=registry){
  const after=JSON.parse(raw(before)),delta=[['journal',x.intent,null,x.journal],...x.index.map(([k,v])=>['unresolved-index',k,null,v])];
  for(const [store,key,,value] of delta){after[store].push([key,value]);after[store].sort((a,b)=>a[0]<b[0]?-1:1);}
  const jh=await hash(x.journal),bh=await hash(before),ah=await hash(after);
  return {x,after,bh,ah,jh,delta,payload:[null,jh,null,bh,x.physical,x.baselines,x.candidates,null,null,null,[null,x.physical.map(([v])=>[v,null])],x.index,jh,delta,x.refs,ah,x.epoch],values:[x.journal,...x.values,after]};
 }
 const last=()=>JSON.parse(h.snapshot()).frontier[2];
 const append=(x,kind,payload,values)=>h.append(x.owner,x.attempt,kind,payload,values);
 async function prepare(x,before){const q=await plan(x,before);await append(x,'prepare',q.payload,q.values);q.prep=last();return q;}
 async function approve(q,decision='allow'){await append(q.x,'approve',[q.prep,q.x.epoch,decision]);q.approval=last();}
 async function dispatch(q){await append(q.x,'dispatch',[q.approval,'registry',q.delta,true]);q.dispatch=last();}
 async function observe(q,outcome){const committed=outcome==='complete',unknown=outcome==='unknown';return append(q.x,'observe',[outcome==='not-dispatched'?q.prep:q.dispatch,outcome,unknown?null:committed?q.ah:q.bh,unknown?null:q.x.physical,committed?q.jh:null]);}
 return {h,A,reserveB,other,plan,prepare,approve,dispatch,observe,append,registry,last};
}

// Original chain positions must never be compressed or rehashed to manufacture
// an allocation-only prefix. The full capture and original prefix stay distinct.
test('MIX interleaved original allocation after complete preserves original frontier and prior rows',async()=>{
 const f=await fixture(),a=await f.prepare(f.A);await f.approve(a);await f.dispatch(a);await f.observe(a,'complete');
 const before=JSON.parse(f.h.snapshot()),prefix=f.h.prefix(),B=await f.reserveB(),after=JSON.parse(f.h.snapshot());
 assert.deepEqual(after.events.slice(0,before.events.length),before.events);
 const event=JSON.parse(after.events.at(-1));assert.equal(event[6],'allocate');assert.deepEqual(event[13][1],before.frontier);assert.equal(event[5],before.frontier[2]);
 assert.equal(f.h.prefix(),prefix);
 const b=await f.prepare(B,a.after);await f.approve(b);await f.dispatch(b);const result=await f.observe(b,'complete');
 assert.equal(result.registryDigest,b.ah);assert.equal(result.allocationProof.intentCount,2);assert.equal(b.after.journal.length,2);
 assert.equal(b.after['unresolved-index'].length,3);assert.equal(result.allocationProof.allocations.length,13);
 assert.deepEqual(await f.h.verify(f.h.snapshot()),result);
 await assert.rejects(verifyMixTransitionEvidence(f.h.snapshot(),f.h.snapshot(),prefix));
});
test('MIX interleaved reservation after abort and denied inspection keeps excluded IDs globally',async()=>{
 const f=await fixture(),a=await f.prepare(f.A);await f.approve(a);await f.dispatch(a);await f.observe(a,'abort');
 const inspect=await f.h.reserve(f.A.owner,f.A.intent,[[U(1050),'temporary-inspect',[0,0]]],'inspect');
 const before=f.h.snapshot();
 for(const v of [U(1010),U(1050),U(20),U(100)]){
  await assert.rejects(f.h.reserve(f.other,U(1100),[[U(1100),'intent',[null,0]],[v,'prepared-revision',[null,0]]]));
  assert.equal(f.h.snapshot(),before);
 }
 const B=await f.reserveB(),b=await f.prepare(B);await f.approve(b,'deny');await f.observe(b,'not-dispatched');
 const q=await f.h.verify(f.h.snapshot());assert.equal(q.registryDigest,b.bh);
 assert.ok(q.allocationProof.allocations.some(r=>r[0]===U(1050)&&r[2]===inspect));
 assert.equal(q.allocationProof.intentCount,2);
});
test('MIX interleaved denies reservation while prepared approved dispatched or unknown',async()=>{
 const f=await fixture(),q=await f.prepare(f.A);
 const deny=async()=>{const before=f.h.snapshot();await assert.rejects(f.reserveB());assert.equal(f.h.snapshot(),before);};
 await deny();await f.approve(q);await deny();await f.dispatch(q);await deny();await f.observe(q,'unknown');await deny();
});
test('MIX interleaved rejects cross-scope intent and copied owner without changing ledger',async()=>{
 const f=await fixture(),q=await f.prepare(f.A);await f.approve(q,'deny');await f.observe(q,'not-dispatched');
 const before=f.h.snapshot();
 await assert.rejects(f.h.reserve(f.other,f.A.intent,[[U(1900),'journal-revision',[null,0]]]));
 await assert.rejects(f.h.reserve({...f.A.owner},f.A.intent,[[U(1900),'journal-revision',[null,0]]]));
 assert.equal(f.h.snapshot(),before);
 await f.reserveB();
});
test('MIX interleaved forged prior frontier or reused attempt rejected even with rehashed suffix',async()=>{
 const f=await fixture(),q=await f.prepare(f.A);await f.approve(q,'deny');await f.observe(q,'not-dispatched');await f.reserveB();
 const original=f.h.snapshot();
 for(const alter of [
  e=>{e[13][1]=[e[3],0,'a'.repeat(64),1];},
  e=>{e[12]=f.A.attempt;},
  e=>{e[8]=JSON.parse(JSON.parse(f.h.prefix()).events[1])[8];},
  e=>{e[13][0][1][0]=U(1010);}
 ]){
  const c=JSON.parse(original),e=JSON.parse(c.events.at(-1));alter(e);c.events[c.events.length-1]=raw(e);c.frontier[2]=await mixHash(c.events.at(-1));
  const supplied=raw(c);await assert.rejects(f.h.verify(supplied));
  await assert.rejects(verifyMixTransitionEvidence(supplied,supplied,f.h.prefix(),{interleaved:true}));
 }
 assert.equal(f.h.snapshot(),original);
});
test('MIX interleaved concurrent reserve denies second append and keeps first original event',async()=>{
 const f=await fixture(),q=await f.prepare(f.A);await f.approve(q,'deny');await f.observe(q,'not-dispatched');
 const original=JSON.parse(f.h.snapshot());
 const p=f.h.reserve(f.A.owner,f.A.intent,[[U(1050),'temporary-inspect',[0,0]]],'inspect');
 await assert.rejects(f.h.reserve(f.A.owner,f.A.intent,[[U(1051),'temporary-inspect',[0,0]]],'inspect'));
 await p;const after=JSON.parse(f.h.snapshot());assert.equal(after.events.length,original.events.length+1);
 assert.deepEqual(after.events.slice(0,-1),original.events);
 const verified=await f.h.verify(f.h.snapshot());assert.ok(verified.allocationProof.excludedIds.includes(U(1050)));
 assert.ok(!verified.allocationProof.excludedIds.includes(U(1051)));
});
