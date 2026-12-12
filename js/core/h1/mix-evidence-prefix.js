// MIX-1.1: isolated, read-only original genesis/allocation evidence prefix.
// Deliberately rejects every other event kind. Not admission, owner/lock proof,
// history replay, mutation authorization, or production anti-rollback.
import {createProfileCatalog} from './profile.js';
import {snapshotDigest} from './snapshot-codec.js';

export const MIX_REGISTRY_STORES=Object.freeze(['abandon-archive','abandon-progress','abandon-witness','completion-progress','completion-witness','journal','scope-anchor','source-intent','unresolved-index','vault-anchor']);
export const MIX_PHYSICAL_STORES=Object.freeze(['receipt','source-cursor','source-receipt','staged-candidate','vault-record']);
export const MIX_PREFIX_BOUNDS=Object.freeze({intents:256,events:32768,bytes:128*1024*1024});
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const hex=/^[0-9a-f]{64}$/;
const raw=JSON.stringify, same=(a,b)=>raw(a)===raw(b);
const fail=()=>{throw new Error('H1 MIX-originele allocatiebewijzen niet bevestigd.');};
const encoder=new TextEncoder();
const isId=x=>typeof x==='string'&&x.length===36&&uuid.test(x);
function id(x){if(!isId(x))fail();return x;}
function digest(x){if(typeof x!=='string'||x.length!==64||!hex.test(x))fail();return x;}
function parse(x){if(typeof x!=='string')fail();const a=JSON.parse(x);if(raw(a)!==x)fail();return a;}
function array(x,n){if(!Array.isArray(x)||(n!==undefined&&x.length!==n))fail();return x;}
function keys(x,expected){if(!x||Object.getPrototypeOf(x)!==Object.prototype||!same(Object.keys(x),expected))fail();return x;}
function distinct(x){if(new Set(x).size!==x.length)fail();}
function ordered(x){if(x.some((v,i)=>i>0&&x[i-1]>=v))fail();}
export async function mixHash(bytes){
 if(typeof bytes!=='string')fail();
 const h=await globalThis.crypto.subtle.digest('SHA-256',encoder.encode(bytes));
 return Array.from(new Uint8Array(h),b=>b.toString(16).padStart(2,'0')).join('');
}
const perVault=new Set(['operation','stage-revision','commit-revision','cursor-revision','vault-anchor-revision']);
const whole=new Set(['intent','prepared-revision','journal-revision','source-intent-revision','scope-anchor-revision','completion-progress-revision','abandon-progress-revision']);
function scopeOf(p){return [p.scopeId,p.profileId,p.roleId];}
function vaultsOf(p){return p.required.map(ref=>p.domains.find(d=>d.domainRef===ref).vaultId);}
// Internal synthetic evidence replay state. The caller must independently verify
// genesis and the complete original event chain; this is not write authority.
// Accept only exact original allocation events at their actual frontier.
export function createMixAllocationReplay(profiles,excludedIds){
 const excluded=new Set(excludedIds),allocated=new Map(),intentScopes=new Map(),attempts=new Set(),sessions=new Map();
 return Object.freeze({
  accept(e,expectedPrior){
   array(e,14);array(expectedPrior,4);
   if(e[6]!=='allocate'||!['plan','inspect'].includes(e[11])||
    !same(e.slice(0,6),['pwa-core','h1-mix-fixture-event',1,expectedPrior[0],expectedPrior[1]+1,expectedPrior[2]])||
    expectedPrior[3]!==e[4])fail();
   const p=profiles.find(p=>same(scopeOf(p),e[7]));
   if(!p||!same(vaultsOf(p),e[10]))fail();
   const owner=id(e[8]),intent=id(e[9]),attempt=id(e[12]),scope=raw(e[7]);
   if(sessions.has(owner)&&sessions.get(owner)!==scope||attempts.has(attempt))fail();
   sessions.set(owner,scope);attempts.add(attempt);
   const [list,prior]=array(e[13],2);
   if(!same(prior,expectedPrior)||!array(list).length)fail();
   const slots=new Set(),ids=new Set();let definesIntent=false;
   for(const [v,cls,slot] of list.map(x=>array(x,3))){
    id(v);const [domain,ordinal]=array(slot,2);
    if(!Number.isSafeInteger(ordinal)||ordinal<0)fail();
    const validDomain=Number.isSafeInteger(domain)&&domain>=0&&domain<e[10].length;
    if(perVault.has(cls)?!validDomain:whole.has(cls)?domain!==null:cls==='temporary-inspect'?(domain!==null&&!validDomain):true)fail();
    if(e[11]==='inspect'&&cls!=='temporary-inspect')fail();
    const semantic=raw([cls,slot]);
    if(slots.has(semantic)||ids.has(v)||excluded.has(v)||allocated.has(v))fail();
    slots.add(semantic);ids.add(v);
    if(cls==='intent'){
     if(v!==intent||intentScopes.has(intent)||definesIntent||ordinal!==0)fail();
     definesIntent=true;
    }else if(v===intent)fail();
   }
   if(definesIntent){intentScopes.set(intent,scope);if(intentScopes.size>MIX_PREFIX_BOUNDS.intents)fail();}
   else if(intentScopes.get(intent)!==scope)fail();
   for(const [v,cls,slot] of list)allocated.set(v,[intent,attempt,cls,slot]);
  },
  proof(){
   return Object.freeze({intentCount:intentScopes.size,
    excludedIds:Object.freeze([...new Set([...excluded,...allocated.keys()])].sort()),
    allocations:Object.freeze([...allocated].map(([v,[intent,attempt,cls,slot]])=>Object.freeze([v,intent,attempt,cls,Object.freeze([...slot])])) )});
  }
 });
}
function checkCapture(c){
 keys(c,['frontier','events','objects']);
 array(c.frontier,4);id(c.frontier[0]);digest(c.frontier[2]);
 array(c.events);array(c.objects);
 if(!c.events.length||c.events.length>MIX_PREFIX_BOUNDS.events||
  c.objects.length>MIX_PREFIX_BOUNDS.events||
  c.frontier[1]!==c.events.length-1||c.frontier[3]!==c.events.length)fail();
 let bytes=0;
 const count=s=>{if(typeof s!=='string'||s.length>MIX_PREFIX_BOUNDS.bytes)fail();
  bytes+=encoder.encode(s).length;if(bytes>MIX_PREFIX_BOUNDS.bytes)fail();};
 for(const s of c.events)count(s);
 for(const row of c.objects){array(row,2);digest(row[0]);count(row[1]);}
 ordered(c.objects.map(r=>r[0]));
 return bytes;
}
// trusted must be the independently retained host original, never a second
// caller-supplied copy. The test host below owns that boundary. This pure
// component returns evidence only, even when both inputs are trusted.
export async function verifyMixAllocationPrefix(candidate,trusted){
 // Copy the exact strings synchronously before any await. The host keeps
 // the independent original private; callers cannot mutate the verified copy.
 const bytes=checkCapture(candidate);checkCapture(trusted);
 if(!same(candidate.frontier,trusted.frontier)||
  candidate.events.length!==trusted.events.length||candidate.objects.length!==trusted.objects.length||
  candidate.events.some((s,i)=>s!==trusted.events[i])||
  candidate.objects.some((r,i)=>!same(r,trusted.objects[i])))fail();
 const events=[...candidate.events],objects=candidate.objects.map(r=>[...r]),frontier=[...candidate.frontier];
 const store=new Map();
 for(const [h,s] of objects){parse(s);if(await mixHash(s)!==h)fail();store.set(h,s);}
 const usedObjects=new Set();
 const read=h=>{digest(h);if(!store.has(h))fail();usedObjects.add(h);return parse(store.get(h));};
 const runId=frontier[0],fixed=new Set();
 let previous=null,catalog,profiles,tracker,genesisRevisions=new Set();
 function fixedReference(v){fixed.add(id(v));}
 function genesisId(v){
  id(v);if(fixed.has(v)||genesisRevisions.has(v))fail();genesisRevisions.add(v);
 }
 for(const [seq,s] of events.entries()){
  const e=array(parse(s),14);
  if(!same(e.slice(0,5),['pwa-core','h1-mix-fixture-event',1,runId,seq])||e[5]!==previous)fail();
  if(seq===0){
   if(e[6]!=='genesis'||e[7]!==null||e[8]!==null||e[9]!==null||e[11]!==null||e[12]!==null)fail();
   // Genesis payload: exact profile catalog, positive synthetic genesis
   // label, registry digest, [vaultId,inventoryDigest] list, static IDs.
   const [ps,proof,registryHash,vaultRows,staticIds]=array(e[13],5);
   if(proof!=='verified-genesis')fail();
   catalog=createProfileCatalog(ps);profiles=ps.map(p=>catalog.resolve(p));
   if(!same(ps,profiles)||profiles.some(p=>p.required.length>2))fail();
   const allVaults=new Set();
   for(const p of profiles){
    for(const v of [p.workspaceId,p.profileId,p.scopeId])fixedReference(v);
    for(const d of p.domains){
     for(const v of [d.domainRef,d.vaultId,d.policyRef,d.authorityRef])fixedReference(v);
     allVaults.add(d.vaultId);
    }
   }
   array(staticIds);ordered(staticIds);for(const v of staticIds){id(v);if(fixed.has(v))fail();fixed.add(v);}
   const expected=[...allVaults].sort();
   if(!same(e[10],expected)||!same(array(vaultRows).map(r=>array(r,2)[0]),expected))fail();
   const reg=keys(read(registryHash),MIX_REGISTRY_STORES);
   if(MIX_REGISTRY_STORES.some(k=>!Array.isArray(reg[k])||reg[k].length))fail();
   // This first increment deliberately accepts fresh active genesis only,
   // no reconstructed or terminal-only historical baseline.
   for(const [,h] of vaultRows){
    const v=keys(read(h),MIX_PHYSICAL_STORES);
    if(MIX_PHYSICAL_STORES.slice(0,-1).some(k=>!Array.isArray(v[k])||v[k].length))fail();
    const [k,b]=array(array(v['vault-record'],1)[0],2);
    if(k!=='current')fail();
    keys(b,['version','revision','state','snapshot','migrationId','sourceKind']);
    if(b.version!==1||b.state!=='active'||b.sourceKind!=='fresh')fail();
    keys(b.snapshot,['envelope','sync','device','deviceId']);
    await snapshotDigest(b.snapshot);
    if(isId(b.snapshot.deviceId)){
     if(genesisRevisions.has(b.snapshot.deviceId))fail();
     fixedReference(b.snapshot.deviceId);
    }
    genesisId(b.revision);genesisId(b.migrationId);
   }
   tracker=createMixAllocationReplay(profiles,[...fixed,...genesisRevisions]);
  }else{
   if(e[6]!=='allocate'||!['plan','inspect'].includes(e[11]))fail();
   tracker.accept(e,[runId,seq-1,previous,seq]);
  }
  previous=await mixHash(s);
 }
 if(previous!==frontier[2]||usedObjects.size!==store.size)fail();
 return Object.freeze({status:'mix-allocation-prefix-verified',eventCount:events.length,bytes,
  ...tracker.proof()});
}
