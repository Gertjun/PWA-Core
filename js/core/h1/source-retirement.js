// First source-import retirement. No witness regeneration from absent artifacts.
// Trusted original plan, exact previously observed witness digest and fixture
// authorization are not independent authentication or rollback protection.
import {requireVerifiedProfile,registryName} from './profile.js';
import {createAdmissionValidator} from './admission-index.js';
import {createSubsequentSourceCompletionContext} from './source-completion-witness.js';
import {verifyMixedRetiredInventory} from './retired-history.js';
import {createSourceRetirementAccess,createSubsequentSourceRetirementAccess} from './source-vault-transaction.js';
import {snapshotDigest} from './snapshot-codec.js';
const stores=['abandon-progress','completion-progress','completion-witness','journal','scope-anchor','source-intent','unresolved-index','vault-anchor'];
const fail=()=>{throw new Error('H1-bronopruiming geblokkeerd; expliciete controle vereist.');};
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const tuple=(tag,...tail)=>JSON.stringify(['pwa-core',tag,1,...tail]);
const req=q=>new Promise((resolve,reject)=>{q.onsuccess=()=>resolve(q.result);q.onerror=()=>reject(q.error);});
const claims=new Set();
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const hex=/^[0-9a-f]{64}$/;
function id(x){if(typeof x!=='string'||x.length!==36||!uuid.test(x))fail();}
function digest(x){if(typeof x!=='string'||x.length!==64||!hex.test(x))fail();}
function parse(raw,tag,len){
 if(typeof raw!=='string')fail();
 const a=JSON.parse(raw);
 if(!Array.isArray(a)||a.length!==len||a[0]!=='pwa-core'||a[1]!==tag||a[2]!==1||JSON.stringify(a)!==raw)fail();
 return a;
}
async function hash(raw){
 if(typeof raw!=='string')fail();
 const h=await globalThis.crypto.subtle.digest('SHA-256',new TextEncoder().encode(raw));
 return Array.from(new Uint8Array(h),b=>b.toString(16).padStart(2,'0')).join('');
}
export async function createFirstSourceRetirement(args){return createRetirement(args,false);}
export async function createSubsequentSourceRetirement(args){return createRetirement(args,true);}
async function createRetirement(args,subsequent){
 const {db,vaultDb,profile,profiles,coordinator,handle,epoch,preparedIntent,terminalIntent,
  firstScope,firstVault,priorCursorRaw,positiveInitialCursorAbsence,expectedWitnessDigest,authorizeFixture}=args;
 const p=requireVerifiedProfile(profile),owner=coordinator.inspect(handle);
 coordinator.assertCurrent(handle,epoch);
 if(owner.profile!==p||p.required.length!==1||(!subsequent&&(firstScope!==true||firstVault!==true||priorCursorRaw!==null||positiveInitialCursorAbsence!==true))||
  (subsequent&&(typeof priorCursorRaw!=='string'||positiveInitialCursorAbsence!==false))||typeof authorizeFixture!=='function')fail();
 digest(expectedWitnessDigest);
 const j=parse(terminalIntent,'h1-source-intent',27),original=parse(preparedIntent,'h1-source-intent',27);
 id(j[4]);
 if(j[26]!=='acknowledged'||original[26]!=='prepared'||original.includes(j[4])||
  !eq(j.slice(0,4),original.slice(0,4))||!eq(j.slice(5,26),original.slice(5,26)))fail();
 const intent=j[3],op=j[5],vault=j[10],changed=j[25]==='changed';
 const scope=Object.freeze([p.scopeId,p.profileId,p.roleId]);
 const empty=Object.fromEntries(stores.map(n=>[n,[]]));
 const plan=createAdmissionValidator(profiles).check(empty,'source-intent',preparedIntent,p);
 const catalog=Object.freeze([...profiles]);
 const context=subsequent?await createSubsequentSourceCompletionContext({...args,profiles:catalog}):null;
 const prior=context?JSON.parse(context.priorRegistryRaw):empty;
 const historicalIds=new Set();
 if(context){
  for(const [,raw] of prior['completion-witness']){
   const w=JSON.parse(raw);
   for(const k of [w[6],w[8],w[11],...w[12].flatMap(d=>[d[2],d[3],d[4],d[12]])])historicalIds.add(k);
  }
  for(const [,raw] of prior['completion-progress'])historicalIds.add(JSON.parse(raw)[4]);
  for(const k of JSON.parse(priorCursorRaw).slice(8,11))historicalIds.add(k);
 }
 const access=await (subsequent?createSubsequentSourceRetirementAccess:createSourceRetirementAccess)({...args,profiles:catalog,db:vaultDb,retainedSourceReceiptsRaw:context?.retainedSourceReceiptsRaw});
 const ordered=rows=>[...rows].sort(([a],[b])=>JSON.stringify(a)<JSON.stringify(b)?-1:JSON.stringify(a)>JSON.stringify(b)?1:0);
 const replace=(rows,k,v)=>ordered([...rows.filter(([key])=>!eq(key,k)),[k,v]]);
 function checkDb(){if(!db||db.name!==registryName||db.version!==1||!eq(Array.from(db.objectStoreNames),stores))fail();}
 checkDb();
 async function transaction(mode,body){
  coordinator.assertCurrent(handle,epoch);checkDb();
  const tx=db.transaction(stores,mode,mode==='readwrite'?{durability:'strict'}:undefined);
  const done=new Promise((resolve,reject)=>{tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error||new Error('H1-bronopruiming afgebroken.'));});
  done.catch(()=>{});
  const abort=()=>{try{tx.abort();}catch{}};
  owner.signal.addEventListener('abort',abort,{once:true});
  try{
   coordinator.assertCurrent(handle,epoch);
   const s=Object.fromEntries(stores.map(n=>[n,tx.objectStore(n)]));
   if(Object.values(s).some(s=>s.keyPath!==null||s.autoIncrement))fail();
   const out=await body(s);await done;coordinator.assertCurrent(handle,epoch);checkDb();return out;
  }catch(e){abort();await done.catch(()=>{});throw e;}
  finally{owner.signal.removeEventListener('abort',abort);}
 }
 async function scan(s){
  return Object.fromEntries(await Promise.all(stores.map(async n=>{
   const [keys,values]=await Promise.all([req(s[n].getAllKeys()),req(s[n].getAll())]);
   if(keys.length!==values.length||keys.length>(subsequent?256:1)||values.some(v=>typeof v!=='string')||
    keys.some(k=>n==='scope-anchor'?(!Array.isArray(k)||k.length!==3||k.some(v=>typeof v!=='string')):typeof k!=='string')||new Set(keys.map(k=>JSON.stringify(k))).size!==keys.length)fail();
   return [n,ordered(keys.map((k,i)=>[k,values[i]]))];
  })));
 }
 const read=()=>transaction('readonly',scan);
 function fresh(rev,w,previous){
  id(rev);if(original.includes(rev)||j.includes(rev)||historicalIds.has(rev)||[w[11],w[12][0][12],previous].includes(rev))fail();
 }
 async function verify(s,observed,expectedProgress){
  const wRaw=s['completion-witness'].find(([k])=>k===intent)?.[1],gRaw=s['completion-progress'].find(([k])=>k===intent)?.[1];
  if(typeof wRaw!=='string'||gRaw!==expectedProgress||await hash(wRaw)!==expectedWitnessDigest)fail();
  const w=parse(wRaw,'h1-completion-witness',13),g=parse(gRaw,'h1-completion-progress',8);
  if(!eq(w.slice(3,10),[...scope,intent,'source-import',j[4],await hash(terminalIntent)])||!eq(w[10],context?.previousScope??null)||
    !Array.isArray(w[12])||w[12].length!==1)fail();
  const row=w[12][0];
  if(!Array.isArray(row)||row.length!==13||!eq(row.slice(0,7),[j[9],vault,op,j[19],j[23],null,j[24]])||!eq(row[11],context?.previousVault??null))fail();
  for(const rev of [w[11],row[12]]){id(rev);if(original.includes(rev)||j.includes(rev)||historicalIds.has(rev))fail();}
  if(w[11]===row[12])fail();fresh(g[4],w,null);
  for(const d of [row[9],row[10]])digest(d);
  if(changed){digest(row[7]);digest(row[8]);if(new Set(row.slice(7,11)).size!==4)fail();}
  else if(row[7]!==null||row[8]!==null||row[9]===row[10])fail();
  if(g[3]!==intent||g[5]!==expectedWitnessDigest||!['finalized','retiring'].includes(g[6])||
   !Array.isArray(g[7])||g[7].length!==1||!Array.isArray(g[7][0])||g[7][0].length!==3||
   !eq(g[7][0].slice(0,2),[vault,op]))fail();
  const artifacts=g[7][0][2],names=changed?['stage','receipt']:[];
  if(!Array.isArray(artifacts)||artifacts.length!==names.length)fail();
  let last=0;
  for(const [i,a] of artifacts.entries()){
   if(!Array.isArray(a)||a.length!==4||!eq(a.slice(0,3),[names[i],op,row[7+i]]))fail();
   const order=['deleted','delete-intent','retained'].indexOf(a[3]);
   if(order<last||order<0||(order===1&&artifacts.filter(x=>x[3]==='delete-intent').length!==1))fail();
   last=order;
   if((a[3]==='retained'&&observed.removed[i])||(a[3]==='deleted'&&!observed.removed[i]))fail();
  }
  if((g[6]==='finalized')!==artifacts.every(a=>a[3]==='retained'))fail();
  const o=JSON.parse(observed.observedRaw);
  if(o.activeRevision!==j[23]||o.migrationId!==j[20]||await snapshotDigest(o.activeSnapshot)!==row[6]||
   await hash(o.sourceReceipt)!==row[9]||await hash(o.cursor)!==row[10])fail();
  // Only actual present artifacts are hashed. Absent artifacts are never
  // fabricated or used to regenerate a completion witness.
  if(changed&&!observed.removed[0]&&(await hash(o.stage)!==row[7]||await snapshotDigest(o.stagedSnapshot)!==row[6]))fail();
  if(changed&&!observed.removed[1]&&await hash(o.receipt)!==row[8])fail();
  const exact={...prior,'source-intent':[[intent,terminalIntent]],'unresolved-index':plan.rows,
   'completion-witness':replace(prior['completion-witness'],intent,wRaw),'completion-progress':replace(prior['completion-progress'],intent,gRaw),
   'scope-anchor':replace(prior['scope-anchor'],scope,tuple('h1-scope-anchor',...scope,w[11],intent,expectedWitnessDigest)),
   'vault-anchor':replace(prior['vault-anchor'],vault,tuple('h1-vault-anchor',vault,row[12],intent,expectedWitnessDigest))};
  if(!eq(s,exact))fail();
  coordinator.assertCurrent(handle,epoch);
  return {w,g,artifacts};
 }
 let consumed=false;
 return Object.freeze({async run(expectedProgress){
  if(consumed||claims.has(intent))fail();consumed=true;claims.add(intent);
  try{
   const before=await read(),observed=await access.read(),{w,g,artifacts}=await verify(before,observed,expectedProgress);
   const i=artifacts.findIndex(a=>a[3]!=='deleted'),a=artifacts[i];
   const action=i<0?'retire':a[3]==='retained'?'record-delete-intent':observed.removed[i]?'acknowledge-deletion':'remove-artifact';
   const challenge=Object.freeze({action,intentId:intent,epoch,terminalIntent,expectedWitnessDigest,expectedProgress,
    ...(context?{priorRegistryRaw:context.priorRegistryRaw,priorPhysicalRaw:context.priorPhysicalRaw}:{}),
    registry:JSON.stringify(before),observations:observed.observedRaw,artifact:i<0?null:a[0]});
   if(await authorizeFixture(challenge)!==challenge)fail();
   coordinator.assertCurrent(handle,epoch);
   if(!eq(await read(),before)||!eq(await access.read(),observed))fail();
   if(action==='remove-artifact'){
    const after=await access.remove(a[0],observed);
    if(!eq(await read(),before))fail();
    await verify(before,after,expectedProgress);
    return Object.freeze({status:action,progress:expectedProgress});
   }
   const next=structuredClone(g);next[4]=globalThis.crypto.randomUUID();fresh(next[4],w,g[4]);
   if(action==='retire')next[6]='retired';
   else{next[6]='retiring';next[7][0][2][i][3]=action==='record-delete-intent'?'delete-intent':'deleted';}
   const raw=JSON.stringify(next),after={...before,'completion-progress':replace(before['completion-progress'],intent,raw)};
   if(action==='retire'){
    after['source-intent']=[];after['unresolved-index']=[];
    if(subsequent)await verifyMixedRetiredInventory(after,catalog);
   }
   await transaction('readwrite',async s=>{
    if(!eq(await scan(s),before))fail();coordinator.assertCurrent(handle,epoch);
    const writes=[req(s['completion-progress'].put(raw,intent))];
    if(action==='retire')writes.push(req(s['source-intent'].delete(intent)),req(s['unresolved-index'].delete(vault)));
    await Promise.all(writes);
   });
   if(!eq(await read(),after)||!eq(await access.read(),observed))fail();
   coordinator.assertCurrent(handle,epoch);
   return Object.freeze({status:action==='retire'?'retired':action,progress:raw});
  }finally{claims.delete(intent);}
 }});
}
