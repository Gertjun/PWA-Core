// Subsequent source admission only. Exact same-binding source history
// and actual retained receipts; no physical mutation, authority or retry.
// Fixture-only bound, no DB upgrade or production entry.
import {requireVerifiedProfile,registryName} from './profile.js';
import {createAdmissionValidator} from './admission-index.js';
import {createSourcePriorObservationReader} from './source-vault-transaction.js';
import {snapshotDigest} from './snapshot-codec.js';
import {verifyMixedRetiredInventory} from './retired-history.js';
const baseStores=['abandon-progress','completion-progress','completion-witness','journal','scope-anchor','source-intent','unresolved-index','vault-anchor'];
const key=x=>JSON.stringify(x),eq=(a,b)=>key(a)===key(b);
const fail=()=>{throw new Error('H1-vervolgopname geblokkeerd; expliciete controle vereist.');};
const req=q=>new Promise((resolve,reject)=>{q.onsuccess=()=>resolve(q.result);q.onerror=()=>reject(q.error);});
const claims=new Set(),attempts=new WeakMap();
function ordered(rows){return [...rows].sort(([a],[b])=>key(a)<key(b)?-1:key(a)>key(b)?1:0);}
async function scan(s,stores){
 return Object.fromEntries(await Promise.all(stores.map(async n=>{
  const [keys,values]=await Promise.all([req(s[n].getAllKeys()),req(s[n].getAll())]);
  if(keys.length!==values.length||values.some(v=>typeof v!=='string')||
    keys.some(k=>n==='scope-anchor'?(!Array.isArray(k)||k.length!==3||k.some(v=>typeof v!=='string')):typeof k!=='string')||
    new Set(keys.map(key)).size!==keys.length)fail();
  return [n,ordered(keys.map((k,i)=>[k,values[i]]))];
 })));
}

