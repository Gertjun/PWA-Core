// Isolated single-archive historical projection (§15.3, §65 G1).
// Captured independent approval evidence, not an authority ticket or a
// general archive reader. Actual retired readback requires unchanged baseline.
import {requireVerifiedProfile,registryName} from './profile.js';
import {createAdmissionValidator} from './admission-index.js';
import {createSourceIntentInspector} from './source-intent-inspector.js';
import {createSubsequentSourceCompletionContext} from './source-completion-witness.js';
import {createSubsequentSourceAdmission} from './subsequent-source-admission.js';
import {snapshotDigest} from './snapshot-codec.js';
import {createSourcePriorObservationReader,createSubsequentSourceObservationReader,createSubsequentSourceRetirementAccess} from './source-vault-transaction.js';
import {projectCompletedSourceAllocations} from './source-completed-allocations.js';
import {verifyMixedRetiredInventory} from './retired-history.js';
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
// Exact captured registry progress trail. Physical removal is a separately
// observed intermediate fact and does not change the progress revision.
export function verifyArchivedRetirementTrail(trail, removed, initial, changed, validId) {
  const max = changed ? 6 : 2;
  if (!Array.isArray(trail) || trail.length < 1 || trail.length > max || trail[0] !== initial ||
      !Array.isArray(removed) || removed.length !== 2 || removed.some(v => typeof v !== 'boolean')) fail();
  const projection = JSON.parse(initial), used = new Set([projection[4]]);
  for (let i = 1; i < trail.length; i++) {
    const next = JSON.parse(trail[i]);
    if (!validId(next[4]) || used.has(next[4])) fail();
    used.add(next[4]);
    projection[4] = next[4];
    if (i === max - 1) projection[6] = 'retired';
    else {
      projection[6] = 'retiring';
      projection[7][0][2][Math.floor((i - 1) / 2)][3] = i % 2 ? 'delete-intent' : 'deleted';
    }
    if (key(projection) !== trail[i]) fail();
  }
  const i = trail.length - 1;
  if (!changed) {
    if (!removed.every(Boolean)) fail();
    return i === 0 ? 'retire' : null;
  }
  if (i === 0 && key(removed) === '[false,false]') return 'record-delete-intent';
  if (i === 1 && !removed[1]) return removed[0] ? 'acknowledge-deletion' : 'remove-artifact';
  if (i === 2 && key(removed) === '[true,false]') return 'record-delete-intent';
  if (i === 3 && removed[0]) return removed[1] ? 'acknowledge-deletion' : 'remove-artifact';
  if (i === 4 && removed.every(Boolean)) return 'retire';
  if (i === 5 && removed.every(Boolean)) return null;
  fail();
}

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
 const read=createHistoryInventoryReader(db,live,owner);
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

function createHistoryInventoryReader(db,live,owner){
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
 return read;
}

