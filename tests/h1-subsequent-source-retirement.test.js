import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createFreshSourceWrite,createSubsequentSourceWrite} from '../js/core/h1/source-write.js';
import {createFirstSourceFinalization,createSubsequentSourceFinalization} from '../js/core/h1/source-finalization.js';
import {createMixedRetiredHistoryReader,verifyMixedRetiredInventory} from '../js/core/h1/retired-history.js';
import {createFirstSourceRetirement,createSubsequentSourceRetirement} from '../js/core/h1/source-retirement.js';
import {createCompletedSourceAllocationReader} from '../js/core/h1/source-completed-allocations.js';
import {createSubsequentSourceCompletionContext} from '../js/core/h1/source-completion-witness.js';
import {createSubsequentSourceIntentRegistry} from '../js/core/h1/source-intent-registry.js';
import {createSubsequentSourceAdmission} from '../js/core/h1/subsequent-source-admission.js';
import {snapshotDigest} from '../js/core/h1/snapshot-codec.js';
import {registryName} from '../js/core/h1/profile.js';
import {Db} from './h1/fresh-group-write-fixture.js';
import {physical} from './h1/source-vault-fixture.js';
import {U} from './h1/fixtures.js';
const stores=['abandon-progress','completion-progress','completion-witness','journal','scope-anchor','source-intent','unresolved-index','vault-anchor'];
const hash=x=>createHash('sha256').update(x,'utf8').digest('hex');
const tuple=(tag,...tail)=>JSON.stringify(['pwa-core',tag,1,...tail]);
async function retired(changed=true){
 const x=await physical(changed,true),registry=new Db(registryName,stores);
 const args=()=>({...x.args(),db:registry,vaultDb:x.db,completionRegistry:true,firstScope:true,firstVault:true,mode:'fresh'});
 const out=await createFreshSourceWrite(args()).run();
 const q=await (await createFirstSourceFinalization({...args(),terminalIntent:out.intent})).run();
 for(let i=0;i<(changed?7:1);i++)await (await createFirstSourceRetirement({...args(),terminalIntent:out.intent,expectedWitnessDigest:q.witnessDigest})).run(registry.data['completion-progress'].get(U(400)));
 return {...x,registry,args,digest:q.witnessDigest};
}
async function next(x,changed=true,offset=600){
 const a=x.args(),j=JSON.parse(a.preparedIntent),baseline=structuredClone(x.db.data['vault-record'].get('current'));
 const priorCursorRaw=[...x.db.data['source-cursor'].values()][0],candidate=changed?{...baseline.snapshot,envelope:'next-source-synthetic-'+offset}:baseline.snapshot;
 j[3]=U(offset);j[4]=U(offset+1);j[5]=U(offset+2);j[15]=hash(String(offset)).slice(0,40);j[17]=hash(priorCursorRaw);j[18]=U(offset+3);
 j[19]=baseline.revision;j[21]=await snapshotDigest(baseline.snapshot);j[22]=changed?U(offset+4):null;j[23]=changed?U(offset+5):j[19];
 j[24]=await snapshotDigest(candidate);j[25]=changed?'changed':'no-change';
 return {...a,preparedIntent:JSON.stringify(j),expectedBinding:j.slice(6,17),baseline,candidate,priorCursorRaw,
  positiveInitialCursorAbsence:false,expectedScopeAnchor:[...x.registry.data['scope-anchor'].values()][0],
  expectedVaultAnchor:x.registry.data['vault-anchor'].get(j[10])};
}
const run=async a=>(await createSubsequentSourceAdmission(a)).run();
const permanent=x=>structuredClone([x.db.data,x.registry.data['completion-witness'],x.registry.data['completion-progress'],x.registry.data['scope-anchor'],x.registry.data['vault-anchor']]);

const raw=x=>x.registry.data['source-intent'].get(U(600));
const state=x=>JSON.parse(raw(x))[26];
const writes=x=>[x.registry.writes,x.db.writes];
const evidence=x=>structuredClone([x.registry.data['completion-witness'],x.registry.data['completion-progress'],x.registry.data['scope-anchor'],x.registry.data['vault-anchor']]);
function capture(a,x,authorize){
 let prior;
 return {args:{...a,async authorizeFixture(q){
  if(q.action==='subsequent-source-admission')prior={priorRegistryRaw:q.registry,priorPhysicalRaw:q.observations};
  return authorize?await authorize(q):q;
 }},recovery:()=>({...a,handle:x.args().handle,epoch:x.args().epoch,...prior})};
}

