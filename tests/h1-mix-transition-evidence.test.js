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
 const h=await createMixTransitionHost({runId:U(700),profiles:[p,b],registry,vaults});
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
 const A=await reserve(a,p,1000,2),B=await reserve(other,b,1100,3);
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
 return {h,A,B,plan,prepare,approve,dispatch,observe,append,registry,last};
}
test('MIX transition complete group admission binds two vaults and exact original bytes',async()=>{
 const f=await fixture(),q=await f.prepare(f.A);await f.approve(q);await f.dispatch(q);
 const result=await f.observe(q,'complete');
 assert.equal(result.status,'mix-transition-evidence-verified');assert.equal(result.registryDigest,q.ah);
 assert.deepEqual(result.results,[[f.A.attempt,'complete']]);assert.ok(Object.isFrozen(result.results));
 assert.deepEqual(await f.h.verify(f.h.snapshot()),result);assert.ok(!('token' in result));
});
test('MIX transition one-vault and disjoint prepared admission retain all prior index rows',async()=>{
 const f=await fixture(false),a=await f.prepare(f.A);await f.approve(a);await f.dispatch(a);await f.observe(a,'complete');
 const b=await f.prepare(f.B,a.after);await f.approve(b);await f.dispatch(b);const result=await f.observe(b,'complete');
 assert.equal(result.registryDigest,b.ah);assert.equal(result.results.length,2);
 assert.equal(b.after.journal.length,2);assert.equal(b.after['unresolved-index'].length,2);
});
test('MIX transition modeled abort and denied approval preserve original registry and allocations',async()=>{
 const f=await fixture(),a=await f.prepare(f.A);await f.approve(a);await f.dispatch(a);
 assert.equal((await f.observe(a,'abort')).registryDigest,a.bh);
 const b=await f.prepare(f.B);await f.approve(b,'deny');const before=f.h.snapshot();
 await assert.rejects(f.dispatch(b));assert.equal(f.h.snapshot(),before);
 const result=await f.observe(b,'not-dispatched');assert.equal(result.registryDigest,b.bh);
 assert.deepEqual(result.results,[[f.A.attempt,'abort'],[f.B.attempt,'not-dispatched']]);
 await assert.rejects(f.prepare(f.A));await assert.rejects(f.h.reserve(f.B.owner,U(9000),[[U(9000),'intent',[null,0]]]));
});
test('MIX transition pending dispatch and unknown observation block every further attempt',async()=>{
 const f=await fixture(),a=await f.prepare(f.A);await f.approve(a);await f.dispatch(a);
 assert.equal((await f.h.verify(f.h.snapshot())).status,'mix-transition-outstanding');
 const before=f.h.snapshot();await assert.rejects(f.prepare(f.B));await assert.rejects(f.dispatch(a));assert.equal(f.h.snapshot(),before);
 const result=await f.observe(a,'unknown');assert.equal(result.outstanding,f.A.attempt);
 await assert.rejects(f.prepare(f.B));await assert.rejects(f.observe(a,'abort'));
});
test('MIX transition denies dispatch before approval, copied owner, wrong epoch and repeated approval',async()=>{
 const f=await fixture(),q=await f.prepare(f.A),before=f.h.snapshot();
 await assert.rejects(f.dispatch(q));
 await assert.rejects(f.h.append({...f.A.owner},f.A.attempt,'approve',[q.prep,2,'allow']));
 await assert.rejects(f.h.append(f.B.owner,f.A.attempt,'approve',[q.prep,2,'allow']));
 await assert.rejects(f.append(f.A,'approve',[q.prep,3,'allow']));
 assert.equal(f.h.snapshot(),before);await f.approve(q);
 await assert.rejects(f.approve(q));
});
test('MIX transition rejects stale, changed, foreign or extra prepared fields without append',async()=>{
 const f=await fixture(),q=await f.plan(f.A),before=f.h.snapshot();
 for(const alter of [
  p=>{p[3]='f'.repeat(64);},p=>{p[4].reverse();},p=>{p[5].pop();},p=>{p[6][0][1]=p[5][0][1];},
  p=>{p[10][0]=U(999);},p=>{p[11].pop();},p=>{p[13][0][3]='foreign';},p=>{p[14].reverse();},
  p=>{p[15]=p[3];},p=>{p.push(null);}
 ]){
  const p=JSON.parse(raw(q.payload));alter(p);await assert.rejects(f.append(f.A,'prepare',p,q.values));assert.equal(f.h.snapshot(),before);
 }
 await f.prepare(f.A);
});
test('MIX transition rejects changed delta, false consume, wrong approval and unapproved store',async()=>{
 const f=await fixture(),q=await f.prepare(f.A);await f.approve(q);const before=f.h.snapshot();
 for(const p of [[q.approval,'registry',q.delta.slice(1),true],[q.approval,'registry',q.delta,false],
  [q.prep,'registry',q.delta,true],[q.approval,'vault',q.delta,true]]){
  await assert.rejects(f.append(f.A,'dispatch',p));assert.equal(f.h.snapshot(),before);
 }
 await f.dispatch(q);
});
test('MIX transition rejects mismatched readback and cannot infer abort from prior-looking unknown bytes',async()=>{
 const f=await fixture(),q=await f.prepare(f.A);await f.approve(q);await f.dispatch(q);const before=f.h.snapshot();
 for(const p of [[q.dispatch,'complete',q.bh,q.x.physical,q.jh],[q.dispatch,'abort',q.ah,q.x.physical,null],
  [q.dispatch,'unknown',q.bh,q.x.physical,null],[q.dispatch,'complete',q.ah,[],q.jh],
  [q.prep,'complete',q.ah,q.x.physical,q.jh],[q.dispatch,'not-dispatched',q.bh,q.x.physical,null]]){
  await assert.rejects(f.append(f.A,'observe',p));assert.equal(f.h.snapshot(),before);
 }
 await f.observe(q,'complete');
});
test('MIX transition exact independent original rejects truncated or rehashed replacement',async()=>{
 const f=await fixture(),q=await f.prepare(f.A);await f.approve(q);await f.dispatch(q);await f.observe(q,'complete');
 const before=f.h.snapshot(),c=JSON.parse(before);c.events.pop();c.frontier=[c.frontier[0],c.events.length-1,await mixHash(c.events.at(-1)),c.events.length];
 await assert.rejects(f.h.verify(raw(c)));assert.equal(f.h.snapshot(),before);
 const d=JSON.parse(before),last=JSON.parse(d.events.at(-1));last[13][0]=q.prep;d.events[d.events.length-1]=raw(last);d.frontier[2]=await mixHash(d.events.at(-1));
 await assert.rejects(f.h.verify(raw(d)));
 // Structural negative with a separately malformed purported original.
 await assert.rejects(verifyMixTransitionEvidence(raw(d),raw(d),f.h.prefix()));
});
test('MIX transition rejects unreferenced objects, unsupported resolve and stale second prepare',async()=>{
 const f=await fixture(),a=await f.plan(f.A),before=f.h.snapshot();
 await assert.rejects(f.append(f.A,'prepare',a.payload,[...a.values,{unknown:true}]));assert.equal(f.h.snapshot(),before);
 const q=await f.prepare(f.A);await f.approve(q);await f.dispatch(q);await f.observe(q,'complete');
 await assert.rejects(f.prepare(f.B));await assert.rejects(f.append(f.B,'resolve',[]));
 await f.prepare(f.B,q.after);
});
