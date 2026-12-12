// Isolated H1 recovery preview and one-use journal-only confirmation.
// This module cannot write a vault, execute a mutator or release admission.
// A trusted synthetic authorization callback is NOT actual authentication.
import {requireVerifiedProfile} from './profile.js';
import {createPhysicalJournal,createPhysicalObservationReader} from './physical-journal.js';
import {createSubsequentJournalAcknowledgement} from './journal-acknowledgement.js';
import {createAdmissionValidator} from './admission-index.js';
import {verifyRetiredInventory} from './retired-history.js';
const fail=()=>{throw new Error('H1-herstel geweigerd; nieuwe controle vereist.');};
function transition(raw){
 const a=JSON.parse(raw);
 // Ignore only the newly allocated CAS revision, not the plan or progress.
 a[4]=null;
 return JSON.stringify(a);
}
function summary(raw){
 const a=JSON.parse(raw);
 return Object.freeze({revision:a[4],phase:a[9],domains:Object.freeze(a[10].map(d=>Object.freeze({domainRef:d[0],status:d[13]})))});
}
export function createRecoveryPreview(args){return createPreview(args,false);}
export function createSubsequentRecoveryPreview(args){return createPreview(args,true);}
function createPreview(args,subsequent){
 const {db,vaultDbs,profiles,profile,coordinator,handle,epoch,preparedJournal,baselineRaw,authorizeFixture}=args;
 const p=requireVerifiedProfile(profile),owner=coordinator.inspect(handle);
 coordinator.assertCurrent(handle,epoch);
 if(owner.profile!==p||typeof authorizeFixture!=='function')fail();
 const common={db,vaultDbs,profiles,profile:p,coordinator,handle,epoch,preparedJournal,baselineRaw};
 const prior=subsequent?createRecoveryHistoryCheck(args):null;
 const physical=prior?createSubsequentJournalAcknowledgement({...common,readObservations:createPhysicalObservationReader(common)},prior.raw):createPhysicalJournal(common);
 const intentId=JSON.parse(preparedJournal)[3];
 let active=null,busy=false;
 const attempted=new Set();
 async function serial(body){
  coordinator.assertCurrent(handle,epoch);
  if(busy)fail();
  busy=true;
  try{return await body();}finally{busy=false;}
 }
 async function permit(action,raw,next=null){
  coordinator.assertCurrent(handle,epoch);
  const challenge=Object.freeze({action,intentId,scopeId:p.scopeId,profileId:p.profileId,roleId:p.roleId,epoch,journal:raw,transition:next,
   ...(prior?{retiredRegistry:prior.raw,preparedJournal,baselineRaw,scopeAnchor:prior.scopeAnchor,vaultAnchors:prior.vaultAnchors}:{})});
  if(await authorizeFixture(challenge)!==challenge)fail();
  coordinator.assertCurrent(handle,epoch);
 }
 return Object.freeze({
  async preview(expectedJournal){return serial(async()=>{
   active=null; // a new inspection invalidates any earlier unconsumed plan
   if(typeof expectedJournal!=='string')fail();
   if(prior)await prior.verify(expectedJournal);
   await permit('inspect-recovery',expectedJournal);
   const observed=await physical.inspect(expectedJournal);
   coordinator.assertCurrent(handle,epoch);
   if(observed.expectedJournal!==expectedJournal)fail();
   if(observed.status==='requires-verified-storage-step'){
    // An aligned state does not establish that a previous dispatch never
    // happened. Do not offer a write or infer permission from absence.
    return Object.freeze({status:'blocked-storage-step',current:summary(expectedJournal)});
   }
   if(observed.status==='requires-finalization'){
    return Object.freeze({status:'requires-finalization',current:summary(expectedJournal)});
   }
   if(observed.status!=='journal-only-proposal'||attempted.has(expectedJournal))fail();
   const token=Object.freeze({});
   active={token,raw:expectedJournal,next:transition(observed.nextJournal)};
   return Object.freeze({status:'journal-only-preview',token,current:summary(expectedJournal),
    next:summary(active.next)});
  });},
  async confirm(token){return serial(async()=>{
   if(!active||active.token!==token)fail();
   const plan=active;active=null; // consume before approval, read, or write
   if(attempted.has(plan.raw))fail();
   attempted.add(plan.raw);
   if(prior)await prior.verify(plan.raw);
   await permit('confirm-recovery-journal',plan.raw,plan.next);
   const observed=await physical.inspect(plan.raw);
   coordinator.assertCurrent(handle,epoch);
   if(observed.status!=='journal-only-proposal'||observed.expectedJournal!==plan.raw||
      transition(observed.nextJournal)!==plan.next)fail();
   // This existing CAS independently rereads physical evidence and exact
   // registry state. For this exact journal the legal next vector is unique.
   const result=await physical.acknowledge(plan.raw);
   coordinator.assertCurrent(handle,epoch);
   if(result.status!=='journal-acknowledged'||transition(result.journal)!==plan.next)fail();
   return Object.freeze({status:'journal-acknowledged',journal:result.journal});
  });},
  async cancel(token){return serial(async()=>{
   if(!active||active.token!==token)fail();
   active=null;
   return Object.freeze({status:'cancelled'});
  });}
 });
}

