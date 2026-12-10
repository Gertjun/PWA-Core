// Isolated group-write witness projection, not durable finalization.
// All observation/history/genesis inputs are trusted synthetic fixture evidence.
// Never treat the returned records as actual authority or proof of persistence.
import {requireVerifiedProfile} from './profile.js';
import {createGroupWriteInspector} from './journal-recovery.js';
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const hex=/^[0-9a-f]{64}$/;
const fail=()=>{throw new Error('H1-afsluitbewijs geweigerd.');};
const id=x=>{if(typeof x!=='string'||x.length!==36||!uuid.test(x))fail();};
const digest=x=>{if(typeof x!=='string'||x.length!==64||!hex.test(x))fail();};
const tuple=(tag,...tail)=>JSON.stringify(['pwa-core',tag,1,...tail]);
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
function parse(raw){
 if(typeof raw!=='string')fail();
 const a=JSON.parse(raw);
 if(!Array.isArray(a)||JSON.stringify(a)!==raw)fail();
 return a;
}
function record(raw,tag,len){
 const a=parse(raw);
 if(a.length!==len||a[0]!=='pwa-core'||a[1]!==tag||a[2]!==1)fail();
 return a;
}
async function hash(raw){
 const bytes=new TextEncoder().encode(raw);
 const h=new Uint8Array(await globalThis.crypto.subtle.digest('SHA-256',bytes));
 return Array.from(h,b=>b.toString(16).padStart(2,'0')).join('');
}
function pointer(v){
 if(v===null)return;
 if(!Array.isArray(v)||v.length!==3)fail();
 id(v[0]);id(v[1]);digest(v[2]);
}
const scopeKey=a=>JSON.stringify(a.slice(3,6));
export function decodeWitness(raw,catalog){return decode(raw,catalog,false);}
 // Explicit mixed-history path. The default group-write projection and
 // admission remain group-write-only until their physical contracts expand.
