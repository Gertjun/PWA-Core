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
 const h=await createMixTransitionHost({runId:U(700),profiles:[p,b],registry,vaults},{interleaved:true,groupStage:true});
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

async function admitted(f){
 const q=await f.prepare(f.A);await f.approve(q);await f.dispatch(q);await f.observe(q,'complete');return q;
}
async function stagePlan(f,a){
 const x=a.x,j=JSON.parse(x.journal),d=j[10][0],vault=x.physical[0][0];
 const objects=new Map(JSON.parse(f.h.snapshot()).objects),inv=JSON.parse(objects.get(x.physical[0][1]));
 const candidate=JSON.parse(objects.get(x.candidates[0][1]));
 const stage={version:1,intentId:x.intent,domainRef:d[0],operationId:d[1],stageRevision:d[6],expectedRevision:d[4],plannedCommitRevision:d[7],migrationId:d[5],snapshotDigest:d[11],snapshot:candidate};
 const successor={...inv,'staged-candidate':[[d[1],stage]]};
 const after=[[vault,await hash(successor)],...x.physical.slice(1)],delta=[['staged-candidate',d[1],null,stage]],db='pwa-core-h1-v1-vault:'+vault;
 const payload=[0,a.jh,a.jh,a.ah,x.physical,x.baselines,x.candidates,null,null,null,[null,x.physical.map(([v])=>[v,null])],x.index,a.jh,delta,x.refs,after,x.epoch,x.attempt];
 return {payload,values:[successor],a,after,delta,db,owner:x.owner};
}
async function begin(f,s){s.attempt=await f.h.startStage(s.owner,s.a.x.attempt,s.payload,s.values);s.prep=f.last();return s;}
async function approveStage(f,s,decision='allow'){await f.h.append(s.owner,s.attempt,'approve',[s.prep,s.a.x.epoch,decision]);s.approval=f.last();}
async function dispatchStage(f,s){await f.h.append(s.owner,s.attempt,'dispatch',[s.approval,s.db,s.delta,true]);s.dispatch=f.last();}
async function observeStage(f,s,outcome){return f.h.append(s.owner,s.attempt,'observe',[outcome==='not-dispatched'?s.prep:s.dispatch,outcome,outcome==='unknown'?null:s.a.ah,outcome==='unknown'?null:outcome==='complete'?s.after:s.a.x.physical,outcome==='unknown'?null:s.a.jh]);}
test('MIX stage exact first-domain ADD after proved admission preserves registry, active and second vault',async()=>{
 const f=await fixture(),a=await admitted(f),s=await begin(f,await stagePlan(f,a));await approveStage(f,s);await dispatchStage(f,s);
 const r=await observeStage(f,s,'complete');assert.equal(r.registryDigest,a.ah);assert.deepEqual(r.results,[[a.x.attempt,'complete'],[s.attempt,'complete']]);
 const physical=new Map(r.physicalDigests);assert.equal(physical.get(s.after[0][0]),s.after[0][1]);assert.equal(physical.get(s.after[1][0]),s.after[1][1]);
 assert.equal(r.allocationProof.allocations.length,13);
 const b=await f.prepare(f.B,a.after);await f.approve(b);await f.dispatch(b);const q=await f.observe(b,'complete');
 assert.equal(new Map(q.physicalDigests).get(s.after[0][0]),s.after[0][1]);assert.equal(q.registryDigest,b.ah);
 await assert.rejects(verifyMixTransitionEvidence(f.h.snapshot(),f.h.snapshot(),f.h.prefix(),{interleaved:true}));
});
test('MIX stage one vault abort and denied dispatch retain exact prior physical and own index',async()=>{
 for(const outcome of ['abort','not-dispatched']){
  const f=await fixture(false),a=await admitted(f),s=await begin(f,await stagePlan(f,a));
  await approveStage(f,s,outcome==='abort'?'allow':'deny');
  if(outcome==='abort')await dispatchStage(f,s);else await assert.rejects(dispatchStage(f,s));
  const r=await observeStage(f,s,outcome);assert.equal(r.registryDigest,a.ah);assert.equal(new Map(r.physicalDigests).get(a.x.physical[0][0]),a.x.physical[0][1]);
  await assert.rejects(begin(f,await stagePlan(f,a)));
 }
});
test('MIX stage refuses unadmitted plan and unsupported domain or wrong original refs',async()=>{
 const f=await fixture(),q=await f.prepare(f.A),s=await stagePlan(f,q);
 await assert.rejects(begin(f,s));await f.approve(q);await f.dispatch(q);await f.observe(q,'complete');
 const before=f.h.snapshot();
 for(const alter of [p=>{p[0]=1;},p=>{p[1]='f'.repeat(64);},p=>{p[2]=null;},p=>{p[3]=q.bh;},p=>{p[4].reverse();},p=>{p[6].reverse();},p=>{p[11].pop();},p=>{p[14].reverse();},p=>{p[15][0][1]=p[4][0][1];},p=>{p[17]=f.B.attempt;}]){
  const fresh=await stagePlan(f,q);fresh.payload=JSON.parse(raw(fresh.payload));alter(fresh.payload);await assert.rejects(begin(f,fresh));assert.equal(f.h.snapshot(),before);
 }
 await begin(f,await stagePlan(f,q));
});
test('MIX stage refuses wrong database, promotion, changed record and double dispatch',async()=>{
 const f=await fixture(),a=await admitted(f),s=await begin(f,await stagePlan(f,a));await approveStage(f,s);const before=f.h.snapshot();
 for(const [db,delta,used] of [['registry',s.delta,true],[s.db,[['vault-record','current',null,s.delta[0][3]]],true],[s.db,[],true],[s.db,s.delta,false]]){
  await assert.rejects(f.h.append(s.owner,s.attempt,'dispatch',[s.approval,db,delta,used]));assert.equal(f.h.snapshot(),before);
 }
 await dispatchStage(f,s);await assert.rejects(dispatchStage(f,s));
});
test('MIX stage rejects mismatched readback and unknown blocks all further steps',async()=>{
 const f=await fixture(),a=await admitted(f),s=await begin(f,await stagePlan(f,a));await approveStage(f,s);await dispatchStage(f,s);const before=f.h.snapshot();
 for(const p of [[s.dispatch,'complete',a.ah,a.x.physical,a.jh],[s.dispatch,'abort',a.ah,s.after,a.jh],[s.dispatch,'complete',a.ah,s.after,null],[s.dispatch,'unknown',a.ah,null,null]]){
  await assert.rejects(f.h.append(s.owner,s.attempt,'observe',p));assert.equal(f.h.snapshot(),before);
 }
 const r=await observeStage(f,s,'unknown');assert.equal(r.status,'mix-transition-outstanding');assert.equal(r.outstanding,s.attempt);
 await assert.rejects(f.prepare(f.B,a.after));await assert.rejects(observeStage(f,s,'abort'));
});
test('MIX stage denies copied or disjoint owner and altered original stage successor bytes',async()=>{
 const f=await fixture(),a=await admitted(f),s=await stagePlan(f,a),before=f.h.snapshot();
 await assert.rejects(f.h.startStage({...s.owner},a.x.attempt,s.payload,s.values));
 await assert.rejects(f.h.startStage(f.B.owner,a.x.attempt,s.payload,s.values));
 const bad=JSON.parse(raw(s.values[0]));bad['vault-record'][0][1].snapshot.envelope='changed-active';
 const p=JSON.parse(raw(s.payload));p[15][0][1]=await hash(bad);
 await assert.rejects(f.h.startStage(s.owner,a.x.attempt,p,[bad]));assert.equal(f.h.snapshot(),before);
 await begin(f,s);
});
