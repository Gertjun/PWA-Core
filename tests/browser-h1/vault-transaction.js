import {fixture,stores} from '../h1/vault-transaction-fixture.js';
import {createOwnerCoordinator} from '../../js/core/h1/owner.js';
import {createVaultTransaction} from '../../js/core/h1/vault-transaction.js';
const result=document.getElementById('result'),checks=[];
const assert=(ok,label)=>{if(!ok)throw Error(label);checks.push(label);};
function open(name,fresh){return new Promise((resolve,reject)=>{
 const r=indexedDB.open(name,1);let created=false;
 r.onupgradeneeded=()=>{created=true;if(!fresh){r.transaction.abort();return;}for(const n of stores)r.result.createObjectStore(n);};
 r.onerror=()=>reject(r.error);r.onblocked=()=>reject(Error('blocked'));
 r.onsuccess=()=>{if(created!==fresh){r.result.close();reject(Error('fresh isolated profile required'));return;}resolve(r.result);};
});}
async function run(){
 const f=await fixture(),coordinator=createOwnerCoordinator(navigator.locks),handle=await coordinator.acquire(f.profile),epoch=coordinator.inspect(handle).epoch;
 let db=await open(f.name,true);
 try{
  await new Promise((resolve,reject)=>{const t=db.transaction('vault-record','readwrite');t.oncomplete=resolve;t.onabort=()=>reject(t.error);t.objectStore('vault-record').add(f.baseline,'current');});
  let v=await createVaultTransaction({...f,db,coordinator,handle,epoch});
  await v.stage(f.preparedJournal);await v.observe(1);assert(true,'stage readback');
  db.close();db=await open(f.name,false);v=await createVaultTransaction({...f,db,coordinator,handle,epoch});
  await v.observe(1);assert(true,'stage persists after reopen');
  const ack=await v.commit(f.committing,f.nextRevision);assert(ack.revision===f.commitRevision,'planned revision committed');
  db.close();db=await open(f.name,false);v=await createVaultTransaction({...f,db,coordinator,handle,epoch});
  await v.observe(2);assert(true,'active and receipt persist after reopen');
  let denied=false;try{await v.commit(f.committing,f.nextRevision);}catch{denied=true;}assert(denied,'duplicate commit refused');
 }finally{db.close();await coordinator.close(handle);}
}
try{await run();result.textContent=JSON.stringify({status:'PASS',checks});}catch(e){result.textContent=JSON.stringify({status:'FAIL',checks,error:String(e)});}