export function decodeMixedWitness(raw,catalog){return decode(raw,catalog,true);}
function decode(raw,catalog,mixed){
 const w=record(raw,'h1-completion-witness',13);
 const p=catalog.get(scopeKey(w));
 const source=w[7]==='source-import';
 if(!p||(!source&&w[7]!=='group-write')||(source&&(!mixed||p.required.length!==1))||
    !Array.isArray(w[12])||w[12].length!==p.required.length)fail();
 for(const x of [w[6],w[8],w[11]])id(x);
 digest(w[9]);pointer(w[10]);
 if(w[10]?.[0]===w[11])fail();
 const ops=new Set(),revisions=new Set([w[11]]);
 for(const [i,d] of w[12].entries()){
  const ref=p.required[i],vault=p.domains.find(x=>x.domainRef===ref).vaultId;
  if(!Array.isArray(d)||d.length!==13||d[0]!==ref||d[1]!==vault||
     d[5]!==null||(!source&&(d[9]!==null||d[10]!==null)))fail();
  for(const x of [d[2],d[3],d[4],d[12]])id(x);
  digest(d[6]);
  const noChange=source&&d[3]===d[4];
  if(source){
   digest(d[9]);digest(d[10]);
   if(noChange){if(d[7]!==null||d[8]!==null||d[9]===d[10])fail();}
   else {digest(d[7]);digest(d[8]);if(new Set(d.slice(7,11)).size!==4)fail();}
  }else{digest(d[7]);digest(d[8]);}
  pointer(d[11]);
  if((!noChange&&(d[3]===d[4]||d[7]===d[8]))||ops.has(d[2])||revisions.has(d[12])||d[11]?.[0]===d[12])fail();
  ops.add(d[2]);revisions.add(d[12]);
 }
 return w;
}
// Deliberately bounded component proof. An oversized/unknown history is
// blocked, never compacted or silently truncated. Not a product capacity cap.
const maxFixtureHistory=256;
export async function projectCompletionWitness({profile,profiles,preparedJournal,baselineRaw,terminalJournal,observedRaw,
 historyRaw,scopeAnchorRaw,vaultAnchorRaws,firstScope,firstVaults,newScopeRevision,newVaultRevisions,progressRevision}){
 const p=requireVerifiedProfile(profile);
 if(!Array.isArray(profiles)||!profiles.includes(p)||!Array.isArray(historyRaw)||historyRaw.length>maxFixtureHistory||
    ![vaultAnchorRaws,firstVaults,newVaultRevisions].every(a=>Array.isArray(a)&&a.length===p.required.length)||
    typeof firstScope!=='boolean'||firstVaults.some(v=>typeof v!=='boolean'))fail();
 const catalog=new Map();
 for(const item of profiles){
  const q=requireVerifiedProfile(item),key=JSON.stringify([q.scopeId,q.profileId,q.roleId]);
  if(catalog.has(key))fail();catalog.set(key,q);
 }
 // Capture arrays before awaiting crypto; all evidence consists of strings
 // and booleans. Reject ambiguous and noncanonical witness records.
 const history=[...historyRaw],vaultRaws=[...vaultAnchorRaws],genesis=[...firstVaults],newRevs=[...newVaultRevisions];
 const j=parse(terminalJournal),observed=parse(observedRaw);
 const inspector=createGroupWriteInspector(p,preparedJournal,baselineRaw);
 const result=await inspector.inspect(terminalJournal,observedRaw,globalThis.crypto.randomUUID());
 if(result.status!=='requires-finalization'||result.expectedJournal!==terminalJournal)fail();
 const currentScope=JSON.stringify([p.scopeId,p.profileId,p.roleId]),entries=new Map();
 for(const raw of history){
  const w=decodeWitness(raw,catalog);
  if(w[6]===j[3]||entries.has(w[6]))fail();
  entries.set(w[6],{w,h:await hash(raw)});
 }
 // Validate every reachable predecessor, with scope and physical-vault
 // identities independent. The same historical witness may be reached from
 // several branches; a recursion-stack repeat is a cycle, not a revisit.
 const visiting=new Set(),done=new Set(),edges=new Map();
 function edge(key,previous,current){
  const k=JSON.stringify([key,previous]);
  if(edges.has(k)&&edges.get(k)!==current)fail();edges.set(k,current);
 }
 function resolve(ptr,key,type){
  pointer(ptr);if(ptr===null)return null;
  const e=entries.get(ptr[1]);if(!e||e.h!==ptr[2])fail();
  if(type==='scope'){
   if(scopeKey(e.w)!==key||e.w[11]!==ptr[0])fail();
  }else{
   const row=e.w[12].find(d=>d[1]===key);
   if(!row||row[12]!==ptr[0])fail();
  }
  visit(e.w[6]);return e;
 }
 function visit(intent){
  if(visiting.has(intent))fail();if(done.has(intent))return;
  visiting.add(intent);const w=entries.get(intent).w;
  const s=scopeKey(w);edge('s:'+s,w[10],intent);resolve(w[10],s,'scope');
  for(const d of w[12]){
   edge('v:'+d[1],d[11],intent);
   const prior=resolve(d[11],d[1],'vault');
   if(prior&&prior.w[12].find(x=>x[1]===d[1])[4]!==d[3])fail();
  }
  visiting.delete(intent);done.add(intent);
 }
 function scopePointer(){
  if(scopeAnchorRaw===null){if(!firstScope)fail();return null;}
  if(firstScope)fail();
  const a=record(scopeAnchorRaw,'h1-scope-anchor',9);
  if(scopeKey(a)!==currentScope)fail();
  return a.slice(6);
 }
 function vaultPointer(raw,vault,i){
  if(raw===null){if(!genesis[i])fail();return null;}
  if(genesis[i])fail();
  const a=record(raw,'h1-vault-anchor',7);
  if(a[3]!==vault)fail();
  return a.slice(4);
 }
 const prevScope=scopePointer();
 edge('s:'+currentScope,prevScope,j[3]);resolve(prevScope,currentScope,'scope');
 const prevVaults=p.required.map((ref,i)=>{
  const vault=p.domains.find(d=>d.domainRef===ref).vaultId;
  const ptr=vaultPointer(vaultRaws[i],vault,i);
  edge('v:'+vault,ptr,j[3]);
  const prior=resolve(ptr,vault,'vault');
  if(prior&&prior.w[12].find(d=>d[1]===vault)[4]!==j[10][i][4])fail();
  return ptr;
 });
 // An unexpected extra historical record is not silently discarded.
 if(done.size!==entries.size)fail();
 const allocated=[newScopeRevision,...newRevs,progressRevision];
 for(const x of allocated)id(x);
 if(new Set(allocated).size!==allocated.length||allocated.includes(j[4]))fail();
 for(const {w} of entries.values()){
  if(allocated.includes(w[11])||w[12].some(d=>allocated.includes(d[12])))fail();
 }
 const rows=[];
 for(const [i,d] of j[10].entries()){
  const vault=p.domains.find(x=>x.domainRef===d[0]).vaultId;
  // The inspector independently hashed both actual snapshots and verified
  // exact stage and receipt cross-binding before these metadata digests.
  const stageDigest=await hash(observed[i][5]),receiptDigest=await hash(observed[i][7]);
  rows.push([d[0],vault,d[1],d[4],d[7],null,d[11],stageDigest,receiptDigest,null,null,prevVaults[i],newRevs[i]]);
 }
 const witness=tuple('h1-completion-witness',p.scopeId,p.profileId,p.roleId,j[3],'group-write',j[4],
  await hash(terminalJournal),prevScope,newScopeRevision,rows);
 decodeWitness(witness,catalog);
 const witnessDigest=await hash(witness);
 const progress=tuple('h1-completion-progress',j[3],progressRevision,witnessDigest,'finalized',
  rows.map(d=>[d[1],d[2],[['stage',d[2],d[7],'retained'],['receipt',d[2],d[8],'retained']]]));
 return Object.freeze({status:'projection-only',witness,witnessDigest,progress,
  scopeAnchor:tuple('h1-scope-anchor',p.scopeId,p.profileId,p.roleId,newScopeRevision,j[3],witnessDigest),
  vaultAnchors:Object.freeze(rows.map(d=>tuple('h1-vault-anchor',d[1],d[12],j[3],witnessDigest)))});
}
