import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createFreshSourceWrite,createSubsequentSourceWrite} from '../js/core/h1/source-write.js';
import {createFirstSourceFinalization,createSubsequentSourceFinalization} from '../js/core/h1/source-finalization.js';
import {createFirstSourceRetirement} from '../js/core/h1/source-retirement.js';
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
async function next(x,changed=true){
 const a=x.args(),j=JSON.parse(a.preparedIntent),baseline=structuredClone(x.db.data['vault-record'].get('current'));
 const priorCursorRaw=[...x.db.data['source-cursor'].values()][0],candidate=changed?{...baseline.snapshot,envelope:'next-source-synthetic'}:baseline.snapshot;
 j[3]=U(600);j[4]=U(601);j[5]=U(602);j[15]='c'.repeat(40);j[17]=hash(priorCursorRaw);j[18]=U(603);
 j[19]=baseline.revision;j[21]=await snapshotDigest(baseline.snapshot);j[22]=changed?U(604):null;j[23]=changed?U(605):j[19];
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
test('subsequent source finalization links both exact historical anchors and retains every prior witness and physical receipt',async()=>{
 for(const old of [true,false])for(const changed of [true,false]){
  const x=await terminal(old,changed);try{
   const a=x.finalArgs(),before=structuredClone(x.registry.data),physicalBefore=structuredClone(x.db.data),w=writes(x);
   const q=await finish(x);assert.equal(q.status,'finalized-retained');assert.deepEqual(writes(x),[w[0]+1,w[1]]);
   const raw=x.registry.data['completion-witness'].get(U(600)),wit=JSON.parse(raw),g=JSON.parse(x.registry.data['completion-progress'].get(U(600)));
   assert.equal(q.witnessDigest,hash(raw));assert.deepEqual(wit[10],JSON.parse(a.expectedScopeAnchor).slice(6,9));
   assert.deepEqual(wit[12][0][11],JSON.parse(a.expectedVaultAnchor).slice(4,7));
   assert.equal(wit[9],hash(x.terminalIntent));assert.equal(wit[12][0][9],hash(x.db.data['source-receipt'].get(U(602))));
   assert.equal(wit[12][0][10],hash([...x.db.data['source-cursor'].values()][0]));
   assert.equal(g[7][0][2].length,changed?2:0);
   for(const n of ['completion-witness','completion-progress'])assert.equal(x.registry.data[n].get(U(400)),before[n].get(U(400)));
   for(const n of ['source-intent','unresolved-index'])assert.deepEqual(x.registry.data[n],before[n]);
   assert.deepEqual(x.db.data,physicalBefore);
   const back=await finish(x,{mode:'readback'});assert.deepEqual(back,q);assert.deepEqual(writes(x),[w[0]+1,w[1]]);
   await assert.rejects(finish(x));
  }finally{await x.close();}
 }
});
test('subsequent witness projection rejects historical revision aliases and missing current proof',async()=>{
 const x=await terminal();try{
  const a=x.finalArgs(),context=await createSubsequentSourceCompletionContext(a);
  const old=JSON.parse(x.registry.data['completion-witness'].get(U(400)));
  const reader=(await import('../js/core/h1/source-vault-transaction.js')).createSubsequentSourceObservationReader;
  const observe=await reader({...a,db:x.db,retainedSourceReceiptsRaw:context.retainedSourceReceiptsRaw}),o=await observe();
  const revisions={newScopeRevision:U(800),newVaultRevision:U(801),progressRevision:U(802)};
  for(const k of [old[6],old[8],old[11],old[12][0][12],old[12][0][4],U(602)]){
   await assert.rejects(context.project(o.observedRaw,{...revisions,newScopeRevision:k}));
  }
  for(const key of ['stage','receipt','sourceReceipt','cursor']){
   const bad=JSON.parse(o.observedRaw);bad[key]=null;
   await assert.rejects(context.project(JSON.stringify(bad),revisions));
  }
 }finally{await x.close();}
});
test('fault in any subsequent source completion store leaves exact prior registry and physical state intact',async()=>{
 for(const n of completion){
  const x=await terminal(false,false);try{
   const before=structuredClone([x.registry.data,x.db.data]),w=writes(x);
   x.registry.rejectWrite=k=>k===n;await assert.rejects(finish(x));assert.deepEqual([x.registry.data,x.db.data],before);assert.deepEqual(writes(x),w);
   x.registry.rejectWrite=null;await assert.rejects(finish(x));assert.deepEqual(writes(x),w);
  }finally{await x.close();}
 }
});
test('lost subsequent source finalization acknowledgement verifies exact existing witness without duplicate write',async()=>{
 const x=await terminal();try{
  const w=writes(x);x.registry.afterWrite=()=>x.coordinator.revoke(x.args().handle);
  await assert.rejects(finish(x));assert.equal(x.registry.data['completion-witness'].size,2);
  x.registry.afterWrite=null;await x.reopen();
  await assert.rejects(finish(x));
  const q=await finish(x,{mode:'readback'});assert.equal(q.status,'finalized-retained');assert.deepEqual(writes(x),[w[0]+1,w[1]]);
  assert.equal(x.registry.data['unresolved-index'].size,1);
 }finally{await x.close();}
});
test('subsequent source finalization blocks changed historical metadata, anchors, index or source evidence',async()=>{
 for(const fault of ['history','anchor','index','prior-receipt','new-receipt','cursor']){
  const x=await terminal(false,false);try{
   if(fault==='history')x.registry.data['completion-progress'].delete(U(400));
   if(fault==='anchor')x.registry.data['scope-anchor'].clear();
   if(fault==='index')x.registry.data['unresolved-index'].clear();
   if(fault==='prior-receipt')x.db.data['source-receipt'].delete(U(402));
   if(fault==='new-receipt')x.db.data['source-receipt'].delete(U(602));
   if(fault==='cursor')x.db.data['source-cursor'].clear();
   const w=writes(x);await assert.rejects(finish(x));assert.deepEqual(writes(x),w);
  }finally{await x.close();}
 }
});
test('subsequent source finalization refuses unverified captured history and wrong expected anchors',async()=>{
 for(const fault of ['registry','physical','scope','vault']){
  const x=await terminal(false,false);try{
   const a=x.finalArgs();
   if(fault==='registry'){const p=JSON.parse(a.priorRegistryRaw);p['completion-witness']=[];a.priorRegistryRaw=JSON.stringify(p);}
   if(fault==='physical'){const p=JSON.parse(a.priorPhysicalRaw);p.retainedSourceReceipts=[];a.priorPhysicalRaw=JSON.stringify(p);}
   if(fault==='scope')a.expectedScopeAnchor='wrong';
   if(fault==='vault')a.expectedVaultAnchor='wrong';
   const w=writes(x);await assert.rejects(finish(x,a));assert.deepEqual(writes(x),w);
  }finally{await x.close();}
 }
});
test('subsequent source finalization requires exact approval and rechecks both stores before committing',async()=>{
 for(const fault of ['deny','registry','physical','revoke']){
  const x=await terminal();try{
   const w=writes(x);
   await assert.rejects(finish(x,{authorizeFixture:async q=>{
    assert.equal(q.action,'subsequent-source-finalization-fresh');
    if(fault==='deny')return null;
    if(fault==='registry')x.registry.data['completion-progress'].clear();
    if(fault==='physical')x.db.data['source-receipt'].delete(U(402));
    if(fault==='revoke')x.coordinator.revoke(x.args().handle);
    return q;
   }}));
   assert.deepEqual(writes(x),w);assert.equal(x.registry.data['completion-witness'].size,1);
  }finally{await x.close();}
 }
});
test('subsequent source readback rejects mixed completion rows without rewriting or repairing them',async()=>{
 for(const fault of ['progress','prior','anchor']){
  const x=await terminal(false,false);try{
   await finish(x);const w=writes(x);
   if(fault==='progress')x.registry.data['completion-progress'].delete(U(600));
   if(fault==='prior')x.registry.data['completion-witness'].delete(U(400));
   if(fault==='anchor')x.registry.data['vault-anchor'].clear();
   await assert.rejects(finish(x,{mode:'readback'}));assert.deepEqual(writes(x),w);
  }finally{await x.close();}
 }
});
