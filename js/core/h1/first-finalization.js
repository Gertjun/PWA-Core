// First and subsequent group-write completion in a preprovisioned isolated H1 registry.
// No creation/upgrade, deletion or APP entry.
// Authority and positive genesis/fresh dispatch proof remain trusted fixture inputs.
import {requireVerifiedProfile,registryName} from './profile.js';
import {createAdmissionValidator} from './admission-index.js';
import {createPhysicalObservationReader} from './physical-journal.js';
import {projectCompletionWitness} from './completion-witness.js';
import {createSubsequentCompletionContext} from './subsequent-completion-context.js';
const stores=['abandon-progress','completion-progress','completion-witness','journal','scope-anchor','source-intent','unresolved-index','vault-anchor'];
const meta=['completion-progress','completion-witness','scope-anchor','vault-anchor'];
const claims=new Set(),attempts=new WeakMap();
const fail=()=>{throw new Error('H1-afsluiting geblokkeerd; expliciete controle vereist.');};
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const req=q=>new Promise((resolve,reject)=>{q.onsuccess=()=>resolve(q.result);q.onerror=()=>reject(q.error);});
function ordered(rows){return [...rows].sort(([a],[b])=>JSON.stringify(a)<JSON.stringify(b)?-1:JSON.stringify(a)>JSON.stringify(b)?1:0);}
async function scan(s){
 const all=await Promise.all(stores.map(async name=>{
  const [keys,values]=await Promise.all([req(s[name].getAllKeys()),req(s[name].getAll())]);
  if(keys.length!==values.length||values.some(v=>typeof v!=='string'))fail();
  if(keys.some(k=>name==='scope-anchor'?(!Array.isArray(k)||k.length!==3||k.some(v=>typeof v!=='string')):typeof k!=='string'))fail();
  if(new Set(keys.map(k=>JSON.stringify(k))).size!==keys.length)fail();
  return [name,ordered(keys.map((k,i)=>[k,values[i]]))];
 }));
 return Object.fromEntries(all);
}
export function createFirstFinalization(args){return createFinalization(args,false);}
export function createSubsequentFinalization(args){return createFinalization(args,true);}
function createFinalization(args,subsequent){
 const {db,vaultDbs,profiles,profile,coordinator,handle,epoch,preparedJournal,baselineRaw,
  terminalJournal,firstScope,firstVaults,mode,authorizeFixture}=args;
 const p=requireVerifiedProfile(profile),owner=coordinator.inspect(handle);
 coordinator.assertCurrent(handle,epoch);
 if(owner.profile!==p||![1,2].includes(p.required.length)||!Array.isArray(profiles)||!profiles.includes(p)||
    (!subsequent&&(firstScope!==true||!Array.isArray(firstVaults)||firstVaults.length!==p.required.length||firstVaults.some(v=>v!==true)))||!['fresh','readback'].includes(mode)||typeof authorizeFixture!=='function')fail();
 function checkDb(){
  if(!db||db.name!==registryName||db.version!==1||!eq(Array.from(db.objectStoreNames),stores))fail();
 }
 checkDb();
 const catalog=Object.freeze([...profiles]),validator=createAdmissionValidator(catalog);
 const intentId=JSON.parse(preparedJournal)[3],scope=Object.freeze([p.scopeId,p.profileId,p.roleId]);
 const vaultIds=Object.freeze(p.required.map(ref=>p.domains.find(d=>d.domainRef===ref).vaultId));
 const empty={journal:[],'abandon-progress':[],'source-intent':[],'unresolved-index':[]};
 const admission=validator.check(empty,'journal',preparedJournal,p);
 const ownRows=ordered(admission.rows);
 const context=subsequent?createSubsequentCompletionContext(args):null;
 const previous=()=>context.priorAtTerminal([[intentId,terminalJournal]],ownRows);
 const readPhysical=createPhysicalObservationReader({vaultDbs,profile:p,coordinator,handle,epoch,preparedJournal});
 function base(s){
  // This first component deliberately supports just the one unresolved
  // group and no foreign/unknown registry state. No history inferred absent.
  if(!eq(s.journal,[[intentId,terminalJournal]])||s['abandon-progress'].length||s['source-intent'].length||
     !eq(s['unresolved-index'],ownRows))fail();
 }
 function genesis(s){base(s);if(context?!eq(s,previous()):meta.some(n=>s[n].length))fail();}
 async function transaction(mode,body){
  coordinator.assertCurrent(handle,epoch);checkDb();
  const tx=db.transaction(stores,mode,mode==='readwrite'?{durability:'strict'}:undefined);
  const done=new Promise((resolve,reject)=>{tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error||new Error('H1-afsluittransactie afgebroken.'));});
  done.catch(()=>{});
  const abort=()=>{try{tx.abort();}catch{}};
  owner.signal.addEventListener('abort',abort,{once:true});
  try{
   coordinator.assertCurrent(handle,epoch);
   const handles=Object.fromEntries(stores.map(n=>[n,tx.objectStore(n)]));
   if(Object.values(handles).some(s=>s.keyPath!==null||s.autoIncrement))fail();
   const result=await body(handles);await done;
   coordinator.assertCurrent(handle,epoch);checkDb();
   return result;
  }catch(e){abort();await done.catch(()=>{});throw e;}
  finally{owner.signal.removeEventListener('abort',abort);}
 }
 const read=()=>transaction('readonly',scan);
 async function project(observedRaw,revs){
  coordinator.assertCurrent(handle,epoch);
  const out=await (context?context.project(observedRaw,revs):projectCompletionWitness({profile:p,profiles:catalog,preparedJournal,baselineRaw,terminalJournal,observedRaw,
   historyRaw:[],scopeAnchorRaw:null,vaultAnchorRaws:vaultIds.map(()=>null),firstScope:true,firstVaults:vaultIds.map(()=>true),
   ...revs}));
  coordinator.assertCurrent(handle,epoch);return out;
 }
 function projectedSnapshot(prior,q){
  if(context)return context.projection(prior,q);
  return {...prior,'completion-witness':[[intentId,q.witness]],'completion-progress':[[intentId,q.progress]],
   'scope-anchor':[[scope,q.scopeAnchor]],'vault-anchor':ordered(vaultIds.map((id,i)=>[id,q.vaultAnchors[i]]))};
 }
 async function permit(action,prior,q){
  const challenge=Object.freeze({action,intentId,scope,vaultIds,epoch,terminalJournal,
   registry:JSON.stringify(prior),witness:q.witness,progress:q.progress,scopeAnchor:q.scopeAnchor,vaultAnchors:q.vaultAnchors});
  if(await authorizeFixture(challenge)!==challenge)fail();
  coordinator.assertCurrent(handle,epoch);
 }
 async function verifyPersisted(s,observedRaw){
  base(s);
  const wRaw=s['completion-witness'].find(([k])=>k===intentId)?.[1],gRaw=s['completion-progress'].find(([k])=>k===intentId)?.[1];
  if(typeof wRaw!=='string'||typeof gRaw!=='string')fail();
  // Recover exact persisted revisions; never allocate replacements.
  const w=JSON.parse(wRaw),g=JSON.parse(gRaw);
  if(!Array.isArray(w)||w.length!==13||!Array.isArray(w[12])||w[12].length!==vaultIds.length||
     !Array.isArray(g)||g.length!==8)fail();
  const q=await project(observedRaw,{newScopeRevision:w[11],newVaultRevisions:w[12].map(row=>row[12]),progressRevision:g[4]});
  const prior=context?previous():{...s,...Object.fromEntries(meta.map(n=>[n,[]]))};
  if(!eq(s,projectedSnapshot(prior,q)))fail();
  return q;
 }
 let consumed=false;
 return Object.freeze({async run(){
  if(consumed||claims.has(intentId))fail();
  consumed=true;claims.add(intentId);
  try{
   coordinator.assertCurrent(handle,epoch);
   if(mode==='fresh'){
    // Same-handle attempt is consumed even if the outcome is uncertain.
    // Across process/handle loss only an externally verified fresh-dispatch
    // decision could justify this mode; fixture echo is not such real proof.
    let used=attempts.get(db);if(!used){used=new Set();attempts.set(db,used);}
    if(used.has(intentId))fail();used.add(intentId);
    const prior=await read();genesis(prior);
    const observed=await readPhysical();
    const q=await project(observed,{newScopeRevision:globalThis.crypto.randomUUID(),
     newVaultRevisions:vaultIds.map(()=>globalThis.crypto.randomUUID()),progressRevision:globalThis.crypto.randomUUID()});
    await permit(subsequent?'subsequent-finalization-fresh':'first-finalization-fresh',prior,q);
    if(await readPhysical()!==observed)fail();
    const next=projectedSnapshot(prior,q);
    await transaction('readwrite',async s=>{
     const current=await scan(s);if(!eq(current,prior))fail();genesis(current);
     coordinator.assertCurrent(handle,epoch);
     await Promise.all([req(s['completion-witness'].add(q.witness,intentId)),
      req(s['completion-progress'].add(q.progress,intentId)),req(s['scope-anchor'][context?.scopeExists?'put':'add'](q.scopeAnchor,scope)),
      ...vaultIds.map((id,i)=>req(s['vault-anchor'][context?'put':'add'](q.vaultAnchors[i],id)))]);
    });
    const after=await read();
    if(!eq(after,next)||await readPhysical()!==observed)fail();
    coordinator.assertCurrent(handle,epoch);
    return Object.freeze({status:'finalized-retained',witnessDigest:q.witnessDigest});
   }
   const current=await read(),observed=await readPhysical(),q=await verifyPersisted(current,observed);
   await permit(subsequent?'subsequent-finalization-readback':'first-finalization-readback',current,q);
   if(await readPhysical()!==observed||!eq(await read(),current))fail();
   coordinator.assertCurrent(handle,epoch);
   return Object.freeze({status:'finalized-retained',witnessDigest:q.witnessDigest});
  }finally{claims.delete(intentId);}
 }});
}
