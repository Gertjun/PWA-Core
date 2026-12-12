import test from 'node:test';
import assert from 'node:assert/strict';
import {createFirstFinalization} from '../js/core/h1/first-finalization.js';
import {createFirstRetirement} from '../js/core/h1/first-retirement.js';
import {setup} from './h1/first-finalization-fixture.js';
const raw=x=>x.db.data['completion-progress'].get(x.intentId);
const current=x=>x.vaultDbs.map(d=>structuredClone(d.data['vault-record'].get('current')));
const evidence=x=>['completion-witness','scope-anchor','vault-anchor'].map(n=>structuredClone([...x.db.data[n]]));
const step=(x,patch={})=>createFirstRetirement({...x.args(),...patch}).run(raw(x));
const live=x=>x.db.data.journal.has(x.intentId)&&x.db.data['unresolved-index'].size===x.vaultDbs.length;
async function finalized(n=2){const x=await setup(n);await createFirstFinalization(x.args()).run();return x;}
async function removeAll(x){for(let i=0;i<6*x.vaultDbs.length;i++)await step(x);}
test('ordered one/two-vault retirement preserves active and permanent evidence, releases index only at final CAS',async()=>{
 for(const n of [1,2]){
  const x=await finalized(n);try{
   const a=current(x),e=evidence(x);
   for(let i=0;i<n;i++)for(const store of ['staged-candidate','receipt']){
    const v=x.vaultDbs[i],op=JSON.parse(x.terminalJournal)[10][i][1];
    assert.equal((await step(x)).status,'record-delete-intent');assert(v.data[store].has(op));assert(live(x));
    assert.equal((await step(x)).status,'artifact-removed');assert(!v.data[store].has(op));assert(live(x));
    assert.equal((await step(x)).status,'acknowledge-deletion');assert(live(x));
   }
   assert.equal((await step(x)).status,'retired');assert(!live(x));assert.equal(x.db.data['unresolved-index'].size,0);
   assert.equal(JSON.parse(raw(x))[6],'retired');assert.deepEqual(current(x),a);assert.deepEqual(evidence(x),e);
   assert(x.vaultDbs.every(d=>d.data.receipt.size===0&&d.data['staged-candidate'].size===0));
  }finally{await x.close();}
 }
});
test('retained absence, present deleted, wrong bytes and unexpected artifacts fail closed',async()=>{
 for(const fault of ['absent','present','wrong','foreign']){
  const x=await finalized();try{
   const v=x.vaultDbs[0],op=JSON.parse(x.terminalJournal)[10][0][1],stage=structuredClone(v.data['staged-candidate'].get(op));
   if(fault==='present'){await step(x);await step(x);await step(x);v.data['staged-candidate'].set(op,stage);}
   if(fault==='absent')v.data['staged-candidate'].clear();
   if(fault==='wrong')v.data['staged-candidate'].get(op).snapshot.envelope='bad';
   if(fault==='foreign')v.data.receipt.set('foreign','bad');
   const w=x.db.writes;await assert.rejects(step(x));assert.equal(x.db.writes,w);assert(live(x));
  }finally{await x.close();}
 }
});
test('loss after durable deletion leaves intent; fresh owner acknowledges absence only',async()=>{
 const x=await finalized();try{
  await step(x);
  const v=x.vaultDbs[0];v.afterWrite=()=>x.coordinator.revoke(x.handle);
  await assert.rejects(step(x));assert.equal(v.data['staged-candidate'].size,0);assert(live(x));
  const w=v.writes;await x.reopen();
  assert.equal((await step(x)).status,'acknowledge-deletion');assert.equal(v.writes,w);
  assert.equal(JSON.parse(raw(x))[7][0][2][0][3],'deleted');
 }finally{await x.close();}
});
test('failed delete or registry CAS never advances to deleted or releases admission',async()=>{
 const x=await finalized();try{
  await step(x);const v=x.vaultDbs[0];v.rejectWrite=()=>true;
  await assert.rejects(step(x));assert.equal(v.data['staged-candidate'].size,1);assert(live(x));
  assert.equal(JSON.parse(raw(x))[7][0][2][0][3],'delete-intent');
  v.rejectWrite=null;await step(x);
  x.db.rejectWrite=n=>n==='completion-progress';
  await assert.rejects(step(x));assert.equal(JSON.parse(raw(x))[7][0][2][0][3],'delete-intent');assert(live(x));
 }finally{await x.close();}
});
test('lost owner after registry intent CAS cannot remove before a new explicit decision',async()=>{
 const x=await finalized();try{
  x.db.afterWrite=()=>x.coordinator.revoke(x.handle);
  await assert.rejects(step(x));assert.equal(x.vaultDbs[0].data['staged-candidate'].size,1);
  assert.equal(JSON.parse(raw(x))[7][0][2][0][3],'delete-intent');
  await x.reopen();x.db.afterWrite=null;const w=x.vaultDbs[0].writes;
  await assert.rejects(step(x,{authorizeFixture:async()=>null}));assert.equal(x.vaultDbs[0].writes,w);
  assert(live(x));
 }finally{await x.close();}
});
test('wrong anchor, stale progress, out-of-order state or index change blocks retirement',async()=>{
 for(const fault of ['anchor','stale','order','index']){
  const x=await finalized();try{
   const before=raw(x);
   if(fault==='anchor')x.db.data['vault-anchor'].set(x.domains[0].vaultId,'bad');
   if(fault==='stale')await step(x);
   if(fault==='order'){const p=JSON.parse(before);p[6]='retiring';p[7][1][2][0][3]='delete-intent';x.db.data['completion-progress'].set(x.intentId,JSON.stringify(p));}
   if(fault==='index')x.db.data['unresolved-index'].delete(x.domains[1].vaultId);
   const w=x.db.writes;
   await assert.rejects(createFirstRetirement(x.args()).run(fault==='stale'?before:raw(x)));
   assert.equal(x.db.writes,w);
  }finally{await x.close();}
 }
});
test('atomic final retirement rollback keeps journal/index and all permanent evidence',async()=>{
 for(const store of ['journal','unresolved-index','completion-progress']){
  const x=await finalized(1);try{
   await removeAll(x);const e=evidence(x),a=current(x),p=raw(x);
   x.db.rejectWrite=n=>n===store;
   await assert.rejects(step(x));assert(live(x));assert.equal(raw(x),p);assert.deepEqual(evidence(x),e);assert.deepEqual(current(x),a);
  }finally{await x.close();}
 }
});
test('permission denial, exact physical change after approval and one-shot capability block writes',async()=>{
 const x=await finalized();try{
  const c=createFirstRetirement({...x.args(),authorizeFixture:async a=>({...a})});
  await assert.rejects(c.run(raw(x)));await assert.rejects(c.run(raw(x)));
  await assert.rejects(step(x,{authorizeFixture:async a=>{x.vaultDbs[1].data.receipt.clear();return a;}}));
  assert.equal(x.db.writes,1);assert(live(x));assert.deepEqual(x.vaultDbs.map(v=>v.writes),[2,2]);
 }finally{await x.close();}
});
