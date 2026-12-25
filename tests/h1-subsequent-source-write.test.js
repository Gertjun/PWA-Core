import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createFreshSourceWrite,createSubsequentSourceWrite} from '../js/core/h1/source-write.js';
import {createFirstSourceFinalization} from '../js/core/h1/source-finalization.js';
import {createFirstSourceRetirement} from '../js/core/h1/source-retirement.js';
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
test('subsequent changed and no-change source cycles preserve all prior receipts and history through acknowledged',async()=>{
 for(const old of [true,false])for(const changed of [true,false]){
  const x=await retired(old);try{
   const a=await next(x,changed),before=evidence(x),receipt=x.db.data['source-receipt'].get(U(402)),w=writes(x),active=structuredClone(x.db.data['vault-record']);
   const c=createSubsequentSourceWrite(a),out=await c.run();
   assert.equal(out.status,'requires-finalization');assert.equal(state(x),'acknowledged');assert.equal(out.intent,raw(x));
   assert.deepEqual(evidence(x),before);assert.equal(x.db.data['source-receipt'].get(U(402)),receipt);
   assert.equal(x.db.data['source-receipt'].size,2);assert.equal(x.registry.data['unresolved-index'].size,1);
   assert.deepEqual(writes(x),[w[0]+(changed?4:3),w[1]+(changed?2:1)]);
   if(!changed)assert.deepEqual(x.db.data['vault-record'],active);
   await assert.rejects(c.run());
  }finally{await x.close();}
 }
});
test('subsequent source cannot mutate retained receipt or history after explicit admission',async()=>{
 for(const fault of ['receipt','history','index']){
  const x=await retired(false);try{
   const a=await next(x,false),w=writes(x);
   a.authorizeFixture=async q=>{
    if(q.action==='source-commit'){
     if(fault==='receipt')x.db.data['source-receipt'].clear();
     if(fault==='history')x.registry.data['completion-witness'].clear();
     if(fault==='index')x.registry.data['unresolved-index'].clear();
    }return q;
   };
   await assert.rejects(createSubsequentSourceWrite(a).run());assert.equal(x.db.writes,w[1]);assert.equal(x.registry.writes,w[0]+2);
  }finally{await x.close();}
 }
});
test('subsequent changed commit fault rolls back new source effects without modifying retained receipt',async()=>{
 for(const store of ['vault-record','receipt','source-receipt','source-cursor']){
  const x=await retired();try{
   const a=await next(x),old=x.db.data['source-receipt'].get(U(402)),w=writes(x);
   a.authorizeFixture=async q=>{if(q.action==='source-commit')x.db.rejectWrite=n=>n===store;return q;};
   await assert.rejects(createSubsequentSourceWrite(a).run());assert.equal(state(x),'committing');
   assert.equal(x.db.data['source-receipt'].get(U(402)),old);assert.equal(x.db.data['source-receipt'].size,1);
   assert.equal(x.db.writes,w[1]+1);assert.equal(x.registry.writes,w[0]+3);
  }finally{await x.close();}
 }
});
test('lost owner after subsequent commit permits exact source-intent-only confirmation under fresh owner',async()=>{
 for(const changed of [true,false]){
  const x=await retired();try{
   const a=await next(x,changed),w=writes(x),before=evidence(x),c=capture(a,x);
   x.db.afterWrite=n=>{if(n===w[1]+(changed?2:1))x.coordinator.revoke(x.args().handle);};
   await assert.rejects(createSubsequentSourceWrite(c.args).run());assert.equal(state(x),'committing');
   x.db.afterWrite=null;await x.reopen();
   const recovery=await createSubsequentSourceIntentRegistry(c.recovery()),v=writes(x);
   assert.equal((await recovery.inspect(raw(x))).status,'source-intent-only-proposal');
   await recovery.acknowledge(raw(x));assert.equal(state(x),'acknowledged');
   assert.deepEqual(writes(x),[v[0]+1,v[1]]);assert.deepEqual(evidence(x),before);
   assert.equal((await recovery.inspect(raw(x))).status,'requires-finalization');
  }finally{await x.close();}
 }
});
test('lost stage acknowledgement only advances source-intent and aligned storage remains blocked',async()=>{
 const x=await retired(false);try{
  const a=await next(x),c=capture(a,x),w=writes(x);
  x.db.afterWrite=()=>x.coordinator.revoke(x.args().handle);
  await assert.rejects(createSubsequentSourceWrite(c.args).run());assert.equal(state(x),'prepared');
  x.db.afterWrite=null;await x.reopen();
  const recovery=await createSubsequentSourceIntentRegistry(c.recovery());
  await recovery.acknowledge(raw(x));assert.equal(state(x),'staged');
  await recovery.acknowledge(raw(x));assert.equal(state(x),'committing');
  assert.equal((await recovery.inspect(raw(x))).status,'blocked-storage-step');
  assert.equal((await recovery.acknowledge(raw(x))).status,'blocked-storage-step');
  assert.deepEqual(writes(x),[w[0]+3,w[1]+1]);
  await assert.rejects(createSubsequentSourceWrite(c.recovery()).run());
 }finally{await x.close();}
});
test('subsequent registry recovery rejects tampered captured history or actual retained receipt',async()=>{
 for(const fault of ['prior','physical','actual']){
  const x=await retired(false);try{
   const a=await next(x,false),c=capture(a,x,q=>q.action==='source-intent-ack'&&JSON.parse(q.nextIntent)[26]==='acknowledged'?null:q);
   await assert.rejects(createSubsequentSourceWrite(c.args).run());await x.reopen();
   const r=c.recovery(),w=writes(x);
   if(fault==='prior'){const p=JSON.parse(r.priorRegistryRaw);p['completion-witness']=[];r.priorRegistryRaw=JSON.stringify(p);}
   if(fault==='physical'){const p=JSON.parse(r.priorPhysicalRaw);p.retainedSourceReceipts=[];r.priorPhysicalRaw=JSON.stringify(p);}
   if(fault==='actual')x.db.data['source-receipt'].delete(U(402));
   await assert.rejects(async()=>{const reg=await createSubsequentSourceIntentRegistry(r);await reg.inspect(raw(x));});
   assert.deepEqual(writes(x),w);
  }finally{await x.close();}
 }
});
test('subsequent no-change source never writes active stage or generic receipt and denies replay',async()=>{
 const x=await retired();try{
  const a=await next(x,false),calls=[],before=evidence(x),w=writes(x);
  x.db.rejectWrite=(n,m)=>{calls.push([n,m]);return ['vault-record','staged-candidate','receipt'].includes(n);};
  assert.equal((await createSubsequentSourceWrite(a).run()).status,'requires-finalization');
  assert.deepEqual(calls,[['source-receipt','add'],['source-cursor','put']]);
  assert.deepEqual(evidence(x),before);
  await assert.rejects(createSubsequentSourceWrite(a).run());assert.deepEqual(writes(x),[w[0]+3,w[1]+1]);
 }finally{await x.close();}
});
test('subsequent source explicit denial before physical dispatch leaves prior evidence and reserved intent intact',async()=>{
 const x=await retired(false);try{
  const a=await next(x,false),c=capture(a,x,q=>q.action==='source-commit'?null:q),before=permanent(x),w=writes(x);
  await assert.rejects(createSubsequentSourceWrite(c.args).run());assert.equal(state(x),'committing');
  assert.deepEqual(permanent(x),before);assert.deepEqual(writes(x),[w[0]+2,w[1]]);
  await x.reopen();const recovery=await createSubsequentSourceIntentRegistry(c.recovery());
  assert.equal((await recovery.inspect(raw(x))).status,'blocked-storage-step');
  await assert.rejects(recovery.admit());
  assert.deepEqual(writes(x),[w[0]+2,w[1]]);
 }finally{await x.close();}
});
