// Isolated fresh-only ordinary single-vault group-write composition.
// The caller and authorization callback are trusted synthetic fixture inputs.
// Neither locks nor the admission record prove real authentication or authority.
// A previously admitted intent cannot be resumed by this writer.
import {requireVerifiedProfile} from './profile.js';
import {snapshotDigest} from './snapshot-codec.js';
import {createAdmissionRegistry} from './admission-index.js';
import {createVaultTransaction} from './vault-transaction.js';
import {createPhysicalJournal} from './physical-journal.js';

const fail=()=>{throw new Error('H1-bewerking geblokkeerd; expliciete herstelcontrole vereist.');};
function exact(v,keys){
 if(!v||Object.getPrototypeOf(v)!==Object.prototype||Reflect.ownKeys(v).length!==keys.length)fail();
 for(const k of keys){
  const d=Object.getOwnPropertyDescriptor(v,k);
  if(!d||!d.enumerable||!Object.hasOwn(d,'value'))fail();
 }
}
function copyInputs(baseline,candidate){
 exact(baseline,['version','revision','state','snapshot','migrationId','sourceKind']);
 for(const s of [baseline.snapshot,candidate]){
  exact(s,['envelope','sync','device','deviceId']);
  if(typeof s.envelope!=='string'||['sync','device','deviceId'].some(k=>s[k]!==null&&typeof s[k]!=='string'))fail();
 }
 return [structuredClone(baseline),structuredClone(candidate)];
}

export function createFreshGroupWrite({db,vaultDb,profiles,profile,coordinator,handle,epoch,preparedJournal,baseline,candidate,authorizeFixture}){
 const p=requireVerifiedProfile(profile),owner=coordinator.inspect(handle);
 coordinator.assertCurrent(handle,epoch);
 if(owner.profile!==p||p.required.length!==1||!Array.isArray(profiles)||!profiles.includes(p)||
    typeof authorizeFixture!=='function'||typeof preparedJournal!=='string')fail();
 const catalog=Object.freeze([...profiles]);
 const [old,next]=copyInputs(baseline,candidate);
 const domain=p.domains.find(d=>d.domainRef===p.required[0]);
 const admission=createAdmissionRegistry({db,profiles:catalog,coordinator});
 let started=false;
 async function permit(step,raw){
  coordinator.assertCurrent(handle,epoch);
  // A fresh object binds this synthetic affirmative decision to precisely one
  // step, journal and live epoch. Echoing it is NOT real authentication.
  const challenge=Object.freeze({step,journal:raw,epoch,scopeId:p.scopeId,profileId:p.profileId,roleId:p.roleId,domainRef:domain.domainRef,vaultId:domain.vaultId});
  if(await authorizeFixture(challenge)!==challenge)fail();
  coordinator.assertCurrent(handle,epoch);
 }
 return Object.freeze({async run(){
  if(started)fail();
  started=true; // consume before any await, including denied/unknown admission
  coordinator.assertCurrent(handle,epoch);
  const vault=await createVaultTransaction({db:vaultDb,profile:p,coordinator,handle,epoch,preparedJournal,baseline:old,candidate:next});
  const original=JSON.parse(preparedJournal),d=original[10][0],intent=original[3];
  const baselineRaw=JSON.stringify([[d[0],domain.vaultId,d[4],d[5],await snapshotDigest(old.snapshot)]]);
  coordinator.assertCurrent(handle,epoch);
  const physical=createPhysicalJournal({db,vaultDbs:[vaultDb],profiles:catalog,profile:p,coordinator,handle,epoch,preparedJournal,baselineRaw});
  let raw=preparedJournal;
  async function storagePreflight(step){
   await permit(step,raw);
   const observed=await physical.inspect(raw);
   coordinator.assertCurrent(handle,epoch);
   if(observed.status!=='requires-verified-storage-step'||observed.expectedJournal!==raw)fail();
  }
  async function ack(step){
   await permit(step,raw);
   const outcome=await physical.acknowledge(raw);
   coordinator.assertCurrent(handle,epoch);
   if(outcome.status!=='journal-acknowledged'||typeof outcome.journal!=='string')fail();
   raw=outcome.journal;
  }
  // No already-admitted journal is used as permission to write. An exact
  // fresh physical baseline and a new durable unique admission are mandatory.
  await permit('admit',raw);
  await vault.observe(0);
  if(await admission.admit(handle,epoch,'journal',raw)!==intent)fail();
  await storagePreflight('stage');
  await vault.stage(raw);
  await ack('stage-ack');
  await ack('enter-committing');
  await storagePreflight('promote');
  await vault.commit(raw,globalThis.crypto.randomUUID());
  await ack('commit-ack');
  await ack('domain-ack');
  await ack('complete');
  const end=await physical.inspect(raw);
  coordinator.assertCurrent(handle,epoch);
  if(end.status!=='requires-finalization'||end.expectedJournal!==raw)fail();
  // Index and artifacts remain. This is not group success or retirement.
  return Object.freeze({status:'requires-finalization',journal:raw});
 }});
}