const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const hex40=/^[0-9a-f]{40}$/;
function id(x){if(typeof x!=='string'||x.length!==36||!uuid.test(x))fail();}
function record(raw,tag,len){
 if(typeof raw!=='string')fail();const a=JSON.parse(raw);
 if(!Array.isArray(a)||a.length!==len||a[0]!=='pwa-core'||a[1]!==tag||a[2]!==1||key(a)!==raw)fail();
 return a;
}
async function hash(raw){
 const h=await globalThis.crypto.subtle.digest('SHA-256',new TextEncoder().encode(raw));
 return Array.from(new Uint8Array(h),b=>b.toString(16).padStart(2,'0')).join('');
}
export async function createSubsequentSourceAdmission(args){
 const inspection=args.subsequentAbandonInspection===true;
 if(args.subsequentAbandonInspection!==undefined&&typeof args.subsequentAbandonInspection!=='boolean')fail();
 const archiveInspection=args.subsequentAbandonArchiveInspection===true;
 if(args.subsequentAbandonArchiveInspection!==undefined&&typeof args.subsequentAbandonArchiveInspection!=='boolean')fail();
 if(archiveInspection&&(!inspection||args.archiveFixture!==true))fail();
 const inspectionStores=['abandon-progress','abandon-witness',...baseStores.slice(1)];
 const stores=archiveInspection?['abandon-archive',...inspectionStores]:inspection?inspectionStores:baseStores;
 const {db,vaultDb,profiles,profile,coordinator,handle,epoch,preparedIntent,priorCursorRaw,
  expectedScopeAnchor,expectedVaultAnchor,authorizeFixture}=args;
 const p=requireVerifiedProfile(profile),owner=coordinator.inspect(handle);
 coordinator.assertCurrent(handle,epoch);
 // First implementation deliberately requires an existing scope and vault,
 // and exactly one already established source binding in that vault.
 if(owner.profile!==p||p.required.length!==1||!Array.isArray(profiles)||!profiles.includes(p)||
  typeof expectedScopeAnchor!=='string'||typeof expectedVaultAnchor!=='string'||
  typeof priorCursorRaw!=='string'||args.positiveInitialCursorAbsence!==false||typeof authorizeFixture!=='function')fail();
 const catalog=Object.freeze([...profiles]),scope=Object.freeze([p.scopeId,p.profileId,p.roleId]);
 const binding=Object.freeze([...args.expectedBinding]);
 const admission=createAdmissionValidator(catalog).check({'abandon-progress':[],journal:[],'source-intent':[],'unresolved-index':[]},'source-intent',preparedIntent,p);
 const j=JSON.parse(preparedIntent),intentId=admission.intentId,vault=j[10];
 const readPhysical=await createSourcePriorObservationReader({...args,profiles:catalog,expectedBinding:binding,db:vaultDb});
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
 const read=()=>transaction('readonly',s=>scan(s,stores));

 async function verify(before,physicalRaw){
  await verifyMixedRetiredInventory(before,catalog);
  if(before['completion-witness'].length>=256||
   before['scope-anchor'].find(([k])=>eq(k,scope))?.[1]!==expectedScopeAnchor||
   before['vault-anchor'].find(([k])=>k===vault)?.[1]!==expectedVaultAnchor)fail();
  const history=new Map(before['completion-witness'].map(([k,raw])=>[k,JSON.parse(raw)]));
  const historicalIds=new Set(),sourceEntries=new Map();
  for(const w of history.values()){
   for(const k of [w[6],w[8],w[11],...w[12].flatMap(d=>[d[2],d[3],d[4],d[12]])])historicalIds.add(k);
   const d=w[12].find(d=>d[1]===vault);
   if(w[7]==='source-import'&&d)sourceEntries.set(d[2],{w,d});
  }
  for(const [,raw] of before['completion-progress'])historicalIds.add(JSON.parse(raw)[4]);
  const head=JSON.parse(expectedVaultAnchor),latest=history.get(head[5])?.[12].find(d=>d[1]===vault);
  const {observedRaw,retainedSourceReceipts}=JSON.parse(physicalRaw),o=JSON.parse(observedRaw);
  if(!latest||latest[4]!==j[19]||latest[6]!==j[21]||o.activeRevision!==j[19]||
   await snapshotDigest(o.activeSnapshot)!==latest[6]||o.cursor!==priorCursorRaw)fail();
  // Traverse latest physical chain to find latest source operation,
  // independently of the scope head and intervening local group writes.
  let current=history.get(head[5]),lastSource;
  while(current){
   const d=current[12].find(d=>d[1]===vault);if(!d)fail();
   if(current[7]==='source-import'){lastSource={w:current,d};break;}
   current=d[11]===null?null:history.get(d[11][1]);
  }
  if(!lastSource||retainedSourceReceipts.length!==sourceEntries.size)fail();
  const receipts=new Map();
  for(const [op,raw] of retainedSourceReceipts){
   const e=sourceEntries.get(op),a=record(raw,'h1-source-receipt',16);
   if(!e||receipts.has(op)||await hash(raw)!==e.d[9]||
    !eq(a.slice(3,10),[e.w[6],op,e.d[0],...j.slice(11,15)])||
    a[11]!==j[16]||a[12]!==e.d[3]||a[13]!==e.d[4]||a[15]!==e.d[6]||
    a[14]!==(e.d[3]===e.d[4]?'no-change':'changed')||
    typeof a[10]!=='string'||a[10].length!==40||!hex40.test(a[10]))fail();
   // This bounded slice only accepts one unchanged descriptor/binding.
   receipts.set(op,a);
  }
  const cursor=record(priorCursorRaw,'h1-source-cursor',12),last=receipts.get(lastSource.d[2]);
  if(!last||await hash(priorCursorRaw)!==lastSource.d[10]||
   !eq(cursor.slice(3,8),last.slice(6,11))||
   !eq(cursor.slice(9),[last[4],last[13],last[14]]))fail();
  id(cursor[8]);historicalIds.add(cursor[8]);
  const fresh=[j[3],j[4],j[5],j[18],...(j[25]==='changed'?[j[22],j[23]]:[])];
  if(new Set(fresh).size!==fresh.length||fresh.some(k=>historicalIds.has(k)||k===j[19]||k===j[20]))fail();
  coordinator.assertCurrent(handle,epoch);
 }
 let consumed=false;
 return Object.freeze({async verifyPrior(priorRegistryRaw,priorPhysicalRaw){
  // Revalidate captured canonical fixture evidence, not actual dispatch proof.
  if(typeof priorRegistryRaw!=='string'||typeof priorPhysicalRaw!=='string')fail();
  const prior=JSON.parse(priorRegistryRaw),physical=JSON.parse(priorPhysicalRaw);
  if(key(prior)!==priorRegistryRaw||key(physical)!==priorPhysicalRaw)fail();
  await verify(prior,priorPhysicalRaw);
 },async run(){
  if(inspection)fail();
  if(consumed||claims.has(intentId))fail();consumed=true;claims.add(intentId);
  try{
   let used=attempts.get(db);if(!used){used=new Set();attempts.set(db,used);}
   if(used.has(intentId))fail();used.add(intentId);
   const before=await read(),physical=await readPhysical();await verify(before,physical);
   const challenge=Object.freeze({action:'subsequent-source-admission',intentId,scope,vault,epoch,
    preparedIntent,binding,priorCursorRaw,expectedScopeAnchor,expectedVaultAnchor,registry:key(before),observations:physical});
   if(await authorizeFixture(challenge)!==challenge)fail();
   coordinator.assertCurrent(handle,epoch);
   if(await readPhysical()!==physical)fail();
   const after={...before,'source-intent':[[intentId,preparedIntent]],'unresolved-index':ordered(admission.rows)};
   await transaction('readwrite',async s=>{
    if(!eq(await scan(s,stores),before))fail();coordinator.assertCurrent(handle,epoch);
    await Promise.all([req(s['source-intent'].add(preparedIntent,intentId)),
     ...admission.rows.map(([id,raw])=>req(s['unresolved-index'].add(raw,id)))]);
   });
   if(!eq(await read(),after)||await readPhysical()!==physical)fail();
   coordinator.assertCurrent(handle,epoch);
   return Object.freeze({status:'subsequent-source-prepared',intentId,intent:preparedIntent,priorRegistryRaw:key(before),priorPhysicalRaw:physical});
  }finally{claims.delete(intentId);}
 }});
}
