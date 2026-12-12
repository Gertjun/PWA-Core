import {registryName} from '../../js/core/h1/profile.js';
import {createOwnerCoordinator} from '../../js/core/h1/owner.js';
import {createAdmissionRegistry} from '../../js/core/h1/admission-index.js';
import {profiles,group,source} from '../h1/admission-fixtures.js';
const result=document.getElementById('result'), checks=[];
const stores=['abandon-progress','journal','source-intent','unresolved-index'];
const assert=(condition,label)=>{if(!condition)throw Error(label);checks.push(label);};
const request=r=>new Promise((resolve,reject)=>{r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});
function open(fresh){return new Promise((resolve,reject)=>{
 const r=indexedDB.open(registryName,1);let created=false;
 r.onupgradeneeded=()=>{created=true;if(!fresh){r.transaction.abort();return;}for(const name of stores)r.result.createObjectStore(name);};
 r.onerror=()=>reject(r.error);r.onblocked=()=>reject(Error('blocked'));
 r.onsuccess=()=>{if(fresh!==created){r.result.close();reject(Error('fresh isolated browser profile required'));return;}resolve(r.result);};
});}
async function counts(db){const t=db.transaction(stores,'readonly');return Promise.all(stores.map(n=>request(t.objectStore(n).count())));}
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
async function denied(promise,label){let failed=false;try{await promise;}catch{failed=true;}assert(failed,label);}
async function run(){
 const p=profiles(),owner=createOwnerCoordinator(navigator.locks);
 let db=await open(true),registry=createAdmissionRegistry({db,profiles:p,coordinator:owner});
 async function attempt(profile,store,raw){const h=await owner.acquire(profile);try{return await registry.admit(h,owner.inspect(h).epoch,store,raw);}finally{await owner.close(h);}}
 await attempt(p[0],'journal',group(p[0]));assert(same(await counts(db),[0,1,0,2]),'atomic multi-domain admission');
 db.close();db=await open(false);registry=createAdmissionRegistry({db,profiles:p,coordinator:owner});
 assert(same(await counts(db),[0,1,0,2]),'reopen preserves physical index');
 await denied(attempt(p[1],'journal',group(p[1],300)),'overlap after owner release');
 await denied(attempt(p[1],'source-intent',source(p[1])),'source shares physical index');
 await denied(attempt(p[2],'journal',group(p[2],400)),'same scope different physical vault denied');
 assert(same(await counts(db),[0,1,0,2]),'denial leaves exact record counts');
 await attempt(p[3],'source-intent',source(p[3]));assert(same(await counts(db),[0,1,1,3]),'independent source admitted');
 const h=await owner.acquire(p[4]),epoch=owner.inspect(h).epoch;
 const pending=registry.admit(h,epoch,'journal',group(p[4],600));owner.revoke(h);
 await denied(pending,'revocation aborts pending transaction');await owner.close(h);
 assert(same(await counts(db),[0,1,1,3]),'aborted transaction has no partial rows');
 // Deliberate corruption of this fresh synthetic fixture ONLY; never runtime repair.
 const t=db.transaction('unresolved-index','readwrite');const done=new Promise((resolve,reject)=>{t.oncomplete=resolve;t.onabort=()=>reject(t.error);});
 t.objectStore('unresolved-index').delete(p[0].domains[0].vaultId);await done;
 await denied(attempt(p[4],'journal',group(p[4],600)),'missing index fails closed even on independent vault');
 assert(same(await counts(db),[0,1,1,2]),'missing index is not repaired or ignored');db.close();
}
try{await run();result.textContent=JSON.stringify({status:'PASS',checks});}catch(e){result.textContent=JSON.stringify({status:'FAIL',checks,error:String(e)});}
