// Pure synthetic source-intent recovery inspector (§15.4).
// Inputs are trusted fixture evidence, not actual authority or durable reads.
// No source retrieval, domain mutator, storage/registry writes or dispatch.
import {requireVerifiedProfile} from './profile.js';
import {createAdmissionValidator} from './admission-index.js';
import {snapshotDigest} from './snapshot-codec.js';
const fail=()=>{throw new Error('H1-bronherstel geblokkeerd; expliciete controle vereist.');};
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const hex40=/^[0-9a-f]{40}$/;
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const tuple=(tag,...tail)=>JSON.stringify(['pwa-core',tag,1,...tail]);
function id(v){if(typeof v!=='string'||v.length!==36||!uuid.test(v))fail();}
function record(raw,tag,len){
 if(typeof raw!=='string')fail();const a=JSON.parse(raw);
 if(!Array.isArray(a)||a.length!==len||a[0]!=='pwa-core'||a[1]!==tag||a[2]!==1||JSON.stringify(a)!==raw)fail();
 return a;
}
async function hash(raw){
 const h=await globalThis.crypto.subtle.digest('SHA-256',new TextEncoder().encode(raw));
 return Array.from(new Uint8Array(h),b=>b.toString(16).padStart(2,'0')).join('');
}
function exact(v,keys){
 if(!v||Object.getPrototypeOf(v)!==Object.prototype||Reflect.ownKeys(v).length!==keys.length)fail();
 for(const k of keys){const d=Object.getOwnPropertyDescriptor(v,k);if(!d||!d.enumerable||!Object.hasOwn(d,'value'))fail();}
}
const fields=['activeRevision','migrationId','activeSnapshot','stage','stagedSnapshot','receipt','sourceReceipt','cursor'];
export function createSourceIntentInspector({profile,profiles,preparedIntent,priorCursorRaw,positiveInitialCursorAbsence,expectedBinding}){
 const p=requireVerifiedProfile(profile);
 const empty={'abandon-progress':[],journal:[],'source-intent':[],'unresolved-index':[]};
 createAdmissionValidator(profiles).check(empty,'source-intent',preparedIntent,p);
 const j=record(preparedIntent,'h1-source-intent',27);
 const [intent,rev,op,scope,pr,role,ref,vault,source,generation,target,lineage,blob,descriptor,priorDigest,cursorRev,
  expected,migration,previous,stageRev,commit,candidate,outcome]=j.slice(3,26);
 // Explicit binding from trusted source-descriptor/authority preview, NOT
 // a newly defined persisted tuple. No bare SHA adoption or inferred genesis.
 if(!Array.isArray(expectedBinding)||!eq(expectedBinding,[scope,pr,role,ref,vault,source,generation,target,lineage,blob,descriptor]))fail();
 if(typeof positiveInitialCursorAbsence!=='boolean'||(priorCursorRaw===null)!==positiveInitialCursorAbsence||
    (priorCursorRaw===null)!==(priorDigest===null))fail();
 const allocated=[intent,rev,op,cursorRev,...(outcome==='changed'?[stageRev,commit]:[])];
 if(new Set(allocated).size!==allocated.length||allocated.some(v=>v===expected||v===migration||[source,generation,target,lineage,descriptor,vault,ref].includes(v)))fail();
 if(priorCursorRaw!==null){
  const old=record(priorCursorRaw,'h1-source-cursor',12);
  if(!eq(old.slice(3,7),[source,generation,target,lineage])||
    typeof old[7]!=='string'||old[7].length!==40||!hex40.test(old[7])||
    !['changed','no-change'].includes(old[11]))fail();
  for(const v of old.slice(8,11))id(v);
  if(allocated.some(v=>old.slice(8,11).includes(v)))fail();
 }
 const changed=outcome==='changed';
 const stage=changed?tuple('h1-stage',intent,ref,op,stageRev,expected,commit,migration,candidate):null;
 const receipt=changed?tuple('h1-receipt',intent,ref,op,'group-write',expected,stageRev,migration,commit,null,candidate):null;
 const sourceReceipt=tuple('h1-source-receipt',intent,op,ref,source,generation,target,lineage,blob,descriptor,expected,commit,outcome,candidate);
 const cursor=tuple('h1-source-cursor',source,generation,target,lineage,blob,cursorRev,op,commit,outcome);
 function current(raw,nextRevision){
  const a=record(raw,'h1-source-intent',27);
  id(a[4]);id(nextRevision);
  if(!eq(a.slice(0,4),j.slice(0,4))||!eq(a.slice(5,26),j.slice(5,26))||
     !['prepared','staged','committing','acknowledged'].includes(a[26])||(!changed&&a[26]==='staged')||
     (a[4]===rev?raw!==preparedIntent:allocated.includes(a[4]))||
     nextRevision===a[4]||allocated.includes(nextRevision)||[expected,migration,source,generation,target,lineage,descriptor,vault,ref].includes(nextRevision)||
     (priorCursorRaw!==null&&JSON.parse(priorCursorRaw).slice(8,11).includes(nextRevision)))fail();
  return a;
 }
 return Object.freeze({async inspect(currentRaw,observedRaw,nextRevision){
  const a=current(currentRaw,nextRevision);
  // Capture canonical evidence bytes before asynchronous verification.
  if(typeof observedRaw!=='string')fail();const o=JSON.parse(observedRaw);
  exact(o,fields);if(JSON.stringify(o)!==observedRaw||o.migrationId!==migration)fail();
  if(priorCursorRaw!==null&&await hash(priorCursorRaw)!==priorDigest)fail();
  const activeDigest=await snapshotDigest(o.activeSnapshot);
  const old=o.activeRevision===expected&&activeDigest===previous;
  const promoted=o.activeRevision===commit&&activeDigest===candidate;
  let staged=false;
  if(o.stage!==null){
   if(!changed||o.stage!==stage||o.stagedSnapshot===null||await snapshotDigest(o.stagedSnapshot)!==candidate)fail();
   staged=true;
  }else if(o.stagedSnapshot!==null)fail();
  const untouched=o.sourceReceipt===null&&o.receipt===null&&o.cursor===priorCursorRaw&&old;
  const committed=o.sourceReceipt===sourceReceipt&&o.cursor===cursor&&o.receipt===receipt&&promoted&&staged===changed;
  const state=a[26];
  const result=status=>Object.freeze({status,expectedIntent:currentRaw});
  function propose(next){a[4]=nextRevision;a[26]=next;return Object.freeze({status:'source-intent-only-proposal',expectedIntent:currentRaw,nextIntent:JSON.stringify(a)});}
  if(state==='prepared'&&untouched){
   if(changed)return staged?propose('staged'):result('blocked-storage-step');
   return propose('committing');
  }
  if(state==='staged'&&changed&&untouched&&staged)return propose('committing');
  if(state==='committing'){
   if(committed)return propose('acknowledged');
   if(untouched&&staged===changed)return result('blocked-storage-step');
  }
  if(state==='acknowledged'&&committed)return result('requires-finalization');
  fail();
 }});
}
