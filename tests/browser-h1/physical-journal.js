import {fixture,stores as vaultStores} from '../h1/vault-transaction-fixture.js';
import {createOwnerCoordinator} from '../../js/core/h1/owner.js';
import {createAdmissionRegistry} from '../../js/core/h1/admission-index.js';
import {createVaultTransaction} from '../../js/core/h1/vault-transaction.js';
import {createPhysicalJournal} from '../../js/core/h1/physical-journal.js';
import {snapshotDigest} from '../../js/core/h1/snapshot-codec.js';
import {registryName} from '../../js/core/h1/profile.js';
const result=document.getElementById('result'),checks=[];
const registryStores=['abandon-progress','journal','source-intent','unresolved-index'];
const assert=(ok,label)=>{if(!ok)throw Error(label);checks.push(label);};
function open(name,stores,fresh){return new Promise((resolve,reject)=>{
 const r=indexedDB.open(name,1);let created=false;
 r.onupgradeneeded=()=>{created=true;if(!fresh){r.transaction.abort();return;}for(const n of stores)r.result.createObjectStore(n);};
 r.onerror=()=>reject(r.error);r.onblocked=()=>reject(Error('blocked'));
 r.onsuccess=()=>{if(created!==fresh){r.result.close();reject(Error('fresh isolated profile required'));return;}resolve(r.result);};
});}
function count(db,store){return new Promise((resolve,reject)=>{
 const t=db.transaction(store,'readonly'),r=t.objectStore(store).count();let value;
 r.onsuccess=()=>{value=r.result;};t.oncomplete=()=>resolve(value);t.onabort=()=>reject(t.error);
});}
async function run(){
 const f=await fixture(),p=f.profile,profiles=[p],coordinator=createOwnerCoordinator(navigator.locks);
 let handle=await coordinator.acquire(p),epoch=coordinator.inspect(handle).epoch,db,vault;
 const baselineRaw=JSON.stringify([[p.required[0],p.domains[0].vaultId,f.baseline.revision,f.baseline.migrationId,await snapshotDigest(f.baseline.snapshot)]]);
 try{
  db=await open(registryName,registryStores,true);vault=await open(f.name,vaultStores,true);
  await new Promise((resolve,reject)=>{const t=vault.transaction('vault-record','readwrite');t.oncomplete=resolve;t.onabort=()=>reject(t.error);t.objectStore('vault-record').add(f.baseline,'current');});
  await createAdmissionRegistry({db,profiles,coordinator}).admit(handle,epoch,'journal',f.preparedJournal);
  const journal=()=>createPhysicalJournal({db,vaultDbs:[vault],profiles,profile:p,coordinator,handle,epoch,preparedJournal:f.preparedJournal,baselineRaw});
  const transaction=()=>createVaultTransaction({...f,db:vault,coordinator,handle,epoch});
  let raw=f.preparedJournal;
  assert((await journal().inspect(raw)).status==='requires-verified-storage-step','prior physical record read');
  await (await transaction()).stage(raw);
  // Simulate process boundary by closing both handles and the logical owner.
  db.close();vault.close();await coordinator.close(handle);
  handle=await coordinator.acquire(p);epoch=coordinator.inspect(handle).epoch;
  db=await open(registryName,registryStores,false);vault=await open(f.name,vaultStores,false);
  let ack=await journal().acknowledge(raw);assert(ack.status==='journal-acknowledged','staged physical lag acknowledged after reopen');raw=ack.journal;
  ack=await journal().acknowledge(raw);assert(JSON.parse(ack.journal)[9]==='committing','committing phase persisted');raw=ack.journal;
  await (await transaction()).commit(raw,crypto.randomUUID());
  db.close();vault.close();await coordinator.close(handle);
  handle=await coordinator.acquire(p);epoch=coordinator.inspect(handle).epoch;
  db=await open(registryName,registryStores,false);vault=await open(f.name,vaultStores,false);
  const j=journal();
  for(let i=0;i<3;i++){ack=await j.acknowledge(raw);assert(ack.status==='journal-acknowledged','physical commit acknowledgement '+i);raw=ack.journal;}
  assert(JSON.parse(raw)[9]==='complete','exact complete journal');
  assert((await j.inspect(raw)).status==='requires-finalization','no premature success');
  assert(await count(db,'unresolved-index')===1,'physical index retained');
  assert(await count(vault,'receipt')===1,'receipt retained');
 }finally{db?.close();vault?.close();await coordinator.close(handle);}
}
try{await run();result.textContent=JSON.stringify({status:'PASS',checks});}catch(e){result.textContent=JSON.stringify({status:'FAIL',checks,error:String(e)});}
