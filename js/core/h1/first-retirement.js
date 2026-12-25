// First and subsequent group-write retirement, isolated preprovisioned synthetic DBs.
// Each call performs at most one explicitly approved step; no automatic retry.
// No actual authentication, independent authority, or production APP entry.
import {requireVerifiedProfile,registryName} from './profile.js';
import {createAdmissionValidator} from './admission-index.js';
import {createPhysicalRetirementAccess} from './physical-journal.js';
import {projectCompletionWitness} from './completion-witness.js';
import {createSubsequentCompletionContext} from './subsequent-completion-context.js';
const stores=['abandon-progress','completion-progress','completion-witness','journal','scope-anchor','source-intent','unresolved-index','vault-anchor'];
const tuple=(tag,...tail)=>JSON.stringify(['pwa-core',tag,1,...tail]);
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const fail=()=>{throw new Error('H1-opruiming geblokkeerd; expliciete controle vereist.');};
const req=q=>new Promise((resolve,reject)=>{q.onsuccess=()=>resolve(q.result);q.onerror=()=>reject(q.error);});
const claims=new Set();
function ordered(rows){return [...rows].sort(([a],[b])=>JSON.stringify(a)<JSON.stringify(b)?-1:JSON.stringify(a)>JSON.stringify(b)?1:0);}
function parse(raw,tag,len){
 if(typeof raw!=='string')fail();const a=JSON.parse(raw);
 if(!Array.isArray(a)||a.length!==len||a[0]!=='pwa-core'||a[1]!==tag||a[2]!==1||JSON.stringify(a)!==raw)fail();return a;
}
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const id=x=>{if(typeof x!=='string'||x.length!==36||!uuid.test(x))fail();};
async function scan(s){
 return Object.fromEntries(await Promise.all(stores.map(async n=>{
  const [keys,values]=await Promise.all([req(s[n].getAllKeys()),req(s[n].getAll())]);
  if(keys.length!==values.length||values.some(v=>typeof v!=='string')||
    keys.some(k=>n==='scope-anchor'?(!Array.isArray(k)||k.length!==3||k.some(v=>typeof v!=='string')):typeof k!=='string')||
    new Set(keys.map(k=>JSON.stringify(k))).size!==keys.length)fail();
  return [n,ordered(keys.map((k,i)=>[k,values[i]]))];
 })));
}
export function createFirstRetirement(args){return createRetirement(args,false);}
export function createSubsequentRetirement(args){return createRetirement(args,true);}
function createRetirement(args,subsequent){
 const {db,vaultDbs,profiles,profile,coordinator,handle,epoch,preparedJournal,baselineRaw,
  terminalJournal,firstScope,firstVaults,authorizeFixture}=args;
 const p=requireVerifiedProfile(profile),owner=coordinator.inspect(handle);coordinator.assertCurrent(handle,epoch);
 if(owner.profile!==p||![1,2].includes(p.required.length)||!Array.isArray(profiles)||!profiles.includes(p)||
  (!subsequent&&(firstScope!==true||!Array.isArray(firstVaults)||firstVaults.length!==p.required.length||firstVaults.some(v=>v!==true)))||typeof authorizeFixture!=='function')fail();
 const catalog=Object.freeze([...profiles]),j=parse(terminalJournal,'h1-journal',11),intentId=j[3];
 const scope=Object.freeze([p.scopeId,p.profileId,p.roleId]),vaultIds=Object.freeze(p.required.map(ref=>p.domains.find(d=>d.domainRef===ref).vaultId));
 const ownRows=ordered(createAdmissionValidator(catalog).check({'abandon-progress':[],journal:[],'source-intent':[],'unresolved-index':[]},'journal',preparedJournal,p).rows);
 const context=subsequent?createSubsequentCompletionContext(args):null;
 const physical=createPhysicalRetirementAccess({vaultDbs,profile:p,coordinator,handle,epoch,preparedJournal});
 function checkDb(){if(!db||db.name!==registryName||db.version!==1||!eq(Array.from(db.objectStoreNames),stores))fail();}
 checkDb();
 async function transaction(mode,body){
  coordinator.assertCurrent(handle,epoch);checkDb();
  const tx=db.transaction(stores,mode,mode==='readwrite'?{durability:'strict'}:undefined);
  const done=new Promise((resolve,reject)=>{tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error||new Error('H1-opruimtransactie afgebroken.'));});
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
 const read=()=>transaction('readonly',scan);
 async function verify(s,observedRaw,expectedProgress){
  if(!eq(s.journal,[[intentId,terminalJournal]])||s['abandon-progress'].length||s['source-intent'].length||
   !eq(s['unresolved-index'],ownRows)||
   !eq(s['completion-progress'],context?context.progressRows(expectedProgress):[[intentId,expectedProgress]]))fail();
  const wRaw=s['completion-witness'].find(([k])=>k===intentId)?.[1];
  if(!context&&(s['completion-witness'].length!==1||s['completion-witness'][0][0]!==intentId))fail();
  const w=parse(wRaw,'h1-completion-witness',13),g=parse(expectedProgress,'h1-completion-progress',8);
  id(g[4]);
  if(g[3]!==intentId||!['finalized','retiring'].includes(g[6])||!Array.isArray(w[12])||w[12].length!==vaultIds.length||
   !Array.isArray(g[7])||g[7].length!==vaultIds.length)fail();
  const actual=JSON.parse(observedRaw),synthetic=structuredClone(actual),flat=[];
  for(const [i,d] of j[10].entries()){
   const row=w[12][i],progress=g[7][i],a=actual[i];
   if(!Array.isArray(row)||row.length!==13||!Array.isArray(progress)||progress.length!==3||
    !eq(progress.slice(0,2),[vaultIds[i],d[1]])||!Array.isArray(progress[2])||progress[2].length!==2||
    !a||a[2]!==d[7])fail();
   const stage=tuple('h1-stage',intentId,d[0],d[1],d[6],d[4],d[7],d[5],d[11]);
   const receipt=tuple('h1-receipt',intentId,d[0],d[1],'group-write',d[4],d[6],d[5],d[7],null,d[11]);
   for(const [k,kind] of ['stage','receipt'].entries()){
    const item=progress[2][k],present=a[k===0?5:7]!==null;
    if(!Array.isArray(item)||item.length!==4||!eq(item.slice(0,3),[kind,d[1],row[k===0?7:8]])||
      !['retained','delete-intent','deleted'].includes(item[3])||
      (item[3]==='retained'&&!present)||(item[3]==='deleted'&&present))fail();
    flat.push({i,k,kind,status:item[3],present});
   }
   // Reconstruct ONLY the original metadata for witness comparison after a
   // justified absence. Never present reconstructed bytes as physical evidence.
   // The actual active snapshot remains verified against its committed digest.
   if(a[5]===null){synthetic[i][5]=stage;synthetic[i][6]=a[4];}
   if(a[7]===null)synthetic[i][7]=receipt;
  }
  let boundary=false;
  for(const x of flat){
   if(x.status==='deleted'){if(boundary)fail();}
   else if(x.status==='delete-intent'){if(boundary)fail();boundary=true;}
   else boundary=true;
  }
  if((g[6]==='finalized')!==flat.every(x=>x.status==='retained'))fail();
  const revs={newScopeRevision:w[11],newVaultRevisions:w[12].map(d=>d[12]),progressRevision:g[4]};
  const q=await (context?context.project(JSON.stringify(synthetic),revs):projectCompletionWitness({profile:p,profiles:catalog,preparedJournal,baselineRaw,terminalJournal,
   observedRaw:JSON.stringify(synthetic),historyRaw:[],scopeAnchorRaw:null,vaultAnchorRaws:vaultIds.map(()=>null),
   firstScope:true,firstVaults:vaultIds.map(()=>true),...revs}));
  coordinator.assertCurrent(handle,epoch);
  if(q.witness!==wRaw||q.witnessDigest!==g[5])fail();
  if(context){if(!eq(s,context.projection(context.priorAtTerminal(s.journal,ownRows),q,expectedProgress)))fail();}
  else if(!eq(s['scope-anchor'],[[scope,q.scopeAnchor]])||!eq(s['vault-anchor'],ordered(vaultIds.map((id,i)=>[id,q.vaultAnchors[i]]))))fail();
  return {g,flat,w};
 }
 let consumed=false;
 return Object.freeze({async run(expectedProgress){
  if(consumed||claims.has(intentId))fail();consumed=true;claims.add(intentId);
  try{
   const before=await read(),observed=await physical.read(),{g,flat,w}=await verify(before,observed,expectedProgress);
   const item=flat.find(x=>x.status!=='deleted');
   const action=!item?'retire':item.status==='retained'?'record-delete-intent':item.present?'remove-artifact':'acknowledge-deletion';
   const challenge=Object.freeze({action,intentId,scope,vaultIds,epoch,progress:expectedProgress,
    registry:JSON.stringify(before),domainRef:item?p.required[item.i]:null,artifact:item?.kind??null});
   if(await authorizeFixture(challenge)!==challenge)fail();
   coordinator.assertCurrent(handle,epoch);
   if(await physical.read()!==observed||!eq(await read(),before))fail();
   if(action==='remove-artifact'){
    // Exact durable intent already exists; only this named artifact is removed.
    // Reauthorization is a synthetic fixture decision, not dispatch proof.
    await physical.remove(item.i,item.kind,observed);
    const after=JSON.parse(observed);
    if(item.kind==='stage'){after[item.i][5]=null;after[item.i][6]=null;}
    else after[item.i][7]=null;
    if(await physical.read()!==JSON.stringify(after)||!eq(await read(),before))fail();
    coordinator.assertCurrent(handle,epoch);
    return Object.freeze({status:'artifact-removed',progress:expectedProgress});
   }
   const next=structuredClone(g);next[4]=globalThis.crypto.randomUUID();if(next[4]===g[4])fail();
   if(context)context.freshRevision(next[4],w[11],...w[12].map(d=>d[12]));
   next[6]=action==='retire'?'retired':'retiring';
   if(item)next[7][item.i][2][item.k][3]=action==='record-delete-intent'?'delete-intent':'deleted';
   const raw=JSON.stringify(next),after={...before,'completion-progress':context?context.progressRows(raw):[[intentId,raw]]};
   if(action==='retire'){after.journal=[];after['unresolved-index']=[];if(context)await context.verifyRetired(after);}
   await transaction('readwrite',async s=>{
    if(!eq(await scan(s),before))fail();
    coordinator.assertCurrent(handle,epoch);
    const writes=[req(s['completion-progress'].put(raw,intentId))];
    if(action==='retire'){
     writes.push(req(s.journal.delete(intentId)),...vaultIds.map(id=>req(s['unresolved-index'].delete(id))));
    }
    await Promise.all(writes);
   });
   if(!eq(await read(),after)||await physical.read()!==observed)fail();
   coordinator.assertCurrent(handle,epoch);
   return Object.freeze({status:action==='retire'?'retired':action,progress:raw});
  }finally{claims.delete(intentId);}
 }});
}
