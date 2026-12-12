import test from 'node:test';
import assert from 'node:assert/strict';
import {createFreshSourceWrite} from '../js/core/h1/source-write.js';
import {createSourceIntentRegistry} from '../js/core/h1/source-intent-registry.js';
import {registryName} from '../js/core/h1/profile.js';
import {Db} from './h1/fresh-group-write-fixture.js';
import {physical} from './h1/source-vault-fixture.js';
import {U} from './h1/fixtures.js';
const stores=['abandon-progress','journal','source-intent','unresolved-index'];
async function setup(changed=true,initial=false){
 const x=await physical(changed,initial),registry=new Db(registryName,stores);
 return {...x,registry,args:()=>({...x.args(),db:registry,vaultDb:x.db})};
}
const raw=x=>x.registry.data['source-intent'].get(U(400));
const state=x=>JSON.parse(raw(x))[26];
const writes=x=>[x.registry.writes,x.db.writes];
const indexed=x=>x.registry.data['unresolved-index'].size===1;
test('fresh source changed and no-change reach durable acknowledged intent and retain physical index',async()=>{
 for(const changed of [true,false])for(const initial of [true,false]){
  const x=await setup(changed,initial);try{
   const a=x.args(),steps=[],before=structuredClone(x.db.data['vault-record']);
   a.authorizeFixture=async q=>{steps.push(q.action==='source-intent-ack'?JSON.parse(q.nextIntent)[26]:q.action);return q;};
   const c=createFreshSourceWrite(a),out=await c.run();
   assert.equal(out.status,'requires-finalization');assert.equal(out.intent,raw(x));assert.equal(state(x),'acknowledged');
   assert(indexed(x));assert.equal(x.registry.data.journal.size,0);
   assert.deepEqual(writes(x),changed?[4,2]:[3,1]);
   assert.deepEqual(steps,changed?['source-admission','source-stage','staged','committing','source-commit','acknowledged']:['source-admission','committing','source-commit','acknowledged']);
   if(!changed)assert.deepEqual(x.db.data['vault-record'],before);
   const check=await (await createSourceIntentRegistry(x.args())).inspect(raw(x));assert.equal(check.status,'requires-finalization');
   await assert.rejects(c.run());
  }finally{await x.close();}
 }
});
test('admission fault in either store leaves no intent/index or physical effects',async()=>{
 for(const n of ['source-intent','unresolved-index']){
  const x=await setup();try{
   x.registry.rejectWrite=k=>k===n;const c=createFreshSourceWrite(x.args());
   await assert.rejects(c.run());assert.deepEqual(writes(x),[0,0]);assert.equal(raw(x),undefined);assert(!indexed(x));
   x.registry.rejectWrite=null;await assert.rejects(c.run());assert.deepEqual(writes(x),[0,0]);
  }finally{await x.close();}
 }
});
test('source commit refuses missing or changed durable intent/index during approval',async()=>{
 for(const n of ['source-intent','unresolved-index']){
  const x=await setup(false);try{
   const a=x.args();a.authorizeFixture=async q=>{if(q.action==='source-commit')x.registry.data[n].clear();return q;};
   await assert.rejects(createFreshSourceWrite(a).run());assert.equal(x.db.writes,0);assert.equal(x.registry.writes,2);
  }finally{await x.close();}
 }
});
test('interrupted changed stage permits fresh-owner exact registry acknowledgement only',async()=>{
 const x=await setup();try{
  // Lose the owner after actual stage commit, before any acknowledgement
  // attempt. The original durable registry and physical handles remain.
  x.db.afterWrite=()=>x.coordinator.revoke(x.args().handle);
  await assert.rejects(createFreshSourceWrite(x.args()).run());assert.equal(state(x),'prepared');assert.deepEqual(writes(x),[1,1]);
  x.db.afterWrite=null;await x.reopen();const recovery=await createSourceIntentRegistry(x.args());
  assert.equal((await recovery.inspect(raw(x))).status,'source-intent-only-proposal');
  await recovery.acknowledge(raw(x));assert.equal(state(x),'staged');
  await recovery.acknowledge(raw(x));assert.equal(state(x),'committing');
  assert.equal((await recovery.inspect(raw(x))).status,'blocked-storage-step');
  assert.equal((await recovery.acknowledge(raw(x))).status,'blocked-storage-step');
  assert.deepEqual(writes(x),[3,1]);assert(indexed(x));
  await assert.rejects(createFreshSourceWrite(x.args()).run());assert.deepEqual(writes(x),[3,1]);
 }finally{await x.close();}
});
test('lost owner after source commit allows observed receipt acknowledgement without repeating write',async()=>{
 for(const changed of [true,false]){
  const x=await setup(changed);try{
   x.db.afterWrite=w=>{if(w===(changed?2:1))x.coordinator.revoke(x.args().handle);};
   await assert.rejects(createFreshSourceWrite(x.args()).run());assert.equal(state(x),'committing');assert(indexed(x));
   x.db.afterWrite=null;await x.reopen();const recovery=await createSourceIntentRegistry(x.args()),w=writes(x);
   assert.equal((await recovery.inspect(raw(x))).status,'source-intent-only-proposal');
   await recovery.acknowledge(raw(x));assert.equal(state(x),'acknowledged');
   assert.deepEqual(writes(x),[w[0]+1,w[1]]);assert(indexed(x));assert.equal((await recovery.inspect(raw(x))).status,'requires-finalization');
  }finally{await x.close();}
 }
});
test('failed journal acknowledgement after physical commit keeps exact proof and cannot auto retry',async()=>{
 const x=await setup(false);try{
  const a=x.args();a.authorizeFixture=async q=>{if(q.action==='source-intent-ack'&&JSON.parse(q.nextIntent)[26]==='acknowledged')x.registry.rejectWrite=n=>n==='source-intent';return q;};
  await assert.rejects(createFreshSourceWrite(a).run());assert.equal(state(x),'committing');assert(indexed(x));assert.deepEqual(writes(x),[2,1]);
  x.registry.rejectWrite=null;await x.reopen();
  const recovery=await createSourceIntentRegistry(x.args());assert.equal((await recovery.inspect(raw(x))).status,'source-intent-only-proposal');
  await assert.rejects(recovery.acknowledge(raw(x))); // same-handle consumed attempt; no automatic retry
  assert.deepEqual(writes(x),[2,1]);
 }finally{await x.close();}
});
test('aligned no-change committing state cannot infer dispatch permission or restart writer',async()=>{
 const x=await setup(false);try{
  const a=x.args();a.authorizeFixture=async q=>q.action==='source-commit'?null:q;
  await assert.rejects(createFreshSourceWrite(a).run());assert.equal(state(x),'committing');assert.deepEqual(writes(x),[2,0]);
  await x.reopen();const recovery=await createSourceIntentRegistry(x.args());
  assert.equal((await recovery.inspect(raw(x))).status,'blocked-storage-step');
  assert.equal((await recovery.acknowledge(raw(x))).status,'blocked-storage-step');
  await assert.rejects(createFreshSourceWrite(x.args()).run());assert.deepEqual(writes(x),[2,0]);
 }finally{await x.close();}
});
test('foreign registry rows or corrupt physical source evidence fail closed in fresh recovery',async()=>{
 for(const fault of ['registry','receipt','cursor']){
  const x=await setup(false);try{
   const a=x.args();a.authorizeFixture=async q=>q.action==='source-intent-ack'&&JSON.parse(q.nextIntent)[26]==='acknowledged'?null:q;
   await assert.rejects(createFreshSourceWrite(a).run());await x.reopen();
   if(fault==='registry')x.registry.data.journal.set(U(999),'foreign');
   if(fault==='receipt')x.db.data['source-receipt'].set(U(402),'corrupt');
   if(fault==='cursor')x.db.data['source-cursor'].clear();
   const w=writes(x),recovery=await createSourceIntentRegistry(x.args());
   await assert.rejects(recovery.inspect(raw(x)));await assert.rejects(recovery.acknowledge(raw(x)));assert.deepEqual(writes(x),w);
  }finally{await x.close();}
 }
});
