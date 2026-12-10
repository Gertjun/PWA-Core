import test from 'node:test';
import assert from 'node:assert/strict';
import {createOwnerCoordinator} from '../js/core/h1/owner.js';
import {createJournalAcknowledgement} from '../js/core/h1/journal-acknowledgement.js';
import {Locks} from './h1/vault-transaction-fixture.js';
import {fixture,RegistryDb} from './h1/journal-acknowledgement-fixture.js';
async function setup(n=2){
 const f=await fixture(n),db=new RegistryDb(f.initial),coordinator=createOwnerCoordinator(new Locks());
 let handle=await coordinator.acquire(f.profile),epoch=coordinator.inspect(handle).epoch;
 let observed=f.observe(Array(n).fill(0));
 const args=()=>({...f,db,coordinator,handle,epoch,readObservations:async()=>observed});
 return {...f,db,coordinator,args,get handle(){return handle;},create:()=>createJournalAcknowledgement(args()),
  setFacts:facts=>{observed=f.observe(facts);},setObservation:v=>{observed=v;},
  async reopen(){await coordinator.close(handle);handle=await coordinator.acquire(f.profile);epoch=coordinator.inspect(handle).epoch;},
  close:()=>coordinator.close(handle)};
}
const state=raw=>{const a=JSON.parse(raw);return [a[9],a[10].map(d=>d[13])];};
test('two-domain partial journal acknowledgement retains exact physical index through complete',async()=>{
 const x=await setup();try{
  const c=x.create(),index=structuredClone(x.db.data['unresolved-index']);let raw=x.preparedJournal;
  assert.equal((await c.acknowledge(raw)).status,'requires-verified-storage-step');
  assert.equal(x.db.writes,0);
  // New explicit synthetic capability after an observation changes, no retry.
  const steps=[
   [[1,0],'prepared',[1,0]],[[1,1],'prepared',[1,1]],[[1,1],'committing',[1,1]],
   [[2,1],'committing',[2,1]],[[2,1],'committing',[3,1]],
   [[2,2],'committing',[3,2]],[[2,2],'committing',[3,3]],[[2,2],'complete',[3,3]]
  ];
  for(const [facts,phase,k] of steps){
   x.setFacts(facts);const prior=raw,cap=x.create(),out=await cap.acknowledge(raw);
   assert.equal(out.status,'journal-acknowledged');raw=out.journal;
   assert.deepEqual(state(raw),[phase,k]);assert.notEqual(JSON.parse(raw)[4],JSON.parse(prior)[4]);
   assert.equal(x.db.data.journal.get(x.intentId),raw);
   assert.deepEqual(x.db.data['unresolved-index'],index);
   await assert.rejects(cap.acknowledge(prior));
  }
  assert.equal((await x.create().acknowledge(raw)).status,'requires-finalization');
  assert.equal(x.db.writes,steps.length);assert.equal(x.db.data.journal.size,1);
 }finally{await x.close();}
});
test('missing, foreign or mismatched physical index or journal blocks before write',async()=>{
 for(const change of ['missing','foreign','wrong','journal','abandon']){
  const x=await setup();try{
   x.setFacts([1,0]);const index=x.db.data['unresolved-index'],key=[...index.keys()][0];
   if(change==='missing')index.delete(key);
   if(change==='foreign')index.set('foreign','unknown');
   if(change==='wrong')index.set(key,'unknown');
   if(change==='journal')x.db.data.journal.set(x.intentId,'unknown');
   if(change==='abandon')x.db.data['abandon-progress'].set('foreign','unknown');
   const before=x.db.snapshot();
   await assert.rejects(x.create().acknowledge(x.preparedJournal));assert.deepEqual(x.db.snapshot(),before);assert.equal(x.db.writes,0);
  }finally{await x.close();}
 }
});
test('reject invalid physical evidence and no CAS when storage step required',async()=>{
 const x=await setup(1);try{
  x.setObservation('[]');await assert.rejects(x.create().acknowledge(x.preparedJournal));
  x.setFacts([2]);await assert.rejects(x.create().acknowledge(x.preparedJournal));
  x.setFacts([0]);assert.equal((await x.create().inspect(x.preparedJournal)).status,'requires-verified-storage-step');
  assert.equal(x.db.writes,0);
 }finally{await x.close();}
});
test('whole-registry CAS detects changed independent intent; failed write has no partial effect',async()=>{
 const x=await setup(1);try{
  x.setFacts([1]);
  // Inject a valid unrelated prepared intent between verified read and CAS.
  const addition=x.db.snapshot();x.addIndependent(addition);
  x.db.beforeWrite=()=>{x.db.data=Object.fromEntries(Object.entries(addition).map(([k,v])=>[k,new Map(v)]));};
  await assert.rejects(x.create().acknowledge(x.preparedJournal));
  assert.equal(x.db.data.journal.get(x.intentId),x.preparedJournal);
  assert.equal(x.db.data.journal.size,2);assert.equal(x.db.writes,0);
  x.db.failWrite=true;const c=x.create(),before=x.db.snapshot();
  await assert.rejects(c.acknowledge(x.preparedJournal));assert.deepEqual(x.db.snapshot(),before);assert.equal(x.db.writes,0);
  x.db.failWrite=false;await assert.rejects(c.acknowledge(x.preparedJournal)); // no implicit retry
 }finally{await x.close();}
});
test('revoked owner after commit has no acknowledgement; fresh owner reads exact stored outcome',async()=>{
 const x=await setup(1);try{
  x.setFacts([1]);x.db.afterWrite=()=>x.coordinator.revoke(x.handle);
  const c=x.create();await assert.rejects(c.acknowledge(x.preparedJournal));
  const durable=x.db.data.journal.get(x.intentId);assert.deepEqual(state(durable),['prepared',[1]]);
  assert.equal(x.db.writes,1);assert.equal(x.db.data['unresolved-index'].size,1);
  x.db.afterWrite=null;await x.reopen();
  await assert.rejects(x.create().acknowledge(x.preparedJournal));
  const inspected=await x.create().inspect(durable);
  assert.equal(inspected.status,'journal-only-proposal');
  assert.deepEqual(state(inspected.nextJournal),['committing',[1]]);
  assert.equal(x.db.writes,1);
 }finally{await x.close();}
});
test('same intent concurrent observation and foreign logical owner are refused',async()=>{
 const x=await setup(1);try{
  let resume;const gate=new Promise(r=>resume=r);
  const c=createJournalAcknowledgement({...x.args(),readObservations:async()=>{await gate;return x.observe([1]);}});
  const pending=c.inspect(x.preparedJournal);
  try{await assert.rejects(x.create().acknowledge(x.preparedJournal));}finally{resume();}
  assert.equal((await pending).status,'journal-only-proposal');
  assert.throws(()=>createJournalAcknowledgement({...x.args(),profile:x.profiles[1]}));
  assert.equal(x.db.writes,0);
 }finally{await x.close();}
});
