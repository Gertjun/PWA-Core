// Subsequent local group-write admission only, preprovisioned isolated DBs.
// Every required physical vault must have a verified retired history head.
// No physical writes, real authentication, independent rollback protection,
// registry upgrade, journal progression or APP/runtime entry.
import {requireVerifiedProfile,registryName} from './profile.js';
import {createAdmissionValidator} from './admission-index.js';
import {createPhysicalObservationReader} from './physical-journal.js';
import {createGroupWriteInspector} from './journal-recovery.js';
import {snapshotDigest} from './snapshot-codec.js';
import {verifyRetiredInventory} from './retired-history.js';
const stores=['abandon-progress','completion-progress','completion-witness','journal','scope-anchor','source-intent','unresolved-index','vault-anchor'];
const key=x=>JSON.stringify(x),eq=(a,b)=>key(a)===key(b);
const fail=()=>{throw new Error('H1-vervolgopname geblokkeerd; expliciete controle vereist.');};
const req=q=>new Promise((resolve,reject)=>{q.onsuccess=()=>resolve(q.result);q.onerror=()=>reject(q.error);});
const claims=new Set(),attempts=new WeakMap();
function ordered(rows){return [...rows].sort(([a],[b])=>key(a)<key(b)?-1:key(a)>key(b)?1:0);}
async function scan(s){
 return Object.fromEntries(await Promise.all(stores.map(async n=>{
  const [keys,values]=await Promise.all([req(s[n].getAllKeys()),req(s[n].getAll())]);
  if(keys.length!==values.length||values.some(v=>typeof v!=='string')||
    keys.some(k=>n==='scope-anchor'?(!Array.isArray(k)||k.length!==3||k.some(v=>typeof v!=='string')):typeof k!=='string')||
    new Set(keys.map(key)).size!==keys.length)fail();
  return [n,ordered(keys.map((k,i)=>[k,values[i]]))];
 })));
}
export function createSubsequentAdmission({db,vaultDbs,profiles,profile,coordinator,handle,epoch,preparedJournal,baselineRaw,
 expectedScopeAnchor,expectedVaultAnchors,firstScope,authorizeFixture}){
 const p=requireVerifiedProfile(profile),owner=coordinator.inspect(handle);
 coordinator.assertCurrent(handle,epoch);
 if(owner.profile!==p||![1,2].includes(p.required.length)||!Array.isArray(profiles)||!profiles.includes(p)||
  typeof firstScope!=='boolean'||(expectedScopeAnchor===null)!==firstScope||
  (!firstScope&&typeof expectedScopeAnchor!=='string')||!Array.isArray(expectedVaultAnchors)||
  expectedVaultAnchors.length!==p.required.length||Array.from(expectedVaultAnchors).some(a=>typeof a!=='string')||
  typeof authorizeFixture!=='function')fail();
 const catalog=Object.freeze([...profiles]),vaultAnchors=Object.freeze([...expectedVaultAnchors]);
 const scope=Object.freeze([p.scopeId,p.profileId,p.roleId]),vaultIds=Object.freeze(p.required.map(ref=>p.domains.find(d=>d.domainRef===ref).vaultId));
 const validator=createAdmissionValidator(catalog);
 const initial={'abandon-progress':[],journal:[],'source-intent':[],'unresolved-index':[]};
 const admission=validator.check(initial,'journal',preparedJournal,p),intentId=admission.intentId;
 const j=JSON.parse(preparedJournal),baseline=JSON.parse(baselineRaw),inspector=createGroupWriteInspector(p,preparedJournal,baselineRaw);
 const readPhysical=createPhysicalObservationReader({vaultDbs,profile:p,coordinator,handle,epoch,preparedJournal});
 function checkDb(){if(!db||db.name!==registryName||db.version!==1||!eq(Array.from(db.objectStoreNames),stores))fail();}
 checkDb();
 async function transaction(mode,body){
  coordinator.assertCurrent(handle,epoch);checkDb();
  const tx=db.transaction(stores,mode,mode==='readwrite'?{durability:'strict'}:undefined);
  const done=new Promise((resolve,reject)=>{tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error||new Error('H1-vervolgopname afgebroken.'));});
  done.catch(()=>{});
  const abort=()=>{try{tx.abort();}catch{}};
  owner.signal.addEventListener('abort',abort,{once:true});
  try{
   coordinator.assertCurrent(handle,epoch);
   const handles=Object.fromEntries(stores.map(n=>[n,tx.objectStore(n)]));
   if(Object.values(handles).some(s=>s.keyPath!==null||s.autoIncrement))fail();
   const result=await body(handles);await done;coordinator.assertCurrent(handle,epoch);checkDb();return result;
  }catch(e){abort();await done.catch(()=>{});throw e;}
  finally{owner.signal.removeEventListener('abort',abort);}
 }
 const read=()=>transaction('readonly',scan);
 async function verify(before,observedRaw){
  await verifyRetiredInventory(before,catalog);
  // Reserve space for the next immutable witness within the existing
  // conservative component-only history bound. No history is deleted.
  if(before['completion-witness'].length>=256)fail();
  const actualScope=before['scope-anchor'].find(([k])=>eq(k,scope))?.[1]??null;
  if(actualScope!==expectedScopeAnchor)fail();
  const history=new Map(before['completion-witness'].map(([k,raw])=>[k,JSON.parse(raw)]));
  const historicalIds=new Set();
  for(const w of history.values()){
   for(const k of [w[6],w[8],w[11],...w[12].flatMap(d=>[d[2],d[3],d[4],d[12]])])historicalIds.add(k);
  }
  for(const [,raw] of before['completion-progress'])historicalIds.add(JSON.parse(raw)[4]);
  const fresh=[j[3],j[4],...j[10].flatMap(d=>[d[1],d[6],d[7]])];
  if(new Set(fresh).size!==fresh.length||fresh.some(k=>historicalIds.has(k)||
    j[10].some(d=>k===d[4]||k===d[5])))fail();
  const actual=JSON.parse(observedRaw);
  for(const [i,d] of j[10].entries()){
   const vault=vaultIds[i],anchor=before['vault-anchor'].find(([k])=>k===vault)?.[1];
   if(anchor!==vaultAnchors[i])fail();
   const a=JSON.parse(anchor),prior=history.get(a[5])?.[12].find(row=>row[1]===vault);
   // Exact latest physical anchor, NOT the potentially older scope head.
   // Require the real active snapshot digest to match both baseline and
   // latest witness, and no stage/receipt from any unfinished operation.
   if(!prior||prior[4]!==d[4]||prior[6]!==baseline[i][4]||
    actual[i][2]!==d[4]||actual[i][5]!==null||actual[i][6]!==null||actual[i][7]!==null||
    await snapshotDigest(actual[i][4])!==prior[6])fail();
  }
  const state=await inspector.inspect(preparedJournal,observedRaw,globalThis.crypto.randomUUID());
  if(state.status!=='requires-verified-storage-step'||state.expectedJournal!==preparedJournal)fail();
  coordinator.assertCurrent(handle,epoch);
 }
 let consumed=false;
 return Object.freeze({async run(){
  if(consumed||claims.has(intentId))fail();consumed=true;claims.add(intentId);
  try{
   let used=attempts.get(db);if(!used){used=new Set();attempts.set(db,used);}
   if(used.has(intentId))fail();used.add(intentId);
   const before=await read(),observed=await readPhysical();
   await verify(before,observed);
   const challenge=Object.freeze({action:'subsequent-group-admission',intentId,scope,vaultIds,epoch,
    preparedJournal,baselineRaw,expectedScopeAnchor,expectedVaultAnchors:vaultAnchors,registry:key(before),observations:observed});
   if(await authorizeFixture(challenge)!==challenge)fail();
   coordinator.assertCurrent(handle,epoch);
   if(await readPhysical()!==observed)fail();
   const after={...before,journal:[[intentId,preparedJournal]],'unresolved-index':ordered(admission.rows)};
   await transaction('readwrite',async s=>{
    if(!eq(await scan(s),before))fail();
    coordinator.assertCurrent(handle,epoch);
    await Promise.all([req(s.journal.add(preparedJournal,intentId)),
     ...admission.rows.map(([id,raw])=>req(s['unresolved-index'].add(raw,id)))]);
   });
   if(!eq(await read(),after)||await readPhysical()!==observed)fail();
   coordinator.assertCurrent(handle,epoch);
   return Object.freeze({status:'subsequent-prepared',intentId,journal:preparedJournal});
  }finally{claims.delete(intentId);}
 }});
}
