// G4.1 synthetic native fixture helpers. Not a runtime schema or migration.
// Every DB must be new in a disposable browser context. Never use live data.
import {U,profile,verifiedProfiles} from '../h1/fixtures.js';
import {registryName,physicalVaultName} from '../../js/core/h1/profile.js';
import {createOwnerCoordinator} from '../../js/core/h1/owner.js';
import {snapshotDigest} from '../../js/core/h1/snapshot-codec.js';

export const registryStores=['abandon-progress','completion-progress','completion-witness','journal','scope-anchor','source-intent','unresolved-index','vault-anchor'];
export const archiveStores=['abandon-archive','abandon-progress','abandon-witness',...registryStores.slice(1)];
export const vaultStores=['receipt','source-cursor','source-receipt','staged-candidate','vault-record'];
export const raw=JSON.stringify;
export const same=(a,b)=>raw(a)===raw(b);
export const tuple=(tag,...tail)=>raw(['pwa-core',tag,1,...tail]);
export {U};
export function check(ok,label){if(!ok)throw Error(label);}
export async function denied(fn,label){
 let refused=false;try{await fn();}catch{refused=true;}check(refused,label);
}
export const hash=async value=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value))),b=>b.toString(16).padStart(2,'0')).join('');
export const request=q=>new Promise((resolve,reject)=>{q.onsuccess=()=>resolve(q.result);q.onerror=()=>reject(q.error);});
const done=tx=>new Promise((resolve,reject)=>{tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error||Error('native transaction aborted'));});
export const order=rows=>[...rows].sort(([a],[b])=>raw(a)<raw(b)?-1:raw(a)>raw(b)?1:0);
export const row=(inventory,store,key)=>inventory[store].find(([k])=>same(k,key))?.[1];
export const empty=stores=>Object.fromEntries(stores.map(n=>[n,[]]));
export function makeProfile(){
 const p=profile();return verifiedProfiles({...p,required:[p.required[0]]})[0];
}
export function genesis(){
 return {version:1,revision:U(409),state:'active',snapshot:{envelope:'synthetic-before',sync:null,device:null,deviceId:null},
  migrationId:U(410),sourceKind:'fresh'};
}
export async function makePlan(p,baseline,priorCursorRaw,offset,changed){
 const d=p.domains.find(x=>x.domainRef===p.required[0]);
 const candidate=changed?{...baseline.snapshot,envelope:'synthetic-source-'+offset}:structuredClone(baseline.snapshot);
 const blob=(await hash('native-source-'+offset)).slice(0,40);
 const preparedIntent=tuple('h1-source-intent',U(offset),U(offset+1),U(offset+2),p.scopeId,p.profileId,p.roleId,
  d.domainRef,d.vaultId,U(403),U(404),U(405),U(406),blob,U(407),priorCursorRaw===null?null:await hash(priorCursorRaw),
  U(offset+3),baseline.revision,baseline.migrationId,await snapshotDigest(baseline.snapshot),
  changed?U(offset+4):null,changed?U(offset+5):baseline.revision,await snapshotDigest(candidate),changed?'changed':'no-change','prepared');
 return {preparedIntent,expectedBinding:JSON.parse(preparedIntent).slice(6,17),baseline,candidate,priorCursorRaw,
  positiveInitialCursorAbsence:priorCursorRaw===null,firstScope:true,firstVault:true,completionRegistry:true};
}
export function openNative(name,stores,fresh,rows=empty(stores)){
 return new Promise((resolve,reject)=>{
  const q=indexedDB.open(name,1);let created=false;
  q.onupgradeneeded=()=>{
   created=true;
   if(!fresh){q.transaction.abort();return;}
   for(const n of stores){const s=q.result.createObjectStore(n);for(const [k,v] of rows[n])s.add(v,k);}
  };
  q.onerror=()=>reject(q.error);q.onblocked=()=>reject(Error('native fixture DB blocked'));
  q.onsuccess=()=>{
   const db=q.result;
   if(created!==fresh||!(db instanceof IDBDatabase)||!same(Array.from(db.objectStoreNames),stores)){
    db.close();reject(Error('fresh isolated native DB required'));return;
   }
   db.onversionchange=()=>db.close();resolve(db);
  };
 });
}
export async function inventory(db){
 check(db instanceof IDBDatabase,'native inventory requires actual IDBDatabase');
 const stores=Array.from(db.objectStoreNames),tx=db.transaction(stores,'readonly'),completion=done(tx);
 completion.catch(()=>{});
 try{
  const rows=await Promise.all(stores.map(async n=>{
   const s=tx.objectStore(n),[keys,values]=await Promise.all([request(s.getAllKeys()),request(s.getAll())]);
   check(keys.length===values.length,'native inventory keys/values mismatch');
   return [n,order(keys.map((k,i)=>[k,values[i]]))];
  }));
  await completion;return Object.fromEntries(rows);
 }catch(e){try{tx.abort();}catch{}await completion.catch(()=>{});throw e;}
}
// Only fixture seeding/corruption, never used to repair an application DB.
export async function fixtureEdit(db,store,method,key,value){
 const tx=db.transaction(store,'readwrite',{durability:'strict'}),completion=done(tx);completion.catch(()=>{});
 try{
  const s=tx.objectStore(store);
  await request(method==='delete'?s.delete(key):s.add(value,key));await completion;
 }catch(e){try{tx.abort();}catch{}await completion.catch(()=>{});throw e;}
}
export async function nativeSession(p,stores,registryRows,physicalRows,fresh=true){
 const name=physicalVaultName(p.domains.find(x=>x.domainRef===p.required[0]).vaultId);
 const coordinator=createOwnerCoordinator(navigator.locks);
 let handle,db,vaultDb;
 async function close(){
  db?.close();vaultDb?.close();
  if(handle)await coordinator.close(handle);
  db=vaultDb=handle=undefined;
 }
 async function start(fresh){
  try{
   handle=await coordinator.acquire(p);
   db=await openNative(registryName,stores,fresh,registryRows);
   vaultDb=await openNative(name,vaultStores,fresh,physicalRows);
  }catch(e){await close();throw e;}
 }
 await start(fresh);
 return Object.freeze({get db(){return db;},get vaultDb(){return vaultDb;},
  args(){return {db,vaultDb,profile:p,profiles:[p],coordinator,handle,epoch:coordinator.inspect(handle).epoch};},
  revoke(){coordinator.revoke(handle);},
  async reopen(){await close();await start(false);},close});
}
// Inject a fault using an actual native IDBTransaction / IDBRequest event.
// No global prototype modification, no mock transaction, no quota claim.
export function nativeFault(db,{store,method,afterCommit}={}){
 let hits=0,armed=true;
 return {get hits(){return hits;},db:{
  get name(){return db.name;},get version(){return db.version;},get objectStoreNames(){return db.objectStoreNames;},
  transaction(names,mode,options){
   const tx=db.transaction(names,mode,options);
   check(tx instanceof IDBTransaction,'fault must use actual IDB transaction');
   if(mode!=='readwrite'||!armed)return tx;
   if(afterCommit){
    armed=false;tx.addEventListener('complete',()=>{hits++;afterCommit();},{once:true});return tx;
   }
   const original=tx.objectStore.bind(tx);
   Object.defineProperty(tx,'objectStore',{value(name){
    const s=original(name);
    if(name===store&&armed){
     const write=s[method].bind(s);
     Object.defineProperty(s,method,{value(...args){
      const q=write(...args);
      q.addEventListener('success',()=>{
       if(armed){armed=false;hits++;tx.abort();}
      },{once:true});
      return q;
     }});
    }
    return s;
   }});
   return tx;
  }
 }};
}
export function report(run){
 const result=document.getElementById('result'),checks=[];
 const record=(ok,label)=>{check(ok,label);checks.push(label);};
 return run(record).then(()=>{result.textContent=raw({status:'PASS',checks});},e=>{
  // Only fixed assertion labels / synthetic Core errors, not data dumps.
  result.textContent=raw({status:'FAIL',checks,error:String(e)});
 });
}
