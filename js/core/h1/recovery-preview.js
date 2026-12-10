// Isolated H1 recovery preview and one-use journal-only confirmation.
// This module cannot write a vault, execute a mutator or release admission.
// A trusted synthetic authorization callback is NOT actual authentication.
import {requireVerifiedProfile} from './profile.js';
import {createPhysicalJournal} from './physical-journal.js';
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
export function createRecoveryPreview({db,vaultDbs,profiles,profile,coordinator,handle,epoch,preparedJournal,baselineRaw,authorizeFixture}){
 const p=requireVerifiedProfile(profile),owner=coordinator.inspect(handle);
 coordinator.assertCurrent(handle,epoch);
 if(owner.profile!==p||typeof authorizeFixture!=='function')fail();
 const physical=createPhysicalJournal({db,vaultDbs,profiles,profile:p,coordinator,handle,epoch,preparedJournal,baselineRaw});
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
  const challenge=Object.freeze({action,intentId,scopeId:p.scopeId,profileId:p.profileId,roleId:p.roleId,epoch,journal:raw,transition:next});
  if(await authorizeFixture(challenge)!==challenge)fail();
  coordinator.assertCurrent(handle,epoch);
 }
 return Object.freeze({
  async preview(expectedJournal){return serial(async()=>{
   active=null; // a new inspection invalidates any earlier unconsumed plan
   if(typeof expectedJournal!=='string')fail();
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
