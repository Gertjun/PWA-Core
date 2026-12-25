import assert from 'node:assert/strict';
import {fixture as planFixture,Locks} from './vault-transaction-fixture.js';
import {createOwnerCoordinator} from '../../js/core/h1/owner.js';
import {registryName} from '../../js/core/h1/profile.js';
import {snapshotDigest} from '../../js/core/h1/snapshot-codec.js';
const registryStores=['abandon-progress','journal','source-intent','unresolved-index'];
const vaultStores=['receipt','staged-candidate','vault-record'];
// Deterministic private-copy transaction fault harness; NOT native IDB proof.
export class Db{
 constructor(name,stores,initial={}){
  this.name=name;this.version=1;this.objectStoreNames=stores;
  this.data=Object.fromEntries(stores.map(n=>[n,new Map(initial[n]||[])]));
  this.writes=0;
 }
 transaction(names,mode){
  assert.deepEqual(names,this.objectStoreNames);
  assert(['readonly','readwrite'].includes(mode));
  const db=this,copy=structuredClone(this.data);let ended=false,pending=0,timer;
  const tx={error:null,abort(){if(ended)throw Error('finished');ended=true;clearImmediate(timer);queueMicrotask(()=>tx.onabort?.());}};
  function schedule(){clearImmediate(timer);timer=setImmediate(()=>{
   if(ended||pending)return;ended=true;
   if(mode==='readwrite'){db.data=copy;db.writes++;db.afterWrite?.(db.writes);}
   tx.oncomplete?.();
  });}
  function req(run){
   const q={};pending++;clearImmediate(timer);
   queueMicrotask(()=>{
    if(ended){q.error=Error('aborted');q.onerror?.();pending--;return;}
    try{q.result=structuredClone(run());q.onsuccess?.();}
    catch(e){q.error=e;tx.error=e;q.onerror?.();tx.abort();}
    finally{pending--;if(!ended)schedule();}
   });return q;
  }
  tx.objectStore=name=>{
   const map=copy[name];assert(map);
   const actualKey=key=>Array.isArray(key)?[...map.keys()].find(k=>Array.isArray(k)&&JSON.stringify(k)===JSON.stringify(key))??key:key;
   function write(method,value,key){
    assert.equal(mode,'readwrite');
    if(db.rejectWrite?.(name,method,key))throw Error('injected write fault');
    if(method==='add'&&map.has(actualKey(key)))throw Error('duplicate');
    map.set(actualKey(key),structuredClone(value));return key;
   }
   return {keyPath:null,autoIncrement:false,
    get:key=>req(()=>map.get(actualKey(key))),
    getAllKeys:()=>req(()=>[...map.keys()].sort()),
    getAll:()=>req(()=>[...map.keys()].sort().map(k=>map.get(k))),
    add:(value,key)=>req(()=>write('add',value,key)),
    put:(value,key)=>req(()=>write('put',value,key)),
    delete:key=>req(()=>{assert.equal(mode,'readwrite');if(db.rejectWrite?.(name,'delete',key))throw Error('injected delete fault');map.delete(actualKey(key));})};
  };
  schedule();return tx;
 }
}
export async function setup(){
 const f=await planFixture();
 const db=new Db(registryName,registryStores),vaultDb=new Db(f.name,vaultStores,{'vault-record':[['current',f.baseline]]});
 const coordinator=createOwnerCoordinator(new Locks());
 let handle=await coordinator.acquire(f.profile),epoch=coordinator.inspect(handle).epoch;
 const intentId=JSON.parse(f.preparedJournal)[3],domain=f.profile.domains[0];
 const baselineRaw=JSON.stringify([[domain.domainRef,domain.vaultId,f.baseline.revision,f.baseline.migrationId,await snapshotDigest(f.baseline.snapshot)]]);
 const approvals=[];
 const args=()=>({...f,db,vaultDb,profiles:[f.profile],coordinator,handle,epoch,
  authorizeFixture:async challenge=>{approvals.push(challenge);return challenge;}});
 return {...f,db,vaultDb,coordinator,intentId,baselineRaw,approvals,args,
  get handle(){return handle;},
  async reopen(){await coordinator.close(handle);handle=await coordinator.acquire(f.profile);epoch=coordinator.inspect(handle).epoch;},
  close:()=>coordinator.close(handle)};
}
