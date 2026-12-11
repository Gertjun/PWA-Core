// Isolated single-source physical transaction component. Preprovisioned
// synthetic DB only; no durable registry admission, source retrieval,
// actual authentication, dispatch recovery or production entry.
import {requireVerifiedProfile,physicalVaultName} from './profile.js';
import {snapshotDigest} from './snapshot-codec.js';
import {createSourceIntentInspector} from './source-intent-inspector.js';
const stores=['receipt','source-cursor','source-receipt','staged-candidate','vault-record'];
const fail=()=>{throw new Error('H1-bronopslag geblokkeerd; expliciete controle vereist.');};
const tuple=(tag,...tail)=>JSON.stringify(['pwa-core',tag,1,...tail]);
function equal(a,b){
 if(Object.is(a,b))return true;
 if(!a||!b||typeof a!=='object'||typeof b!=='object'||Object.getPrototypeOf(a)!==Object.getPrototypeOf(b))return false;
 if(![Object.prototype,Array.prototype].includes(Object.getPrototypeOf(a)))return false;
 const ak=Reflect.ownKeys(a),bk=Reflect.ownKeys(b);
 return ak.length===bk.length&&ak.every(k=>{
  const x=Object.getOwnPropertyDescriptor(a,k),y=Object.getOwnPropertyDescriptor(b,k);
  return !!y&&Object.hasOwn(x,'value')&&Object.hasOwn(y,'value')&&x.enumerable===y.enumerable&&equal(x.value,y.value);
 });
}
function exact(v,keys){
 if(!v||Object.getPrototypeOf(v)!==Object.prototype||Reflect.ownKeys(v).length!==keys.length)fail();
 for(const k of keys){const d=Object.getOwnPropertyDescriptor(v,k);if(!d||!d.enumerable||!Object.hasOwn(d,'value'))fail();}
}
const req=q=>new Promise((resolve,reject)=>{q.onsuccess=()=>resolve(q.result);q.onerror=()=>reject(q.error);});
const attempts=new WeakMap(),claims=new Set();
export async function createSourceVaultTransaction(args){return createSourcePhysical(args,false);}
export async function createSourceObservationReader(args){return createSourcePhysical(args,true);}
// Subsequent paths require exact previously validated receipt inventory.
// These internal primitives are not independent durable admission authority.
export async function createSubsequentSourceVaultTransaction(args){return createSourcePhysical(args,false,true);}
// Internal synthetic commit-only route. The caller must independently verify
// the approved committing intent and the complete archive before permitting it.
export async function createSubsequentSourcePreparedPromotion(args){
 const transaction=await createSourcePhysical(args,false,true,true);
 return Object.freeze({commit:transaction.commit});
}
export async function createSubsequentSourceObservationReader(args){return createSourcePhysical(args,true,true);}
// Read-only full retained source inventory for subsequent admission.
export async function createSourcePriorObservationReader(args){return createSourcePhysical(args,'prior-source');}
// Internal retirement-only primitive; caller verifies durable delete intent.
export async function createSourceRetirementAccess(args){return createSourcePhysical(args,'retirement');}
// Internal fixture-only primitive; caller rechecks exact durable delete intent.
export async function createSourceAbandonStageAccess(args){return createSourcePhysical(args,'abandon-stage');}
export async function createSubsequentSourceAbandonStageAccess(args){return createSourcePhysical(args,'abandon-stage',true);}
export async function createSubsequentSourceRetirementAccess(args){return createSourcePhysical(args,'retirement',true);}
async function createSourcePhysical({db,profile,profiles,coordinator,handle,epoch,preparedIntent,
 priorCursorRaw,positiveInitialCursorAbsence,expectedBinding,baseline,candidate,authorizeFixture,retainedSourceReceiptsRaw},readOnly,subsequent=false,resumeStage=false){
 const p=requireVerifiedProfile(profile),owner=coordinator.inspect(handle);
 coordinator.assertCurrent(handle,epoch);
 if(owner.profile!==p||p.required.length!==1||(!readOnly&&typeof authorizeFixture!=='function'))fail();
 const inspector=createSourceIntentInspector({profile:p,profiles,preparedIntent,priorCursorRaw,positiveInitialCursorAbsence,expectedBinding});
 const j=JSON.parse(preparedIntent),intent=j[3],op=j[5],ref=j[9],vault=j[10],source=j[11],lineage=j[14],changed=j[25]==='changed';
 const ordered=rows=>[...rows].sort(([a],[b])=>a<b?-1:a>b?1:0);
 let retained=[];
 if(subsequent){
  if(typeof retainedSourceReceiptsRaw!=='string'||typeof priorCursorRaw!=='string'||positiveInitialCursorAbsence!==false)fail();
  retained=JSON.parse(retainedSourceReceiptsRaw);
  if(!Array.isArray(retained)||!retained.length||retained.length>=256||
   retained.some(a=>!Array.isArray(a)||a.length!==2||typeof a[0]!=='string'||typeof a[1]!=='string'||a[0]===op)||
   new Set(retained.map(a=>a[0])).size!==retained.length||
   JSON.stringify(ordered(retained))!==retainedSourceReceiptsRaw)fail();
 }
 const cursorKey=Object.freeze([source,lineage]);
 const binding=Object.freeze([...expectedBinding]);
 function checkDb(){
  if(!db||db.name!==physicalVaultName(vault)||db.version!==1||!equal(Array.from(db.objectStoreNames),stores))fail();
 }
 checkDb();
 exact(baseline,['version','revision','state','snapshot','migrationId','sourceKind']);
 for(const s of [baseline.snapshot,candidate]){
  exact(s,['envelope','sync','device','deviceId']);
  if(typeof s.envelope!=='string'||['sync','device','deviceId'].some(k=>s[k]!==null&&typeof s[k]!=='string'))fail();
 }
 const old=structuredClone(baseline),next=structuredClone(candidate);
 if(old.version!==1||old.state!=='active'||!['fresh','legacy'].includes(old.sourceKind)||
  old.revision!==j[19]||old.migrationId!==j[20]||(!changed&&!equal(old.snapshot,next)))fail();
 if(await snapshotDigest(old.snapshot)!==j[21]||await snapshotDigest(next)!==j[24])fail();
 coordinator.assertCurrent(handle,epoch);
 const stage=changed?{version:1,intentId:intent,domainRef:ref,operationId:op,stageRevision:j[22],expectedRevision:j[19],
  plannedCommitRevision:j[23],migrationId:j[20],snapshotDigest:j[24],snapshot:next}:null;
 const stageRaw=changed?tuple('h1-stage',intent,ref,op,j[22],j[19],j[23],j[20],j[24]):null;
 const generic=changed?tuple('h1-receipt',intent,ref,op,'group-write',j[19],j[22],j[20],j[23],null,j[24]):null;
 const sourceReceipt=tuple('h1-source-receipt',intent,op,ref,...j.slice(11,17),j[19],j[23],j[25],j[24]);
 const cursor=tuple('h1-source-cursor',...j.slice(11,16),j[18],op,j[23],j[25]);
 const promoted=changed?{...old,revision:j[23],snapshot:next}:old;
 async function transaction(mode,body){
  coordinator.assertCurrent(handle,epoch);checkDb();
  const tx=db.transaction(stores,mode,mode==='readwrite'?{durability:'strict'}:undefined);
  const done=new Promise((resolve,reject)=>{tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error||new Error('H1-brontransactie afgebroken.'));});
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
   if(keys.length!==values.length||keys.length>((readOnly==='prior-source'||subsequent)&&n==='source-receipt'?256:1))fail();
   const rows=keys.map((k,i)=>[k,values[i]]);
   return [n,subsequent&&n==='source-receipt'?ordered(rows):rows];
  })));
 }
 // Exact entire source-receipt inventory. Default first-source path still
 // requires no retained receipts; subsequent path retains every prior row.
 function expected(fact){
  return {'receipt':changed&&fact===2?[[op,generic]]:[],
   'source-cursor':fact===2?[[cursorKey,cursor]]:priorCursorRaw===null?[]:[[cursorKey,priorCursorRaw]],
   'source-receipt':ordered([...retained,...(fact===2?[[op,sourceReceipt]]:[])]),
   'staged-candidate':changed&&fact!==0?[[op,stage]]:[],
   'vault-record':[['current',fact===2?promoted:old]]};
 }
 function assertFact(rows,fact){if(!equal(rows,expected(fact)))fail();}
 function observation(rows){
  const active=rows['vault-record'][0][1],s=rows['staged-candidate'][0]?.[1];
  return JSON.stringify({activeRevision:active.revision,migrationId:active.migrationId,activeSnapshot:active.snapshot,
   stage:s?stageRaw:null,stagedSnapshot:s?s.snapshot:null,receipt:rows.receipt[0]?.[1]??null,
   sourceReceipt:rows['source-receipt'].find(([k])=>k===op)?.[1]??null,cursor:rows['source-cursor'][0]?.[1]??null});
 }
 async function observe(fact){
  if(![0,1,2].includes(fact)||(!changed&&fact===1))fail();
  const rows=await transaction('readonly',scan);assertFact(rows,fact);return observation(rows);
 }
 // A fresh recovery session may observe any exact physical fact, including
 // a durable effect one step ahead. No mutating capability is returned.
 if(readOnly==='prior-source')return async function readPrior(){
  const rows=await transaction('readonly',scan),receipts=rows['source-receipt'];
  if(receipts.some(([k,v])=>typeof k!=='string'||typeof v!=='string')||
     new Set(receipts.map(([k])=>k)).size!==receipts.length)fail();
  const retained=[...receipts].sort(([a],[b])=>a<b?-1:a>b?1:0);
  // Compare all remaining actual stores to the exact original prestate.
  // Return ALL retained source rows for separate history verification;
  // never infer that unknown evidence is disposable.
  const pre={...rows,'source-receipt':[]};
  assertFact(pre,0);
  const observedRaw=observation(pre),result=await inspector.inspect(preparedIntent,observedRaw,globalThis.crypto.randomUUID());
  if(result.status!==(changed?'blocked-storage-step':'source-intent-only-proposal'))fail();
  coordinator.assertCurrent(handle,epoch);
  return JSON.stringify({observedRaw,retainedSourceReceipts:retained});
 };
 if(readOnly==='abandon-stage'){
  if(!changed||(!subsequent&&(priorCursorRaw!==null||positiveInitialCursorAbsence!==true))||
   (subsequent&&(typeof priorCursorRaw!=='string'||positiveInitialCursorAbsence!==false))||typeof authorizeFixture!=='function')fail();
  let used=false;
  async function read(){
   const rows=await transaction('readonly',scan),matches=[0,1].filter(f=>equal(rows,expected(f)));
   if(matches.length!==1)fail();
   return Object.freeze({fact:matches[0],observedRaw:observation(rows)});
  }
  return Object.freeze({async remove(before){
   if(used)fail();used=true;
   if(!before||before.fact!==1||!equal(await read(),before))fail();
   const q=Object.freeze({action:subsequent?'remove-abandoned-subsequent-source-stage-physical':'remove-abandoned-source-stage-physical',intentId:intent,operationId:op,epoch,
    ...(subsequent?{priorCursorRaw,retainedSourceReceiptsRaw}:{}),observations:before.observedRaw});
   if(await authorizeFixture(q)!==q)fail();coordinator.assertCurrent(handle,epoch);
   await transaction('readwrite',async s=>{
    assertFact(await scan(s),1);coordinator.assertCurrent(handle,epoch);
    await req(s['staged-candidate'].delete(op));
   });
   const after=await read();if(after.fact!==0)fail();return after;
  }});
 }
 if(readOnly==='retirement'){
  function terminalRows(removed){
   if(!Array.isArray(removed)||removed.length!==2||removed.some(v=>typeof v!=='boolean')||
      (!changed&&removed.some(v=>!v))||(removed[1]&&!removed[0]))fail();
   const rows=expected(2);
   if(removed[0])rows['staged-candidate']=[];
   if(removed[1])rows.receipt=[];
   return rows;
  }
  async function read(){
   const rows=await transaction('readonly',scan);
   const removed=[rows['staged-candidate'].length===0,rows.receipt.length===0];
   if(!equal(rows,terminalRows(removed)))fail();
   return Object.freeze({removed:Object.freeze(removed),observedRaw:observation(rows)});
  }
  return Object.freeze({read,async remove(kind,before){
   if(!changed||!['stage','receipt'].includes(kind))fail();
   const i=kind==='stage'?0:1,store=i===0?'staged-candidate':'receipt';
   if(!before||before.removed[i]||(i===1&&!before.removed[0])||!equal(await read(),before))fail();
   await transaction('readwrite',async s=>{
    if(!equal(await scan(s),terminalRows(before.removed)))fail();
    coordinator.assertCurrent(handle,epoch);await req(s[store].delete(op));
   });
   const after=await read(),removed=[...before.removed];removed[i]=true;
   if(!equal(after.removed,removed))fail();
   return after;
  }});
 }
 if(readOnly)return async function read(){
  const rows=await transaction('readonly',scan);
  const matches=(changed?[0,1,2]:[0,2]).filter(fact=>equal(rows,expected(fact)));
  if(matches.length!==1)fail();
  return Object.freeze({fact:matches[0],observedRaw:observation(rows)});
 };
 // Verify exact physical prestate and original cursor digest before issuing
 // any synthetic capability; no hash awaits inside IDB write transactions.
 const existingStage=resumeStage&&changed;
 const initial=await observe(existingStage?1:0),start=await inspector.inspect(preparedIntent,initial,globalThis.crypto.randomUUID());
 if(start.status!==(changed&&!existingStage?'blocked-storage-step':'source-intent-only-proposal'))fail();
 coordinator.assertCurrent(handle,epoch);
 let attemptedStage=false,attemptedCommit=false,stagedHere=existingStage;
 async function permit(action,currentIntent,observations){
  const q=Object.freeze({action,intentId:intent,operationId:op,epoch,preparedIntent,currentIntent,
   binding,priorCursorRaw,...(subsequent?{retainedSourceReceiptsRaw}:{}),observations});
  if(await authorizeFixture(q)!==q)fail();
  coordinator.assertCurrent(handle,epoch);
 }
 async function serial(action,body){
  coordinator.assertCurrent(handle,epoch);
  const claim=JSON.stringify([vault,intent,action]);
  if(claims.has(claim))fail();
  let used=attempts.get(db);if(!used){used=new Set();attempts.set(db,used);}
  if(used.has(claim))fail();used.add(claim);claims.add(claim);
  try{return await body();}finally{claims.delete(claim);}
 }
 return Object.freeze({observe,async stage(currentIntent){
  if(resumeStage||!changed||attemptedStage||attemptedCommit||currentIntent!==preparedIntent)fail();
  attemptedStage=true;
  return serial('stage',async()=>{
   const before=await observe(0);
   if((await inspector.inspect(currentIntent,before,globalThis.crypto.randomUUID())).status!=='blocked-storage-step')fail();
   await permit('source-stage',currentIntent,before);
   await transaction('readwrite',async s=>{
    assertFact(await scan(s),0);coordinator.assertCurrent(handle,epoch);
    await req(s['staged-candidate'].add(stage,op));
   });
   const after=await observe(1);
   if((await inspector.inspect(currentIntent,after,globalThis.crypto.randomUUID())).status!=='source-intent-only-proposal')fail();
   coordinator.assertCurrent(handle,epoch);stagedHere=true;
   return Object.freeze({status:'source-stage-observed'});
  });
 },async commit(currentIntent){
  if(attemptedCommit||(changed&&!stagedHere))fail();attemptedCommit=true;
  return serial('commit',async()=>{
   const fact=changed?1:0,before=await observe(fact);
   const result=await inspector.inspect(currentIntent,before,globalThis.crypto.randomUUID());
   if(JSON.parse(currentIntent)[26]!=='committing'||result.status!=='blocked-storage-step')fail();
   await permit('source-commit',currentIntent,before);
   await transaction('readwrite',async s=>{
    assertFact(await scan(s),fact);coordinator.assertCurrent(handle,epoch);
    const writes=[req(s['source-receipt'].add(sourceReceipt,op)),
     req(s['source-cursor'][priorCursorRaw===null?'add':'put'](cursor,cursorKey))];
    if(changed)writes.push(req(s['vault-record'].put(promoted,'current')),req(s.receipt.add(generic,op)));
    await Promise.all(writes);
   });
   const after=await observe(2);
   const ack=await inspector.inspect(currentIntent,after,globalThis.crypto.randomUUID());
   if(ack.status!=='source-intent-only-proposal'||JSON.parse(ack.nextIntent)[26]!=='acknowledged')fail();
   coordinator.assertCurrent(handle,epoch);
   // No actual registry acknowledgement, group success or index release.
   return Object.freeze({status:'source-commit-observed',revision:j[23]});
  });
 }});
}