// Metadata-only multi-archive fixture at one captured completion frontier.
// An independently captured exact inventory is required. Never infer
// historical facts from today's vault, or confer mutation authority.
export function createArchivedSourceHistoryMetadataReader(args){return createMetadataReader(args,false);}
export function createArchivedSourceHistoryAcrossFrontiersReader(args){return createMetadataReader(args,true);}
export function createArchivedSourceHistoryReconciliationReader(args){
 if(!['same','across'].includes(args.frontierMode))fail();
 return createMetadataReader(args,args.frontierMode==='across',true);
}
// G2.1 also needs the same proof with one archive and, for committed
// readback, the exact new intent/index present. Older readers stay strict.
export function createInitialArchivedSourceHistoryReader(args,{committedPreparedIntent}={}){
 return createMetadataReader(args,false,true,true,committedPreparedIntent);
}
// Read-only joint proof. G1 retains its original observation semantics.
export function createArchivedSourceHistoryAllocationReader(args,{committedPreparedIntent}={}){
 if(args.completionAllocationFixture!==true||args.frontierMode!=='across'||typeof args.approvedCapturesRaw!=='string')fail();
 return createMetadataReader(args,true,true,false,committedPreparedIntent,args.approvedCapturesRaw);
}
// A stage and a registry transition are verified as separate facts.
export function createArchivedSourceStagedHistoryReader(args,stage){
 return createArchivedSourceTransitionHistoryReader(args,stage);
}
export function createArchivedSourceCommittingHistoryReader(args,stage,predecessorIntent){
 if(typeof predecessorIntent!=='string')fail();
 return createArchivedSourceTransitionHistoryReader(args,stage,predecessorIntent);
}
export function createArchivedSourcePromotedHistoryReader(args,stage,predecessorIntent){
 if(typeof predecessorIntent!=='string')fail();
 return createArchivedSourceTransitionHistoryReader(args,stage,predecessorIntent,true);
}
export function createArchivedSourceAcknowledgedHistoryReader(args,stage,predecessorIntent,committingIntent){
 if(typeof predecessorIntent!=='string'||typeof committingIntent!=='string')fail();
 return createArchivedSourceTransitionHistoryReader(args,stage,predecessorIntent,true,committingIntent);
}
export function createArchivedSourceFinalizationHistoryReader(args,stage,predecessorIntent,committingIntent,revisions,persisted,retirement){
 if(typeof predecessorIntent!=='string'||typeof committingIntent!=='string'||typeof persisted!=='boolean')fail();
 if(retirement===undefined?args.retirementFixture!==undefined:args.retirementFixture!==true)fail();
 const finalization=Object.freeze({revisions:Object.freeze({...revisions}),persisted,retirement:retirement===undefined?undefined:structuredClone(retirement)});
 return createArchivedSourceTransitionHistoryReader(args,stage,predecessorIntent,true,committingIntent,finalization);
}
function createArchivedSourceTransitionHistoryReader(args,stage,predecessorIntent,promoted=false,committingIntent,finalization){
 if(args.completionAllocationFixture!==true||args.frontierMode!=='across'||typeof args.approvedCapturesRaw!=='string')fail();
 const captured=Object.freeze({
  preparedIntent:stage.preparedIntent,currentIntent:stage.currentIntent,priorCursorRaw:stage.priorCursorRaw,predecessorIntent,promoted,committingIntent,finalization,
  expectedBinding:Object.freeze([...stage.expectedBinding]),baseline:structuredClone(stage.baseline),candidate:structuredClone(stage.candidate)
 });
 return createMetadataReader(args,true,true,false,captured.preparedIntent,args.approvedCapturesRaw,captured);
}
function createMetadataReader(args,acrossFrontiers,reconcile=false,initialOnly=false,committedPreparedIntent,approvedCapturesRaw,stage){
 const completedCaptures=approvedCapturesRaw===undefined?undefined:canonical(approvedCapturesRaw);
 if(!reconcile&&args.frontierMode!==undefined)fail();
 const {db,vaultDb,profile,profiles,coordinator,handle,epoch,authorizeFixture,approvedRegistryRaw,approvedArchivesRaw}=args;
 const p=requireVerifiedProfile(profile),owner=coordinator.inspect(handle);
 const live=()=>{coordinator.assertCurrent(handle,epoch);if(coordinator.inspect(handle).profile!==p)fail();};
 live();
 if(args.archiveFixture!==true||args.completionRegistry!==true||typeof authorizeFixture!=='function'||
  args.subsequentAbandonInspection!==undefined||args.subsequentAbandonArchiveInspection!==undefined||
  !Array.isArray(profiles)||!profiles.includes(p)||p.required.length!==1)fail();
 const catalog=Object.freeze([...profiles]),expected=canonical(approvedRegistryRaw),captures=canonical(approvedArchivesRaw);
 if(!expected||Object.getPrototypeOf(expected)!==Object.prototype||!eq(Object.keys(expected),stores)||
  !Array.isArray(captures)||captures.length<(initialOnly?1:2)||captures.length>256)fail();
 for(const n of stores){
  const rows=expected[n];
  if(!Array.isArray(rows)||rows.length>256||rows.some(r=>!Array.isArray(r)||r.length!==2||typeof r[1]!=='string'||
   (n==='scope-anchor'?(!Array.isArray(r[0])||r[0].length!==3||r[0].some(v=>typeof v!=='string')):typeof r[0]!=='string'))||
   new Set(rows.map(r=>key(r[0]))).size!==rows.length||!eq(rows,ordered(rows)))fail();
 }
 if(['source-intent','unresolved-index','journal'].some(n=>expected[n].length)||
  ['abandon-archive','abandon-witness','abandon-progress'].some(n=>expected[n].length!==captures.length))fail();
 const required=['preparedIntent','terminalIntent','approvedWitnessRaw','approvedProgressRaw','approvedRetiredRaw','baselineMarkerObservation',
  'priorCursorRaw','positiveInitialCursorAbsence','firstScope','firstVault','expectedBinding','baseline','candidate'];
 const optional=['approvedDeleteIntentRaw','approvedDeletedRaw','priorRegistryRaw','priorPhysicalRaw','expectedScopeAnchor','expectedVaultAnchor'];
 for(const a of captures){
  if(!a||Object.getPrototypeOf(a)!==Object.prototype||required.some(k=>!Object.hasOwn(a,k))||
   Object.keys(a).some(k=>!required.includes(k)&&!optional.includes(k)))fail();
 }
 if(initialOnly&&(captures.some(c=>c.priorCursorRaw!==null)||
  ['completion-progress','completion-witness','scope-anchor','vault-anchor'].some(n=>expected[n].length)))fail();
 let expectedActual=expected;
 if(committedPreparedIntent!==undefined){
  const empty=Object.fromEntries(completionStores.map(n=>[n,[]]));
  const plan=createAdmissionValidator(catalog).check(empty,'source-intent',committedPreparedIntent,p);
  expectedActual={...expected,'source-intent':[[plan.intentId,stage?.currentIntent??committedPreparedIntent]],'unresolved-index':plan.rows};
 }
 const read=createHistoryInventoryReader(db,live,owner);
 let consumed=false;
 return Object.freeze({async inspect(){
  if(consumed)fail();consumed=true;live();
  async function check(){
   const inventory=await read();
   if(!stage?.finalization?.persisted&&!eq(inventory,expectedActual))fail();
   // Only project the already verified historical part of the full inventory.
   const actual=expected;
   const current=Object.fromEntries(completionStores.map(n=>[n,n==='abandon-progress'?[]:actual[n]]));
   const first=record(captures[0].preparedIntent,'h1-source-intent',27);
   const firstInitial=captures[0].priorCursorRaw===null;
   if(!acrossFrontiers&&firstInitial&&completionStores.some(n=>current[n].length))fail();
   let chain=[],frontiers=new Map(),cursorEvidence=new Map();
   const completedIds=priorIdentities(current,null);
   const globalHistoricalIds=acrossFrontiers?new Set(completedIds):priorIdentities(current,captures[0].priorCursorRaw);
   if(acrossFrontiers){
    // Full retired history must be a single source-only scope/vault chain.
    // Other scopes, group completions and rebinding stay fail-closed.
    await verifyMixedRetiredInventory(current,catalog);
    if(current['scope-anchor'].length!==1||current['vault-anchor'].length!==1)fail();
    const scope=first.slice(6,9),vault=first[10];
    const byId=new Map(current['completion-witness'].map(([k,v])=>[k,record(v,'h1-completion-witness',13)]));
    const head=record(current['vault-anchor'][0][1],'h1-vault-anchor',7);
    if(head[3]!==vault||!eq(current['scope-anchor'][0][0],scope))fail();
    let w=byId.get(head[5]);
    while(w){
     if(chain.some(x=>x[6]===w[6])||w[7]!=='source-import'||!eq(w.slice(3,6),scope)||
      w[12].length!==1||w[12][0][0]!==first[9]||w[12][0][1]!==vault||
      (w[10]?.[1]??null)!==(w[12][0][11]?.[1]??null))fail();
     chain.push(w);
     const prev=w[10];w=prev===null?null:byId.get(prev[1]);if(prev!==null&&!w)fail();
    }
    chain.reverse();if(chain.length!==byId.size||!chain.length)fail();
    const receipts=new Map();
    for(const c of captures){
     const initial=c.priorCursorRaw===null;
     const prior=initial?Object.fromEntries(completionStores.map(n=>[n,[]])):canonical(c.priorRegistryRaw);
     if(!prior||Object.getPrototypeOf(prior)!==Object.prototype||!eq(Object.keys(prior),completionStores)||
      completionStores.some(n=>!Array.isArray(prior[n]))||
      ['abandon-progress','source-intent','unresolved-index','journal'].some(n=>prior[n].length))fail();
     const count=prior['completion-witness'].length;
     if(count>chain.length||initial!==(count===0))fail();
     const prefix=new Set(chain.slice(0,count).map(w=>w[6]));
     for(const n of ['completion-witness','completion-progress'])
      if(!eq(prior[n],current[n].filter(([k])=>prefix.has(k))))fail();
     if(!initial){
      const cursor=record(c.priorCursorRaw,'h1-source-cursor',12),rev=cursor[8];id(rev);
      if(completedIds.has(rev)||cursorEvidence.has(rev)&&cursorEvidence.get(rev)!==c.priorCursorRaw)fail();
      cursorEvidence.set(rev,c.priorCursorRaw);globalHistoricalIds.add(rev);
      const physical=canonical(c.priorPhysicalRaw),o=canonical(physical.observedRaw);
      if(!eq(Object.keys(physical),['observedRaw','retainedSourceReceipts'])||
       !eq(Object.keys(o),['activeRevision','migrationId','activeSnapshot','stage','stagedSnapshot','receipt','sourceReceipt','cursor'])||
       o.stage!==null||o.stagedSnapshot!==null||o.receipt!==null||o.sourceReceipt!==null||
       o.activeRevision!==c.baseline.revision||o.migrationId!==c.baseline.migrationId||
       !eq(o.activeSnapshot,c.baseline.snapshot)||o.cursor!==c.priorCursorRaw||
       !Array.isArray(physical.retainedSourceReceipts)||!eq(physical.retainedSourceReceipts,ordered(physical.retainedSourceReceipts)))fail();
      for(const row of physical.retainedSourceReceipts){
       if(!Array.isArray(row)||row.length!==2||receipts.has(row[0])&&receipts.get(row[0])!==row[1])fail();
       receipts.set(row[0],row[1]);
      }
     }
     if(frontiers.has(count)){
      const old=frontiers.get(count);
      if(old.priorRegistryRaw!==c.priorRegistryRaw||old.priorPhysicalRaw!==c.priorPhysicalRaw||
       old.priorCursorRaw!==c.priorCursorRaw||!eq(old.baseline,c.baseline))fail();
     }else frontiers.set(count,c);
    }
    if(frontiers.size<2||!frontiers.has(chain.length))fail();
    // Current reconciliation requires captured cursor allocation evidence at
    // every completed frontier, not merely the latest source receipt.
    if(reconcile&&completedCaptures===undefined&&chain.some((_,i)=>!frontiers.has(i+1)))fail();
   }
   const excluded=new Set(globalHistoricalIds),seen=new Set(),entries=[];
   for(const captured of captures){
    const j=record(captured.preparedIntent,'h1-source-intent',27);
    const initial=captured.priorCursorRaw===null;
    const prior=acrossFrontiers?(initial?Object.fromEntries(completionStores.map(n=>[n,[]])):canonical(captured.priorRegistryRaw)):current;
    const historicalIds=priorIdentities(prior,captured.priorCursorRaw);
    if(seen.has(j[3])||!eq(j.slice(6,15),first.slice(6,15))||j[16]!==first[16]||
     captured.positiveInitialCursorAbsence!==initial||
     (!acrossFrontiers&&(!eq(j.slice(17,18),first.slice(17,18))||!eq(j.slice(19,22),first.slice(19,22))||
     captured.priorCursorRaw!==captures[0].priorCursorRaw||initial!==firstInitial||
     captured.baselineMarkerObservation!==captures[0].baselineMarkerObservation||
     !eq(captured.baseline,captures[0].baseline))))fail();
    seen.add(j[3]);
    const a={...captured,profile:p,profiles:catalog,coordinator,handle,epoch,db,vaultDb,authorizeFixture,
     archiveFixture:true,completionRegistry:true};
    const b=a.baseline;
    if(!b||Object.getPrototypeOf(b)!==Object.prototype||
     !eq(Object.keys(b).sort(),['migrationId','revision','snapshot','sourceKind','state','version'])||
     b.version!==1||b.state!=='active'||!['fresh','legacy'].includes(b.sourceKind)||b.revision!==j[19]||b.migrationId!==j[20]||
     await snapshotDigest(b.snapshot)!==j[21]||await snapshotDigest(a.candidate)!==j[24]||
     (j[25]==='no-change'&&!eq(b.snapshot,a.candidate)))fail();
    if(initial){
     if(a.firstScope!==true||a.firstVault!==true||a.priorRegistryRaw!==undefined||a.priorPhysicalRaw!==undefined||
      a.expectedScopeAnchor!==undefined||a.expectedVaultAnchor!==undefined||
      (acrossFrontiers&&j[19]!==chain[0][12][0][3]))fail();
    }else{
     if(a.priorRegistryRaw!==key(prior)||typeof a.priorPhysicalRaw!=='string'||
      (!acrossFrontiers&&a.priorPhysicalRaw!==captures[0].priorPhysicalRaw))fail();
     const validator=await createSubsequentSourceAdmission({...a,subsequentAbandonInspection:true,subsequentAbandonArchiveInspection:true});
     await validator.verifyPrior(a.priorRegistryRaw,a.priorPhysicalRaw);
    }
    const slice={...actual};
    for(const n of ['abandon-archive','abandon-witness','abandon-progress'])slice[n]=actual[n].filter(([k])=>k===j[3]);
    const q=await projectArchive(a,slice,prior);
    // Each slice has already checked its own exact canonical evidence;
    // all historical allocated IDs must also be disjoint across slices.
    for(const v of q.excludedAllocatedIds)if(!historicalIds.has(v)){
     if(excluded.has(v))fail();excluded.add(v);
    }
    entries.push(Object.freeze({intentId:q.intentId,terminalDigest:q.terminalDigest,witnessDigest:q.witnessDigest,
     retiredRevision:q.retiredRevision,stageDisposition:q.stageDisposition,priorCursorDigest:q.priorCursorDigest,
     ...(acrossFrontiers?{historicalCompletionCount:prior['completion-witness'].length,
      historicalCompletionDigest:await hash(key(prior))}: {})}));
   }
   if(!eq([...seen].sort(),actual['abandon-archive'].map(([k])=>k)))fail();
   entries.sort((a,b)=>a.intentId<b.intentId?-1:a.intentId>b.intentId?1:0);
   let completedAllocations;
   if(completedCaptures!==undefined){
    const proof=await projectCompletedSourceAllocations(current,completedCaptures,{
     db,vaultDb,profile:p,profiles:catalog,coordinator,handle,epoch,authorizeFixture,
     archiveFixture:true,subsequentAbandonInspection:true,subsequentAbandonArchiveInspection:true
    });
    // Every completion still has original cursor and physical evidence.
    // Where an archive also captured that point, the two views must agree.
    for(const [count,capture] of frontiers){
     if(!eq(proof.frontiers[count],[capture.baseline,capture.priorCursorRaw,
      capture.priorRegistryRaw??null,capture.priorPhysicalRaw??null]))fail();
    }
    const archiveIds=[...excluded].filter(id=>!globalHistoricalIds.has(id));
    const originalIds=new Set(proof.excludedAllocatedIds),genesisRevision=chain[0][12][0][3];
    // The genesis revision is a reference in the first witness, not an
    // allocation by a completed source operation.
    if(archiveIds.some(id=>originalIds.has(id))||
     [...globalHistoricalIds].some(id=>id!==genesisRevision&&!originalIds.has(id)))fail();
    completedAllocations=proof.entries;
    for(const id of originalIds)excluded.add(id);
   }
   let physicalRaw,physicalProjection,stageObservation,promotionObservation,completionProjection,hasStage=false;
   if(reconcile){
    const latest=acrossFrontiers?frontiers.get(chain.length):captures[0];
    const j=record(latest.preparedIntent,'h1-source-intent',27),initial=latest.priorCursorRaw===null;
    const baseline=latest.baseline;
    // The independently captured prestate must itself describe the exact
    // fully retired physical inventory. The current reader checks *all*
    // actual stores, including positive absence of stage/generic receipt.
    const expectedPhysical=initial?key({observedRaw:key({activeRevision:baseline.revision,migrationId:baseline.migrationId,
     activeSnapshot:baseline.snapshot,stage:null,stagedSnapshot:null,receipt:null,sourceReceipt:null,cursor:null}),
     retainedSourceReceipts:[]}):latest.priorPhysicalRaw;
    const historic=canonical(expectedPhysical),observed=canonical(historic.observedRaw);
    if(!eq(Object.keys(historic),['observedRaw','retainedSourceReceipts'])||
     !eq(Object.keys(observed),['activeRevision','migrationId','activeSnapshot','stage','stagedSnapshot','receipt','sourceReceipt','cursor'])||
     observed.activeRevision!==baseline.revision||observed.migrationId!==baseline.migrationId||
     !eq(observed.activeSnapshot,baseline.snapshot)||observed.cursor!==latest.priorCursorRaw||
     [observed.stage,observed.stagedSnapshot,observed.receipt,observed.sourceReceipt].some(v=>v!==null)||
     !Array.isArray(historic.retainedSourceReceipts)||
     historic.retainedSourceReceipts.length!==current['completion-witness'].filter(([,v])=>JSON.parse(v)[7]==='source-import').length)fail();
    // Same-frontier subsequent fixtures also need identical captured
    // physical baselines, not just equal source-cursor metadata.
    if(!acrossFrontiers&&captures.some(c=>!eq(c.baseline,baseline)||c.priorPhysicalRaw!==latest.priorPhysicalRaw))fail();
    const physicalArgs={profile:p,profiles:catalog,coordinator,handle,epoch,db:vaultDb,authorizeFixture};
    if(stage){
     const {currentIntent,preparedIntent,expectedBinding,priorCursorRaw,candidate,predecessorIntent,promoted,committingIntent,finalization}=stage;
     hasStage=record(preparedIntent,'h1-source-intent',27)[25]==='changed';
     if(predecessorIntent===undefined&&!hasStage)fail();
     if(!eq(stage.baseline,baseline)||priorCursorRaw!==latest.priorCursorRaw)fail();
     const physicalPlan={...physicalArgs,baseline,candidate,preparedIntent,expectedBinding,priorCursorRaw,
      positiveInitialCursorAbsence:false,retainedSourceReceiptsRaw:key(historic.retainedSourceReceipts)};
     const retirement=finalization?.retirement;
     let readStaged;
     if(retirement!==undefined){
      if(!finalization.persisted||!Array.isArray(retirement.removed)||retirement.removed.length!==2||
       retirement.removed.some(v=>typeof v!=='boolean')||typeof retirement.progress!=='string'||
        !Array.isArray(retirement.trail)||retirement.trail.at(-1)!==retirement.progress)fail();
      const access=await createSubsequentSourceRetirementAccess(physicalPlan);
      const captured=canonical(retirement.promotionObservation);
      // Original approved promotion is historical evidence, not a new
      // physical observation. The entire current physical inventory must
      // independently equal that capture with only proven absences.
      const currentObservation={...captured,
       ...(retirement.removed[0]?{stage:null,stagedSnapshot:null}:{}),
       ...(retirement.removed[1]?{receipt:null}:{})};
      readStaged=async()=>{
       const actual=await access.read();
       if(!eq(actual.removed,retirement.removed)||actual.observedRaw!==key(currentObservation))fail();
       return {fact:2,observedRaw:retirement.promotionObservation};
      };
     }else readStaged=await createSubsequentSourceObservationReader(physicalPlan);
     const firstRead=await readStaged();
     if(firstRead.fact!==(promoted?2:hasStage?1:0))fail();
     const current=record(currentIntent,'h1-source-intent',27),staged=canonical(firstRead.observedRaw);
     // A promoted result is read against exact plan facts. Only the original
     // baseline and owned stage can reconstruct the independently approved before observation.
     const preceding=promoted?{...observed,stage:staged.stage,stagedSnapshot:staged.stagedSnapshot}:staged;
     const precedingRaw=key(preceding);
     const inspector=createSourceIntentInspector({...physicalArgs,preparedIntent,expectedBinding,priorCursorRaw,positiveInitialCursorAbsence:false});
     if(predecessorIntent!==undefined){
      if(hasStage){
       const predecessor=record(predecessorIntent,'h1-source-intent',27);
       if(excluded.has(predecessor[4])||predecessor[26]!=='staged'||
        (await inspector.inspect(preparedIntent,precedingRaw,predecessor[4])).nextIntent!==predecessorIntent)fail();
      }else if(predecessorIntent!==preparedIntent)fail();
      const committingRaw=committingIntent??currentIntent;
      const committing=record(committingRaw,'h1-source-intent',27);
      if(excluded.has(committing[4])||committing[26]!=='committing'||
       (await inspector.inspect(predecessorIntent,precedingRaw,committing[4])).nextIntent!==committingRaw)fail();
      if(committingIntent!==undefined&&(excluded.has(current[4])||current[26]!=='acknowledged'||
       (await inspector.inspect(committingIntent,firstRead.observedRaw,current[4])).nextIntent!==currentIntent))fail();
     }else if(currentIntent!==preparedIntent){
      if(excluded.has(current[4])||current[26]!=='staged'||
       (await inspector.inspect(preparedIntent,precedingRaw,current[4])).nextIntent!==currentIntent)fail();
     }
     if(!eq(await read(),inventory)||!eq(await readStaged(),firstRead))fail();
     const retired={...preceding,stage:null,stagedSnapshot:null};
     if(key(retired)!==historic.observedRaw)fail();
     physicalRaw=expectedPhysical;
     stageObservation=precedingRaw;
     if(promoted)promotionObservation=firstRead.observedRaw;
     if(finalization){
      const ids=Object.values(finalization.revisions);
      if(ids.some(v=>excluded.has(v)||[record(predecessorIntent,'h1-source-intent',27)[4],
       record(committingIntent,'h1-source-intent',27)[4],current[4]].includes(v)))fail();
      const scope=current.slice(6,9),vault=current[10];
      const context=await createSubsequentSourceCompletionContext({...physicalArgs,db,vaultDb,baseline,candidate,
       preparedIntent,expectedBinding,priorCursorRaw,positiveInitialCursorAbsence:false,terminalIntent:currentIntent,
       priorRegistryRaw:latest.priorRegistryRaw,
       priorPhysicalRaw:expectedPhysical,expectedScopeAnchor:actual['scope-anchor'][0][1],expectedVaultAnchor:actual['vault-anchor'][0][1],
       archiveFixture:true,subsequentAbandonInspection:true,subsequentAbandonArchiveInspection:true});
      const proof=await context.project(promotionObservation,finalization.revisions);
      const finalized={...expectedActual,
       'completion-witness':ordered([...expectedActual['completion-witness'],[current[3],proof.witness]]),
       'completion-progress':ordered([...expectedActual['completion-progress'],[current[3],proof.progress]]),
       'scope-anchor':[[scope,proof.scopeAnchor]],'vault-anchor':[[vault,proof.vaultAnchor]]};
      if(retirement!==undefined){
       const original=record(preparedIntent,'h1-source-intent',27);
       const unavailable=new Set([...original,...excluded,...ids,record(predecessorIntent,'h1-source-intent',27)[4],
        record(committingIntent,'h1-source-intent',27)[4],current[4]]);
       id(retirement.previewId);if(unavailable.has(retirement.previewId))fail();unavailable.add(retirement.previewId);
       const validRevision=v=>typeof v==='string'&&v.length===36&&uuid.test(v)&&!unavailable.has(v);
       // Also enforce the full progress trail in this reader, not merely in
       // the outer mutator. The stored completion must match the independent
       // original G3.5 capture; absent artifacts cannot supply new evidence.
       const approved=canonical(retirement.approvedFinalizationRaw),ack=canonical(approved.approvedCommitAckRaw);
       if(approved.acknowledgedIntent!==currentIntent||!eq(approved.revisions,finalization.revisions)||
        !eq(approved.completion,proof)||ack.acknowledgedIntent!==currentIntent||ack.committingIntent!==committingIntent||
        ack.promotedObservation!==retirement.promotionObservation)fail();
       verifyArchivedRetirementTrail(retirement.trail,retirement.removed,proof.progress,hasStage,validRevision);
       const g=record(retirement.progress,'h1-completion-progress',8);
       finalized['completion-progress']=ordered([...expectedActual['completion-progress'],[current[3],retirement.progress]]);
       if(g[6]==='retired'){
        finalized['source-intent']=[];finalized['unresolved-index']=[];
       }
      }
      if(!eq(inventory,finalization.persisted?finalized:expectedActual)||!eq(await readStaged(),firstRead))fail();
      completionProjection=proof;
     }
    }else{
     const readPhysical=await createSourcePriorObservationReader({...latest,...physicalArgs});
     physicalRaw=await readPhysical();if(physicalRaw!==expectedPhysical)fail();
     if(!eq(await read(),inventory)||await readPhysical()!==physicalRaw)fail();
    }
    physicalProjection=Object.freeze({activeRevision:observed.activeRevision,activeSnapshotDigest:j[21],
     cursorDigest:j[17],retainedReceiptCount:historic.retainedSourceReceipts.length,
     physicalDigest:await hash(physicalRaw),unresolvedArtifactsAbsent:stage?.finalization?.retirement?stage.finalization.retirement.removed.every(Boolean):!hasStage&&promotionObservation===undefined});
   }
   if(!eq(await read(),inventory))fail();live();
   const projection=Object.freeze({status:completedAllocations?'archived-source-allocations-verified':reconcile?'archived-source-history-reconciled':
    acrossFrontiers?'archived-source-history-frontiers-verified':'archived-source-history-metadata-verified',registryDigest:await hash(key(actual)),
    entries:Object.freeze(entries),excludedAllocatedIds:Object.freeze([...excluded].sort()),
    ...(acrossFrontiers?{completionCount:chain.length,frontierCount:frontiers.size}:{}),
    ...(completedAllocations?{completedAllocations}:{}),
    ...(reconcile?{physical:physicalProjection}:{})});
   return {projection,physicalRaw,stageObservation,promotionObservation,completionProjection,committedRegistry:key(inventory)};
  }
  const before=await check(),projection=before.projection;
  const q=Object.freeze({action:stage?.finalization?.retirement?'verify-archived-source-retirement':stage?.finalization?'verify-archived-source-finalization':stage?.committingIntent!==undefined?'verify-archived-source-acknowledged':stage?.promoted?'verify-archived-source-promotion':stage?.predecessorIntent!==undefined?'verify-archived-source-committing':stage?'verify-archived-source-stage':completedCaptures!==undefined?'verify-archived-source-allocations':initialOnly?'reconcile-initial-archived-source-history':reconcile?'reconcile-archived-source-history':acrossFrontiers?'inspect-archived-source-history-frontiers':'inspect-archived-source-history-metadata',epoch,registry:approvedRegistryRaw,
   approvedArchivesRaw,projection,...(reconcile?{frontierMode:initialOnly?'same':args.frontierMode,physicalRaw:before.physicalRaw}:{}),
   ...(approvedCapturesRaw===undefined?{}:{approvedCapturesRaw}),
   ...(stage?{stageObservation:before.stageObservation}:{}),
   ...(stage?.promoted?{promotionObservation:before.promotionObservation}:{}),
   ...(stage?.finalization?{completionProjection:before.completionProjection}:{}),
   ...(stage?.finalization?.retirement?{retirement:structuredClone(stage.finalization.retirement),promotionObservationIsHistorical:true}:{}),
   ...(committedPreparedIntent===undefined?{}:{committedRegistry:before.committedRegistry})});
  if(await authorizeFixture(q)!==q)fail();live();
  if(!eq(await check(),before))fail();live();return projection;
 }});
}