async function terminal(old=true,changed=true){
 const x=await retired(old),a=await next(x,changed),c=capture(a,x);
 const out=await createSubsequentSourceWrite(c.args).run();
 return {...x,terminalIntent:out.intent,finalArgs:()=>({...c.recovery(),terminalIntent:out.intent,mode:'fresh'})};
}
const finish=async(x,patch={})=>(await createSubsequentSourceFinalization({...x.finalArgs(),...patch})).run();
const completion=['completion-witness','completion-progress','scope-anchor','vault-anchor'];

const progress=(x,id=U(600))=>x.registry.data['completion-progress'].get(id);
const snapshot=x=>Object.fromEntries(stores.map(n=>[n,[...x.registry.data[n]].sort(([a],[b])=>JSON.stringify(a)<JSON.stringify(b)?-1:JSON.stringify(a)>JSON.stringify(b)?1:0)]));
async function finalized(old=true,changed=true){
 const x=await terminal(old,changed),q=await finish(x);
 return {...x,retireArgs:()=>({...x.finalArgs(),expectedWitnessDigest:q.witnessDigest}),nextDigest:q.witnessDigest};
}
const step=async(x,patch={})=>(await createSubsequentSourceRetirement({...x.retireArgs(),...patch})).run(progress(x));
const stable=x=>structuredClone([x.db.data['vault-record'],x.db.data['source-receipt'],x.db.data['source-cursor'],
 x.registry.data['completion-witness'],x.registry.data['scope-anchor'],x.registry.data['vault-anchor'],progress(x,U(400))]);
