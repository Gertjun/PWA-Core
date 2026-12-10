import test from 'node:test';
import assert from 'node:assert/strict';
import {createOwnerCoordinator} from '../js/core/h1/owner.js';
import {createVaultTransaction} from '../js/core/h1/vault-transaction.js';
import {fixture,stores,Locks} from './h1/vault-transaction-fixture.js';
// Minimal deterministic transaction fault harness; NOT IndexedDB or its
// scheduling/durability semantics. A failed request aborts the private copy.
class FakeDb{
 constructor(f){this.name=f.name;this.version=1;this.objectStoreNames=stores;this.data=Object.fromEntries(stores.map(n=>[n,new Map()]));this.data['vault-record'].set('current',structuredClone(f.baseline));}
 transaction(names,mode){
  const db=this,copy=structuredClone(this.data);let ended=false,pending=0,timer;
  const tx={error:null,abort(){if(ended)throw Error('finished');ended=true;clearImmediate(timer);queueMicrotask(()=>tx.onabort?.());}};
  function schedule(){clearImmediate(timer);timer=setImmediate(()=>{if(ended||pending)return;ended=true;if(mode==='readwrite')db.data=copy;tx.oncomplete?.();});}
  function req(run){
   const r={};pending++;clearImmediate(timer);
   queueMicrotask(()=>{if(ended){r.error=Error('aborted');r.onerror?.();pending--;return;}
    try{r.result=structuredClone(run());r.onsuccess?.();}
    catch(e){r.error=e;tx.error=e;r.onerror?.();tx.abort();}
    finally{pending--;if(!ended)schedule();}
   });return r;
  }
  tx.objectStore=name=>({keyPath:null,autoIncrement:false,get:k=>req(()=>copy[name].get(k)),getAllKeys:()=>req(()=>[...copy[name].keys()].sort()),
   add:(v,k)=>req(()=>{if(db.failStore===name||copy[name].has(k))throw Error('injected add failure');copy[name].set(k,structuredClone(v));return k;}),
   put:(v,k)=>req(()=>{if(db.failStore===name)throw Error('injected put failure');copy[name].set(k,structuredClone(v));return k;})});
  schedule();return tx;
 }
}
async function setup(){
 const f=await fixture(),db=new FakeDb(f),coordinator=createOwnerCoordinator(new Locks()),handle=await coordinator.acquire(f.profile),epoch=coordinator.inspect(handle).epoch;
 const args={...f,db,coordinator,handle,epoch},v=await createVaultTransaction(args);
 return {...f,db,coordinator,handle,args,v,close:()=>coordinator.close(handle)};
}
test('stage leaves active unchanged; atomic commit writes exact revision and receipt; duplicate refused',async()=>{
 const x=await setup();try{
  assert.equal((await x.v.stage(x.preparedJournal)).status,'stage-observed');
  assert.deepEqual(x.db.data['vault-record'].get('current'),x.baseline);
  assert.equal(x.db.data.receipt.size,0);
  assert.equal((await x.v.commit(x.committing,x.nextRevision)).revision,x.commitRevision);
  assert.equal(x.db.data.receipt.size,1);assert.equal(x.db.data['staged-candidate'].size,1);
  assert.equal(x.db.data['vault-record'].get('current').snapshot.envelope,x.candidate.envelope);
  await x.v.observe(2);await assert.rejects(x.v.commit(x.committing,x.nextRevision));
  const reopened=await createVaultTransaction(x.args);
  await assert.rejects(reopened.commit(x.committing,x.nextRevision));await reopened.observe(2);
 }finally{await x.close();}
});
test('receipt failure or active write failure aborts both writes and retains stage',async()=>{
 for(const failure of ['receipt','vault-record']){
  const x=await setup();try{
   await x.v.stage(x.preparedJournal);x.db.failStore=failure;
   await assert.rejects(x.v.commit(x.committing,x.nextRevision));
   assert.deepEqual(x.db.data['vault-record'].get('current'),x.baseline);
   assert.equal(x.db.data.receipt.size,0);assert.equal(x.db.data['staged-candidate'].size,1);
   await x.v.observe(1);x.db.failStore=null;
   await assert.rejects(x.v.commit(x.committing,x.nextRevision)); // no retry on same capability
  }finally{await x.close();}
 }
});
test('wrong journal, altered stage, stale active and revoked owner deny without receipt',async()=>{
 for(const change of ['journal','stage','active','extra','null-receipt','revoke']){
  const x=await setup();try{
   await x.v.stage(x.preparedJournal);
   if(change==='stage')x.db.data['staged-candidate'].get(x.op).snapshot.envelope+='x';
   if(change==='active')x.db.data['vault-record'].get('current').snapshot.envelope+='x';
   if(change==='extra')x.db.data['vault-record'].get('current').unknown=undefined;
   if(change==='null-receipt')x.db.data.receipt.set(x.op,null);
   if(change==='revoke')x.coordinator.revoke(x.handle);
   await assert.rejects(x.v.commit(change==='journal'?x.preparedJournal:x.committing,x.nextRevision));
   assert.equal(x.db.data.receipt.size,change==='null-receipt'?1:0);
   if(change==='null-receipt')assert.equal(x.db.data.receipt.get(x.op),null);
   assert.equal(x.db.data['vault-record'].get('current').revision,x.baseline.revision);
  }finally{await x.close();}
 }
});
test('wrong physical database or foreign artifacts and candidate mismatch rejected',async()=>{
 const x=await setup();try{
  await assert.rejects(createVaultTransaction({...x.args,candidate:{...x.candidate,envelope:'other'}}));
  x.db.name='wrong';await assert.rejects(createVaultTransaction(x.args));x.db.name=x.name;
  x.db.data.receipt.set('foreign','unknown');await assert.rejects(x.v.stage(x.preparedJournal));
  assert.equal(x.db.data['staged-candidate'].size,0);
 }finally{await x.close();}
});
