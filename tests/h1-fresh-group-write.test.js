import test from 'node:test';
import assert from 'node:assert/strict';
import {createFreshGroupWrite} from '../js/core/h1/fresh-group-write.js';
import {createPhysicalJournal} from '../js/core/h1/physical-journal.js';
import {setup} from './h1/fresh-group-write-fixture.js';
const state=raw=>{const a=JSON.parse(raw);return [a[9],a[10][0][13]];};
const current=x=>x.vaultDb.data['vault-record'].get('current');
const journal=x=>x.db.data.journal.get(x.intentId);
test('fresh group-write admits before stage and completes journal, retaining physical index and artifacts',async()=>{
 const x=await setup();try{
  const c=createFreshGroupWrite(x.args()),out=await c.run();
  assert.equal(out.status,'requires-finalization');
  assert.equal(out.journal,journal(x));
  assert.deepEqual(state(out.journal),['complete',3]);
  assert.equal(x.db.writes,6);assert.equal(x.vaultDb.writes,2);
  assert.equal(current(x).revision,x.commitRevision);
  assert.deepEqual(current(x).snapshot,x.candidate);
  assert.equal(x.vaultDb.data.receipt.size,1);
  assert.equal(x.vaultDb.data['staged-candidate'].size,1);
  assert.equal(x.db.data['unresolved-index'].size,1);
  assert.deepEqual(x.approvals.map(a=>a.step),['admit','stage','stage-ack','enter-committing','promote','commit-ack','domain-ack','complete']);
  assert(x.approvals.every(a=>Object.isFrozen(a)&&a.epoch===x.args().epoch));
  await assert.rejects(c.run());
  assert.equal(x.db.writes,6);assert.equal(x.vaultDb.writes,2);
 }finally{await x.close();}
});
test('wrong or copied fixture approval before admission consumes invocation without writes',async()=>{
 const x=await setup();try{
  const c=createFreshGroupWrite({...x.args(),authorizeFixture:async a=>({...a})});
  await assert.rejects(c.run());await assert.rejects(c.run());
  assert.equal(x.db.writes,0);assert.equal(x.vaultDb.writes,0);
 }finally{await x.close();}
});
test('denial after durable admission leaves index; fresh capability cannot resume same intent',async()=>{
 const x=await setup();try{
  const c=createFreshGroupWrite({...x.args(),authorizeFixture:async a=>a.step==='stage'?null:a});
  await assert.rejects(c.run());assert.equal(x.db.writes,1);
  assert.equal(x.vaultDb.writes,0);assert.equal(journal(x),x.preparedJournal);
  assert.equal(x.db.data['unresolved-index'].size,1);
  await x.reopen();
  await assert.rejects(createFreshGroupWrite(x.args()).run());
  assert.equal(x.db.writes,1);assert.equal(x.vaultDb.writes,0);
 }finally{await x.close();}
});
test('receipt failure aborts promotion, preserves prior active and staged candidate, never retries',async()=>{
 const x=await setup();try{
  x.vaultDb.rejectWrite=(store,method)=>store==='receipt'&&method==='add';
  const c=createFreshGroupWrite(x.args());await assert.rejects(c.run());
  assert.deepEqual(state(journal(x)),['committing',1]);
  assert.equal(x.db.writes,3);assert.equal(x.vaultDb.writes,1);
  assert.deepEqual(current(x),x.baseline);assert.equal(x.vaultDb.data.receipt.size,0);
  assert.equal(x.vaultDb.data['staged-candidate'].size,1);
  x.vaultDb.rejectWrite=null;await assert.rejects(c.run());
  await x.reopen();await assert.rejects(createFreshGroupWrite(x.args()).run());
  assert.equal(x.vaultDb.writes,1);assert.deepEqual(current(x),x.baseline);
 }finally{await x.close();}
});
test('lost owner after durable promotion only allows exact readback journal acknowledgement',async()=>{
 const x=await setup();try{
  x.vaultDb.afterWrite=n=>{if(n===2)x.coordinator.revoke(x.handle);};
  await assert.rejects(createFreshGroupWrite(x.args()).run());
  assert.deepEqual(state(journal(x)),['committing',1]);
  assert.equal(current(x).revision,x.commitRevision);
  assert.equal(x.vaultDb.data.receipt.size,1);assert.equal(x.vaultDb.writes,2);
  await x.reopen();x.vaultDb.afterWrite=null;
  const c=createPhysicalJournal({...x.args(),vaultDbs:[x.vaultDb],baselineRaw:x.baselineRaw});
  const ack=await c.acknowledge(journal(x));
  assert.equal(ack.status,'journal-acknowledged');assert.deepEqual(state(ack.journal),['committing',2]);
  assert.equal(x.vaultDb.writes,2);assert.equal(x.db.data['unresolved-index'].size,1);
  await assert.rejects(createFreshGroupWrite(x.args()).run());
  assert.equal(x.vaultDb.writes,2);
 }finally{await x.close();}
});
test('missing durable physical index before stage denies all vault writes',async()=>{
 const x=await setup();try{
  x.db.afterWrite=n=>{if(n===1)x.db.data['unresolved-index'].clear();};
  await assert.rejects(createFreshGroupWrite(x.args()).run());
  assert.equal(x.db.writes,1);assert.equal(x.vaultDb.writes,0);
  assert.deepEqual(current(x),x.baseline);assert.equal(journal(x),x.preparedJournal);
 }finally{await x.close();}
});
test('mismatched candidate or prior baseline is rejected before durable admission',async()=>{
 const x=await setup();try{
  await assert.rejects(createFreshGroupWrite({...x.args(),candidate:{...x.candidate,envelope:'different'}}).run());
  await assert.rejects(createFreshGroupWrite({...x.args(),baseline:{...x.baseline,snapshot:{...x.baseline.snapshot,envelope:'different'}}}).run());
  assert.equal(x.db.writes,0);assert.equal(x.vaultDb.writes,0);
 }finally{await x.close();}
});
