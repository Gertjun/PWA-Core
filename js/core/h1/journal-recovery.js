// Isolated ordinary local group-write inspector. No storage writes, no auth,
// no runtime/APP API. Observation/baseline strings are trusted test-harness
// evidence inputs, NOT new persisted record schemas or proof of provenance.
import {requireVerifiedProfile} from './profile.js';
import {snapshotDigest} from './snapshot-codec.js';
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const hex=/^[0-9a-f]{64}$/;
const fail=()=>{throw new Error('H1-herstel geblokkeerd: bewijs of journaal komt niet overeen.');};
function match(v,p){if(typeof v!=='string'||/[\r\n\u2028\u2029]/.test(v)||!p.test(v))fail();}
const id=v=>match(v,uuid);
const digest=v=>match(v,hex);
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const tuple=(tag,...tail)=>JSON.stringify(['pwa-core',tag,1,...tail]);
function parse(raw){
 if(typeof raw!=='string')fail();
 let a;try{a=JSON.parse(raw);}catch{fail();}
 if(!Array.isArray(a)||JSON.stringify(a)!==raw)fail();
 return a;
}
function journal(p,raw){
 const a=parse(raw);
 if(a.length!==11||a[0]!=='pwa-core'||a[1]!=='h1-journal'||a[2]!==1||a[5]!=='group-write'||
 a[6]!==p.scopeId||a[7]!==p.profileId||a[8]!==p.roleId||!['prepared','committing','complete'].includes(a[9])||
 !Array.isArray(a[10])||a[10].length!==p.required.length)fail();
 id(a[3]);id(a[4]);
 const ops=new Set();
 for(const [i,d] of a[10].entries()){
  if(!Array.isArray(d)||d.length!==15)fail();
  const [ref,op,source,lifecycle,expected,migration,stage,commit,reset,target,remote,snapshot,reservation,k,confirmed]=d;
  if(ref!==p.required[i]||source!=='local'||lifecycle!=='active'||reset!==null||target!==null||remote!==null||
  reservation!==null||![0,1,2,3].includes(k)||confirmed!==(k===3?commit:null)||ops.has(op))fail();
  for(const v of [op,expected,migration,stage,commit])id(v);
  if(stage===expected||stage===commit||commit===expected)fail();
  digest(snapshot);ops.add(op);
 }
 return a;
}
const planIdentity=a=>JSON.stringify([a[3],a[5],a[6],a[7],a[8],a[10].map(d=>d.slice(0,13))]);
function sequence(n){
 const out=[],k=Array(n).fill(0),f=Array(n).fill(0);
 let phase='prepared';
 function push(){out.push({phase,k:[...k],facts:[...f]});}
 push();
 for(let i=0;i<n;i++){f[i]=1;push();k[i]=1;push();}
 phase='committing';push();
 for(let i=0;i<n;i++){f[i]=2;push();k[i]=2;push();k[i]=3;push();}
 phase='complete';push();
 return out;
}
function expectedStage(a,d){return tuple('h1-stage',a[3],d[0],d[1],d[6],d[4],d[7],d[5],d[11]);}
function expectedReceipt(a,d){return tuple('h1-receipt',a[3],d[0],d[1],'group-write',d[4],d[6],d[5],d[7],null,d[11]);}
async function physicalFact(a,d,baseline,row){
 if(!Array.isArray(row)||row.length!==8)fail();
 const [ref,vault,activeRevision,migration,activeSnapshot,stage,stagedSnapshot,receipt]=row;
 if(ref!==d[0]||vault!==baseline[1]||migration!==d[5])fail();
 if(activeRevision!==d[4]&&activeRevision!==d[7])fail();
 // Both independently observed encrypted snapshot byte digests are computed
 // here. Envelope validation/decryption and trusted reads remain external.
 const active=await snapshotDigest(activeSnapshot);
 if(stage===null){
  if(stagedSnapshot!==null||receipt!==null||activeRevision!==d[4]||active!==baseline[4])fail();
  return 0;
 }
 if(stage!==expectedStage(a,d)||stagedSnapshot===null||await snapshotDigest(stagedSnapshot)!==d[11])fail();
 if(activeRevision===d[4]){
  if(receipt!==null||active!==baseline[4])fail();
  return 1;
 }
 if(receipt!==expectedReceipt(a,d)||active!==d[11])fail();
 return 2;
}
// Construct only under a trusted synthetic coordinator with the exact
// original prepared journal and verified pre-write snapshot digests.
// No mutation ticket, authority, freshness or actual readback is established.
export function createGroupWriteInspector(profile,preparedRaw,baselineRaw){
 const p=requireVerifiedProfile(profile);
 if(p.required.length<1||p.required.length>2)fail();
 const original=journal(p,preparedRaw);
 if(original[9]!=='prepared'||original[10].some(d=>d[13]!==0))fail();
 const baseline=parse(baselineRaw),identity=planIdentity(original);
 if(baseline.length!==p.required.length)fail();
 for(const [i,b] of baseline.entries()){
  const d=original[10][i],domain=p.domains.find(x=>x.domainRef===d[0]);
  if(!Array.isArray(b)||b.length!==5||b[0]!==d[0]||b[1]!==domain.vaultId||b[2]!==d[4]||b[3]!==d[5])fail();
  digest(b[4]);
 }
 const legal=sequence(p.required.length);
 return Object.freeze({async inspect(currentRaw,observedRaw,nextRevision){
  const a=journal(p,currentRaw);if(planIdentity(a)!==identity)fail();
  id(nextRevision);if(nextRevision===a[4])fail();
  const observed=parse(observedRaw);if(observed.length!==p.required.length)fail();
  const facts=[];
  for(const [i,d] of a[10].entries())facts.push(await physicalFact(a,d,baseline[i],observed[i]));
  const k=a[10].map(d=>d[13]);
  const index=legal.findIndex(s=>s.phase===a[9]&&equal(s.k,k)&&equal(s.facts,facts));
  if(index<0)fail();
  const next=legal[index+1];
  if(!next)return Object.freeze({status:'requires-finalization',expectedJournal:currentRaw});
  if(!equal(next.facts,facts)){
   // NOT a storage instruction or authorization; no callback or mutator retry.
   return Object.freeze({status:'requires-verified-storage-step',expectedJournal:currentRaw});
  }
  a[4]=nextRevision;a[9]=next.phase;
  a[10].forEach((d,i)=>{d[13]=next.k[i];d[14]=next.k[i]===3?d[7]:null;});
  // Compare-and-swap proposal only. The future registry transaction must
  // recheck current owner/epoch/intent/index, exact previous bytes and evidence.
  return Object.freeze({status:'journal-only-proposal',expectedJournal:currentRaw,nextJournal:JSON.stringify(a)});
 }});
}
