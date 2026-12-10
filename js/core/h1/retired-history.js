// Read-only historical group-write proof, not current payload or admission.
// Trusted fixture catalogue/approval, no actual authority or rollback proof.
import {createProfileCatalog,requireVerifiedProfile,registryName} from './profile.js';
import {decodeWitness,decodeMixedWitness} from './completion-witness.js';
const stores=['abandon-progress','completion-progress','completion-witness','journal','scope-anchor','source-intent','unresolved-index','vault-anchor'];
const fail=()=>{throw new Error('H1-historie geblokkeerd; expliciete controle vereist.');};
const tuple=(tag,...tail)=>JSON.stringify(['pwa-core',tag,1,...tail]);
const key=x=>JSON.stringify(x);
const eq=(a,b)=>key(a)===key(b);
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const hex=/^[0-9a-f]{64}$/;
function id(x){if(typeof x!=='string'||x.length!==36||!uuid.test(x))fail();}
function digest(x){if(typeof x!=='string'||x.length!==64||!hex.test(x))fail();}
function ordered(rows){return [...rows].sort(([a],[b])=>key(a)<key(b)?-1:key(a)>key(b)?1:0);}
function parse(raw,tag,len){
 if(typeof raw!=='string')fail();const a=JSON.parse(raw);
 if(!Array.isArray(a)||a.length!==len||a[0]!=='pwa-core'||a[1]!==tag||a[2]!==1||key(a)!==raw)fail();return a;
}
async function hash(raw){
 const h=new Uint8Array(await globalThis.crypto.subtle.digest('SHA-256',new TextEncoder().encode(raw)));
 return Array.from(h,b=>b.toString(16).padStart(2,'0')).join('');
}
const req=q=>new Promise((resolve,reject)=>{q.onsuccess=()=>resolve(q.result);q.onerror=()=>reject(q.error);});
async function scan(s){
 return Object.fromEntries(await Promise.all(stores.map(async n=>{
  const [keys,values]=await Promise.all([req(s[n].getAllKeys()),req(s[n].getAll())]);
  if(keys.length!==values.length||values.some(v=>typeof v!=='string')||
    keys.some(k=>n==='scope-anchor'?(!Array.isArray(k)||k.length!==3||k.some(v=>typeof v!=='string')):typeof k!=='string')||
    new Set(keys.map(key)).size!==keys.length)fail();
  return [n,ordered(keys.map((k,i)=>[k,values[i]]))];
 })));
}
// Entire retired-only fixture registry, not a normative history limit.
// Reject unknown or incomplete inventory, rather than silently filtering.
async function verifyInventory(snapshot,catalog,mixed=false){
 if(mixed){
  if(!snapshot||Object.getPrototypeOf(snapshot)!==Object.prototype||!eq(Object.keys(snapshot),stores))fail();
  for(const n of stores){
   const rows=snapshot[n];
   if(!Array.isArray(rows)||rows.some(row=>!Array.isArray(row)||row.length!==2||typeof row[1]!=='string'||
    (n==='scope-anchor'?(!Array.isArray(row[0])||row[0].length!==3||row[0].some(v=>typeof v!=='string')):typeof row[0]!=='string'))||
    new Set(rows.map(([k])=>key(k))).size!==rows.length||!eq(rows,ordered(rows)))fail();
  }
 }
 if(['journal','unresolved-index','source-intent','abandon-progress'].some(n=>snapshot[n].length))fail();
 const rows=snapshot['completion-witness'],progress=new Map(snapshot['completion-progress']);
 if(!rows.length||rows.length>256||progress.size!==rows.length)fail();
 const entries=new Map(),anchorRevs=new Set(),operationIds=new Set(),progressRevs=new Set(),terminalRevs=new Set();
 for(const [k,raw] of rows){
  const w=(mixed?decodeMixedWitness:decodeWitness)(raw,catalog),h=await hash(raw);
  if(w[6]!==k||entries.has(k))fail();
  const g=parse(progress.get(k),'h1-completion-progress',8);
  id(g[4]);
  if(g[3]!==k||g[5]!==h||g[6]!=='retired'||progressRevs.has(g[4])||
    !eq(g[7],w[12].map(d=>[d[1],d[2],d[7]===null?[]:[['stage',d[2],d[7],'deleted'],['receipt',d[2],d[8],'deleted']]])))fail();
  progressRevs.add(g[4]);
  if(mixed&&terminalRevs.has(w[8]))fail();terminalRevs.add(w[8]);
  for(const d of w[12]){
   if(operationIds.has(d[2]))fail();operationIds.add(d[2]);
  }
  for(const rev of [w[11],...w[12].map(d=>d[12])]){
   if(anchorRevs.has(rev))fail();anchorRevs.add(rev);
  }
  entries.set(k,{w,h,progress:g});
 }
 if([...progressRevs].some(r=>anchorRevs.has(r)))fail();
 if(mixed){
  const identities=[...entries.keys(),...operationIds,...anchorRevs,...progressRevs,...terminalRevs];
  if(new Set(identities).size!==identities.length)fail();
 }
 // Build independent linear scope and vault chains, plus a shared
 // dependency graph to reject cross-chain cycles. Each predecessor
 // must name the exact stored witness digest AND its own anchor revision.
 const chains=new Map(),parents=new Map([...entries.keys()].map(k=>[k,new Set()]));
 function link(type,identity,prev,entry,revision,domain){
  const chainKey=key([type,identity]);
  let chain=chains.get(chainKey);
  if(!chain){chain={type,identity,nodes:new Map(),children:new Map()};chains.set(chainKey,chain);}
  const intent=entry.w[6];
  if(chain.nodes.has(intent))fail();chain.nodes.set(intent,{entry,revision});
  const predecessor=prev===null?null:prev[1];
  if(chain.children.has(predecessor))fail();chain.children.set(predecessor,intent);
  if(prev!==null){
   const prior=entries.get(predecessor);
   if(!prior||prior.h!==prev[2])fail();
   if(type==='scope'){
    if(!eq(prior.w.slice(3,6),identity)||prior.w[11]!==prev[0])fail();
   }else{
    const row=prior.w[12].find(d=>d[1]===identity);
    if(!row||row[12]!==prev[0]||row[4]!==domain[3])fail();
    // No-change source commits cannot silently change the snapshot digest.
    if(entry.w[7]==='source-import'&&domain[3]===domain[4]&&row[6]!==domain[6])fail();
   }
   parents.get(intent).add(predecessor);
  }
 }
 for(const entry of entries.values()){
  const w=entry.w;
  link('scope',w.slice(3,6),w[10],entry,w[11]);
  for(const d of w[12])link('vault',d[1],d[11],entry,d[12],d);
 }
 const scopes=[],vaults=[];
 for(const chain of chains.values()){
  // Exactly one genesis and a connected chain with no forks or cycles.
  const seen=new Set();let k=chain.children.get(null),last;
  while(k!==undefined){
   if(seen.has(k)||!chain.nodes.has(k))fail();seen.add(k);last=chain.nodes.get(k);k=chain.children.get(k);
  }
  if(seen.size!==chain.nodes.size||!last)fail();
  const {entry,revision}=last;
  if(chain.type==='scope')scopes.push([chain.identity,tuple('h1-scope-anchor',...chain.identity,revision,entry.w[6],entry.h)]);
  else vaults.push([chain.identity,tuple('h1-vault-anchor',chain.identity,revision,entry.w[6],entry.h)]);
 }
 if(!eq(snapshot['scope-anchor'],ordered(scopes))||!eq(snapshot['vault-anchor'],ordered(vaults)))fail();
 const visiting=new Set(),done=new Set();
 function visit(k){
  if(visiting.has(k))fail();if(done.has(k))return;
  visiting.add(k);for(const p of parents.get(k))visit(p);visiting.delete(k);done.add(k);
 }
 for(const k of entries.keys())visit(k);
 return entries;
}
async function verify(snapshot,catalog,scope,intentId,expectedWitnessDigest,mixed){
 const entries=await verifyInventory(snapshot,catalog,mixed),target=entries.get(intentId);
 if(!target||target.h!==expectedWitnessDigest||!eq(target.w.slice(3,6),scope))fail();
 return Object.freeze({status:'historical-retirement-verified',intentId,witnessDigest:target.h,
  progressRevision:target.progress[4]});
}
// Internal fixture component: verifies inventory consistency, not authority,
// a current payload or an independently observed anti-rollback anchor.
export async function verifyRetiredInventory(snapshot,profiles){
 const trusted=profiles.map(requireVerifiedProfile),verified=createProfileCatalog(trusted);
 const catalog=new Map(trusted.map(q=>[key([q.scopeId,q.profileId,q.roleId]),verified.resolve(q)]));
 await verifyInventory(snapshot,catalog);
}