test('subsequent retirement both outcomes preserves prior and current permanent evidence',async()=>{
 for(const old of [true,false])for(const changed of [true,false]){
  const x=await finalized(old,changed);try{
   const before=stable(x),w=writes(x);
   const actions=changed?['record-delete-intent','remove-artifact','acknowledge-deletion','record-delete-intent','remove-artifact','acknowledge-deletion','retired']:['retired'];
   for(const action of actions){
    assert.equal((await step(x)).status,action);assert.deepEqual(stable(x),before);
    assert.equal(x.registry.data['unresolved-index'].size,action==='retired'?0:1);
   }
   assert.deepEqual(writes(x),[w[0]+(changed?5:1),w[1]+(changed?2:0)]);
   assert.equal(x.db.data['source-receipt'].size,2);assert.equal(x.db.data.receipt.size,0);assert.equal(x.db.data['staged-candidate'].size,0);
   await verifyMixedRetiredInventory(snapshot(x),x.args().profiles);
   for(const [id,digest] of [[U(400),x.digest],[U(600),x.nextDigest]])assert.equal((await createMixedRetiredHistoryReader(x.args()).inspect(id,digest)).intentId,id);
   await assert.rejects(step(x));
  }finally{await x.close();}
 }
});
test('complete repeated source cycles alternate outcomes and verify every earlier witness and receipt',async()=>{
 const x=await retired(true);try{
  const digests=[[U(400),x.digest]];
  for(const [offset,changed] of [[600,false],[700,true],[800,false],[900,true]]){
   const a=await next(x,changed,offset),c=capture(a,x),beforeReceipts=structuredClone(x.db.data['source-receipt']),
    beforeWitness=structuredClone(x.registry.data['completion-witness']),beforeProgress=structuredClone(x.registry.data['completion-progress']),
    beforeActive=structuredClone(x.db.data['vault-record']);
   const out=await createSubsequentSourceWrite(c.args).run();
   const q=await (await createSubsequentSourceFinalization({...c.recovery(),terminalIntent:out.intent,mode:'fresh'})).run();
   for(let i=0;i<(changed?7:1);i++){
    await (await createSubsequentSourceRetirement({...c.recovery(),terminalIntent:out.intent,expectedWitnessDigest:q.witnessDigest})).run(progress(x,U(offset)));
   }
   for(const [k,v] of beforeReceipts)assert.equal(x.db.data['source-receipt'].get(k),v);
   for(const [k,v] of beforeWitness)assert.equal(x.registry.data['completion-witness'].get(k),v);
   for(const [k,v] of beforeProgress)assert.equal(x.registry.data['completion-progress'].get(k),v);
   if(!changed)assert.deepEqual(x.db.data['vault-record'],beforeActive);
   digests.push([U(offset),q.witnessDigest]);
   assert.equal(x.db.data['source-receipt'].size,digests.length);
   await verifyMixedRetiredInventory(snapshot(x),x.args().profiles);
   for(const [id,digest] of digests)assert.equal((await createMixedRetiredHistoryReader(x.args()).inspect(id,digest)).witnessDigest,digest);
  }
  assert.equal(x.registry.data['completion-witness'].size,5);assert.equal(x.registry.data['source-intent'].size,0);
 }finally{await x.close();}
});
test('subsequent artifact deletion owner loss is acknowledged only against durable intent and exact retained receipts',async()=>{
 const x=await finalized();try{
  await step(x);const before=stable(x),w=writes(x);
  x.db.afterWrite=()=>x.coordinator.revoke(x.args().handle);
  await assert.rejects(step(x));assert.equal(x.db.data['staged-candidate'].size,0);assert.deepEqual(stable(x),before);
  x.db.afterWrite=null;await x.reopen();
  assert.equal((await step(x)).status,'acknowledge-deletion');assert.deepEqual(writes(x),[w[0]+1,w[1]+1]);assert.deepEqual(stable(x),before);
 }finally{await x.close();}
});
test('lost subsequent final retirement acknowledgement is verified historically without a physical retry',async()=>{
 const x=await finalized(false,false);try{
  const before=stable(x),w=writes(x);x.registry.afterWrite=()=>x.coordinator.revoke(x.args().handle);
  await assert.rejects(step(x));assert.deepEqual(writes(x),[w[0]+1,w[1]]);assert.deepEqual(stable(x),before);
  x.registry.afterWrite=null;await x.reopen();
  assert.equal(x.registry.data['unresolved-index'].size,0);
  assert.equal((await createMixedRetiredHistoryReader(x.args()).inspect(U(600),x.nextDigest)).status,'historical-retirement-verified');
  await assert.rejects(step(x));assert.deepEqual(writes(x),[w[0]+1,w[1]]);
 }finally{await x.close();}
});
test('subsequent retirement denies missing historical evidence and invalid current physical artifacts',async()=>{
 for(const fault of ['prior-witness','prior-progress','prior-receipt','new-receipt','cursor','stage','anchor','index']){
  const x=await finalized();try{
   if(fault==='prior-witness')x.registry.data['completion-witness'].delete(U(400));
   if(fault==='prior-progress')x.registry.data['completion-progress'].delete(U(400));
   if(fault==='prior-receipt')x.db.data['source-receipt'].delete(U(402));
   if(fault==='new-receipt')x.db.data['source-receipt'].delete(U(602));
   if(fault==='cursor')x.db.data['source-cursor'].clear();
   if(fault==='stage')x.db.data['staged-candidate'].clear();
   if(fault==='anchor')x.registry.data['vault-anchor'].clear();
   if(fault==='index')x.registry.data['unresolved-index'].clear();
   const w=writes(x);await assert.rejects(step(x));assert.deepEqual(writes(x),w);
  }finally{await x.close();}
 }
});
test('subsequent retirement blocks aliased progress revision and wrong prior pointers',async()=>{
 for(const fault of ['revision','pointer']){
  const x=await finalized(false,false);try{
   const before=writes(x);let patch={};
   if(fault==='revision'){
    const g=JSON.parse(progress(x));g[4]=JSON.parse(progress(x,U(400)))[4];x.registry.data['completion-progress'].set(U(600),JSON.stringify(g));
   }else patch={expectedVaultAnchor:'wrong'};
   await assert.rejects(step(x,patch));assert.deepEqual(writes(x),before);
  }finally{await x.close();}
 }
});
test('subsequent final retirement atomic CAS faults preserve all previous registry and physical rows',async()=>{
 for(const n of ['completion-progress','source-intent','unresolved-index']){
  const x=await finalized(false,false);try{
   const before=structuredClone([x.registry.data,x.db.data]),w=writes(x);
   x.registry.rejectWrite=k=>k===n;await assert.rejects(step(x));assert.deepEqual([x.registry.data,x.db.data],before);assert.deepEqual(writes(x),w);
   x.registry.rejectWrite=null;assert.equal((await step(x)).status,'retired');
  }finally{await x.close();}
 }
});
test('subsequent retirement approval denial or stale prior receipt blocks physical removal and consumes facade',async()=>{
 for(const fault of ['deny','receipt','history','revoke']){
  const x=await finalized();try{
   await step(x);const g=progress(x),w=writes(x);
   const c=await createSubsequentSourceRetirement({...x.retireArgs(),authorizeFixture:async q=>{
    if(fault==='deny')return null;
    if(fault==='receipt')x.db.data['source-receipt'].delete(U(402));
    if(fault==='history')x.registry.data['completion-progress'].delete(U(400));
    if(fault==='revoke')x.coordinator.revoke(x.args().handle);
    return q;
   }});
   await assert.rejects(c.run(g));await assert.rejects(c.run(g));assert.deepEqual(writes(x),w);assert.equal(progress(x),g);
  }finally{await x.close();}
 }
});

