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
 const h=await createMixTransitionHost({runId:U(700),profiles:[p,b],registry,vaults},{interleaved:true,groupStage:true,groupStageAck:true,groupPromote:true});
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
async function stagePlan(f,a,domain=0,current=a.jh,registry=a.ah,physical=a.x.physical){
 const x=a.x,j=JSON.parse(x.journal),d=j[10][domain],vault=physical[domain][0];
 const objects=new Map(JSON.parse(f.h.snapshot()).objects),inv=JSON.parse(objects.get(physical[domain][1]));
 const candidate=JSON.parse(objects.get(x.candidates[domain][1]));
 const stage={version:1,intentId:x.intent,domainRef:d[0],operationId:d[1],stageRevision:d[6],expectedRevision:d[4],plannedCommitRevision:d[7],migrationId:d[5],snapshotDigest:d[11],snapshot:candidate};
 const successor={...inv,'staged-candidate':[[d[1],stage]]};
 const after=physical.map(r=>[...r]);after[domain]=[vault,await hash(successor)];const delta=[['staged-candidate',d[1],null,stage]],db='pwa-core-h1-v1-vault:'+vault;
 const payload=[domain,a.jh,current,registry,physical,x.baselines,x.candidates,null,null,null,[null,x.physical.map(([v])=>[v,null])],x.index,current,delta,x.refs,after,x.epoch,x.attempt];
 return {payload,values:[successor],a,after,delta,db,owner:x.owner,current,registry,physical,domain};
}
async function begin(f,s){s.attempt=await f.h.startStage(s.owner,s.a.x.attempt,s.payload,s.values);s.prep=f.last();return s;}
async function approveStage(f,s,decision='allow'){await f.h.append(s.owner,s.attempt,'approve',[s.prep,s.a.x.epoch,decision]);s.approval=f.last();}
async function dispatchStage(f,s){await f.h.append(s.owner,s.attempt,'dispatch',[s.approval,s.db,s.delta,true]);s.dispatch=f.last();}
async function observeStage(f,s,outcome){return f.h.append(s.owner,s.attempt,'observe',[outcome==='not-dispatched'?s.prep:s.dispatch,outcome,outcome==='unknown'?null:s.registry,outcome==='unknown'?null:outcome==='complete'?s.after:s.physical,outcome==='unknown'?null:s.current]);}

async function ackPlan(f,s,revision=U(1800+s.domain)){
 const a=s.a,x=a.x,objects=new Map(JSON.parse(f.h.snapshot()).objects);
 const old=JSON.parse(objects.get(s.current)),j=JSON.parse(old);j[4]=revision;j[10][s.domain][13]=1;const next=raw(j);
 const reg=JSON.parse(objects.get(s.registry)),successor={...reg,journal:reg.journal.map(([k,v])=>[k,k===x.intent?next:v])};
 const nh=await hash(next),ah=await hash(successor),delta=[['journal',x.intent,old,next]];
 const attempt=await f.h.reserve(x.owner,x.intent,[[revision,'journal-revision',[null,s.domain+1]]]);
 const payload=[s.domain,a.jh,s.current,s.registry,s.after,x.baselines,x.candidates,null,null,null,[null,s.after.map(([v])=>[v,null])],x.index,nh,delta,[...x.refs,revision],ah,x.epoch,x.attempt];
 return {s,attempt,payload,values:[next,successor],nh,ah,delta,revision};
}
async function ackBegin(f,q){await f.h.startStageAck(q.s.owner,q.attempt,q.payload,q.values);q.prep=f.last();}
async function ackApprove(f,q,decision='allow'){await f.h.append(q.s.owner,q.attempt,'approve',[q.prep,q.s.a.x.epoch,decision]);q.approval=f.last();}
async function ackDispatch(f,q){await f.h.append(q.s.owner,q.attempt,'dispatch',[q.approval,'registry',q.delta,true]);q.dispatch=f.last();}
async function ackObserve(f,q,outcome){return f.h.append(q.s.owner,q.attempt,'observe',[outcome==='not-dispatched'?q.prep:q.dispatch,outcome,outcome==='unknown'?null:outcome==='complete'?q.ah:q.s.registry,outcome==='unknown'?null:q.s.after,outcome==='unknown'?null:outcome==='complete'?q.nh:q.s.current]);}
async function staged(f,a){const s=await begin(f,await stagePlan(f,a));await approveStage(f,s);await dispatchStage(f,s);await observeStage(f,s,'complete');return s;}
async function ackComplete(f,q){await ackBegin(f,q);await ackApprove(f,q);await ackDispatch(f,q);return ackObserve(f,q,'complete');}