// Explicitly read-only mixed-kind inventory validation. Existing admission
// code calls verifyRetiredInventory (group-only) and stays fail-closed.
export async function verifyMixedRetiredInventory(snapshot,profiles){
 const trusted=profiles.map(requireVerifiedProfile),verified=createProfileCatalog(trusted);
 const catalog=new Map(trusted.map(q=>[key([q.scopeId,q.profileId,q.roleId]),verified.resolve(q)]));
 await verifyInventory(snapshot,catalog,true);
}
export function createRetiredHistoryReader(args){return createReader(args,false);}
export function createMixedRetiredHistoryReader(args){return createReader(args,true);}
function createReader({db,profiles,profile,coordinator,handle,epoch,authorizeFixture},mixed){
 const p=requireVerifiedProfile(profile),owner=coordinator.inspect(handle);
 coordinator.assertCurrent(handle,epoch);
 if(owner.profile!==p||!Array.isArray(profiles)||!profiles.includes(p)||typeof authorizeFixture!=='function')fail();
 const trusted=profiles.map(requireVerifiedProfile),verified=createProfileCatalog(trusted);
 const catalog=new Map(trusted.map(q=>[key([q.scopeId,q.profileId,q.roleId]),verified.resolve(q)]));
 const scope=Object.freeze([p.scopeId,p.profileId,p.roleId]);
 function checkDb(){if(!db||db.name!==registryName||db.version!==1||!eq(Array.from(db.objectStoreNames),stores))fail();}
 checkDb();
 async function read(){
  coordinator.assertCurrent(handle,epoch);checkDb();
  const tx=db.transaction(stores,'readonly');
  const done=new Promise((resolve,reject)=>{tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error||new Error('H1-historielezing afgebroken.'));});
  done.catch(()=>{});
  const abort=()=>{try{tx.abort();}catch{}};
  owner.signal.addEventListener('abort',abort,{once:true});
  try{
   coordinator.assertCurrent(handle,epoch);
   const handles=Object.fromEntries(stores.map(n=>[n,tx.objectStore(n)]));
   if(Object.values(handles).some(s=>s.keyPath!==null||s.autoIncrement))fail();
   const snapshot=await scan(handles);await done;coordinator.assertCurrent(handle,epoch);checkDb();return snapshot;
  }catch(e){abort();await done.catch(()=>{});throw e;}
  finally{owner.signal.removeEventListener('abort',abort);}
 }
 let consumed=false;
 return Object.freeze({async inspect(intentId,expectedWitnessDigest){
  if(consumed)fail();consumed=true;id(intentId);digest(expectedWitnessDigest);
  const snapshot=await read(),result=await verify(snapshot,catalog,scope,intentId,expectedWitnessDigest,mixed);
  coordinator.assertCurrent(handle,epoch);
  const challenge=Object.freeze({action:mixed?'verify-mixed-retired-history':'verify-retired-history',epoch,scope,intentId,expectedWitnessDigest,registry:key(snapshot)});
  if(await authorizeFixture(challenge)!==challenge)fail();
  coordinator.assertCurrent(handle,epoch);
  if(!eq(await read(),snapshot))fail();
  coordinator.assertCurrent(handle,epoch);
  // No vault reads, old active revision requirement, admission permission
  // or group mutation success. Retired metadata proof only.
  return result;
 }});
}