async function capturedSourceChain(outcomes=[true,false,true]){
 const x=await physical(outcomes[0],true),registry=new Db(registryName,stores);
 const args=()=>({...x.args(),db:registry,vaultDb:x.db,completionRegistry:true,firstScope:true,firstVault:true,mode:'fresh'});
 const fixture={...x,registry,args},captures=[];
 try{
  for(const [index,changed] of outcomes.entries()){
   const a=index===0?args():await next(fixture,changed,600+index*100);
   const id=JSON.parse(a.preparedIntent)[3];
   const acknowledgements=[],progressTrail=[];
   const c=capture(a,fixture,async q=>{
    if(q.action==='source-intent-ack')acknowledgements.push([q.nextIntent,q.observations]);
    return q;
   });
   const writer=index===0?createFreshSourceWrite:createSubsequentSourceWrite;
   const finalize=index===0?createFirstSourceFinalization:createSubsequentSourceFinalization;
   const retire=index===0?createFirstSourceRetirement:createSubsequentSourceRetirement;
   const end=await writer(c.args).run();
   const finalArgs={...c.recovery(),terminalIntent:end.intent,mode:'fresh'};
   const q=await (await finalize(finalArgs)).run();
   progressTrail.push(progress(fixture,id));
   for(let i=0;i<(changed?7:1);i++){
    const step=await (await retire({...finalArgs,expectedWitnessDigest:q.witnessDigest})).run(progress(fixture,id));
    if(step.status!=='remove-artifact')progressTrail.push(step.progress);
   }
   captures.push({preparedIntent:a.preparedIntent,baseline:a.baseline,candidate:a.candidate,
    acknowledgements,progressTrail,priorRegistryRaw:finalArgs.priorRegistryRaw??null,priorPhysicalRaw:finalArgs.priorPhysicalRaw??null});
  }
  return {...fixture,captures,allocationArgs:{...args(),completionAllocationFixture:true,
   approvedRegistryRaw:JSON.stringify(snapshot(fixture)),approvedCapturesRaw:JSON.stringify(captures)}};
 }catch(error){await x.close();throw error;}
}
const allocationReader=(x,patch={})=>createCompletedSourceAllocationReader({...x.allocationArgs,...patch});
const editAllocations=(x,patch)=>{
 const captures=JSON.parse(x.allocationArgs.approvedCapturesRaw);
 patch(captures);
 return {approvedCapturesRaw:JSON.stringify(captures)};
};

test('completed source allocation captures cover actual consecutive changed and no-change cycles',async()=>{
 for(const outcomes of [[true,false,true],[false,true,false]]){
  const x=await capturedSourceChain(outcomes);try{
   const before=permanent(x),w=writes(x),reader=allocationReader(x);
   const result=await reader.inspect();
   assert.deepEqual(Object.keys(reader),['inspect']);
   assert.equal(result.status,'completed-source-allocations-verified');
   assert.equal(result.registryDigest,hash(x.allocationArgs.approvedRegistryRaw));
   assert.deepEqual(result.entries.map(entry=>entry.outcome),outcomes.map(changed=>changed?'changed':'no-change'));
   for(const [index,entry] of result.entries.entries()){
    const capture=x.captures[index],plan=JSON.parse(capture.preparedIntent);
    const witness=JSON.parse(x.registry.data['completion-witness'].get(plan[3]));
    const expected=[plan[3],plan[4],plan[5],plan[18],...(outcomes[index]?plan.slice(22,24):[]),
     ...capture.acknowledgements.map(([intent])=>JSON.parse(intent)[4]),witness[11],witness[12][0][12],
     ...capture.progressTrail.map(raw=>JSON.parse(raw)[4])];
    assert.deepEqual(entry.allocatedIds,expected);
    assert(expected.every(id=>result.excludedAllocatedIds.includes(id)));
    assert(Object.isFrozen(entry.allocatedIds));
   }
   assert.equal(result.excludedAllocatedIds.length,outcomes.reduce((sum,changed)=>sum+(changed?17:10),0));
   await assert.rejects(reader.inspect());
   assert.deepEqual(permanent(x),before);assert.deepEqual(writes(x),w);
  }finally{await x.close();}
 }
});