// Pure consistency check against the exact trusted fixture evidence from
// fresh admission. This is NOT a durable external provenance mechanism.
// Never derive genesis, original plan or independent rollback protection
// from the current registry alone.
function createRecoveryHistoryCheck({profile,profiles,preparedJournal,baselineRaw,retiredSnapshotRaw,
 expectedScopeAnchor,expectedVaultAnchors,firstScope}){
 const p=requireVerifiedProfile(profile),catalog=Object.freeze([...profiles]);
 const stores=['abandon-progress','completion-progress','completion-witness','journal','scope-anchor','source-intent','unresolved-index','vault-anchor'];
 const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 if(typeof retiredSnapshotRaw!=='string'||typeof firstScope!=='boolean'||(expectedScopeAnchor===null)!==firstScope||
  (!firstScope&&typeof expectedScopeAnchor!=='string')||!Array.isArray(expectedVaultAnchors)||
  expectedVaultAnchors.length!==p.required.length||Array.from(expectedVaultAnchors).some(a=>typeof a!=='string'))fail();
 const prior=JSON.parse(retiredSnapshotRaw),vaultAnchors=Object.freeze([...expectedVaultAnchors]);
 if(!prior||Object.getPrototypeOf(prior)!==Object.prototype||!eq(Object.keys(prior),stores)||
  JSON.stringify(prior)!==retiredSnapshotRaw||stores.some(n=>!Array.isArray(prior[n])))fail();
 const j=JSON.parse(preparedJournal),baseline=JSON.parse(baselineRaw),scope=[p.scopeId,p.profileId,p.roleId];
 const vaultIds=p.required.map(ref=>p.domains.find(d=>d.domainRef===ref).vaultId);
 createAdmissionValidator(catalog).check({'abandon-progress':[],journal:[],'source-intent':[],'unresolved-index':[]},'journal',preparedJournal,p);
 const historicalIds=new Set(),planIds=[j[3],j[4],...j[10].flatMap(d=>[d[1],d[6],d[7]])];
 for(const [,raw] of prior['completion-witness']){
  const w=JSON.parse(raw);
  for(const id of [w[6],w[8],w[11],...w[12].flatMap(d=>[d[2],d[3],d[4],d[12]])])historicalIds.add(id);
 }
 for(const [,raw] of prior['completion-progress'])historicalIds.add(JSON.parse(raw)[4]);
 const forbidden=id=>historicalIds.has(id)||j[10].some(d=>id===d[4]||id===d[5]);
 return Object.freeze({raw:retiredSnapshotRaw,scopeAnchor:expectedScopeAnchor,vaultAnchors,async verify(currentRaw){
  await verifyRetiredInventory(prior,catalog);
  if(prior['completion-witness'].length>=256||
   (prior['scope-anchor'].find(([k])=>eq(k,scope))?.[1]??null)!==expectedScopeAnchor||
   new Set(planIds).size!==planIds.length||planIds.some(forbidden))fail();
  for(const [i,vault] of vaultIds.entries()){
   const raw=prior['vault-anchor'].find(([k])=>k===vault)?.[1];
   if(raw!==vaultAnchors[i])fail();
   const anchor=JSON.parse(raw),w=JSON.parse(prior['completion-witness'].find(([k])=>k===anchor[5])?.[1]??'null');
   const row=w?.[12].find(d=>d[1]===vault);
   if(!row||row[4]!==j[10][i][4]||row[6]!==baseline[i][4])fail();
  }
  const current=JSON.parse(currentRaw),rev=current[4];
  if(forbidden(rev)||(rev===j[4]?currentRaw!==preparedJournal:planIds.includes(rev)))fail();
  // The actual journal inspector additionally checks canonical encoding,
  // full original plan identity, legal vector and independently hashed
  // observed physical bytes before any journal acknowledgement.
 }});
}
