// Initial source-abandon lifecycle and bounded subsequent committed readback, §15.3.
// Exact approved bytes must come from an independent trusted fixture;
// a durable anchor across real process loss is NOT implemented here.
import {requireVerifiedProfile,registryName} from './profile.js';
import {createAdmissionValidator} from './admission-index.js';
import {createSourceIntentInspector} from './source-intent-inspector.js';
import {createSubsequentSourceAdmission} from './subsequent-source-admission.js';
import {createSourceObservationReader,createSubsequentSourceObservationReader,createSourceAbandonStageAccess,createSubsequentSourceAbandonStageAccess,createSourcePriorObservationReader} from './source-vault-transaction.js';
import {createLocalSourceCancelAuthorityReadback} from './source-cancel-authority.js';
import {createSourceCancelRecoveryEvidence} from './source-cancel-recovery-evidence.js';
const baseStores=['abandon-progress','abandon-witness','completion-progress','completion-witness','journal','scope-anchor','source-intent','unresolved-index','vault-anchor'];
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
const removalAttempts=new WeakMap(),removalClaims=new Set();
const ackAttempts=new WeakMap(),ackClaims=new Set();
const retireAttempts=new WeakMap(),retireClaims=new Set();
export function createFirstSourceAbandonReadback(args){return createReadback(args,'retained');}
export function createFirstSourceAbandonDeleteIntentReadback(args){return createReadback(args,'delete-intent');}
export function createFirstSourceAbandonStageRemoval(args){return createReadback(args,'remove-stage');}
export function createFirstSourceAbandonDeletedAck(args){return createReadback(args,'ack-deleted');}
export function createFirstSourceAbandonDeletedReadback(args){return createReadback(args,'deleted');}
export function createFirstSourceAbandonRetirement(args){return createReadback(args,'retire');}
export function createFirstSourceAbandonRetiredReadback(args){return createReadback(args,'retired');}
export function createFirstSourceAbandonNoStageRetirement(args){return createReadback(args,'retire-no-stage');}
export function createFirstSourceAbandonNoStageRetiredReadback(args){return createReadback(args,'retired-no-stage');}
export function createSubsequentSourceAbandonReadback(args){return createReadback(args,'subsequent-retained');}
export function createSubsequentSourceAbandonDeleteIntentReadback(args){return createReadback(args,'subsequent-delete-intent');}
export function createSubsequentSourceAbandonStageRemoval(args){return createReadback(args,'subsequent-remove-stage');}
export function createSubsequentSourceAbandonDeletedAck(args){return createReadback(args,'subsequent-ack-deleted');}
export function createSubsequentSourceAbandonDeletedReadback(args){return createReadback(args,'subsequent-deleted');}
export function createSubsequentSourceAbandonRetirement(args){return createReadback(args,'subsequent-retire');}
export function createSubsequentSourceAbandonRetiredReadback(args){return createReadback(args,'subsequent-retired');}
export function createSubsequentSourceAbandonNoStageRetirement(args){return createReadback(args,'subsequent-retire-no-stage');}
export function createSubsequentSourceAbandonNoStageRetiredReadback(args){return createReadback(args,'subsequent-retired-no-stage');}
function createReadback(args,mode,admitted){
 const subsequent=['subsequent-retained','subsequent-delete-intent','subsequent-remove-stage','subsequent-ack-deleted','subsequent-deleted','subsequent-retire','subsequent-retired','subsequent-retire-no-stage','subsequent-retired-no-stage'].includes(mode);
 const noStage=['retire-no-stage','retired-no-stage','subsequent-retire-no-stage','subsequent-retired-no-stage'].includes(mode);
 const retiring=['retire','retire-no-stage','subsequent-retire','subsequent-retire-no-stage'].includes(mode),retired=['retired','retired-no-stage','subsequent-retired','subsequent-retired-no-stage'].includes(mode),archival=retiring||retired;
 if(archival?args.archiveFixture!==true:args.archiveFixture!==undefined)fail();
 if(admitted!==undefined&&(!subsequent||!retired))fail();
 // This is a preprovisioned synthetic inventory only. All other paths
 // retain their exact prior inventory and deny admission here.
 const stores=archival?['abandon-archive',...baseStores]:baseStores;
 const {db,vaultDb,profile,profiles,coordinator,handle,epoch,preparedIntent,terminalIntent,
  firstScope,firstVault,priorCursorRaw,positiveInitialCursorAbsence,authorizeFixture,
  approvedWitnessRaw,approvedProgressRaw,generationAnchorRaw,priorHeadRaw,verifiedFirstEnrollment,
  expectedRpId,expectedOrigin,readGenerationFixture,verifyRecoveryFixture}=args;
 const p=requireVerifiedProfile(profile),owner=coordinator.inspect(handle);
 const live=()=>{coordinator.assertCurrent(handle,epoch);if(coordinator.inspect(handle).profile!==p)fail();};
 live();
 if(p.required.length!==1||(!subsequent&&(firstScope!==true||firstVault!==true||priorCursorRaw!==null||positiveInitialCursorAbsence!==true))||
  (subsequent&&(typeof priorCursorRaw!=='string'||positiveInitialCursorAbsence!==false||(mode==='subsequent-retained'&&args.approvedDeleteIntentRaw!==undefined)||(!['subsequent-deleted','subsequent-retire','subsequent-retired'].includes(mode)&&args.approvedDeletedRaw!==undefined)||(!retired&&args.approvedRetiredRaw!==undefined)))||
  args.completionRegistry!==true||typeof authorizeFixture!=='function')fail();
 const common={...args,profiles:Object.freeze([...profiles]),expectedBinding:Object.freeze([...args.expectedBinding])};
 const empty=Object.fromEntries(stores.map(n=>[n,[]]));
 const plan=createAdmissionValidator(common.profiles).check(Object.fromEntries(baseStores.map(n=>[n,[]])),'source-intent',preparedIntent,p),intentId=plan.intentId;
 const j=parse(preparedIntent,27),a=parse(terminalIntent,27),progress=parse(approvedProgressRaw,8);
 const originalWitness=parse(approvedWitnessRaw,11),deleteIntent=mode!=='retained'&&!noStage&&mode!=='subsequent-retained',removing=mode==='remove-stage'||mode==='subsequent-remove-stage';
 const acknowledging=mode==='ack-deleted'||mode==='subsequent-ack-deleted',deleted=mode==='deleted'||mode==='subsequent-deleted'||(archival&&!noStage);
 const approvedDeleteIntentRaw=args.approvedDeleteIntentRaw,approvedDeletedRaw=args.approvedDeletedRaw;
 const next=deleteIntent?parse(approvedDeleteIntentRaw,8):null;
 const stageRow=originalWitness[10]?.[0];
 if(noStage&&(approvedDeleteIntentRaw!==undefined||approvedDeletedRaw!==undefined||terminalIntent!==preparedIntent||a[26]!=='prepared'||
  !['changed','no-change'].includes(j[25])||!Array.isArray(originalWitness[10])||originalWitness[10].length!==1||
  !Array.isArray(stageRow)||stageRow.length!==13||stageRow[5]!==null||!eq(progress[7],[])||progress[6]!=='prepared'))fail();
 if(deleteIntent){
  if(j[25]!=='changed'||!Array.isArray(originalWitness[10])||originalWitness[10].length!==1||
   !Array.isArray(stageRow)||stageRow.length!==13||typeof stageRow[5]!=='string'||!/^[0-9a-f]{64}$/.test(stageRow[5])||stageRow[5].length!==64||
   !Array.isArray(progress[7])||progress[7].length!==1||!eq(progress[7][0],[j[10],j[5],stageRow[5],'retained'])||
   typeof next[4]!=='string'||next[4].length!==36||!uuid.test(next[4])||j.includes(next[4])||a.includes(next[4])||next[4]===progress[4])fail();
  const n=structuredClone(progress);n[4]=next[4];n[6]='retiring';n[7][0][3]='delete-intent';
  if(JSON.stringify(n)!==approvedDeleteIntentRaw)fail();
 }
 if(a[3]!==intentId||!['prepared','staged'].includes(a[26])||typeof progress[4]!=='string'||progress[4].length!==36||
  !uuid.test(progress[4])||j.includes(progress[4])||a.includes(progress[4]))fail();
 const d=deleted?parse(approvedDeletedRaw,8):null;
 if(deleted){
  if(typeof d[4]!=='string'||d[4].length!==36||!uuid.test(d[4])||j.includes(d[4])||a.includes(d[4])||[progress[4],next[4]].includes(d[4]))fail();
  const n=structuredClone(next);n[4]=d[4];n[7][0][3]='deleted';
  if(JSON.stringify(n)!==approvedDeletedRaw)fail();
 }
 const historicalIds=new Set();
 const approvedRetiredRaw=args.approvedRetiredRaw;
 const retirementBase=noStage?progress:d;
 const retirementBaseRaw=noStage?approvedProgressRaw:approvedDeletedRaw;
 const validRetired=raw=>{
  const t=parse(raw,8);
  if(typeof t[4]!=='string'||t[4].length!==36||!uuid.test(t[4])||j.includes(t[4])||a.includes(t[4])||[progress[4],next?.[4],d?.[4]].includes(t[4])||historicalIds.has(t[4]))fail();
  const n=structuredClone(retirementBase);n[4]=t[4];n[6]='retired';if(JSON.stringify(n)!==raw)fail();
 };
 if(archival&&(!eq(plan.rows.map(r=>r[0]),[j[10]])||retirementBase[7].some(r=>r[3]!=='deleted')))fail();
 if(retired)validRetired(approvedRetiredRaw);
 let expected={...empty,'abandon-progress':[[intentId,deleted?approvedDeletedRaw:deleteIntent?approvedDeleteIntentRaw:approvedProgressRaw]],'abandon-witness':[[intentId,approvedWitnessRaw]],
  'source-intent':[[intentId,terminalIntent]],'unresolved-index':plan.rows};
 const archived=raw=>({...expected,'abandon-archive':[[intentId,terminalIntent]],'abandon-progress':[[intentId,raw]],'source-intent':[],'unresolved-index':[]});
 if(retired)expected=archived(approvedRetiredRaw);
 const inspector=createSourceIntentInspector(common);
 function checkDb(){if(!db||db.name!==registryName||db.version!==1||!eq(Array.from(db.objectStoreNames),stores))fail();}
 checkDb();
 async function read(replacement){
  live();checkDb();
  const tx=db.transaction(stores,replacement===undefined?'readonly':'readwrite',replacement===undefined?undefined:{durability:'strict'});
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
    if(keys.length!==values.length||keys.length>(subsequent?256:1)||keys.some(k=>subsequent&&n==='scope-anchor'?(!Array.isArray(k)||k.length!==3||k.some(v=>typeof v!=='string')):typeof k!=='string')||values.some(v=>typeof v!=='string')||new Set(keys.map(k=>JSON.stringify(k))).size!==keys.length)fail();
    const rows=keys.map((k,i)=>[k,values[i]]);
    if(subsequent)rows.sort(([a],[b])=>JSON.stringify(a)<JSON.stringify(b)?-1:JSON.stringify(a)>JSON.stringify(b)?1:0);
    return [n,rows];
   })));
   if(replacement!==undefined){
    if((!acknowledging&&!retiring)||!eq(rows,expected))fail();live();
    const writes=[req(handles['abandon-progress'].put(replacement,intentId))];
    if(retiring)writes.push(req(handles['abandon-archive'].add(terminalIntent,intentId)),
     req(handles['source-intent'].delete(intentId)),req(handles['unresolved-index'].delete(j[10])));
    await Promise.all(writes);
   }
   await done;live();checkDb();return rows;
  }catch(e){abort();await done.catch(()=>{});throw e;}
  finally{owner.signal.removeEventListener('abort',abort);}
 }
 let consumed=false;
 async function run(){
  if(consumed)fail();consumed=true;live();
  const claim=JSON.stringify([j[10],intentId]);
  if(removing){
   if(removalClaims.has(claim))fail();
   let used=removalAttempts.get(vaultDb);if(!used){used=new Set();removalAttempts.set(vaultDb,used);}
   if(used.has(intentId))fail();used.add(intentId);removalClaims.add(claim);
  }
  if(acknowledging){
   if(ackClaims.has(claim))fail();
   let used=ackAttempts.get(db);if(!used){used=new Set();ackAttempts.set(db,used);}
   const key=JSON.stringify([intentId,approvedDeleteIntentRaw]);
   if(used.has(key))fail();used.add(key);ackClaims.add(claim);
  }
  if(retiring){
   if(retireClaims.has(claim))fail();
   let used=retireAttempts.get(db);if(!used){used=new Set();retireAttempts.set(db,used);}
   const key=JSON.stringify([intentId,retirementBaseRaw]);
   if(used.has(key))fail();used.add(key);retireClaims.add(claim);
  }
  try{
  let retainedSourceReceiptsRaw,priorCursorDigest=null;
  if(subsequent){
   const validator=await createSubsequentSourceAdmission({...common,subsequentAbandonInspection:true,subsequentAbandonArchiveInspection:archival});
   await validator.verifyPrior(common.priorRegistryRaw,common.priorPhysicalRaw);
   const history=JSON.parse(common.priorRegistryRaw);
   for(const [,raw] of history['completion-witness']){
    const w=JSON.parse(raw);for(const k of [w[6],w[8],w[11],...w[12].flatMap(d=>[d[2],d[3],d[4],d[12]])])historicalIds.add(k);
   }
   for(const [,raw] of history['completion-progress'])historicalIds.add(JSON.parse(raw)[4]);
   for(const k of JSON.parse(priorCursorRaw).slice(8,11))historicalIds.add(k);
   if(historicalIds.has(a[4])||historicalIds.has(progress[4])||(deleteIntent&&historicalIds.has(next[4]))||(deleted&&historicalIds.has(d[4])))fail();
   if(retired)validRetired(approvedRetiredRaw);
   expected=Object.fromEntries(stores.map(n=>[n,['abandon-archive','abandon-witness','abandon-progress','source-intent','unresolved-index'].includes(n)?expected[n]:history[n]]));
   retainedSourceReceiptsRaw=JSON.stringify(JSON.parse(common.priorPhysicalRaw).retainedSourceReceipts);
   priorCursorDigest=await hash(priorCursorRaw);if(priorCursorDigest!==j[17])fail();
  }
  // Internal read-only projection of the separately checked new reservation.
  // Never remove or ignore any historical row, nor expose a mutation path.
  if(admitted!==undefined){
   expected={...expected,'source-intent':admitted['source-intent'],'unresolved-index':admitted['unresolved-index']};
   if(!eq(expected,admitted))fail();
  }
  // Absence of either or both records is NOT permission to retry.
  if(!eq(await read(),expected))fail();
  const physical=await (subsequent?createSubsequentSourceObservationReader:createSourceObservationReader)({...common,db:vaultDb,retainedSourceReceiptsRaw});
  const witnessDigest=await hash(approvedWitnessRaw),terminalDigest=await hash(terminalIntent);
  const generationAnchorDigest=await hash(generationAnchorRaw);live();
  if(deleteIntent){
   // Original immutable witness was approved while stage was retained.
   // Check its metadata digest against the original plan, never fabricate
   // a present physical stage or infer a new witness from absence.
   if(await hash(tuple('h1-stage',j[3],j[9],j[5],j[22],j[19],j[23],j[20],j[24]))!==stageRow[5])fail();
   if(!eq(a.slice(0,4),j.slice(0,4))||!eq(a.slice(5,26),j.slice(5,26))||
    (a[26]==='prepared'&&terminalIntent!==preparedIntent)||
    (a[26]==='staged'&&(typeof a[4]!=='string'||a[4].length!==36||!uuid.test(a[4])||j.includes(a[4]))))fail();
  }
  let firstCopy=null;
  const approve=async q=>{live();const answer=await authorizeFixture(q);live();return answer;};
  async function check(){
   live();
   if(!eq(await read(),expected))fail();
   const fact=await physical();
   if(![0,1].includes(fact.fact)||((acknowledging||deleted||noStage)&&fact.fact!==0))fail();
   // A missing formerly retained stage is legal only with the exact
   // separately approved delete-intent progress. Inspect actual fact 0
   // against the original prepared plan, never against invented bytes.
   const checkIntent=deleteIntent&&fact.fact===0?preparedIntent:terminalIntent;
   const revision=globalThis.crypto.randomUUID();if(historicalIds.has(revision))fail();
   const local=await inspector.inspect(checkIntent,fact.observedRaw,revision);
   if(local.expectedIntent!==checkIntent||!['blocked-storage-step','source-intent-only-proposal'].includes(local.status)||
    (!deleteIntent&&a[26]==='staged'&&fact.fact!==1))fail();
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
   const observed=JSON.parse(fact.observedRaw),stageDigest=fact.fact===1?await hash(observed.stage):deleteIntent?stageRow[5]:null;
   if(deleteIntent&&stageDigest!==stageRow[5])fail();
   const row=[j[9],j[10],j[5],r.baselineRecordDigest,r.baselineMarkerDigest,stageDigest,
    null,null,null,null,null,priorCursorDigest,r.recoverySourceDigest];
   const witness=tuple('h1-abandon-witness','source',p.scopeId,p.profileId,p.roleId,intentId,a[4],terminalDigest,[row]);
   const artifacts=stageDigest===null?[]:[[j[10],j[5],stageDigest,'retained']];
   if(witness!==approvedWitnessRaw||
    tuple('h1-abandon-progress',intentId,progress[4],witnessDigest,'prepared',artifacts)!==approvedProgressRaw||
    !eq(await physical(),fact)||!eq(await read(),expected))fail();
   live();return fact;
  }
  const before=await check();
  if(removing&&before.fact!==1)fail();
  let nextDeletedRaw;
  if(acknowledging){
   const d=structuredClone(next);d[4]=globalThis.crypto.randomUUID();
   if(typeof d[4]!=='string'||d[4].length!==36||!uuid.test(d[4])||j.includes(d[4])||a.includes(d[4])||[progress[4],next[4]].includes(d[4])||historicalIds.has(d[4]))fail();
   d[7][0][3]='deleted';nextDeletedRaw=JSON.stringify(d);
  }
  let nextRetiredRaw;
  if(retiring){
   const t=structuredClone(retirementBase);t[4]=globalThis.crypto.randomUUID();t[6]='retired';
   nextRetiredRaw=JSON.stringify(t);validRetired(nextRetiredRaw);
  }
  const request=Object.freeze({action:retiring?(subsequent?(noStage?'retire-subsequent-source-abandon-no-stage':'retire-subsequent-source-abandon'):noStage?'retire-first-source-abandon-no-stage':'retire-first-source-abandon'):retired?(subsequent?(noStage?'readback-subsequent-source-abandon-retired-no-stage':'readback-subsequent-source-abandon-retired'):noStage?'readback-first-source-abandon-retired-no-stage':'readback-first-source-abandon-retired'):acknowledging?(subsequent?'ack-subsequent-source-abandon-stage-deleted':'ack-first-source-abandon-stage-deleted'):deleted?(subsequent?'readback-subsequent-source-abandon-deleted':'readback-first-source-abandon-deleted'):removing?(subsequent?'remove-subsequent-source-abandon-stage':'remove-first-source-abandon-stage'):deleteIntent?(subsequent?'readback-subsequent-source-abandon-delete-intent':'readback-first-source-abandon-delete-intent'):subsequent?'readback-subsequent-source-abandon':'readback-first-source-abandon',epoch,intentId,terminalIntent,
   ...(subsequent?{priorRegistryRaw:common.priorRegistryRaw,priorPhysicalRaw:common.priorPhysicalRaw,priorCursorRaw}:{}),
   generationAnchorDigest,recoveryCopyId:common.recoveryCopyId,registry:JSON.stringify(expected),
   observations:before.observedRaw,witness:approvedWitnessRaw,progress:approvedProgressRaw,witnessDigest,
   ...(deleteIntent?{deleteIntentProgress:approvedDeleteIntentRaw,stagePresent:before.fact===1}:{}),
   ...(acknowledging?{nextDeletedProgress:nextDeletedRaw}:deleted?{deletedProgress:approvedDeletedRaw}:{}),
   ...(noStage?{stagePresent:false,positiveNoStage:true}:{}),
   ...(archival?{archiveKey:intentId,archiveRaw:terminalIntent,archiveDigest:terminalDigest,
    ...(retiring?{nextRetiredProgress:nextRetiredRaw}:{retiredProgress:approvedRetiredRaw})}:{})});
  if(await approve(request)!==request)fail();
  if(!eq(await check(),before))fail();live();
  if(removing){
   const access=await (subsequent?createSubsequentSourceAbandonStageAccess:createSourceAbandonStageAccess)({...common,db:vaultDb,retainedSourceReceiptsRaw,async authorizeFixture(q){
    live();
    if(q.action!==(subsequent?'remove-abandoned-subsequent-source-stage-physical':'remove-abandoned-source-stage-physical')||q.intentId!==intentId||q.operationId!==j[5]||q.epoch!==epoch||q.observations!==before.observedRaw||
     (subsequent&&(q.priorCursorRaw!==priorCursorRaw||q.retainedSourceReceiptsRaw!==retainedSourceReceiptsRaw))||
     !eq(await read(),expected))fail();
    live();return q;
   }});
   const after=await access.remove(before);
   if(after.fact!==0||!eq(await check(),after))fail();live();
   return Object.freeze({status:subsequent?'subsequent-source-abandon-stage-removed-unacknowledged':'source-abandon-stage-removed-unacknowledged',witnessDigest});
  }
  if(acknowledging){
   // Only the exact progress revision changes. Physical absence and all
   // evidence were reverified; no physical operation or index release.
   if(!eq(await physical(),before))fail();live();
   await read(nextDeletedRaw);
   expected={...expected,'abandon-progress':[[intentId,nextDeletedRaw]]};
   if(!eq(await check(),before))fail();live();
   return Object.freeze({status:subsequent?'subsequent-source-abandon-stage-deleted-acknowledged':'source-abandon-stage-deleted-acknowledged',witnessDigest,progress:nextDeletedRaw});
  }
  if(retiring){
   if(!eq(await physical(),before))fail();live();
   await read(nextRetiredRaw);
   expected=archived(nextRetiredRaw);
   if(!eq(await check(),before))fail();live();
   return Object.freeze({status:subsequent?(noStage?'subsequent-source-abandon-no-stage-retired':'subsequent-source-abandon-retired'):noStage?'source-abandon-no-stage-retired':'source-abandon-retired',witnessDigest,progress:nextRetiredRaw});
  }
  if(retired)return Object.freeze({status:subsequent?(noStage?'subsequent-source-abandon-no-stage-retired-readback':'subsequent-source-abandon-retired-readback'):noStage?'source-abandon-no-stage-retired-readback':'source-abandon-retired-readback',witnessDigest});
  if(deleted)return Object.freeze({status:subsequent?'subsequent-source-abandon-deleted-readback':'source-abandon-deleted-readback',witnessDigest});
  if(subsequent)return Object.freeze({status:deleteIntent?(before.fact===1?'subsequent-source-abandon-delete-intent-stage-retained':'subsequent-source-abandon-delete-intent-stage-absent'):'subsequent-source-abandon-readback-retained',witnessDigest});
  // Readback only; absence is observed, not a durable deletion ACK.
  return Object.freeze({status:deleteIntent?(before.fact===1?'source-abandon-delete-intent-stage-retained':'source-abandon-delete-intent-stage-absent'):'source-abandon-readback-retained',witnessDigest});
  }finally{if(removing)removalClaims.delete(claim);if(acknowledging)ackClaims.delete(claim);if(retiring)retireClaims.delete(claim);}
 }
 return Object.freeze(removing||acknowledging||retiring?{run}:{inspect:run});
}

