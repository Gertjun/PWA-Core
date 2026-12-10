// Isolated H1 journal-only acknowledgement. Not a production coordinator.
// The original plan, prior snapshot digests and read-only observation provider
// are trusted synthetic fixture inputs, not independent authority or auth.
import {requireVerifiedProfile,registryName} from './profile.js';
import {createAdmissionValidator} from './admission-index.js';
import {createGroupWriteInspector} from './journal-recovery.js';
import {verifyRetiredInventory} from './retired-history.js';
const baseStores=['abandon-progress','journal','source-intent','unresolved-index'];
const extendedStores=['abandon-progress','completion-progress','completion-witness','journal','scope-anchor','source-intent','unresolved-index','vault-anchor'];
const ordered=rows=>[...rows].sort(([a],[b])=>JSON.stringify(a)<JSON.stringify(b)?-1:JSON.stringify(a)>JSON.stringify(b)?1:0);
const claims=new Set();
const fail=()=>{throw new Error('H1-journaalbevestiging geweigerd.');};
const tuple=(tag,...tail)=>JSON.stringify(['pwa-core',tag,1,...tail]);
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
function request(req){return new Promise((resolve,reject)=>{req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});}
async function scan(handles,stores,extended){
 const entries=await Promise.all(stores.map(async name=>{
  const [keys,values]=await Promise.all([request(handles[name].getAllKeys()),request(handles[name].getAll())]);
  if(keys.length!==values.length||keys.some(k=>extended&&name==='scope-anchor'?(!Array.isArray(k)||k.length!==3||k.some(v=>typeof v!=='string')):typeof k!=='string')||values.some(v=>typeof v!=='string'))fail();
  if(new Set(keys.map(k=>JSON.stringify(k))).size!==keys.length)fail();
  const rows=keys.map((k,i)=>[k,values[i]]);
  return [name,extended?ordered(rows):rows];
 }));
 return Object.fromEntries(entries);
}
export function createJournalAcknowledgement(args){return createAcknowledgement(args,null);}
 // Trusted fresh-only subsequent composition passes its exact verified
 // pre-admission snapshot. Not a standalone dispatch/recovery permission.
