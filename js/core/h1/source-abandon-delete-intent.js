// Initial or subsequent source-abandon retained-stage delete-intent registration, §15.3.
// Strictly isolated synthetic registry CAS; never deletes physical data.
// Separate exact outcome readback and authorized physical removal required.
import {requireVerifiedProfile,registryName} from './profile.js';
import {createAdmissionValidator} from './admission-index.js';
import {createFirstSourceAbandonReadback,createSubsequentSourceAbandonReadback} from './source-abandon-readback.js';
import {createSubsequentSourceAdmission} from './subsequent-source-admission.js';
import {createSourceObservationReader,createSubsequentSourceObservationReader} from './source-vault-transaction.js';
const stores=['abandon-progress','abandon-witness','completion-progress','completion-witness','journal','scope-anchor','source-intent','unresolved-index','vault-anchor'];
const fail=()=>{throw new Error('H1-verwijderintentie niet bevestigd; opruiming geblokkeerd.');};
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const req=q=>new Promise((resolve,reject)=>{q.onsuccess=()=>resolve(q.result);q.onerror=()=>reject(q.error);});
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const hex=/^[0-9a-f]{64}$/;
function parse(raw,tag,length){
 if(typeof raw!=='string')fail();
 const a=JSON.parse(raw);
 if(!Array.isArray(a)||a.length!==length||a[0]!=='pwa-core'||a[1]!==tag||a[2]!==1||JSON.stringify(a)!==raw)fail();
 return a;
}
async function hash(raw){
 if(typeof raw!=='string')fail();
 const h=await globalThis.crypto.subtle.digest('SHA-256',new TextEncoder().encode(raw));
 return Array.from(new Uint8Array(h),b=>b.toString(16).padStart(2,'0')).join('');
}
const claims=new Set(),attempts=new WeakMap();
export function createFirstSourceAbandonDeleteIntent(args){return createDeleteIntent(args,false);}
export function createSubsequentSourceAbandonDeleteIntent(args){return createDeleteIntent(args,true);}
function createDeleteIntent(args,subsequent){
 const {db,vaultDb,profile,profiles,coordinator,handle,epoch,preparedIntent,terminalIntent,
  approvedWitnessRaw,approvedProgressRaw,authorizeFixture}=args;
 const p=requireVerifiedProfile(profile),owner=coordinator.inspect(handle);
 const live=()=>{coordinator.assertCurrent(handle,epoch);if(coordinator.inspect(handle).profile!==p)fail();};
 live();
 if(p.required.length!==1||(!subsequent&&(args.firstScope!==true||args.firstVault!==true||args.priorCursorRaw!==null||args.positiveInitialCursorAbsence!==true))||
  (subsequent&&(typeof args.priorCursorRaw!=='string'||args.positiveInitialCursorAbsence!==false||args.approvedDeleteIntentRaw!==undefined||args.approvedDeletedRaw!==undefined||args.approvedRetiredRaw!==undefined||args.archiveFixture!==undefined))||
  args.completionRegistry!==true||typeof authorizeFixture!=='function')fail();
 const common={...args,profiles:Object.freeze([...profiles]),expectedBinding:Object.freeze([...args.expectedBinding])};
 const empty=Object.fromEntries(stores.map(n=>[n,[]]));
 const plan=createAdmissionValidator(common.profiles).check(empty,'source-intent',preparedIntent,p),intentId=plan.intentId;
 const j=parse(preparedIntent,'h1-source-intent',27),a=parse(terminalIntent,'h1-source-intent',27);
 const w=parse(approvedWitnessRaw,'h1-abandon-witness',11),g=parse(approvedProgressRaw,'h1-abandon-progress',8);
 const row=w[10]?.[0],artifact=g[7]?.[0];
 if(a[3]!==intentId||!['prepared','staged'].includes(a[26])||j[25]!=='changed'||
  !Array.isArray(w[10])||w[10].length!==1||!Array.isArray(row)||row.length!==13||
  typeof row[5]!=='string'||row[5].length!==64||!hex.test(row[5])||
  g[3]!==intentId||g[6]!=='prepared'||!Array.isArray(g[7])||g[7].length!==1||
  !eq(artifact,[j[10],j[5],row[5],'retained']))fail();
 let prior={...empty,'abandon-progress':[[intentId,approvedProgressRaw]],'abandon-witness':[[intentId,approvedWitnessRaw]],
  'source-intent':[[intentId,terminalIntent]],'unresolved-index':plan.rows};
 const historicalIds=new Set();
 function checkDb(){if(!db||db.name!==registryName||db.version!==1||!eq(Array.from(db.objectStoreNames),stores))fail();}
 checkDb();
 async function transaction(mode,body){
  live();checkDb();
  const tx=db.transaction(stores,mode,mode==='readwrite'?{durability:'strict'}:undefined);
  const done=new Promise((resolve,reject)=>{tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error||new Error('H1-verwijderintentie afgebroken.'));});
  done.catch(()=>{});
  const abort=()=>{try{tx.abort();}catch{}};
  owner.signal.addEventListener('abort',abort,{once:true});
  try{
   live();
   const s=Object.fromEntries(stores.map(n=>[n,tx.objectStore(n)]));
   if(Object.values(s).some(s=>s.keyPath!==null||s.autoIncrement))fail();
   const out=await body(s);await done;live();checkDb();return out;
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
   const key=JSON.stringify([intentId,approvedProgressRaw]);
   if(attempted.has(key))fail();attempted.add(key);
   let retainedSourceReceiptsRaw;
   if(subsequent){
    const validator=await createSubsequentSourceAdmission({...common,subsequentAbandonInspection:true});
    await validator.verifyPrior(common.priorRegistryRaw,common.priorPhysicalRaw);
    const history=JSON.parse(common.priorRegistryRaw);
    for(const [,raw] of history['completion-witness']){
     const w=JSON.parse(raw);for(const k of [w[6],w[8],w[11],...w[12].flatMap(d=>[d[2],d[3],d[4],d[12]])])historicalIds.add(k);
    }
    for(const [,raw] of history['completion-progress'])historicalIds.add(JSON.parse(raw)[4]);
    for(const k of JSON.parse(common.priorCursorRaw).slice(8,11))historicalIds.add(k);
    if(historicalIds.has(a[4])||historicalIds.has(g[4])||await hash(common.priorCursorRaw)!==row[11])fail();
    prior=Object.fromEntries(stores.map(n=>[n,['abandon-witness','abandon-progress','source-intent','unresolved-index'].includes(n)?prior[n]:history[n]]));
    retainedSourceReceiptsRaw=JSON.stringify(JSON.parse(common.priorPhysicalRaw).retainedSourceReceipts);
   }
   if(!eq(await read(),prior))fail();
   const physical=await (subsequent?createSubsequentSourceObservationReader:createSourceObservationReader)({...common,db:vaultDb,retainedSourceReceiptsRaw}),before=await physical();
   if(before.fact!==1||await hash(JSON.parse(before.observedRaw).stage)!==row[5])fail();
   const witnessDigest=await hash(approvedWitnessRaw);
   if(g[5]!==witnessDigest)fail();
   const next=structuredClone(g);
   next[4]=globalThis.crypto.randomUUID();
   if(typeof next[4]!=='string'||next[4].length!==36||!uuid.test(next[4])||j.includes(next[4])||a.includes(next[4])||next[4]===g[4]||historicalIds.has(next[4]))fail();
   next[6]='retiring';next[7][0][3]='delete-intent';
   const nextProgress=JSON.stringify(next);
   let approved=false;
   const verification=(subsequent?createSubsequentSourceAbandonReadback:createFirstSourceAbandonReadback)({...common,async authorizeFixture(q){
    live();
    if(q.action!==(subsequent?'readback-subsequent-source-abandon':'readback-first-source-abandon')){
     const answer=await authorizeFixture(q);live();return answer;
    }
    if(approved||q.witness!==approvedWitnessRaw||q.progress!==approvedProgressRaw||
     q.witnessDigest!==witnessDigest||q.observations!==before.observedRaw||q.registry!==JSON.stringify(prior))fail();
    const request=Object.freeze({action:subsequent?'record-subsequent-source-abandon-delete-intent':'record-first-source-abandon-delete-intent',epoch,intentId,terminalIntent,
     ...(subsequent?{priorRegistryRaw:common.priorRegistryRaw,priorPhysicalRaw:common.priorPhysicalRaw,priorCursorRaw:common.priorCursorRaw}:{}),
     generationAnchorDigest:q.generationAnchorDigest,recoveryCopyId:q.recoveryCopyId,
     registry:q.registry,observations:q.observations,witness:approvedWitnessRaw,witnessDigest,
     expectedProgress:approvedProgressRaw,nextProgress});
    if(await authorizeFixture(request)!==request)fail();live();
    approved=true;return q;
   }});
   const result=await verification.inspect();
   if(!approved||result.status!==(subsequent?'subsequent-source-abandon-readback-retained':'source-abandon-readback-retained')||result.witnessDigest!==witnessDigest||
    !eq(await physical(),before))fail();
   live();
   await transaction('readwrite',async s=>{
    if(!eq(await scan(s),prior))fail();live();
    await req(s['abandon-progress'].put(nextProgress,intentId));
   });
   const after={...prior,'abandon-progress':[[intentId,nextProgress]]};
   if(!eq(await read(),after)||!eq(await physical(),before))fail();live();
   // Only the durable intention was recorded, no deletion or permission
   // token. Lost acknowledgment is handled by a separate readback path.
   return Object.freeze({status:subsequent?'subsequent-source-abandon-delete-intent-recorded':'source-abandon-delete-intent-recorded',progress:nextProgress});
  }finally{claims.delete(intentId);}
 }});
}
