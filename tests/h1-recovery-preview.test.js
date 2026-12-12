import test from 'node:test';
import assert from 'node:assert/strict';
import {createRecoveryPreview} from '../js/core/h1/recovery-preview.js';
import {createFreshGroupWrite} from '../js/core/h1/fresh-group-write.js';
import {createPhysicalJournal} from '../js/core/h1/physical-journal.js';
import {createFreshTwoVaultWrite} from '../js/core/h1/fresh-two-vault-write.js';
import {createOwnerCoordinator} from '../js/core/h1/owner.js';
import {registryName,physicalVaultName} from '../js/core/h1/profile.js';
import {fixture} from './h1/journal-acknowledgement-fixture.js';
import {Locks} from './h1/vault-transaction-fixture.js';
import {setup,Db} from './h1/fresh-group-write-fixture.js';
const state=raw=>{const a=JSON.parse(raw);return [a[9],a[10].map(d=>d[13])];};
const raw=x=>x.db.data.journal.get(x.intentId);
const args=x=>({...x.args(),vaultDbs:[x.vaultDb],baselineRaw:x.baselineRaw});
async function interrupt(x,step){
 await assert.rejects(createFreshGroupWrite({...x.args(),authorizeFixture:async a=>a.step===step?null:a}).run());
 await x.reopen();
}
test('recovery preview and explicit one-use confirmation acknowledge only already durable stage',async()=>{
 const x=await setup();try{
  await interrupt(x,'stage-ack');const c=createRecoveryPreview(args(x)),before=raw(x);
  assert.equal(x.db.writes,1);assert.equal(x.vaultDb.writes,1);
  const p=await c.preview(before);
  assert.equal(p.status,'journal-only-preview');assert.equal(p.current.revision,JSON.parse(before)[4]);
  assert.equal(p.next.revision,null);assert.equal(p.next.domains[0].status,1);
  assert.equal(x.db.writes,1);assert.equal(x.vaultDb.writes,1);
  const a=await c.confirm(p.token);assert.deepEqual(state(a.journal),['prepared',[1]]);
  assert.equal(x.db.writes,2);assert.equal(x.vaultDb.writes,1);
  assert.equal(x.db.data['unresolved-index'].size,1);await assert.rejects(c.confirm(p.token));
  assert.deepEqual(x.approvals.map(a=>a.action),['inspect-recovery','confirm-recovery-journal']);
 }finally{await x.close();}
});
test('aligned stage or promotion requires new authority; no recovery write token',async()=>{
 for(const boundary of ['stage','promote']){
  const x=await setup();try{
   await interrupt(x,boundary);
   const c=createRecoveryPreview(args(x)),w=[x.db.writes,x.vaultDb.writes],p=await c.preview(raw(x));
   assert.equal(p.status,'blocked-storage-step');assert(!Object.hasOwn(p,'token'));
   await assert.rejects(c.confirm({}));assert.deepEqual([x.db.writes,x.vaultDb.writes],w);
  }finally{await x.close();}
 }
});
test('cancel, copied token, foreign capability and superseded preview cannot confirm',async()=>{
 const x=await setup();try{
  await interrupt(x,'stage-ack');
  const c=createRecoveryPreview(args(x)),other=createRecoveryPreview(args(x));
  const p=await c.preview(raw(x));await assert.rejects(c.confirm({...p.token}));
  await assert.rejects(other.confirm(p.token));
  const q=await c.preview(raw(x));await assert.rejects(c.confirm(p.token));
  assert.equal((await c.cancel(q.token)).status,'cancelled');await assert.rejects(c.confirm(q.token));
  assert.equal(x.db.writes,1);assert.equal(x.vaultDb.writes,1);
 }finally{await x.close();}
});
test('denied confirmation consumes preview, no implicit retry',async()=>{
 const x=await setup();try{
  await interrupt(x,'stage-ack');
  const c=createRecoveryPreview({...args(x),authorizeFixture:async a=>a.action==='confirm-recovery-journal'?null:a});
  const p=await c.preview(raw(x));await assert.rejects(c.confirm(p.token));await assert.rejects(c.confirm(p.token));
  await assert.rejects(c.preview(raw(x)));assert.equal(x.db.writes,1);
 }finally{await x.close();}
});
test('changed durable journal or missing index invalidates recovery confirmation',async()=>{
 for(const corrupt of [false,true]){
  const x=await setup();try{
   await interrupt(x,'stage-ack');
   const c=createRecoveryPreview(args(x)),p=await c.preview(raw(x));
   if(corrupt)x.db.data['unresolved-index'].clear();
   else await createPhysicalJournal(args(x)).acknowledge(raw(x));
   const w=x.db.writes;await assert.rejects(c.confirm(p.token));
   assert.equal(x.db.writes,w);assert.equal(x.vaultDb.writes,1);
  }finally{await x.close();}
 }
});
test('revoked owner and corrupted receipt cannot acknowledge promoted state',async()=>{
 for(const revoke of [true,false]){
  const x=await setup();try{
   await interrupt(x,'commit-ack');
   const c=createRecoveryPreview(args(x)),p=await c.preview(raw(x));
   if(revoke)x.coordinator.revoke(x.handle);
   else x.vaultDb.data.receipt.set(x.op,'corrupt');
   const w=x.db.writes;await assert.rejects(c.confirm(p.token));
   assert.equal(x.db.writes,w);assert.equal(x.vaultDb.writes,2);
  }finally{await x.close();}
 }
});
test('complete journal offers finalization status, not mutation or cleanup',async()=>{
 const x=await setup();try{
  await createFreshGroupWrite(x.args()).run();await x.reopen();
  const c=createRecoveryPreview(args(x)),p=await c.preview(raw(x));
  assert.equal(p.status,'requires-finalization');assert(!Object.hasOwn(p,'token'));
  assert.equal(x.db.data['unresolved-index'].size,1);assert.equal(x.vaultDb.data.receipt.size,1);
  assert.equal(x.db.writes,6);assert.equal(x.vaultDb.writes,2);
 }finally{await x.close();}
});
test('two-vault partial promotion recovery acknowledges only first domain, then blocks next storage effect',async()=>{
 const f=await fixture(2),old=JSON.parse(f.observe([0,0])),next=JSON.parse(f.observe([1,1]));
 const domains=f.profile.required.map(ref=>f.profile.domains.find(d=>d.domainRef===ref));
 const baselines=old.map(row=>({version:1,revision:row[2],state:'active',snapshot:row[4],migrationId:row[3],sourceKind:'fresh'}));
 const candidates=next.map(row=>row[6]);
 const vaultDbs=domains.map((d,i)=>new Db(physicalVaultName(d.vaultId),['receipt','staged-candidate','vault-record'],{'vault-record':[['current',baselines[i]]]}));
 const db=new Db(registryName,['abandon-progress','journal','source-intent','unresolved-index']);
 const coordinator=createOwnerCoordinator(new Locks());let handle=await coordinator.acquire(f.profile);
 const make=()=>({...f,db,vaultDbs,baselines,candidates,coordinator,handle,epoch:coordinator.inspect(handle).epoch,authorizeFixture:async a=>a});
 try{
  await assert.rejects(createFreshTwoVaultWrite({...make(),authorizeFixture:async a=>a.step==='commit-ack'?null:a}).run());
  await coordinator.close(handle);handle=await coordinator.acquire(f.profile);
  const c=createRecoveryPreview(make());let raw=db.data.journal.get(f.intentId);
  let p=await c.preview(raw);raw=(await c.confirm(p.token)).journal;
  assert.deepEqual(state(raw),['committing',[2,1]]);
  p=await c.preview(raw);raw=(await c.confirm(p.token)).journal;
  assert.deepEqual(state(raw),['committing',[3,1]]);
  assert.equal((await c.preview(raw)).status,'blocked-storage-step');
  assert.deepEqual(vaultDbs.map(d=>d.writes),[2,1]);assert.equal(db.data['unresolved-index'].size,2);
 }finally{await coordinator.close(handle);}
});