export function createSubsequentJournalAcknowledgement(args,retiredSnapshotRaw){
 if(typeof retiredSnapshotRaw!=='string')fail();
 return createAcknowledgement(args,retiredSnapshotRaw);
}
function createAcknowledgement({db,profiles,profile,coordinator,handle,epoch,preparedJournal,baselineRaw,readObservations},retiredSnapshotRaw){
 const extended=retiredSnapshotRaw!==null,stores=extended?extendedStores:baseStores;
 const retired=extended?JSON.parse(retiredSnapshotRaw):null;
 if(extended&&(!retired||Object.getPrototypeOf(retired)!==Object.prototype||
  !equal(Object.keys(retired),stores)||!equal(JSON.stringify(retired),retiredSnapshotRaw)))fail();
 const scanAll=handles=>scan(handles,stores,extended);
 const p=requireVerifiedProfile(profile);
 const owner=coordinator.inspect(handle);
 coordinator.assertCurrent(handle,epoch);
 if(owner.profile!==p||typeof readObservations!=='function'||!Array.isArray(profiles)||!profiles.includes(p))fail();
 if(!db||db.name!==registryName||db.version!==1||!equal(Array.from(db.objectStoreNames),stores))fail();
 const catalog=Object.freeze([...profiles]);
 const validator=createAdmissionValidator(catalog);
 const inspector=createGroupWriteInspector(p,preparedJournal,baselineRaw);
 const intentId=JSON.parse(preparedJournal)[3];
 const ownRows=p.required.map(ref=>{
  const d=p.domains.find(x=>x.domainRef===ref);
  return [d.vaultId,tuple('h1-unresolved-owner',d.vaultId,intentId,'group',p.scopeId,p.profileId,p.roleId,ref)];
 });
 const ownKeys=new Set(ownRows.map(r=>r[0]));
 // Reuse the prepared admission validator without accepting a progressed
 // journal as a new operation. Only the exact original admitted intent may
 // be projected out, after verifying all its actual physical-index entries.
 // Other unsupported progressed/abandon states conservatively block.
 function verifyRegistry(snapshot,expectedRaw){
  if(extended){
   const exact={...retired,journal:[[intentId,expectedRaw]],'unresolved-index':ordered(ownRows)};
   if(!equal(snapshot,exact))fail();
   return;
  }
  const found=snapshot.journal.filter(([k])=>k===intentId);
  if(found.length!==1||found[0][1]!==expectedRaw)fail();
  const actual=snapshot['unresolved-index'].filter(([k])=>ownKeys.has(k));
  if(actual.length!==ownRows.length||ownRows.some(([k,v])=>!actual.some(([a,b])=>a===k&&b===v)))fail();
  const rest={...snapshot,journal:snapshot.journal.filter(([k])=>k!==intentId),
   'unresolved-index':snapshot['unresolved-index'].filter(([k])=>!ownKeys.has(k))};
  const proposed=validator.check(rest,'journal',preparedJournal,p);
  if(proposed.intentId!==intentId||!equal(proposed.rows,ownRows))fail();
 }
 async function transaction(mode,body){
  coordinator.assertCurrent(handle,epoch);
  if(!db||db.name!==registryName||db.version!==1||!equal(Array.from(db.objectStoreNames),stores))fail();
  const tx=db.transaction(stores,mode,mode==='readwrite'?{durability:'strict'}:undefined);
  const done=new Promise((resolve,reject)=>{
   tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error||new Error('H1-journaaltransactie afgebroken.'));
  });
  done.catch(()=>{});
  const abort=()=>{try{tx.abort();}catch{}};
  owner.signal.addEventListener('abort',abort,{once:true});
  try{
   coordinator.assertCurrent(handle,epoch);
   const handles=Object.fromEntries(stores.map(n=>[n,tx.objectStore(n)]));
   if(Object.values(handles).some(s=>s.keyPath!==null||s.autoIncrement))fail();
   const result=await body(handles);await done;
   coordinator.assertCurrent(handle,epoch);return result;
  }catch(error){abort();await done.catch(()=>{});throw error;}
  finally{owner.signal.removeEventListener('abort',abort);}
 }
 async function serial(body){
  coordinator.assertCurrent(handle,epoch);
  if(claims.has(intentId))fail();
  claims.add(intentId);
  try{return await body();}finally{claims.delete(intentId);}
 }
 async function proposal(expectedRaw){
  coordinator.assertCurrent(handle,epoch);
  const snapshot=await transaction('readonly',scanAll);
  verifyRegistry(snapshot,expectedRaw);
  if(extended)await verifyRetiredInventory(retired,catalog);
  // Only the trusted serial coordinator may provide observed storage bytes.
  // Never run a domain mutator here. Hashing stays outside IDB transactions.
  const observed=await readObservations();
  coordinator.assertCurrent(handle,epoch);
  const result=await inspector.inspect(expectedRaw,observed,globalThis.crypto.randomUUID());
  coordinator.assertCurrent(handle,epoch);
  if(extended&&!equal(await transaction('readonly',scanAll),snapshot))fail();
  return {snapshot,result,observed};
 }
 const attempted=new Set();
 return Object.freeze({
  async inspect(expectedJournal){return serial(async()=> (await proposal(expectedJournal)).result);},
  async acknowledge(expectedJournal){return serial(async()=>{
   if(typeof expectedJournal!=='string'||attempted.has(expectedJournal))fail();
   attempted.add(expectedJournal);
   const {snapshot,result,observed}=await proposal(expectedJournal);
   if(result.status!=='journal-only-proposal')return Object.freeze({status:result.status});
   if(extended&&await readObservations()!==observed)fail();
   await transaction('readwrite',async handles=>{
    const current=await scanAll(handles);
    // Compare the entire verified fixture inventory. Unrelated concurrent
    // changes may conservatively cause denial; never silently refresh/retry.
    if(!equal(current,snapshot))fail();
    verifyRegistry(current,result.expectedJournal);
    coordinator.assertCurrent(handle,epoch);
    await request(handles.journal.put(result.nextJournal,intentId));
   });
   const after=await transaction('readonly',scanAll);
   verifyRegistry(after,result.nextJournal);
   if(extended&&await readObservations()!==observed)fail();
   coordinator.assertCurrent(handle,epoch);
   // No group success, mutation permission, retirement, or index release.
   return Object.freeze({status:'journal-acknowledged',journal:result.nextJournal});
  });}
 });
}
