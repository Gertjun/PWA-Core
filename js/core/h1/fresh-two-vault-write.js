// Isolated fresh-only ordinary two-required-vault group-write composition.
// No production authority, recovery dispatch or cross-database atomicity.
import {requireVerifiedProfile} from './profile.js';
import {createAdmissionRegistry} from './admission-index.js';
import {createTwoVaultTransactionSet} from './vault-transaction.js';
import {createPhysicalJournal} from './physical-journal.js';
const fail=()=>{throw new Error('H1-groepsbewerking geblokkeerd; expliciete herstelcontrole vereist.');};
function exact(v,keys){
 if(!v||Object.getPrototypeOf(v)!==Object.prototype||Reflect.ownKeys(v).length!==keys.length)fail();
 for(const k of keys){
  const d=Object.getOwnPropertyDescriptor(v,k);
  if(!d||!d.enumerable||!Object.hasOwn(d,'value'))fail();
 }
}
function copy(b,c){
 exact(b,['version','revision','state','snapshot','migrationId','sourceKind']);
 for(const s of [b.snapshot,c]){
  exact(s,['envelope','sync','device','deviceId']);
  if(typeof s.envelope!=='string'||['sync','device','deviceId'].some(k=>s[k]!==null&&typeof s[k]!=='string'))fail();
 }
 return [structuredClone(b),structuredClone(c)];
}
export function createFreshTwoVaultWrite({db,vaultDbs,profiles,profile,coordinator,handle,epoch,preparedJournal,baselines,candidates,authorizeFixture}){
 const p=requireVerifiedProfile(profile),owner=coordinator.inspect(handle);
 coordinator.assertCurrent(handle,epoch);
 if(owner.profile!==p||p.required.length!==2||!Array.isArray(profiles)||!profiles.includes(p)||
    ![vaultDbs,baselines,candidates].every(a=>Array.isArray(a)&&a.length===2)||
    new Set(vaultDbs).size!==2||typeof preparedJournal!=='string'||typeof authorizeFixture!=='function')fail();
 const catalog=Object.freeze([...profiles]),physicalDbs=Object.freeze([...vaultDbs]);
 const copies=[0,1].map(i=>copy(baselines[i],candidates[i]));
 const domains=p.required.map(ref=>p.domains.find(d=>d.domainRef===ref));
 const admission=createAdmissionRegistry({db,profiles:catalog,coordinator});
 let started=false;
 async function permit(step,raw,index=null){
  coordinator.assertCurrent(handle,epoch);
  const domain=index===null?null:domains[index];
  const challenge=Object.freeze({step,journal:raw,epoch,scopeId:p.scopeId,profileId:p.profileId,roleId:p.roleId,
    domainRef:domain?.domainRef??null,vaultId:domain?.vaultId??null});
  if(await authorizeFixture(challenge)!==challenge)fail();
  coordinator.assertCurrent(handle,epoch);
 }
 return Object.freeze({async run(){
  if(started)fail();started=true;
  const vault=await createTwoVaultTransactionSet({vaultDbs:physicalDbs,profile:p,coordinator,handle,epoch,preparedJournal,
   baselines:copies.map(x=>x[0]),candidates:copies.map(x=>x[1])});
  const physical=createPhysicalJournal({db,vaultDbs:physicalDbs,profiles:catalog,profile:p,coordinator,handle,epoch,preparedJournal,baselineRaw:vault.baselineRaw});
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
   if(step==='stage')await vault.stage(index,raw);
   else await vault.commit(index,raw);
  }
  await permit('admit',raw);
  await vault.observeInitial();
  if(await admission.admit(handle,epoch,'journal',raw)!==JSON.parse(preparedJournal)[3])fail();
  for(let i=0;i<2;i++){await storage('stage',i);await ack('stage-ack',i);}
  await ack('enter-committing');
  for(let i=0;i<2;i++){await storage('promote',i);await ack('commit-ack',i);await ack('domain-ack',i);}
  await ack('complete');
  const end=await physical.inspect(raw);
  coordinator.assertCurrent(handle,epoch);
  if(end.status!=='requires-finalization'||end.expectedJournal!==raw)fail();
  return Object.freeze({status:'requires-finalization',journal:raw});
 }});
}
