import test from 'node:test';
import assert from 'node:assert/strict';
import {createPhysicalJournal} from '../js/core/h1/physical-journal.js';
import {createOwnerCoordinator} from '../js/core/h1/owner.js';
import {physicalVaultName} from '../js/core/h1/profile.js';
import {fixture,RegistryDb} from './h1/journal-acknowledgement-fixture.js';
import {Locks} from './h1/vault-transaction-fixture.js';
const stores=['receipt','staged-candidate','vault-record'];
// Read-only deterministic fault harness. Does NOT emulate native IDB durability.
class PhysicalDb{
 constructor(domain){this.name=physicalVaultName(domain.vaultId);this.version=1;this.objectStoreNames=stores;this.reads=0;}
 transaction(names,mode){
  assert.deepEqual(names,stores);assert.equal(mode,'readonly');this.reads++;
  const db=this,copy=structuredClone(this.data);let ended=false,pending=0,timer;
  const tx={error:null,abort(){if(ended)throw Error('finished');ended=true;clearImmediate(timer);queueMicrotask(()=>tx.onabort?.());}};
  function schedule(){clearImmediate(timer);timer=setImmediate(()=>{if(ended||pending)return;ended=true;db.afterRead?.();tx.oncomplete?.();});}
  function req(run){
   const r={};pending++;clearImmediate(timer);
   queueMicrotask(()=>{
    if(ended){r.error=Error('aborted');r.onerror?.();pending--;return;}
    try{if(db.failRead)throw Error('injected read failure');r.result=structuredClone(run());r.onsuccess?.();}
    catch(e){r.error=e;tx.error=e;r.onerror?.();tx.abort();}
    finally{pending--;if(!ended)schedule();}
   });return r;
  }
  tx.objectStore=name=>({keyPath:null,autoIncrement:false,
   getAllKeys:()=>req(()=>[...copy[name].keys()].sort()),
   getAll:()=>req(()=>[...copy[name].keys()].sort().map(k=>copy[name].get(k)))});
  schedule();return tx;
 }
}
function populate(db,row,plan){
 const [ref,vault,revision,migration,snapshot,stage,stagedSnapshot,receipt]=row;
 db.data=Object.fromEntries(stores.map(n=>[n,new Map()]));
 db.data['vault-record'].set('current',{version:1,revision,state:'active',snapshot,migrationId:migration,sourceKind:'fresh'});
 if(stage!==null){
  const a=JSON.parse(stage);
  db.data['staged-candidate'].set(plan[1],{version:1,intentId:a[3],domainRef:a[4],operationId:a[5],stageRevision:a[6],expectedRevision:a[7],plannedCommitRevision:a[8],migrationId:a[9],snapshotDigest:a[10],snapshot:stagedSnapshot});
 }
 if(receipt!==null)db.data.receipt.set(plan[1],receipt);
}
async function setup(n=2){
 const f=await fixture(n),db=new RegistryDb(f.initial),vaultDbs=f.profile.domains.map(d=>new PhysicalDb(d));
 const coordinator=createOwnerCoordinator(new Locks());let handle=await coordinator.acquire(f.profile),epoch=coordinator.inspect(handle).epoch;
 const plans=JSON.parse(f.preparedJournal)[10];
 function facts(values){JSON.parse(f.observe(values)).forEach((row,i)=>populate(vaultDbs[i],row,plans[i]));}
 facts(Array(n).fill(0));
 const args=()=>({...f,db,vaultDbs,coordinator,handle,epoch});
 return {...f,db,vaultDbs,plans,coordinator,args,facts,get handle(){return handle;},create:()=>createPhysicalJournal(args()),
  async reopen(){await coordinator.close(handle);handle=await coordinator.acquire(f.profile);epoch=coordinator.inspect(handle).epoch;},
  close:()=>coordinator.close(handle)};
}
const state=raw=>{const a=JSON.parse(raw);return [a[9],a[10].map(d=>d[13])];};
test('physical two-domain reads drive ordered journal CAS; index retained at complete',async()=>{
 const x=await setup();try{
  const c=x.create(),index=structuredClone(x.db.data['unresolved-index']);let raw=x.preparedJournal;
  assert.equal((await c.inspect(raw)).status,'requires-verified-storage-step');
  const steps=[
   [[1,0],'prepared',[1,0]],[[1,1],'prepared',[1,1]],[[1,1],'committing',[1,1]],
   [[2,1],'committing',[2,1]],[[2,1],'committing',[3,1]],
   [[2,2],'committing',[3,2]],[[2,2],'committing',[3,3]],[[2,2],'complete',[3,3]]
  ];
  for(const [facts,phase,k] of steps){
   x.facts(facts);const result=await c.acknowledge(raw);
   assert.equal(result.status,'journal-acknowledged');raw=result.journal;
   assert.deepEqual(state(raw),[phase,k]);assert.equal(x.db.data.journal.get(x.intentId),raw);
   assert.deepEqual(x.db.data['unresolved-index'],index);
  }
  assert.equal((await c.inspect(raw)).status,'requires-finalization');
  assert.equal(x.db.writes,8);assert(x.vaultDbs.every(v=>v.reads>=10));
 }finally{await x.close();}
});
test('wrong physical handle, duplicate, missing, foreign and reordered handles denied',async()=>{
 const x=await setup();try{
  for(const list of [[],[x.vaultDbs[0]],[x.vaultDbs[0],x.vaultDbs[0]],[...x.vaultDbs].reverse()]){
   assert.throws(()=>createPhysicalJournal({...x.args(),vaultDbs:list}));
  }
  const cap=x.create();x.vaultDbs[1].name='foreign';
  await assert.rejects(cap.acknowledge(x.preparedJournal));assert.equal(x.db.writes,0);
 }finally{await x.close();}
});
test('missing, corrupt or foreign physical records refuse journal change',async()=>{
 const x=await setup();try{
  const changes=[
   v=>v.data['vault-record'].delete('current'),
   v=>v.data['vault-record'].set('foreign',{}),
   v=>v.data['vault-record'].get('current').unknown=undefined,
   v=>v.data['vault-record'].get('current').snapshot.sync=undefined,
   v=>v.data['vault-record'].get('current').snapshot.envelope+='x',
   v=>v.data['staged-candidate'].get(x.plans[0][1]).operationId=x.plans[1][1],
   v=>v.data['staged-candidate'].get(x.plans[0][1]).snapshot.envelope+='x',
   v=>v.data['staged-candidate'].set('foreign',{}),
   v=>v.data.receipt.set(x.plans[0][1],null),
   v=>v.data.receipt.set('foreign','unknown')
  ];
  for(const mutate of changes){
   x.facts([1,0]);mutate(x.vaultDbs[0]);
   await assert.rejects(x.create().acknowledge(x.preparedJournal));
   assert.equal(x.db.data.journal.get(x.intentId),x.preparedJournal);assert.equal(x.db.writes,0);
  }
  x.facts([0,1]);await assert.rejects(x.create().acknowledge(x.preparedJournal));
  assert.equal(x.db.writes,0);
 }finally{await x.close();}
});
test('physical read failure and revoke deny CAS; no stale observation after reopen',async()=>{
 const x=await setup(1);try{
  x.facts([1]);x.vaultDbs[0].failRead=true;
  await assert.rejects(x.create().acknowledge(x.preparedJournal));
  x.vaultDbs[0].failRead=false;x.vaultDbs[0].afterRead=()=>x.coordinator.revoke(x.handle);
  await assert.rejects(x.create().acknowledge(x.preparedJournal));assert.equal(x.db.writes,0);
  x.vaultDbs[0].afterRead=null;await x.reopen();
  const out=await x.create().acknowledge(x.preparedJournal);
  assert.deepEqual(state(out.journal),['prepared',[1]]);assert.equal(x.db.writes,1);
 }finally{await x.close();}
});
test('physical committed receipt must match exact intent and planned active revision',async()=>{
 const x=await setup(1);try{
  x.facts([1]);const c=x.create();let raw=(await c.acknowledge(x.preparedJournal)).journal;
  raw=(await c.acknowledge(raw)).journal;
  x.facts([2]);const v=x.vaultDbs[0],op=x.plans[0][1];
  v.data.receipt.set(op,v.data.receipt.get(op).replace(x.intentId,x.plans[0][1]));
  await assert.rejects(x.create().acknowledge(raw));
  x.facts([2]);v.data['vault-record'].get('current').revision=x.plans[0][4];
  await assert.rejects(x.create().acknowledge(raw));
  x.facts([2]);const out=await x.create().acknowledge(raw);
  assert.deepEqual(state(out.journal),['committing',[2]]);
  assert.equal(x.db.data['unresolved-index'].size,1);assert.equal(x.db.writes,3);
 }finally{await x.close();}
});