test('completed source allocation captures reject an omitted intermediate operation, cursor, or revision',async()=>{
 const x=await capturedSourceChain();try{
  const w=writes(x),before=permanent(x);
  for(const patch of [
   c=>c.splice(1,1),
   c=>c[1].acknowledgements.pop(),
   c=>c[2].progressTrail.splice(2,1),
   c=>c[1].priorPhysicalRaw=null,
   c=>{const p=JSON.parse(c[2].priorPhysicalRaw),o=JSON.parse(p.observedRaw);o.cursor=null;p.observedRaw=JSON.stringify(o);c[2].priorPhysicalRaw=JSON.stringify(p);},
   c=>{const a=c[1].acknowledgements.at(-1),o=JSON.parse(a[1]);o.cursor=null;a[1]=JSON.stringify(o);}
  ])await assert.rejects(async()=>allocationReader(x,editAllocations(x,patch)).inspect());
  assert.deepEqual(permanent(x),before);assert.deepEqual(writes(x),w);
 }finally{await x.close();}
});

test('completed source allocation captures reject cross-operation aliases invisible in the final witnesses',async()=>{
 const x=await capturedSourceChain();try{
  const w=writes(x),before=permanent(x);
  for(const alias of ['intermediate-progress','prepared-revision','intermediate-ack']){
   const patch=editAllocations(x,c=>{
    const collision=JSON.parse(c[0].progressTrail[2])[4];
    if(alias==='intermediate-progress'){
     const p=JSON.parse(c[2].progressTrail[1]);p[4]=collision;c[2].progressTrail[1]=JSON.stringify(p);
    }else if(alias==='prepared-revision'){
     const p=JSON.parse(c[2].preparedIntent);p[4]=collision;c[2].preparedIntent=JSON.stringify(p);
    }else{
     const p=JSON.parse(c[2].acknowledgements[0][0]);p[4]=collision;c[2].acknowledgements[0][0]=JSON.stringify(p);
    }
   });
   await assert.rejects(allocationReader(x,patch).inspect());
  }
  assert.deepEqual(permanent(x),before);assert.deepEqual(writes(x),w);
 }finally{await x.close();}
});

test('completed source allocation captures recompute canonical order, transitions and original witness',async()=>{
 const x=await capturedSourceChain();try{
  const w=writes(x),before=permanent(x);
  for(const patch of [
   c=>c.reverse(),
   c=>c[1]=c[0],
   c=>{const a=c[2].acknowledgements.at(-1),j=JSON.parse(a[0]);j[4]=U(9990);a[0]=JSON.stringify(j);},
   c=>{const p=JSON.parse(c[2].progressTrail[2]);p[7][0][2][0][3]='retained';c[2].progressTrail[2]=JSON.stringify(p);},
   c=>{const p=JSON.parse(c[1].priorRegistryRaw);p['completion-progress']=[];c[1].priorRegistryRaw=JSON.stringify(p);},
  ])await assert.rejects(allocationReader(x,editAllocations(x,patch)).inspect());
  assert.deepEqual(permanent(x),before);assert.deepEqual(writes(x),w);
 }finally{await x.close();}
});

test('completed source allocation captures bind exact inventory to read permission and reject late races',async()=>{
 for(const fault of ['deny','registry','owner']){
  const x=await capturedSourceChain();try{
   const w=writes(x);let approvals=0;
   const reader=allocationReader(x,{async authorizeFixture(q){
    assert.equal(q.action,'verify-completed-source-allocations');approvals++;
    assert.equal(q.registry,x.allocationArgs.approvedRegistryRaw);
    assert.equal(q.captures,x.allocationArgs.approvedCapturesRaw);
    assert.equal(q.epoch,x.allocationArgs.epoch);
    if(fault==='registry')x.registry.data['completion-progress'].delete(U(400));
    if(fault==='owner')x.coordinator.revoke(x.allocationArgs.handle);
    return fault==='deny'?{...q}:q;
   }});
   await assert.rejects(reader.inspect());await assert.rejects(reader.inspect());
   assert.equal(approvals,1);assert.deepEqual(writes(x),w);
  }finally{await x.close();}
 }
});
