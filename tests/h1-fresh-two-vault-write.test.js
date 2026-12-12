import test from 'node:test';
import assert from 'node:assert/strict';
import {createFreshTwoVaultWrite} from '../js/core/h1/fresh-two-vault-write.js';
import {createTwoVaultTransactionSet} from '../js/core/h1/vault-transaction.js';
import {createPhysicalJournal} from '../js/core/h1/physical-journal.js';
import {createOwnerCoordinator} from '../js/core/h1/owner.js';
import {registryName,physicalVaultName} from '../js/core/h1/profile.js';
import {fixture} from './h1/journal-acknowledgement-fixture.js';
import {Locks} from './h1/vault-transaction-fixture.js';
import {Db} from './h1/fresh-group-write-fixture.js';
const reg=['abandon-progress','journal','source-intent','unresolved-index'];
const stores=['receipt','staged-candidate','vault-record'];
async function setup(){
 const f=await fixture(2),old=JSON.parse(f.observe([0,0])),next=JSON.parse(f.observe([1,1]));
 const domains=f.profile.required.map(ref=>f.profile.domains.find(d=>d.domainRef===ref));
 const baselines=old.map(row=>({version:1,revision:row[2],state:'active',snapshot:row[4],migrationId:row[3],sourceKind:'fresh'}));
 const candidates=next.map(row=>row[6]);
 const vaultDbs=domains.map((d,i)=>new Db(physicalVaultName(d.vaultId),stores,{'vault-record':[['current',baselines[i]]]}));
 const db=new Db(registryName,reg),coordinator=createOwnerCoordinator(new Locks());
 let handle=await coordinator.acquire(f.profile),epoch=coordinator.inspect(handle).epoch;
 const approvals=[];
 const args=()=>({...f,db,vaultDbs,baselines,candidates,coordinator,handle,epoch,authorizeFixture:async a=>{approvals.push(a);return a;}});
 return {...f,db,vaultDbs,baselines,candidates,domains,coordinator,approvals,args,get handle(){return handle;},
  async reopen(){await coordinator.close(handle);handle=await coordinator.acquire(f.profile);epoch=coordinator.inspect(handle).epoch;},
  close:()=>coordinator.close(handle)};
}
const raw=x=>x.db.data.journal.get(x.intentId);
const state=s=>{const a=JSON.parse(s);return [a[9],a[10].map(d=>d[13])];};
const writes=x=>x.vaultDbs.map(d=>d.writes);
const active=x=>x.vaultDbs.map(d=>d.data['vault-record'].get('current'));
test('two-vault group stages both before promotion, ordered acknowledgements retain both indexes and receipts',async()=>{
 const x=await setup();try{
  const log=[];
  x.vaultDbs.forEach((v,i)=>{v.afterWrite=n=>log.push([i,n,state(raw(x))]);});
  const c=createFreshTwoVaultWrite(x.args()),out=await c.run();
  assert.equal(out.status,'requires-finalization');assert.equal(out.journal,raw(x));
  assert.deepEqual(state(raw(x)),['complete',[3,3]]);
  assert.deepEqual(log,[[0,1,['prepared',[0,0]]],[1,1,['prepared',[1,0]]],[0,2,['committing',[1,1]]],[1,2,['committing',[3,1]]]]);
  assert.deepEqual(writes(x),[2,2]);assert.equal(x.db.writes,9);
  assert.deepEqual(active(x).map(a=>a.snapshot),x.candidates);
  assert.equal(x.db.data['unresolved-index'].size,2);
  assert(x.vaultDbs.every(v=>v.data.receipt.size===1&&v.data['staged-candidate'].size===1));
  assert.deepEqual(x.approvals.filter(a=>['stage','promote'].includes(a.step)).map(a=>[a.step,a.vaultId]),
   [['stage',x.domains[0].vaultId],['stage',x.domains[1].vaultId],['promote',x.domains[0].vaultId],['promote',x.domains[1].vaultId]]);
  await assert.rejects(c.run());
 }finally{await x.close();}
});
test('second stage failure preserves both old active snapshots and blocks all promotions and reopen retry',async()=>{
 const x=await setup();try{
  x.vaultDbs[1].rejectWrite=()=>true;
  await assert.rejects(createFreshTwoVaultWrite(x.args()).run());
  assert.deepEqual(state(raw(x)),['prepared',[1,0]]);assert.deepEqual(writes(x),[1,0]);
  assert.deepEqual(active(x),x.baselines);assert.equal(x.db.data['unresolved-index'].size,2);
  await x.reopen();x.vaultDbs[1].rejectWrite=null;
  await assert.rejects(createFreshTwoVaultWrite(x.args()).run());assert.deepEqual(writes(x),[1,0]);
 }finally{await x.close();}
});
test('second receipt failure preserves first commit and second prior active; no cross-vault rollback or retry',async()=>{
 const x=await setup();try{
  x.vaultDbs[1].rejectWrite=(store,method)=>store==='receipt'&&method==='add';
  await assert.rejects(createFreshTwoVaultWrite(x.args()).run());
  assert.deepEqual(state(raw(x)),['committing',[3,1]]);assert.deepEqual(writes(x),[2,1]);
  assert.deepEqual(active(x)[0].snapshot,x.candidates[0]);assert.deepEqual(active(x)[1],x.baselines[1]);
  assert.equal(x.vaultDbs[0].data.receipt.size,1);assert.equal(x.vaultDbs[1].data.receipt.size,0);
  assert.equal(x.db.data['unresolved-index'].size,2);
  await x.reopen();x.vaultDbs[1].rejectWrite=null;
  await assert.rejects(createFreshTwoVaultWrite(x.args()).run());assert.deepEqual(writes(x),[2,1]);
 }finally{await x.close();}
});
test('lost owner after first promotion permits only exact journal readback, not second promotion',async()=>{
 const x=await setup();try{
  x.vaultDbs[0].afterWrite=n=>{if(n===2)x.coordinator.revoke(x.handle);};
  await assert.rejects(createFreshTwoVaultWrite(x.args()).run());
  assert.deepEqual(state(raw(x)),['committing',[1,1]]);
  assert.deepEqual(writes(x),[2,1]);await x.reopen();
  const c=createPhysicalJournal(x.args()),out=await c.acknowledge(raw(x));
  assert.equal(out.status,'journal-acknowledged');assert.deepEqual(state(out.journal),['committing',[2,1]]);
  assert.deepEqual(writes(x),[2,1]);assert.equal(x.db.data['unresolved-index'].size,2);
  await assert.rejects(createFreshTwoVaultWrite(x.args()).run());assert.deepEqual(writes(x),[2,1]);
 }finally{await x.close();}
});
test('two-vault invalid second baseline, reversed handle or candidate fails before any admission',async()=>{
 const x=await setup();try{
  await assert.rejects(createFreshTwoVaultWrite({...x.args(),baselines:[x.baselines[0],{...x.baselines[1],snapshot:{...x.baselines[1].snapshot,envelope:'wrong'}}]}).run());
  await assert.rejects(createFreshTwoVaultWrite({...x.args(),vaultDbs:[...x.vaultDbs].reverse()}).run());
  await assert.rejects(createFreshTwoVaultWrite({...x.args(),candidates:[x.candidates[0],{...x.candidates[1],envelope:'wrong'}]}).run());
  assert.equal(x.db.writes,0);assert.deepEqual(writes(x),[0,0]);
 }finally{await x.close();}
});
test('second physical index loss blocks group before any stage',async()=>{
 const x=await setup();try{
  x.db.afterWrite=n=>{if(n===1)x.db.data['unresolved-index'].delete(x.domains[1].vaultId);};
  await assert.rejects(createFreshTwoVaultWrite(x.args()).run());
  assert.deepEqual(writes(x),[0,0]);assert.deepEqual(active(x),x.baselines);
  assert.equal(raw(x),x.preparedJournal);
 }finally{await x.close();}
});
test('component rejects out-of-order stage and promotion with unchanged physical state',async()=>{
 const x=await setup();try{
  const c=await createTwoVaultTransactionSet(x.args());
  await assert.rejects(c.stage(1,x.preparedJournal));
  await assert.rejects(c.commit(0,x.preparedJournal));
  assert.deepEqual(writes(x),[0,0]);assert.equal(x.db.writes,0);
 }finally{await x.close();}
});
test('explicit second-domain permission denial before promotion preserves partial result and index',async()=>{
 const x=await setup();try{
  const c=createFreshTwoVaultWrite({...x.args(),authorizeFixture:async a=>a.step==='promote'&&a.vaultId===x.domains[1].vaultId?null:a});
  await assert.rejects(c.run());assert.deepEqual(state(raw(x)),['committing',[3,1]]);
  assert.deepEqual(writes(x),[2,1]);assert.equal(x.db.data['unresolved-index'].size,2);
  assert.deepEqual(active(x)[1],x.baselines[1]);
 }finally{await x.close();}
});
