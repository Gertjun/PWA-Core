// Isolated synthetic source-cancel evidence prerequisite (§15.3–15.4).
// Separate trusted fixture anchors/readers and authentication adapter;
// no real authority, storage mutation, recovery capability or new wire codec.
import {requireVerifiedProfile} from './profile.js';
import {createSourceIntentInspector} from './source-intent-inspector.js';
import {snapshotDigest} from './snapshot-codec.js';
const fail=()=>{throw new Error('H1-herstelbronbewijs niet bevestigd; annulering geblokkeerd.');};
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const id=v=>{if(typeof v!=='string'||v.length!==36||!uuid.test(v))fail();};
function parse(raw,length){
 if(typeof raw!=='string')fail();
 const a=JSON.parse(raw);
 if(!Array.isArray(a)||a.length!==length||JSON.stringify(a)!==raw)fail();
 return a;
}
function bytes(raw){
 if(typeof raw!=='string')fail();
 const b=new TextEncoder().encode(raw);
 if(new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(b)!==raw)fail();
 return b;
}
async function hash(raw){
 const h=await globalThis.crypto.subtle.digest('SHA-256',bytes(raw));
 return Array.from(new Uint8Array(h),b=>b.toString(16).padStart(2,'0')).join('');
}
function ownEvidence(v){
 if(!v||Object.getPrototypeOf(v)!==Object.prototype||Reflect.ownKeys(v).length!==2)fail();
 const values=['raw','proof'].map(k=>{
  const d=Object.getOwnPropertyDescriptor(v,k);
  if(!d||!d.enumerable||!Object.hasOwn(d,'value')||typeof d.value!=='string'||!d.value.length)fail();
  return d.value;
 });
 return Object.freeze(values);
}
export function createSourceCancelRecoveryEvidence(args){
 const {profile,coordinator,handle,epoch,preparedIntent,priorCursorRaw,baselineMarkerObservation,
  recoveryCopyId,readMarkerFixture,readRecoveryFixture,verifyRecoveryFixture,readDispatchFixture,authorizeFixture}=args;
 const p=requireVerifiedProfile(profile);
 const live=()=>{coordinator.assertCurrent(handle,epoch);if(coordinator.inspect(handle).profile!==p)fail();};
 live();
 if(p.required.length!==1||[readMarkerFixture,readRecoveryFixture,verifyRecoveryFixture,readDispatchFixture,authorizeFixture].some(f=>typeof f!=='function'))fail();
 // Structural validation only; actual physical/index/receipt evidence is
 // checked by the separate source preflight, not inferred here.
 createSourceIntentInspector(args);
 const j=parse(preparedIntent,27),binding=Object.freeze(j.slice(6,17));
 const markerIdentity=Object.freeze(j.slice(6,11));
 id(recoveryCopyId);
 if(j.includes(recoveryCopyId)||p.domains.some(d=>[d.domainRef,d.vaultId,d.policyRef,d.authorityRef].includes(recoveryCopyId)))fail();
 const marker=parse(baselineMarkerObservation,7);
 if(!eq(marker.slice(0,5),markerIdentity))fail();
 if(marker[5]==='present'){if(typeof marker[6]!=='string'||!marker[6].length)fail();bytes(marker[6]);}
 else if(marker[5]!=='verified-absent'||marker[6]!==null)fail();
 let used=false;
 return Object.freeze({async inspect(currentRaw){
  if(used)fail();used=true;live();
  const a=parse(currentRaw,27);id(a[4]);
  if(!eq(a.slice(0,4),j.slice(0,4))||!eq(a.slice(5,26),j.slice(5,26))||
   !['prepared','staged'].includes(a[26])||(a[26]==='prepared'&&currentRaw!==preparedIntent)||
   (a[26]==='staged'&&(j[25]!=='changed'||j.includes(a[4])||(priorCursorRaw!==null&&JSON.parse(priorCursorRaw).slice(8,11).includes(a[4])))))fail();
  const dispatchExpected=JSON.stringify([binding,j[3],a[4],j[5],'positively-not-dispatched','positively-none']);
  const context=Object.freeze({action:'observe-source-cancel-recovery',binding,intentId:j[3],operationId:j[5],
   terminalRevision:a[4],terminalDigest:await hash(currentRaw),recoveryCopyId,epoch});
  live();
  const read=async()=>{
   live();const actualMarker=await readMarkerFixture(context);live();
   if(actualMarker!==baselineMarkerObservation)fail();
   const dispatch=await readDispatchFixture(context);live();
   if(dispatch!==dispatchExpected)fail();
   const [raw,proof]=ownEvidence(await readRecoveryFixture(context));live();
   const r=parse(raw,8);
   if(!eq(r.slice(0,7),[binding,j[3],j[5],j[19],j[20],recoveryCopyId,'preserved-independent-copy']))fail();
   // Hash independently retrieved snapshot bytes, never accept a digest
   // supplied by the recovery reader as evidence of recoverability.
   if(await snapshotDigest(r[7])!==j[21])fail();live();
   const challenge=Object.freeze({action:'verify-synthetic-recovery-copy',context,raw,proof});
   if(await verifyRecoveryFixture(challenge)!==challenge)fail();live();
   return Object.freeze([actualMarker,dispatch,raw,proof]);
  };
  const observed=await read();
  const markerDigest=marker[6]===null?null:await hash(marker[6]);
  const result=Object.freeze({status:'source-cancel-recovery-evidence-only',intentId:j[3],terminalRevision:a[4],
   terminalDigest:context.terminalDigest,baselineMarkerDigest:markerDigest,
   baselineRecordDigest:await hash(JSON.stringify(['pwa-core','h1-prestate',1,j[10],'active',j[19],j[20],null,j[21],markerDigest])),
   recoverySourceDigest:j[21]});
  live();
  const approval=Object.freeze({action:'inspect-source-cancel-recovery-evidence',context,projection:result});
  if(await authorizeFixture(approval)!==approval)fail();live();
  if(!eq(await read(),observed))fail();live();
  // Projection only. No authentication ticket or authority for deletion.
  return result;
 }});
}
