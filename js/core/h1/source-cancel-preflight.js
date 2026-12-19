// Read-only source-cancel eligibility under the synthetic H1 contract.
// The separate trusted authority fixture is NOT independent cryptographic
// proof or a real marker reader. No abandon witness, dispatch or deletion.
import {requireVerifiedProfile} from './profile.js';
import {createSourceIntentRegistry,createSubsequentSourceIntentRegistry} from './source-intent-registry.js';
import {snapshotDigest} from './snapshot-codec.js';
const fail=()=>{throw new Error('H1-bronannulering geblokkeerd; expliciete controle vereist.');};
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const tuple=(tag,...tail)=>JSON.stringify(['pwa-core',tag,1,...tail]);
async function hash(raw){
 if(typeof raw!=='string')fail();
 const h=await globalThis.crypto.subtle.digest('SHA-256',new TextEncoder().encode(raw));
 return Array.from(new Uint8Array(h),b=>b.toString(16).padStart(2,'0')).join('');
}
const fields=['binding','activeRevision','migrationId','snapshotDigest','baselineMarkerRaw','observedMarkerRaw',
 'verifiedMarkerAbsence','dispatch','publication','recoverableSnapshotDigest'];
function authority(raw,binding,j){
 // Exact non-persisted synthetic observation, supplied by a separate
 // authority fixture. Never infer no-dispatch from missing receipts.
 if(typeof raw!=='string')fail();
 const a=JSON.parse(raw);
 if(!a||Object.getPrototypeOf(a)!==Object.prototype||!eq(Object.keys(a),fields)||JSON.stringify(a)!==raw||
  !eq(a.binding,binding)||a.activeRevision!==j[19]||a.migrationId!==j[20]||a.snapshotDigest!==j[21]||
  a.recoverableSnapshotDigest!==j[21]||a.dispatch!=='positively-not-dispatched'||a.publication!=='positively-none'||
  typeof a.verifiedMarkerAbsence!=='boolean'||(a.baselineMarkerRaw===null)!==a.verifiedMarkerAbsence||
  (a.baselineMarkerRaw!==null&&(typeof a.baselineMarkerRaw!=='string'||!a.baselineMarkerRaw.length))||
  a.observedMarkerRaw!==a.baselineMarkerRaw)fail();
 return a;
}
export function createSourceCancelPreflight(args){return createPreflight(args,false);}
export function createSubsequentSourceCancelPreflight(args){return createPreflight(args,true);}
function createPreflight(args,subsequent){
 const {profile,coordinator,handle,epoch,preparedIntent,readAuthorityFixture,authorizeFixture,priorCursorRaw,
  priorRegistryRaw,priorPhysicalRaw}=args;
 const p=requireVerifiedProfile(profile),owner=coordinator.inspect(handle);
 coordinator.assertCurrent(handle,epoch);
 if(owner.profile!==p||p.required.length!==1||typeof readAuthorityFixture!=='function'||typeof authorizeFixture!=='function')fail();
 const binding=Object.freeze([...args.expectedBinding]),common={...args,profiles:Object.freeze([...args.profiles]),expectedBinding:binding};
 const j=JSON.parse(preparedIntent),intentId=j[3],changed=j[25]==='changed';
 let consumed=false;
 return Object.freeze({async inspect(raw){
  if(consumed)fail();consumed=true;coordinator.assertCurrent(handle,epoch);
  const a=JSON.parse(raw);
  if(!Array.isArray(a)||a.length!==27||JSON.stringify(a)!==raw||
   !['prepared','staged'].includes(a[26])||(a[26]==='prepared'&&raw!==preparedIntent)||
   (a[26]==='staged'&&(!changed||j.includes(a[4])||(priorCursorRaw!==null&&JSON.parse(priorCursorRaw).slice(8,11).includes(a[4])))))fail();
  // This registry facade is used solely for read-only inspection. Any
  // accidental call to its mutating approval path is denied.
  const reg=await (subsequent?createSubsequentSourceIntentRegistry:createSourceIntentRegistry)({...common,authorizeFixture:async()=>null});
  const read=async()=>{
   const q=await reg.inspect(raw),o=JSON.parse(q.observedRaw);
   if(q.expectedIntent!==raw||![0,1].includes(q.fact)||(a[26]==='staged'&&q.fact!==1)||
    (!changed&&q.fact!==0)||!['blocked-storage-step','source-intent-only-proposal'].includes(q.status)||
    o.activeRevision!==j[19]||o.migrationId!==j[20]||await snapshotDigest(o.activeSnapshot)!==j[21]||
    o.receipt!==null||o.sourceReceipt!==null||o.cursor!==priorCursorRaw||
    (q.fact===0&&(o.stage!==null||o.stagedSnapshot!==null))||
    (q.fact===1&&(typeof o.stage!=='string'||await snapshotDigest(o.stagedSnapshot)!==j[24])))fail();
   coordinator.assertCurrent(handle,epoch);
   return Object.freeze({fact:q.fact,observedRaw:q.observedRaw});
  };
  const observed=await read();
  const challenge=Object.freeze({action:'observe-source-cancel-authority',intentId,epoch,binding,
   preparedIntent,currentIntent:raw,observations:observed.observedRaw,
   ...(subsequent?{priorRegistryRaw,priorPhysicalRaw}:{})});
  const proofRaw=await readAuthorityFixture(challenge),proof=authority(proofRaw,binding,j);
  coordinator.assertCurrent(handle,epoch);
  const o=JSON.parse(observed.observedRaw),markerDigest=proof.baselineMarkerRaw===null?null:await hash(proof.baselineMarkerRaw),
   baselineRecordDigest=await hash(tuple('h1-prestate',j[10],'active',j[19],j[20],null,j[21],markerDigest)),
   stageDigest=observed.fact===1?await hash(o.stage):null;
  const priorCursorDigest=priorCursorRaw===null?null:await hash(priorCursorRaw);
  if(priorCursorDigest!==j[17])fail();
  const result=Object.freeze({status:'source-cancel-preflight-only',intentId,terminalRevision:a[4],terminalDigest:await hash(raw),
   baselineRecordDigest,baselineMarkerDigest:markerDigest,stageDigest,priorCursorDigest,recoverySourceDigest:j[21]});
  const approval=Object.freeze({action:'inspect-source-cancel',challenge,authorityObservation:proofRaw,projection:result});
  if(await authorizeFixture(approval)!==approval)fail();
  coordinator.assertCurrent(handle,epoch);
  if(!eq(await read(),observed)||await readAuthorityFixture(challenge)!==proofRaw||!eq(await read(),observed))fail();
  coordinator.assertCurrent(handle,epoch);
  // No durable abandon, no stage removal and no index release. A separate
  // generation-bound authenticated contract and atomic abandon registry
  // integration are required before the actual cancellation can run.
  return result;
 }});
}
