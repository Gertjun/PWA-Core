// Fresh-only subsequent ordinary group write. All prior retired metadata
// remains immutable until separately authorized finalization. Synthetic
// owner/fixture approvals are not actual authority or crash-recovery proof.
import {requireVerifiedProfile} from './profile.js';
import {snapshotDigest} from './snapshot-codec.js';
import {createSubsequentAdmission} from './subsequent-admission.js';
import {createSubsequentJournalAcknowledgement} from './journal-acknowledgement.js';
import {createPhysicalObservationReader} from './physical-journal.js';
import {createVaultTransaction,createTwoVaultTransactionSet} from './vault-transaction.js';
const fail=()=>{throw new Error('H1-vervolgbewerking geblokkeerd; expliciete herstelcontrole vereist.');};
function exact(v,keys){
 if(!v||Object.getPrototypeOf(v)!==Object.prototype||Reflect.ownKeys(v).length!==keys.length)fail();
 for(const k of keys){const d=Object.getOwnPropertyDescriptor(v,k);if(!d||!d.enumerable||!Object.hasOwn(d,'value'))fail();}
}
function copy(b,c){
 exact(b,['version','revision','state','snapshot','migrationId','sourceKind']);
 for(const s of [b.snapshot,c]){
  exact(s,['envelope','sync','device','deviceId']);
  if(typeof s.envelope!=='string'||['sync','device','deviceId'].some(k=>s[k]!==null&&typeof s[k]!=='string'))fail();
 }
 return [structuredClone(b),structuredClone(c)];
}
export function createSubsequentGroupWrite({db,vaultDbs,profiles,profile,coordinator,handle,epoch,preparedJournal,baselineRaw,
 expectedScopeAnchor,expectedVaultAnchors,firstScope,baselines,candidates,authorizeFixture}){
 const p=requireVerifiedProfile(profile),owner=coordinator.inspect(handle),n=p.required.length;
 coordinator.assertCurrent(handle,epoch);
 if(owner.profile!==p||![1,2].includes(n)||!Array.isArray(profiles)||!profiles.includes(p)||
  ![vaultDbs,baselines,candidates].every(a=>Array.isArray(a)&&a.length===n)||new Set(vaultDbs).size!==n||
  typeof authorizeFixture!=='function'||typeof preparedJournal!=='string'||typeof baselineRaw!=='string')fail();
 const catalog=Object.freeze([...profiles]),physicalDbs=Object.freeze([...vaultDbs]),copies=Array.from({length:n},(_,i)=>copy(baselines[i],candidates[i]));
 const domains=p.required.map(ref=>p.domains.find(d=>d.domainRef===ref)),intentId=JSON.parse(preparedJournal)[3];
 const common={db,vaultDbs:physicalDbs,profiles:catalog,profile:p,coordinator,handle,epoch,preparedJournal,baselineRaw};
 let retiredSnapshotRaw=null,started=false;
 const admission=createSubsequentAdmission({...common,expectedScopeAnchor,expectedVaultAnchors,firstScope,
  async authorizeFixture(challenge){
   if(await authorizeFixture(challenge)!==challenge)fail();
   coordinator.assertCurrent(handle,epoch);
   retiredSnapshotRaw=challenge.registry;
   return challenge;
  }
 });
 async function permit(step,raw,index=null){
  coordinator.assertCurrent(handle,epoch);
  const domain=index===null?null:domains[index];
  const challenge=Object.freeze({action:'subsequent-group-step',step,intentId,journal:raw,epoch,
   scopeId:p.scopeId,profileId:p.profileId,roleId:p.roleId,domainRef:domain?.domainRef??null,vaultId:domain?.vaultId??null,
   retiredRegistry:retiredSnapshotRaw});
  if(await authorizeFixture(challenge)!==challenge)fail();
  coordinator.assertCurrent(handle,epoch);
 }
 return Object.freeze({async run(){
  if(started)fail();started=true;
  const j=JSON.parse(preparedJournal),derived=[];
  for(const [i,d] of j[10].entries()){
   const old=copies[i][0];
   derived.push([d[0],domains[i].vaultId,old.revision,old.migrationId,await snapshotDigest(old.snapshot)]);
  }
  if(JSON.stringify(derived)!==baselineRaw)fail();
  const vault=n===1?await createVaultTransaction({...common,db:physicalDbs[0],baseline:copies[0][0],candidate:copies[0][1]}):
   await createTwoVaultTransactionSet({...common,baselines:copies.map(x=>x[0]),candidates:copies.map(x=>x[1])});
  if(n===2&&vault.baselineRaw!==baselineRaw)fail();
  if(n===1)await vault.observe(0);else await vault.observeInitial();
  const admitted=await admission.run();
  if(admitted.status!=='subsequent-prepared'||admitted.intentId!==intentId||admitted.journal!==preparedJournal||typeof retiredSnapshotRaw!=='string')fail();
  const physical=createSubsequentJournalAcknowledgement({...common,readObservations:createPhysicalObservationReader(common)},retiredSnapshotRaw);
  let raw=preparedJournal;
  async function ack(step,index=null){
   await permit(step,raw,index);
   const result=await physical.acknowledge(raw);
   coordinator.assertCurrent(handle,epoch);
   if(result.status!=='journal-acknowledged'||typeof result.journal!=='string')fail();
   raw=result.journal;
  }
  async function storage(step,index){
   await permit(step,raw,index);
   const observed=await physical.inspect(raw);
   coordinator.assertCurrent(handle,epoch);
   if(observed.status!=='requires-verified-storage-step'||observed.expectedJournal!==raw)fail();
   if(n===1){
    if(step==='stage')await vault.stage(raw);
    else await vault.commit(raw,globalThis.crypto.randomUUID());
   }else if(step==='stage')await vault.stage(index,raw);
   else await vault.commit(index,raw);
  }
  for(let i=0;i<n;i++){await storage('stage',i);await ack('stage-ack',i);}
  await ack('enter-committing');
  for(let i=0;i<n;i++){await storage('promote',i);await ack('commit-ack',i);await ack('domain-ack',i);}
  await ack('complete');
  const end=await physical.inspect(raw);
  coordinator.assertCurrent(handle,epoch);
  if(end.status!=='requires-finalization'||end.expectedJournal!==raw)fail();
  return Object.freeze({status:'requires-finalization',journal:raw});
 }});
}
