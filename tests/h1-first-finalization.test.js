import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createFirstFinalization} from '../js/core/h1/first-finalization.js';
import {createFreshGroupWrite} from '../js/core/h1/fresh-group-write.js';
import {createFreshTwoVaultWrite} from '../js/core/h1/fresh-two-vault-write.js';
import {createOwnerCoordinator} from '../js/core/h1/owner.js';
import {registryName,physicalVaultName} from '../js/core/h1/profile.js';
import {fixture} from './h1/journal-acknowledgement-fixture.js';
import {Locks} from './h1/vault-transaction-fixture.js';
import {Db} from './h1/fresh-group-write-fixture.js';
const baseStores=['abandon-progress','journal','source-intent','unresolved-index'];
const full=['abandon-progress','completion-progress','completion-witness','journal','scope-anchor','source-intent','unresolved-index','vault-anchor'];
const meta=['completion-progress','completion-witness','scope-anchor','vault-anchor'];
const vaultStores=['receipt','staged-candidate','vault-record'];
async function setup(n=2){
 const f=await fixture(n),old=JSON.parse(f.observe(Array(n).fill(0))),next=JSON.parse(f.observe(Array(n).fill(1)));
 const domains=f.profile.required.map(ref=>f.profile.domains.find(d=>d.domainRef===ref));
 const baselines=old.map(row=>({version:1,revision:row[2],state:'active',snapshot:row[4],migrationId:row[3],sourceKind:'fresh'}));
 const candidates=next.map(row=>row[6]);
 const vaultDbs=domains.map((d,i)=>new Db(physicalVaultName(d.vaultId),vaultStores,{'vault-record':[['current',baselines[i]]]}));
 const prior=new Db(registryName,baseStores),coordinator=createOwnerCoordinator(new Locks());
 let handle=await coordinator.acquire(f.profile);
 const make=()=>({...f,coordinator,handle,epoch:coordinator.inspect(handle).epoch,authorizeFixture:async a=>a});
 const initial=make();
 const result=n===1?await createFreshGroupWrite({...initial,db:prior,vaultDb:vaultDbs[0],baseline:baselines[0],candidate:candidates[0]}).run():
  await createFreshTwoVaultWrite({...initial,db:prior,vaultDbs,baselines,candidates}).run();
 // Fixture-only copy of synthetic terminal rows into the explicitly
 // preprovisioned eight-store model; NOT an IDB schema upgrade or migration.
 const db=new Db(registryName,full,Object.fromEntries(baseStores.map(s=>[s,[...prior.data[s]]])));
 const approvals=[];
 const args=(mode='fresh')=>({...make(),db,vaultDbs,terminalJournal:result.journal,mode,
  firstScope:true,firstVaults:Array(n).fill(true),authorizeFixture:async a=>{approvals.push(a);return a;}});
 return {...f,db,vaultDbs,domains,args,approvals,coordinator,terminalJournal:result.journal,get handle(){return handle;},
  async reopen(){await coordinator.close(handle);handle=await coordinator.acquire(f.profile);},
  close:()=>coordinator.close(handle)};
}
const absent=x=>meta.every(n=>x.db.data[n].size===0);
const retained=x=>x.db.data['unresolved-index'].size===x.vaultDbs.length&&
 x.db.data.journal.get(x.intentId)===x.terminalJournal&&x.vaultDbs.every(v=>v.data.receipt.size===1&&v.data['staged-candidate'].size===1&&v.writes===2);
