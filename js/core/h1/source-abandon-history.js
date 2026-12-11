// Isolated single-archive historical projection (§15.3, §65 G1).
// Captured independent approval evidence, not an authority ticket or a
// general archive reader. Actual retired readback requires unchanged baseline.
import {requireVerifiedProfile,registryName} from './profile.js';
import {createSourceIntentInspector} from './source-intent-inspector.js';
import {createFirstSourceAbandonRetiredReadback,createFirstSourceAbandonNoStageRetiredReadback,
 createSubsequentSourceAbandonRetiredReadback,createSubsequentSourceAbandonNoStageRetiredReadback} from './source-abandon-readback.js';
const completionStores=['abandon-progress','completion-progress','completion-witness','journal','scope-anchor','source-intent','unresolved-index','vault-anchor'];
const stores=['abandon-archive','abandon-progress','abandon-witness',...completionStores.slice(1)];
const fail=()=>{throw new Error('H1-archiefhistorie niet bevestigd; opname geblokkeerd.');};
const key=x=>JSON.stringify(x),eq=(a,b)=>key(a)===key(b);
const tuple=(tag,...tail)=>key(['pwa-core',tag,1,...tail]);
const req=q=>new Promise((resolve,reject)=>{q.onsuccess=()=>resolve(q.result);q.onerror=()=>reject(q.error);});
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
function id(v){if(typeof v!=='string'||v.length!==36||!uuid.test(v))fail();}
function canonical(raw){
 if(typeof raw!=='string')fail();const a=JSON.parse(raw);if(key(a)!==raw)fail();return a;
}
function record(raw,tag,len){
 const a=canonical(raw);if(!Array.isArray(a)||a.length!==len||a[0]!=='pwa-core'||a[1]!==tag||a[2]!==1)fail();return a;
}
async function hash(raw){
 if(typeof raw!=='string')fail();
 const h=new Uint8Array(await globalThis.crypto.subtle.digest('SHA-256',new TextEncoder().encode(raw)));
 return Array.from(h,b=>b.toString(16).padStart(2,'0')).join('');
}
function ordered(rows){return [...rows].sort(([a],[b])=>key(a)<key(b)?-1:key(a)>key(b)?1:0);}
function priorIdentities(prior,cursorRaw){
 const ids=new Set();
 for(const [,raw] of prior['completion-witness']){
  const w=record(raw,'h1-completion-witness',13);
  for(const v of [w[6],w[8],w[11],...w[12].flatMap(d=>[d[2],d[3],d[4],d[12]])]){id(v);ids.add(v);}
 }
 for(const [,raw] of prior['completion-progress']){const g=record(raw,'h1-completion-progress',8);id(g[4]);ids.add(g[4]);}
 if(cursorRaw!==null)for(const v of record(cursorRaw,'h1-source-cursor',12).slice(8,11)){id(v);ids.add(v);}
 return ids;
}
// Validate historical record relationships against the independently
// captured original evidence, not against a later active revision.
// This helper alone does not prove a physical deletion, original authority,
// or current completeness. The reader below additionally checks actual DBs.
async function projectArchive(a,rows,prior){
 const j=record(a.preparedIntent,'h1-source-intent',27),t=record(a.terminalIntent,'h1-source-intent',27);
 const w=record(a.approvedWitnessRaw,'h1-abandon-witness',11),g=record(a.approvedProgressRaw,'h1-abandon-progress',8);
 const r=record(a.approvedRetiredRaw,'h1-abandon-progress',8);
 createSourceIntentInspector(a);
 if(j[26]!=='prepared'||!eq(t.slice(0,4),j.slice(0,4))||!eq(t.slice(5,26),j.slice(5,26))||
  !['prepared','staged'].includes(t[26])||(t[26]==='prepared'&&a.terminalIntent!==a.preparedIntent)||
  (t[26]==='staged'&&(j[25]!=='changed'||j.includes(t[4]))))fail();
 if(!eq(rows['abandon-archive'],[[j[3],a.terminalIntent]])||
  !eq(rows['abandon-witness'],[[j[3],a.approvedWitnessRaw]])||
  !eq(rows['abandon-progress'],[[j[3],a.approvedRetiredRaw]]))fail();
 const marker=canonical(a.baselineMarkerObservation);
 if(!Array.isArray(marker)||marker.length!==7||!eq(marker.slice(0,5),j.slice(6,11))||
  !(marker[5]==='verified-absent'&&marker[6]===null||marker[5]==='present'&&typeof marker[6]==='string'&&marker[6].length))fail();
 const markerDigest=marker[6]===null?null:await hash(marker[6]);
 const baselineDigest=await hash(tuple('h1-prestate',j[10],'active',j[19],j[20],null,j[21],markerDigest));
 const cursorDigest=a.priorCursorRaw===null?null:await hash(a.priorCursorRaw);
 if(cursorDigest!==j[17])fail();
 if(!Array.isArray(w[10])||w[10].length!==1||!Array.isArray(w[10][0])||w[10][0].length!==13)fail();
 const noStage=w[10][0][5]===null;
 if(noStage?(t[26]!=='prepared'||a.approvedDeleteIntentRaw!==undefined||a.approvedDeletedRaw!==undefined):j[25]!=='changed')fail();
 const stageDigest=noStage?null:await hash(tuple('h1-stage',j[3],j[9],j[5],j[22],j[19],j[23],j[20],j[24]));
 const terminalDigest=await hash(a.terminalIntent);
 const witness=tuple('h1-abandon-witness','source',j[6],j[7],j[8],j[3],t[4],terminalDigest,
  [[j[9],j[10],j[5],baselineDigest,markerDigest,stageDigest,null,null,null,null,null,cursorDigest,j[21]]]);
 if(witness!==a.approvedWitnessRaw)fail();
 const witnessDigest=await hash(witness),artifacts=noStage?[]:[[j[10],j[5],stageDigest,'retained']];
 if(tuple('h1-abandon-progress',j[3],g[4],witnessDigest,'prepared',artifacts)!==a.approvedProgressRaw)fail();
 const revisions=[g[4]];
 let base=g;
 if(!noStage){
  const n=record(a.approvedDeleteIntentRaw,'h1-abandon-progress',8),d=record(a.approvedDeletedRaw,'h1-abandon-progress',8);
  const expected=structuredClone(g);expected[4]=n[4];expected[6]='retiring';expected[7][0][3]='delete-intent';
  if(key(expected)!==a.approvedDeleteIntentRaw)fail();
  expected[4]=d[4];expected[7][0][3]='deleted';if(key(expected)!==a.approvedDeletedRaw)fail();
  revisions.push(n[4],d[4]);base=d;
 }
 const retired=structuredClone(base);retired[4]=r[4];retired[6]='retired';
 if(key(retired)!==a.approvedRetiredRaw)fail();revisions.push(r[4]);
 const allocated=[j[3],j[4],j[5],j[18],...(j[25]==='changed'?[j[22],j[23]]:[]),...(t[26]==='staged'?[t[4]]:[]),...revisions];
 const history=priorIdentities(prior,a.priorCursorRaw);
 if(new Set(allocated).size!==allocated.length)fail();
 for(const v of allocated){
  id(v);
  if(history.has(v)||[...j.slice(6,15),j[16],j[19],j[20]].includes(v))fail();
 }
 const excludedAllocatedIds=Object.freeze([...new Set([...history,...allocated])].sort());
 return Object.freeze({status:'single-archived-source-history-verified',intentId:j[3],terminalDigest,witnessDigest,
  retiredRevision:r[4],stageDisposition:noStage?'never-staged':'deleted',priorCursorDigest:cursorDigest,
  registryDigest:await hash(key(rows)),excludedAllocatedIds});
}
export function createSingleArchivedSourceHistoryReader(args){
 const {db,profile,profiles,coordinator,handle,epoch,authorizeFixture}=args;
 const p=requireVerifiedProfile(profile),owner=coordinator.inspect(handle);
 const live=()=>{coordinator.assertCurrent(handle,epoch);if(coordinator.inspect(handle).profile!==p)fail();};
 live();
 if(args.archiveFixture!==true||args.completionRegistry!==true||typeof authorizeFixture!=='function'||
  args.subsequentAbandonInspection!==undefined||args.subsequentAbandonArchiveInspection!==undefined)fail();
 const a={...args,profiles:Object.freeze([...profiles]),expectedBinding:Object.freeze([...args.expectedBinding])};
 const initial=a.priorCursorRaw===null;
 if(initial?(a.positiveInitialCursorAbsence!==true||a.firstScope!==true||a.firstVault!==true||
   a.priorRegistryRaw!==undefined||a.priorPhysicalRaw!==undefined):
  (typeof a.priorCursorRaw!=='string'||a.positiveInitialCursorAbsence!==false||typeof a.priorPhysicalRaw!=='string'))fail();
 const prior=initial?Object.fromEntries(completionStores.map(n=>[n,[]])):canonical(a.priorRegistryRaw);
 if(!prior||Object.getPrototypeOf(prior)!==Object.prototype||!eq(Object.keys(prior),completionStores)||
  completionStores.some(n=>!Array.isArray(prior[n]))||
  ['abandon-progress','source-intent','unresolved-index','journal'].some(n=>prior[n].length))fail();
 const w=record(a.approvedWitnessRaw,'h1-abandon-witness',11),j=record(a.preparedIntent,'h1-source-intent',27);
 const noStage=w[10]?.[0]?.[5]===null;
 const readback=initial?(noStage?createFirstSourceAbandonNoStageRetiredReadback:createFirstSourceAbandonRetiredReadback):
  (noStage?createSubsequentSourceAbandonNoStageRetiredReadback:createSubsequentSourceAbandonRetiredReadback);
 const expected=Object.fromEntries(stores.map(n=>[n,n==='abandon-archive'?[[j[3],a.terminalIntent]]:
  n==='abandon-witness'?[[j[3],a.approvedWitnessRaw]]:n==='abandon-progress'?[[j[3],a.approvedRetiredRaw]]:prior[n]]));
 function checkDb(){if(!db||db.name!==registryName||db.version!==1||!eq(Array.from(db.objectStoreNames),stores))fail();}
 checkDb();
 async function read(){
  live();checkDb();
  const tx=db.transaction(stores,'readonly');
  const done=new Promise((resolve,reject)=>{tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error||new Error('H1-archieflezing afgebroken.'));});done.catch(()=>{});
  const abort=()=>{try{tx.abort();}catch{}};
  owner.signal.addEventListener('abort',abort,{once:true});
  try{
   live();const s=Object.fromEntries(stores.map(n=>[n,tx.objectStore(n)]));
   if(Object.values(s).some(v=>v.keyPath!==null||v.autoIncrement))fail();
   const rows=Object.fromEntries(await Promise.all(stores.map(async n=>{
    const [keys,values]=await Promise.all([req(s[n].getAllKeys()),req(s[n].getAll())]);
    if(keys.length!==values.length||keys.length>256||keys.some(k=>n==='scope-anchor'?(!Array.isArray(k)||k.length!==3||k.some(v=>typeof v!=='string')):typeof k!=='string')||
     values.some(v=>typeof v!=='string')||new Set(keys.map(key)).size!==keys.length)fail();
    return [n,ordered(keys.map((k,i)=>[k,values[i]]))];
   })));
   await done;live();checkDb();return rows;
  }catch(e){abort();await done.catch(()=>{});throw e;}finally{owner.signal.removeEventListener('abort',abort);}
 }
 let consumed=false;
 return Object.freeze({async inspect(){
  if(consumed)fail();consumed=true;live();
  async function check(){
   const rows=await read();if(!eq(rows,expected))fail();
   const projection=await projectArchive(a,rows,prior);
   const result=await readback(a).inspect();
   const status=(initial?'':'subsequent-')+'source-abandon-'+(noStage?'no-stage-':'')+'retired-readback';
   if(result.status!==status||result.witnessDigest!==projection.witnessDigest||!eq(await read(),rows))fail();
   live();return projection;
  }
  const projection=await check();
  const q=Object.freeze({action:'inspect-single-archived-source-history',epoch,projection,registry:key(expected)});
  if(await authorizeFixture(q)!==q)fail();live();
  if(!eq(await check(),projection))fail();live();return projection;
 }});
}