// Bounded synthetic admission after exactly one verified subsequent abandon.
// Not a general archive reader, source handle, or continuation capability.
const freshAdmissionClaims=new Set(),freshAdmissionAttempts=new WeakMap();
export function createSourceAdmissionAfterSubsequentAbandon(args){return createFreshAdmission(args,false);}
export function createSourceAdmissionAfterSubsequentAbandonReadback(args){return createFreshAdmission(args,true);}
function createFreshAdmission(args,readback){
 const {db,vaultDb,profile,profiles,coordinator,handle,epoch,preparedIntent,authorizeFixture}=args;
 const p=requireVerifiedProfile(profile),owner=coordinator.inspect(handle);
 const live=()=>{coordinator.assertCurrent(handle,epoch);if(coordinator.inspect(handle).profile!==p)fail();};
 live();
 if(args.archiveFixture!==true||args.completionRegistry!==true||typeof authorizeFixture!=='function'||
  args.positiveInitialCursorAbsence!==false||!args.abandoned||typeof args.abandoned!=='object'||
  args.subsequentAbandonInspection!==undefined||args.subsequentAbandonArchiveInspection!==undefined||
  (readback?typeof args.approvedAdmissionRaw!=='string':args.approvedAdmissionRaw!==undefined))fail();
 const approvedAdmissionRaw=args.approvedAdmissionRaw;
 const common={...args,profiles:Object.freeze([...profiles]),expectedBinding:Object.freeze([...args.expectedBinding])};
 const old={...args.abandoned,db,vaultDb,profile:p,profiles:common.profiles,coordinator,handle,epoch,
  archiveFixture:true,completionRegistry:true,authorizeFixture};
 const j=parse(preparedIntent,27),b=parse(old.preparedIntent,27),t=parse(old.terminalIntent,27);
 const witness=parse(old.approvedWitnessRaw,11),g=parse(old.approvedProgressRaw,8),r=parse(old.approvedRetiredRaw,8);
 if(j[26]!=='prepared'||b[26]!=='prepared'||!eq(j.slice(6,15),b.slice(6,15))||
  j[16]!==b[16]||j[17]!==b[17]||!eq(j.slice(19,22),b.slice(19,22))||
  common.priorCursorRaw!==old.priorCursorRaw||common.expectedScopeAnchor!==old.expectedScopeAnchor||
  common.expectedVaultAnchor!==old.expectedVaultAnchor||old.positiveInitialCursorAbsence!==false)fail();
 const noStage=witness[10]?.[0]?.[5]===null;
 const retiredReadback=noStage?createSubsequentSourceAbandonNoStageRetiredReadback:createSubsequentSourceAbandonRetiredReadback;
 const oldIds=new Set([...b,...t,g[4],r[4]]);
 if(!noStage){oldIds.add(parse(old.approvedDeleteIntentRaw,8)[4]);oldIds.add(parse(old.approvedDeletedRaw,8)[4]);}
 const allocated=[j[3],j[4],j[5],j[18],...(j[25]==='changed'?[j[22],j[23]]:[])];
 if(new Set(allocated).size!==allocated.length||allocated.some(v=>oldIds.has(v)))fail();
 const stores=['abandon-archive',...baseStores];
 const historical=JSON.parse(old.priorRegistryRaw);
 const before=Object.fromEntries(stores.map(n=>[n,n==='abandon-archive'?[[b[3],old.terminalIntent]]:
  n==='abandon-witness'?[[b[3],old.approvedWitnessRaw]]:n==='abandon-progress'?[[b[3],old.approvedRetiredRaw]]:historical[n]]));
 const plan=createAdmissionValidator(common.profiles).check(Object.fromEntries(baseStores.map(n=>[n,[]])),'source-intent',preparedIntent,p);
 const after={...before,'source-intent':[[plan.intentId,preparedIntent]],'unresolved-index':plan.rows};
 const expected=readback?after:before;
 function checkDb(){if(!db||db.name!==registryName||db.version!==1||!eq(Array.from(db.objectStoreNames),stores))fail();}
 checkDb();
 async function read(write=false){
  live();checkDb();
  const tx=db.transaction(stores,write?'readwrite':'readonly',write?{durability:'strict'}:undefined);
  const done=new Promise((resolve,reject)=>{tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error||new Error('H1-opname afgebroken.'));});done.catch(()=>{});
  const abort=()=>{try{tx.abort();}catch{}};
  owner.signal.addEventListener('abort',abort,{once:true});
  try{
   live();
   const s=Object.fromEntries(stores.map(n=>[n,tx.objectStore(n)]));
   if(Object.values(s).some(v=>v.keyPath!==null||v.autoIncrement))fail();
   const rows=Object.fromEntries(await Promise.all(stores.map(async n=>{
    const [keys,values]=await Promise.all([req(s[n].getAllKeys()),req(s[n].getAll())]);
    if(keys.length!==values.length||keys.length>256||keys.some(k=>n==='scope-anchor'?(!Array.isArray(k)||k.length!==3||k.some(v=>typeof v!=='string')):typeof k!=='string')||
     values.some(v=>typeof v!=='string')||new Set(keys.map(k=>JSON.stringify(k))).size!==keys.length)fail();
    return [n,keys.map((k,i)=>[k,values[i]]).sort(([a],[b])=>JSON.stringify(a)<JSON.stringify(b)?-1:JSON.stringify(a)>JSON.stringify(b)?1:0)];
   })));
   if(write){
    if(readback||!eq(rows,before))fail();live();
    await Promise.all([req(s['source-intent'].add(preparedIntent,plan.intentId)),...plan.rows.map(([id,raw])=>req(s['unresolved-index'].add(raw,id)))]);
   }
   await done;live();checkDb();return rows;
  }catch(e){abort();await done.catch(()=>{});throw e;}finally{owner.signal.removeEventListener('abort',abort);}
 }
 let consumed=false;
 async function run(){
  if(consumed||(!readback&&freshAdmissionClaims.has(plan.intentId)))fail();consumed=true;live();
  if(!readback)freshAdmissionClaims.add(plan.intentId);
  try{
   if(!readback){
    let used=freshAdmissionAttempts.get(db);if(!used){used=new Set();freshAdmissionAttempts.set(db,used);}
    if(used.has(plan.intentId))fail();used.add(plan.intentId);
   }
   const validator=await createSubsequentSourceAdmission({...common,subsequentAbandonInspection:true,subsequentAbandonArchiveInspection:true});
   const physical=await createSourcePriorObservationReader({...common,db:vaultDb});
   async function check(){
    if(!eq(await read(),expected))fail();
    const result=await (readback?createReadback(old,noStage?'subsequent-retired-no-stage':'subsequent-retired',after):retiredReadback(old)).inspect();
    if(result.status!==(noStage?'subsequent-source-abandon-no-stage-retired-readback':'subsequent-source-abandon-retired-readback')||
     result.witnessDigest!==await hash(old.approvedWitnessRaw))fail();
    const actual=await physical();
    if(actual!==old.priorPhysicalRaw)fail();
    await validator.verifyPrior(old.priorRegistryRaw,actual);
    if(!eq(await read(),expected)||await physical()!==actual)fail();live();
    return actual;
   }
   const actual=await check();
   const request=Object.freeze({action:'admit-source-after-subsequent-abandon',epoch,intentId:plan.intentId,
    abandonedIntentId:b[3],abandonedTerminal:old.terminalIntent,abandonWitness:old.approvedWitnessRaw,
    retiredProgress:old.approvedRetiredRaw,preparedIntent,binding:common.expectedBinding,
    priorCursorRaw:common.priorCursorRaw,expectedScopeAnchor:common.expectedScopeAnchor,expectedVaultAnchor:common.expectedVaultAnchor,
    registry:JSON.stringify(before),observations:actual});
   if(readback){
    // The independently captured canonical request is fixture evidence,
    // not a serialized owner capability. Current epoch is checked live.
    if(JSON.stringify(request)!==approvedAdmissionRaw)fail();
    const q=Object.freeze({...request,action:'readback-source-admission-after-subsequent-abandon',approvedAdmissionRaw,registry:JSON.stringify(after)});
    if(await authorizeFixture(q)!==q)fail();live();
    if(await check()!==actual)fail();
    return Object.freeze({status:'source-prepared-after-subsequent-abandon-readback',intentId:plan.intentId,intent:preparedIntent});
   }
   if(await authorizeFixture(request)!==request)fail();live();
   if(await check()!==actual)fail();
   await read(true);
   if(!eq(await read(),after)||await physical()!==actual)fail();live();
   return Object.freeze({status:'source-prepared-after-subsequent-abandon',intentId:plan.intentId,intent:preparedIntent});
  }finally{if(!readback)freshAdmissionClaims.delete(plan.intentId);}
 }
 return Object.freeze(readback?{inspect:run}:{run});
}
