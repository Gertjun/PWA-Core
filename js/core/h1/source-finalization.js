// Isolated first source-import finalization in an explicitly preprovisioned
// eight-store registry. No creation/upgrade, cleanup, subsequent admission
// or actual authority. Fresh dispatch and genesis proof are fixture inputs.
import {requireVerifiedProfile,registryName} from './profile.js';
import {createAdmissionValidator} from './admission-index.js';
import {createSourceObservationReader} from './source-vault-transaction.js';
import {projectFirstSourceCompletion} from './source-completion-witness.js';
const stores=['abandon-progress','completion-progress','completion-witness','journal','scope-anchor','source-intent','unresolved-index','vault-anchor'];
const fail=()=>{throw new Error('H1-bronafsluiting geblokkeerd; expliciete controle vereist.');};
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const req=q=>new Promise((resolve,reject)=>{q.onsuccess=()=>resolve(q.result);q.onerror=()=>reject(q.error);});
const claims=new Set(),attempts=new WeakMap();
export async function createFirstSourceFinalization(args){
 const {db,vaultDb,profile,profiles,coordinator,handle,epoch,preparedIntent,terminalIntent,
  priorCursorRaw,positiveInitialCursorAbsence,firstScope,firstVault,mode,authorizeFixture}=args;
 const p=requireVerifiedProfile(profile),owner=coordinator.inspect(handle);
 coordinator.assertCurrent(handle,epoch);
 if(owner.profile!==p||p.required.length!==1||firstScope!==true||firstVault!==true||
  priorCursorRaw!==null||positiveInitialCursorAbsence!==true||!['fresh','readback'].includes(mode)||typeof authorizeFixture!=='function')fail();
 const common={...args,profiles:Object.freeze([...profiles]),expectedBinding:Object.freeze([...args.expectedBinding])};
 const empty=Object.fromEntries(stores.map(n=>[n,[]]));
 const plan=createAdmissionValidator(common.profiles).check(empty,'source-intent',preparedIntent,p),intentId=plan.intentId;
 const scope=Object.freeze([p.scopeId,p.profileId,p.roleId]),vault=plan.rows[0][0];
 const prior={...empty,'source-intent':[[intentId,terminalIntent]],'unresolved-index':plan.rows};
 const physical=await createSourceObservationReader({...common,db:vaultDb});
 function checkDb(){if(!db||db.name!==registryName||db.version!==1||!eq(Array.from(db.objectStoreNames),stores))fail();}
 checkDb();
 async function transaction(mode,body){
  coordinator.assertCurrent(handle,epoch);checkDb();
  const tx=db.transaction(stores,mode,mode==='readwrite'?{durability:'strict'}:undefined);
  const done=new Promise((resolve,reject)=>{tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error||new Error('H1-bronafsluiting afgebroken.'));});
  done.catch(()=>{});
  const abort=()=>{try{tx.abort();}catch{}};
  owner.signal.addEventListener('abort',abort,{once:true});
  try{
   coordinator.assertCurrent(handle,epoch);
   const handles=Object.fromEntries(stores.map(n=>[n,tx.objectStore(n)]));
   if(Object.values(handles).some(s=>s.keyPath!==null||s.autoIncrement))fail();
   const result=await body(handles);await done;coordinator.assertCurrent(handle,epoch);checkDb();return result;
  }catch(e){abort();await done.catch(()=>{});throw e;}
  finally{owner.signal.removeEventListener('abort',abort);}
 }
 async function scan(s){
  return Object.fromEntries(await Promise.all(stores.map(async n=>{
   const [keys,values]=await Promise.all([req(s[n].getAllKeys()),req(s[n].getAll())]);
   if(keys.length!==values.length||keys.length>1||values.some(v=>typeof v!=='string')||
     keys.some(k=>n==='scope-anchor'?(!Array.isArray(k)||k.length!==3||k.some(v=>typeof v!=='string')):typeof k!=='string'))fail();
   return [n,keys.map((k,i)=>[k,values[i]])];
  })));
 }
 const read=()=>transaction('readonly',scan);
 function projected(q){return {...prior,'completion-witness':[[intentId,q.witness]],'completion-progress':[[intentId,q.progress]],
  'scope-anchor':[[scope,q.scopeAnchor]],'vault-anchor':[[vault,q.vaultAnchor]]};}
 async function project(observed,revs){
  if(observed.fact!==2)fail();
  const q=await projectFirstSourceCompletion({...common,observedRaw:observed.observedRaw,...revs});
  coordinator.assertCurrent(handle,epoch);return q;
 }
 async function permit(action,before,observed,q){
  const challenge=Object.freeze({action,intentId,scope,vault,epoch,preparedIntent,terminalIntent,firstScope:true,firstVault:true,
   registry:JSON.stringify(before),observations:observed.observedRaw,witness:q.witness,progress:q.progress,
   scopeAnchor:q.scopeAnchor,vaultAnchor:q.vaultAnchor});
  if(await authorizeFixture(challenge)!==challenge)fail();
  coordinator.assertCurrent(handle,epoch);
 }
 let consumed=false;
 return Object.freeze({async run(){
  if(consumed||claims.has(intentId))fail();consumed=true;claims.add(intentId);
  try{
   if(mode==='fresh'){
    let used=attempts.get(db);if(!used){used=new Set();attempts.set(db,used);}
    if(used.has(intentId))fail();used.add(intentId);
    const before=await read();if(!eq(before,prior))fail();
    const observed=await physical(),q=await project(observed,{newScopeRevision:globalThis.crypto.randomUUID(),
     newVaultRevision:globalThis.crypto.randomUUID(),progressRevision:globalThis.crypto.randomUUID()});
    await permit('first-source-finalization-fresh',before,observed,q);
    if(!eq(await physical(),observed))fail();
    await transaction('readwrite',async s=>{
     if(!eq(await scan(s),before))fail();
     coordinator.assertCurrent(handle,epoch);
     await Promise.all([req(s['completion-witness'].add(q.witness,intentId)),req(s['completion-progress'].add(q.progress,intentId)),
      req(s['scope-anchor'].add(q.scopeAnchor,scope)),req(s['vault-anchor'].add(q.vaultAnchor,vault))]);
    });
    if(!eq(await read(),projected(q))||!eq(await physical(),observed))fail();
    coordinator.assertCurrent(handle,epoch);
    return Object.freeze({status:'finalized-retained',witnessDigest:q.witnessDigest});
   }
   const before=await read(),observed=await physical();
   const wRaw=before['completion-witness'][0]?.[1],gRaw=before['completion-progress'][0]?.[1];
   if(typeof wRaw!=='string'||typeof gRaw!=='string')fail();
   const w=JSON.parse(wRaw),g=JSON.parse(gRaw);
   if(!Array.isArray(w)||w.length!==13||!Array.isArray(w[12])||w[12].length!==1||!Array.isArray(w[12][0])||
    !Array.isArray(g)||g.length!==8)fail();
   // Verify exact existing persisted bytes using original allocated revisions.
   const q=await project(observed,{newScopeRevision:w[11],newVaultRevision:w[12][0][12],progressRevision:g[4]});
   if(!eq(before,projected(q)))fail();
   await permit('first-source-finalization-readback',before,observed,q);
   if(!eq(await read(),before)||!eq(await physical(),observed))fail();
   coordinator.assertCurrent(handle,epoch);
   return Object.freeze({status:'finalized-retained',witnessDigest:q.witnessDigest});
  }finally{claims.delete(intentId);}
 }});
}
