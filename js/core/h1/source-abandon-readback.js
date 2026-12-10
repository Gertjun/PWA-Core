// Initial source-abandon readback, §15.3. No mutation or retirement.
// Exact approved bytes must come from an independent trusted fixture;
// a durable anchor across real process loss is NOT implemented here.
import {requireVerifiedProfile,registryName} from './profile.js';
import {createAdmissionValidator} from './admission-index.js';
import {createSourceIntentInspector} from './source-intent-inspector.js';
import {createSourceObservationReader} from './source-vault-transaction.js';
import {createLocalSourceCancelAuthorityReadback} from './source-cancel-authority.js';
import {createSourceCancelRecoveryEvidence} from './source-cancel-recovery-evidence.js';
const stores=['abandon-progress','abandon-witness','completion-progress','completion-witness','journal','scope-anchor','source-intent','unresolved-index','vault-anchor'];
const fail=()=>{throw new Error('H1-annuleringsbewijs niet bevestigd; herstel geblokkeerd.');};
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const tuple=(tag,...tail)=>JSON.stringify(['pwa-core',tag,1,...tail]);
const req=q=>new Promise((resolve,reject)=>{q.onsuccess=()=>resolve(q.result);q.onerror=()=>reject(q.error);});
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
function parse(raw,length){
 if(typeof raw!=='string')fail();
 const a=JSON.parse(raw);
 if(!Array.isArray(a)||a.length!==length||JSON.stringify(a)!==raw)fail();
 return a;
}
async function hash(raw){
 if(typeof raw!=='string')fail();
 const h=await globalThis.crypto.subtle.digest('SHA-256',new TextEncoder().encode(raw));
 return Array.from(new Uint8Array(h),b=>b.toString(16).padStart(2,'0')).join('');
}
export function createFirstSourceAbandonReadback(args){
 const {db,vaultDb,profile,profiles,coordinator,handle,epoch,preparedIntent,terminalIntent,
  firstScope,firstVault,priorCursorRaw,positiveInitialCursorAbsence,authorizeFixture,
  approvedWitnessRaw,approvedProgressRaw,generationAnchorRaw,priorHeadRaw,verifiedFirstEnrollment,
  expectedRpId,expectedOrigin,readGenerationFixture,verifyRecoveryFixture}=args;
 const p=requireVerifiedProfile(profile),owner=coordinator.inspect(handle);
 const live=()=>{coordinator.assertCurrent(handle,epoch);if(coordinator.inspect(handle).profile!==p)fail();};
 live();
 if(p.required.length!==1||firstScope!==true||firstVault!==true||priorCursorRaw!==null||
  positiveInitialCursorAbsence!==true||args.completionRegistry!==true||typeof authorizeFixture!=='function')fail();
 const common={...args,profiles:Object.freeze([...profiles]),expectedBinding:Object.freeze([...args.expectedBinding])};
 const empty=Object.fromEntries(stores.map(n=>[n,[]]));
 const plan=createAdmissionValidator(common.profiles).check(empty,'source-intent',preparedIntent,p),intentId=plan.intentId;
 const j=parse(preparedIntent,27),a=parse(terminalIntent,27),progress=parse(approvedProgressRaw,8);
 parse(approvedWitnessRaw,11);
 if(a[3]!==intentId||!['prepared','staged'].includes(a[26])||typeof progress[4]!=='string'||progress[4].length!==36||
  !uuid.test(progress[4])||j.includes(progress[4])||a.includes(progress[4]))fail();
 const expected={...empty,'abandon-progress':[[intentId,approvedProgressRaw]],'abandon-witness':[[intentId,approvedWitnessRaw]],
  'source-intent':[[intentId,terminalIntent]],'unresolved-index':plan.rows};
 const inspector=createSourceIntentInspector(common);
 function checkDb(){if(!db||db.name!==registryName||db.version!==1||!eq(Array.from(db.objectStoreNames),stores))fail();}
 checkDb();
 async function read(){
  live();checkDb();
  const tx=db.transaction(stores,'readonly');
  const done=new Promise((resolve,reject)=>{tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error||new Error('H1-leestransactie afgebroken.'));});
  done.catch(()=>{});
  const abort=()=>{try{tx.abort();}catch{}};
  owner.signal.addEventListener('abort',abort,{once:true});
  try{
   live();
   const handles=Object.fromEntries(stores.map(n=>[n,tx.objectStore(n)]));
   if(Object.values(handles).some(s=>s.keyPath!==null||s.autoIncrement))fail();
   const rows=Object.fromEntries(await Promise.all(stores.map(async n=>{
    const [keys,values]=await Promise.all([req(handles[n].getAllKeys()),req(handles[n].getAll())]);
    if(keys.length!==values.length||keys.length>1||keys.some(k=>typeof k!=='string')||values.some(v=>typeof v!=='string'))fail();
    return [n,keys.map((k,i)=>[k,values[i]])];
   })));
   await done;live();checkDb();return rows;
  }catch(e){abort();await done.catch(()=>{});throw e;}
  finally{owner.signal.removeEventListener('abort',abort);}
 }
 let consumed=false;
 return Object.freeze({async inspect(){
  if(consumed)fail();consumed=true;live();
  // Absence of either or both records is NOT permission to retry.
  if(!eq(await read(),expected))fail();
  const physical=await createSourceObservationReader({...common,db:vaultDb});
  const witnessDigest=await hash(approvedWitnessRaw),terminalDigest=await hash(terminalIntent);
  const generationAnchorDigest=await hash(generationAnchorRaw);live();
  let firstCopy=null;
  const approve=async q=>{live();const answer=await authorizeFixture(q);live();return answer;};
  async function check(){
   live();
   if(!eq(await read(),expected))fail();
   const fact=await physical();
   const local=await inspector.inspect(terminalIntent,fact.observedRaw,globalThis.crypto.randomUUID());
   if(local.expectedIntent!==terminalIntent||![0,1].includes(fact.fact)||
    !['blocked-storage-step','source-intent-only-proposal'].includes(local.status)||
    (a[26]==='staged'&&fact.fact!==1))fail();
   const g=await createLocalSourceCancelAuthorityReadback({profile:p,coordinator,handle,epoch,
    anchorRaw:generationAnchorRaw,priorHeadRaw,verifiedFirstEnrollment,expectedRpId,expectedOrigin,
    readFixture:readGenerationFixture,authorizeFixture:approve}).inspect();
   if(g.status!=='local-generation-readback-only')fail();
   const r=await createSourceCancelRecoveryEvidence({...common,authorizeFixture:approve,async verifyRecoveryFixture(q){
    live();const exact=Object.freeze([q.raw,q.proof]);
    if(firstCopy===null)firstCopy=exact;else if(!eq(exact,firstCopy))fail();
    const answer=await verifyRecoveryFixture(q);live();return answer;
   }}).inspect(terminalIntent);
   live();
   if(r.status!=='source-cancel-recovery-evidence-only'||r.intentId!==intentId||
    r.terminalRevision!==a[4]||r.terminalDigest!==terminalDigest||r.recoverySourceDigest!==j[21])fail();
   const observed=JSON.parse(fact.observedRaw),stageDigest=fact.fact===1?await hash(observed.stage):null;
   const row=[j[9],j[10],j[5],r.baselineRecordDigest,r.baselineMarkerDigest,stageDigest,
    null,null,null,null,null,null,r.recoverySourceDigest];
   const witness=tuple('h1-abandon-witness','source',p.scopeId,p.profileId,p.roleId,intentId,a[4],terminalDigest,[row]);
   const artifacts=stageDigest===null?[]:[[j[10],j[5],stageDigest,'retained']];
   if(witness!==approvedWitnessRaw||
    tuple('h1-abandon-progress',intentId,progress[4],witnessDigest,'prepared',artifacts)!==approvedProgressRaw||
    !eq(await physical(),fact)||!eq(await read(),expected))fail();
   live();return fact;
  }
  const before=await check();
  const request=Object.freeze({action:'readback-first-source-abandon',epoch,intentId,terminalIntent,
   generationAnchorDigest,recoveryCopyId:common.recoveryCopyId,registry:JSON.stringify(expected),
   observations:before.observedRaw,witness:approvedWitnessRaw,progress:approvedProgressRaw,witnessDigest});
  if(await approve(request)!==request)fail();
  if(!eq(await check(),before))fail();live();
  // Readback only, not a deletion ticket or authorization for new admission.
  return Object.freeze({status:'source-abandon-readback-retained',witnessDigest});
 }});
}