async function allStaged(f,two=true){
 const a=await admitted(f),b=await f.prepare(f.B,a.after);await f.approve(b);await f.dispatch(b);await f.observe(b,'complete');
 let s=await begin(f,await stagePlan(f,a,0,a.jh,b.ah));await approveStage(f,s);await dispatchStage(f,s);await observeStage(f,s,'complete');
 let q=await ackPlan(f,s);await ackComplete(f,q);
 if(two){s=await begin(f,await stagePlan(f,a,1,q.nh,q.ah,s.after));await approveStage(f,s);await dispatchStage(f,s);await observeStage(f,s,'complete');q=await ackPlan(f,s);await ackComplete(f,q);}
 return {a,current:q.nh,registry:q.ah,physical:s.after};
}
async function commitPlan(f,state,step='enter-committing',revision=U(step==='enter-committing'?1900:1901)){
 const {a,current,registry,physical}=state,x=a.x,objects=new Map(JSON.parse(f.h.snapshot()).objects);
 const old=JSON.parse(objects.get(current)),j=JSON.parse(old),domain=step==='enter-committing'?null:0;
 j[4]=revision;if(domain===null)j[9]='committing';else j[10][0][13]=2;
 const next=raw(j),reg=JSON.parse(objects.get(registry)),successor={...reg,journal:reg.journal.map(([k,v])=>[k,k===x.intent?next:v])};
 const nh=await hash(next),ah=await hash(successor),delta=[['journal',x.intent,old,next]],ordinal=x.physical.length+(domain===null?1:2);
 const attempt=await f.h.reserve(x.owner,x.intent,[[revision,'journal-revision',[null,ordinal]]]);
 const payload=[domain,a.jh,current,registry,physical,x.baselines,x.candidates,null,null,null,[null,physical.map(([v])=>[v,null])],x.index,nh,delta,[...x.refs,revision],ah,x.epoch,x.attempt];
 return {state,step,attempt,payload,values:[next,successor],nh,ah,delta,revision,owner:x.owner};
}
async function prepareCommit(f,q){await f.h.startCommitStep(q.owner,q.attempt,q.step,q.payload,q.values);q.prep=f.last();}
async function approveStep(f,q,decision='allow'){await f.h.append(q.owner,q.attempt,'approve',[q.prep,q.state.a.x.epoch,decision]);q.approval=f.last();}
async function dispatchCommit(f,q){await f.h.append(q.owner,q.attempt,'dispatch',[q.approval,'registry',q.delta,true]);q.dispatch=f.last();}
async function observeCommit(f,q,outcome){return f.h.append(q.owner,q.attempt,'observe',[outcome==='not-dispatched'?q.prep:q.dispatch,outcome,outcome==='unknown'?null:outcome==='complete'?q.ah:q.state.registry,outcome==='unknown'?null:q.state.physical,outcome==='unknown'?null:outcome==='complete'?q.nh:q.state.current]);}
async function enter(f,state){const q=await commitPlan(f,state);await prepareCommit(f,q);await approveStep(f,q);await dispatchCommit(f,q);await observeCommit(f,q,'complete');return {...state,current:q.nh,registry:q.ah};}
async function promotionPlan(f,state){
 const {a,current,registry,physical}=state,x=a.x,objects=new Map(JSON.parse(f.h.snapshot()).objects),d=JSON.parse(x.journal)[10][0],vault=physical[0][0];
 const inv=JSON.parse(objects.get(physical[0][1])),old=inv['vault-record'][0][1],candidate=JSON.parse(objects.get(x.candidates[0][1]));
 const promoted={...old,revision:d[7],snapshot:candidate},receipt=tuple('h1-receipt',x.intent,d[0],d[1],'group-write',d[4],d[6],d[5],d[7],null,d[11]);
 const delta=[['vault-record','current',old,promoted],['receipt',d[1],null,receipt]],successor={...inv,'vault-record':[['current',promoted]],receipt:[[d[1],receipt]]};
 const after=[[vault,await hash(successor)],...physical.slice(1)],db='pwa-core-h1-v1-vault:'+vault;
 const payload=[0,a.jh,current,registry,physical,x.baselines,x.candidates,null,null,null,[null,physical.map(([v])=>[v,null])],x.index,current,delta,x.refs,after,x.epoch,x.attempt];
 return {state,payload,values:[successor],after,delta,db,owner:x.owner};
}
async function preparePromote(f,q){q.attempt=await f.h.startPromote(q.owner,q.state.a.x.attempt,q.payload,q.values);q.prep=f.last();}
async function dispatchPromote(f,q){await f.h.append(q.owner,q.attempt,'dispatch',[q.approval,q.db,q.delta,true]);q.dispatch=f.last();}
async function observePromote(f,q,outcome){return f.h.append(q.owner,q.attempt,'observe',[outcome==='not-dispatched'?q.prep:q.dispatch,outcome,outcome==='unknown'?null:q.state.registry,outcome==='unknown'?null:outcome==='complete'?q.after:q.state.physical,outcome==='unknown'?null:q.state.current]);}
test('MIX promotion two-vault first-domain exact active and receipt delta then journal-only commit ACK',async()=>{
 const f=await fixture(),s=await allStaged(f),c=await enter(f,s),p=await promotionPlan(f,c);await preparePromote(f,p);await approveStep(f,p);await dispatchPromote(f,p);const r=await observePromote(f,p,'complete');
 assert.equal(r.registryDigest,c.registry);assert.equal(new Map(r.physicalDigests).get(p.after[0][0]),p.after[0][1]);assert.equal(new Map(r.physicalDigests).get(p.after[1][0]),p.after[1][1]);
 const q=await commitPlan(f,{...c,physical:p.after},'commit-ack');await prepareCommit(f,q);await approveStep(f,q);await dispatchCommit(f,q);const r2=await observeCommit(f,q,'complete');
 const objects=new Map(JSON.parse(f.h.snapshot()).objects),reg=JSON.parse(objects.get(q.ah)),j=JSON.parse(reg.journal.find(([k])=>k===s.a.x.intent)[1]),inv=JSON.parse(objects.get(p.after[0][1]));
 assert.deepEqual(j[10].map(d=>d[13]),[2,1]);assert.equal(j[9],'committing');assert.equal(j[10][0][14],null);assert.equal(inv['staged-candidate'].length,1);assert.equal(inv.receipt.length,1);assert.equal(inv['vault-record'][0][1].revision,j[10][0][7]);assert.equal(reg.journal.find(([k])=>k===f.B.intent)[1],f.B.journal);assert.equal(reg['unresolved-index'].length,3);assert.equal(r2.registryDigest,q.ah);
 await assert.rejects(verifyMixTransitionEvidence(f.h.snapshot(),f.h.snapshot(),f.h.prefix(),{interleaved:true,groupStage:true,groupStageAck:true}));
});
test('MIX promotion denies enter committing before all stage ACKs and promotion before committing',async()=>{
 const f=await fixture(),a=await admitted(f),s=await staged(f,a);
 const state={a,current:a.jh,registry:a.ah,physical:s.after},q=await commitPlan(f,state);
 await assert.rejects(prepareCommit(f,q));
 const p=await promotionPlan(f,state);await assert.rejects(preparePromote(f,p));
});
test('MIX promotion denies premature ACK and partial or foreign physical mutations',async()=>{
 const f=await fixture(),s=await allStaged(f),c=await enter(f,s),early=await commitPlan(f,c,'commit-ack');
 await assert.rejects(prepareCommit(f,early));
 const p=await promotionPlan(f,c),before=f.h.snapshot();
 for(const alter of [x=>{x[0]=1;},x=>{x[2]=s.current;},x=>{x[11].pop();},x=>{x[13].pop();},x=>{x[15][1][1]=x[15][0][1];}]){
  const payload=JSON.parse(raw(p.payload));alter(payload);await assert.rejects(f.h.startPromote(p.owner,c.a.x.attempt,payload,p.values));assert.equal(f.h.snapshot(),before);
 }
 await preparePromote(f,p);await approveStep(f,p);
 await assert.rejects(f.h.append(p.owner,p.attempt,'dispatch',[p.approval,p.db,p.delta.slice(0,1),true]));
 await dispatchPromote(f,p);await assert.rejects(f.h.append(p.owner,p.attempt,'observe',[p.dispatch,'complete',c.registry,c.physical,c.current]));await observePromote(f,p,'complete');
});
test('MIX promotion modeled abort and denial retain both stages and exact prior active state',async()=>{
 for(const outcome of ['abort','not-dispatched']){
  const f=await fixture(false),s=await allStaged(f,false),c=await enter(f,s),p=await promotionPlan(f,c);await preparePromote(f,p);await approveStep(f,p,outcome==='abort'?'allow':'deny');
  if(outcome==='abort')await dispatchPromote(f,p);else await assert.rejects(dispatchPromote(f,p));
  const r=await observePromote(f,p,outcome);assert.equal(r.registryDigest,c.registry);assert.equal(new Map(r.physicalDigests).get(c.physical[0][0]),c.physical[0][1]);await assert.rejects(preparePromote(f,p));
  const q=await commitPlan(f,c,'commit-ack');await assert.rejects(prepareCommit(f,q));
 }
});
test('MIX promotion unknown blocks all further reservations and does not infer a committed fact',async()=>{
 const f=await fixture(false),s=await allStaged(f,false),c=await enter(f,s),p=await promotionPlan(f,c);await preparePromote(f,p);await approveStep(f,p);await dispatchPromote(f,p);
 const r=await observePromote(f,p,'unknown');assert.equal(r.outstanding,p.attempt);assert.equal(new Map(r.physicalDigests).get(c.physical[0][0]),c.physical[0][1]);await assert.rejects(f.h.reserve(p.owner,c.a.x.intent,[[U(1999),'journal-revision',[null,9]]]));await assert.rejects(observePromote(f,p,'complete'));
});
test('MIX promotion exact enter committing abort preserves prepared phase and forbids promotion',async()=>{
 const f=await fixture(false),s=await allStaged(f,false),q=await commitPlan(f,s);await prepareCommit(f,q);await approveStep(f,q);await dispatchCommit(f,q);
 const r=await observeCommit(f,q,'abort');assert.equal(r.registryDigest,s.registry);assert.ok(r.allocationProof.excludedIds.includes(q.revision));await assert.rejects(preparePromote(f,await promotionPlan(f,s)));await assert.rejects(prepareCommit(f,q));
});