test('first one/two-vault finalization atomically adds witness, progress and all anchors, retains evidence',async()=>{
 for(const n of [1,2]){
  const x=await setup(n);try{
   const c=createFirstFinalization(x.args()),out=await c.run();
   assert.equal(out.status,'finalized-retained');assert.equal(x.db.writes,1);
   const w=x.db.data['completion-witness'].get(x.intentId),digest=createHash('sha256').update(w).digest('hex');
   assert.equal(out.witnessDigest,digest);assert.equal(x.db.data['completion-progress'].size,1);
   assert.equal(x.db.data['scope-anchor'].size,1);assert.equal(x.db.data['vault-anchor'].size,n);assert(retained(x));
   assert.deepEqual([...x.db.data['scope-anchor'].keys()][0],[x.profile.scopeId,x.profile.profileId,x.profile.roleId]);
   await assert.rejects(c.run());
   await assert.rejects(createFirstFinalization(x.args()).run());
   await x.reopen();
   assert.deepEqual(await createFirstFinalization(x.args('readback')).run(),out);assert.equal(x.db.writes,1);
  }finally{await x.close();}
 }
});
test('fault at any completion store aborts whole atomic transaction and keeps both vaults and indexes',async()=>{
 for(const store of meta){
  const x=await setup();try{
   x.db.rejectWrite=n=>n===store;
   await assert.rejects(createFirstFinalization(x.args()).run());
   assert(absent(x));assert(retained(x));assert.equal(x.db.writes,0);
   x.db.rejectWrite=null;
   await assert.rejects(createFirstFinalization(x.args('readback')).run());
   await assert.rejects(createFirstFinalization(x.args()).run());
   assert(absent(x));assert.equal(x.db.writes,0);
  }finally{await x.close();}
 }
});
test('lost owner after commit only permits exact stored completion readback, not a second write',async()=>{
 const x=await setup();try{
  x.db.afterWrite=()=>x.coordinator.revoke(x.handle);
  await assert.rejects(createFirstFinalization(x.args()).run());assert.equal(x.db.writes,1);assert(retained(x));
  const before=structuredClone(x.db.data);await x.reopen();
  const out=await createFirstFinalization(x.args('readback')).run();assert.equal(out.status,'finalized-retained');
  assert.deepEqual(x.db.data,before);assert.equal(x.db.writes,1);
 }finally{await x.close();}
});
test('first finalization fails closed on unknown genesis, missing index or invalid physical artifact',async()=>{
 for(const fault of ['genesis','index','receipt','history']){
  const x=await setup();try{
   const args=x.args();
   if(fault==='genesis')args.firstVaults=[true,false];
   if(fault==='index')x.db.data['unresolved-index'].delete(x.domains[1].vaultId);
   if(fault==='receipt')x.vaultDbs[1].data.receipt.clear();
   if(fault==='history')x.db.data['completion-witness'].set('foreign','unknown');
   await assert.rejects(async()=>createFirstFinalization(args).run());assert.equal(x.db.writes,0);
  }finally{await x.close();}
 }
});
test('separate fresh approval and exact registry CAS reject denial or changes before commit',async()=>{
 for(const fault of ['denied','index','receipt']){
  const x=await setup();try{
   const c=createFirstFinalization({...x.args(),authorizeFixture:async a=>{
    if(fault==='denied')return {...a};
    if(fault==='index')x.db.data['unresolved-index'].delete(x.domains[1].vaultId);
    if(fault==='receipt')x.vaultDbs[1].data.receipt.clear();
    return a;
   }});
   await assert.rejects(c.run());assert(absent(x));assert.equal(x.db.writes,0);
  }finally{await x.close();}
 }
});
test('readback rejects mixed completion metadata, corrupted witness, altered anchor or missing artifact',async()=>{
 for(const fault of ['progress','witness','anchor','receipt']){
  const x=await setup();try{
   await createFirstFinalization(x.args()).run();await x.reopen();
   if(fault==='progress')x.db.data['completion-progress'].clear();
   if(fault==='witness')x.db.data['completion-witness'].set(x.intentId,'corrupt');
   if(fault==='anchor')x.db.data['vault-anchor'].set(x.domains[1].vaultId,'foreign');
   if(fault==='receipt')x.vaultDbs[1].data.receipt.clear();
   await assert.rejects(createFirstFinalization(x.args('readback')).run());assert.equal(x.db.writes,1);
  }finally{await x.close();}
 }
});
test('wrong registry shape and foreign/reversed physical handles never open write path',async()=>{
 const x=await setup();try{
  const args=x.args();
  await assert.rejects(async()=>createFirstFinalization({...args,db:new Db(registryName,baseStores)}).run());
  await assert.rejects(async()=>createFirstFinalization({...args,vaultDbs:[...x.vaultDbs].reverse()}).run());
  assert.equal(x.db.writes,0);assert(absent(x));assert(retained(x));
 }finally{await x.close();}
});
