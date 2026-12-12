// Initial or bounded subsequent source-abandon registration, §15.3.
// Explicitly preprovisioned synthetic nine-store registry; no DB upgrade,
// actual credential/source authority, deletion, archive or index release.
import {requireVerifiedProfile,registryName} from './profile.js';
import {createAdmissionValidator} from './admission-index.js';
import {createIntegratedSourceCancelInspection,createIntegratedSubsequentSourceCancelInspection} from './source-cancel-integrated.js';
import {createSubsequentSourceAdmission} from './subsequent-source-admission.js';
import {createSourceObservationReader,createSubsequentSourceObservationReader} from './source-vault-transaction.js';
const stores=['abandon-progress','abandon-witness','completion-progress','completion-witness','journal','scope-anchor','source-intent','unresolved-index','vault-anchor'];
const fail=()=>{throw new Error('H1-annuleringsregistratie geblokkeerd; expliciete herstelcontrole vereist.');};
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const tuple=(tag,...tail)=>JSON.stringify(['pwa-core',tag,1,...tail]);
const req=q=>new Promise((resolve,reject)=>{q.onsuccess=()=>resolve(q.result);q.onerror=()=>reject(q.error);});
const claims=new Set(),attempts=new WeakMap();
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const hex=/^[0-9a-f]{64}$/;
function id(v){if(typeof v!=='string'||v.length!==36||!uuid.test(v))fail();}
function digest(v){if(typeof v!=='string'||v.length!==64||!hex.test(v))fail();}
async function hash(raw){
 if(typeof raw!=='string')fail();
 const h=await globalThis.crypto.subtle.digest('SHA-256',new TextEncoder().encode(raw));
 return Array.from(new Uint8Array(h),b=>b.toString(16).padStart(2,'0')).join('');
}
export function createFirstSourceAbandonRegistration(args){return createRegistration(args,false);}
export function createSubsequentSourceAbandonRegistration(args){return createRegistration(args,true);}
function createRegistration(args,subsequent){
 const {db,vaultDb,profile,profiles,coordinator,handle,epoch,preparedIntent,terminalIntent,
  firstScope,firstVault,priorCursorRaw,positiveInitialCursorAbsence,authorizeFixture}=args;
 const p=requireVerifiedProfile(profile),owner=coordinator.inspect(handle);
 const live=()=>{coordinator.assertCurrent(handle,epoch);if(coordinator.inspect(handle).profile!==p)fail();};
 live();
 if(p.required.length!==1||(!subsequent&&(firstScope!==true||firstVault!==true||priorCursorRaw!==null||positiveInitialCursorAbsence!==true))||
  (subsequent&&(typeof priorCursorRaw!=='string'||positiveInitialCursorAbsence!==false))||args.completionRegistry!==true||typeof authorizeFixture!=='function')fail();
 const common={...args,profiles:Object.freeze([...profiles]),expectedBinding:Object.freeze([...args.expectedBinding]),...(subsequent?{subsequentAbandonInspection:true}:{abandonInspection:true})};
 const empty=Object.fromEntries(stores.map(n=>[n,[]]));
 const plan=createAdmissionValidator(common.profiles).check(empty,'source-intent',preparedIntent,p),intentId=plan.intentId;
 const j=JSON.parse(preparedIntent),a=JSON.parse(terminalIntent);
 if(!Array.isArray(a)||a.length!==27||JSON.stringify(a)!==terminalIntent||a[3]!==intentId||
  !['prepared','staged'].includes(a[26]))fail();
 let prior={...empty,'source-intent':[[intentId,terminalIntent]],'unresolved-index':plan.rows};
 const historicalIds=new Set();
 function checkDb(){if(!db||db.name!==registryName||db.version!==1||!eq(Array.from(db.objectStoreNames),stores))fail();}
 checkDb();
 async function transaction(mode,body){
  live();checkDb();
  const tx=db.transaction(stores,mode,mode==='readwrite'?{durability:'strict'}:undefined);
  const done=new Promise((resolve,reject)=>{tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error||new Error('H1-annuleringsregistratie afgebroken.'));});
  done.catch(()=>{});
  const abort=()=>{try{tx.abort();}catch{}};
  owner.signal.addEventListener('abort',abort,{once:true});
  try{
   live();
   const handles=Object.fromEntries(stores.map(n=>[n,tx.objectStore(n)]));
   if(Object.values(handles).some(s=>s.keyPath!==null||s.autoIncrement))fail();
   const out=await body(handles);await done;live();checkDb();return out;
  }catch(e){abort();await done.catch(()=>{});throw e;}
  finally{owner.signal.removeEventListener('abort',abort);}
 }
 async function scan(s){
  return Object.fromEntries(await Promise.all(stores.map(async n=>{
   const [keys,values]=await Promise.all([req(s[n].getAllKeys()),req(s[n].getAll())]);
   if(keys.length!==values.length||keys.length>(subsequent?256:1)||keys.some(k=>subsequent&&n==='scope-anchor'?(!Array.isArray(k)||k.length!==3||k.some(v=>typeof v!=='string')):typeof k!=='string')||values.some(v=>typeof v!=='string')||new Set(keys.map(k=>JSON.stringify(k))).size!==keys.length)fail();
   const rows=keys.map((k,i)=>[k,values[i]]);
   if(subsequent)rows.sort(([a],[b])=>JSON.stringify(a)<JSON.stringify(b)?-1:JSON.stringify(a)>JSON.stringify(b)?1:0);
   return [n,rows];
  })));
 }
 const read=()=>transaction('readonly',scan);
 let used=false;
 return Object.freeze({async run(){
  if(used||claims.has(intentId))fail();used=true;claims.add(intentId);
  try{
   let attempted=attempts.get(db);if(!attempted){attempted=new Set();attempts.set(db,attempted);}
   if(attempted.has(intentId))fail();attempted.add(intentId);
   let retainedSourceReceiptsRaw,priorCursorDigest=null;
   if(subsequent){
    const validator=await createSubsequentSourceAdmission(common);
    await validator.verifyPrior(common.priorRegistryRaw,common.priorPhysicalRaw);
    const history=JSON.parse(common.priorRegistryRaw);
    for(const [,raw] of history['completion-witness']){
     const w=JSON.parse(raw);for(const k of [w[6],w[8],w[11],...w[12].flatMap(d=>[d[2],d[3],d[4],d[12]])])historicalIds.add(k);
    }
    for(const [,raw] of history['completion-progress'])historicalIds.add(JSON.parse(raw)[4]);
    for(const k of JSON.parse(priorCursorRaw).slice(8,11))historicalIds.add(k);
    if(historicalIds.has(a[4]))fail();
    prior=Object.fromEntries(stores.map(n=>[n,n==='abandon-witness'?[]:history[n]]));
    prior['source-intent']=[[intentId,terminalIntent]];prior['unresolved-index']=plan.rows;
    retainedSourceReceiptsRaw=JSON.stringify(JSON.parse(common.priorPhysicalRaw).retainedSourceReceipts);
    priorCursorDigest=await hash(priorCursorRaw);if(priorCursorDigest!==j[17])fail();
   }
   if(!eq(await read(),prior))fail();
   const physical=await (subsequent?createSubsequentSourceObservationReader:createSourceObservationReader)({...common,db:vaultDb,retainedSourceReceiptsRaw});
   const before=await physical();
   if(![0,1].includes(before.fact)||(a[26]==='staged'&&before.fact!==1))fail();
   const terminalDigest=await hash(terminalIntent);
   let projection=null,records=null;
   const inspection=(subsequent?createIntegratedSubsequentSourceCancelInspection:createIntegratedSourceCancelInspection)({...common,async authorizeFixture(q){
    live();
    if(q.action!=='inspect-integrated-source-cancel'){
     const answer=await authorizeFixture(q);live();return answer;
    }
    if(records!==null)fail();
    const r=q.projection;
    if(r.status!=='source-cancel-preflight-only'||r.intentId!==intentId||r.terminalRevision!==a[4]||
     r.terminalDigest!==terminalDigest||r.priorCursorDigest!==priorCursorDigest||r.recoverySourceDigest!==j[21]||
     (r.stageDigest!==null)!==(before.fact===1))fail();
    for(const v of [r.terminalDigest,r.baselineRecordDigest,r.recoverySourceDigest])digest(v);
    if(r.baselineMarkerDigest!==null)digest(r.baselineMarkerDigest);
    if(r.stageDigest!==null)digest(r.stageDigest);
    const revision=globalThis.crypto.randomUUID();id(revision);
    if(j.includes(revision)||a.includes(revision)||historicalIds.has(revision))fail();
    // Source rows have no pair plan or replay reservation/tail.
    const row=[j[9],j[10],j[5],r.baselineRecordDigest,r.baselineMarkerDigest,r.stageDigest,
     null,null,null,null,null,r.priorCursorDigest,r.recoverySourceDigest];
    const witness=tuple('h1-abandon-witness','source',p.scopeId,p.profileId,p.roleId,intentId,a[4],terminalDigest,[row]);
    const witnessDigest=await hash(witness);
    const artifacts=r.stageDigest===null?[]:[[j[10],j[5],r.stageDigest,'retained']];
    const progress=tuple('h1-abandon-progress',intentId,revision,witnessDigest,'prepared',artifacts);
    const request=Object.freeze({action:subsequent?'register-subsequent-source-abandon':'register-first-source-abandon',epoch,intentId,
     ...(subsequent?{priorRegistryRaw:common.priorRegistryRaw,priorPhysicalRaw:common.priorPhysicalRaw,priorCursorRaw}:{}),
     generationAnchorDigest:q.generationAnchorDigest,recoveryCopyId:q.recoveryCopyId,
     terminalIntent,registry:JSON.stringify(prior),observations:before.observedRaw,witness,progress,witnessDigest});
    live();
    if(await authorizeFixture(request)!==request)fail();live();
    projection=r;records=Object.freeze({witness,witnessDigest,progress});
    return q;
   }});
   const result=await inspection.inspect(terminalIntent);
   if(!records||!projection||!eq(result,{...projection,status:'integrated-source-cancel-inspection-only'})||
    !eq(await physical(),before))fail();
   live();
   // Only IDB requests within the transaction. Full original inventory CAS
   // and both immutable/mutable ADDs, never put/overwrite, in one commit.
   await transaction('readwrite',async s=>{
    if(!eq(await scan(s),prior))fail();live();
    await Promise.all([req(s['abandon-witness'].add(records.witness,intentId)),
     req(s['abandon-progress'].add(records.progress,intentId))]);
   });
   const after={...prior,'abandon-progress':[[intentId,records.progress]],'abandon-witness':[[intentId,records.witness]]};
   if(!eq(await read(),after)||!eq(await physical(),before))fail();live();
   // A late owner loss or uncertain transaction outcome is never success
   // and never an automatic retry. Separate readback is still required.
   return Object.freeze({status:'source-abandon-registered-retained',witnessDigest:records.witnessDigest});
  }finally{claims.delete(intentId);}
 }});
}
