// Isolated first-source witness projection (§15.2/15.4).
// Explicit trusted genesis and observed facts, not actual independent
// authority or persistence proof. No history inferred from absence.
import {requireVerifiedProfile} from './profile.js';
import {createSourceIntentInspector} from './source-intent-inspector.js';
import {createSubsequentSourceAdmission} from './subsequent-source-admission.js';
const fail=()=>{throw new Error('H1-bronafsluitbewijs geweigerd.');};
const tuple=(tag,...tail)=>JSON.stringify(['pwa-core',tag,1,...tail]);
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const id=x=>{if(typeof x!=='string'||x.length!==36||!uuid.test(x))fail();};
async function hash(raw){
 if(typeof raw!=='string')fail();
 const h=await globalThis.crypto.subtle.digest('SHA-256',new TextEncoder().encode(raw));
 return Array.from(new Uint8Array(h),b=>b.toString(16).padStart(2,'0')).join('');
}
export async function projectFirstSourceCompletion(args){return project(args,null);}
 // Internal verified synthetic completion context. Captured bytes are not
 // an independently trusted anchor or proof of dispatch after process loss.
export async function createSubsequentSourceCompletionContext(args){
 const common={...args,profiles:Object.freeze([...args.profiles]),expectedBinding:Object.freeze([...args.expectedBinding])};
 const {priorRegistryRaw,priorPhysicalRaw,expectedScopeAnchor,expectedVaultAnchor,priorCursorRaw}=common;
 const validator=await createSubsequentSourceAdmission(common);
 await validator.verifyPrior(priorRegistryRaw,priorPhysicalRaw);
 const prior=JSON.parse(priorRegistryRaw),physical=JSON.parse(priorPhysicalRaw);
 const historicalIds=new Set();
 for(const [,raw] of prior['completion-witness']){
  const w=JSON.parse(raw);
  for(const k of [w[6],w[8],w[11],...w[12].flatMap(d=>[d[2],d[3],d[4],d[12]])])historicalIds.add(k);
 }
 for(const [,raw] of prior['completion-progress'])historicalIds.add(JSON.parse(raw)[4]);
 for(const k of JSON.parse(priorCursorRaw).slice(8,11))historicalIds.add(k);
 const previousScope=Object.freeze(JSON.parse(expectedScopeAnchor).slice(6,9));
 const previousVault=Object.freeze(JSON.parse(expectedVaultAnchor).slice(4,7));
 const j=JSON.parse(common.terminalIntent);
 if(historicalIds.has(j[4]))fail();
 const context={previousScope,previousVault,historicalIds};
 return Object.freeze({
  priorRegistryRaw,priorPhysicalRaw,
  retainedSourceReceiptsRaw:JSON.stringify(physical.retainedSourceReceipts),
  previousScope,previousVault,
  async project(observedRaw,revs){return project({...common,observedRaw,...revs},context);}
 });
}
async function project(args,context){
 const {profile,preparedIntent,terminalIntent,observedRaw,firstScope,firstVault,priorCursorRaw,
  positiveInitialCursorAbsence,newScopeRevision,newVaultRevision,progressRevision}=args;
 const p=requireVerifiedProfile(profile);
 if(p.required.length!==1||(!context&&(firstScope!==true||firstVault!==true||priorCursorRaw!==null||positiveInitialCursorAbsence!==true))||
  (context&&(typeof priorCursorRaw!=='string'||positiveInitialCursorAbsence!==false)))fail();
 const inspector=createSourceIntentInspector(args);
 const j=JSON.parse(terminalIntent),o=JSON.parse(observedRaw),prepared=JSON.parse(preparedIntent);
 const allocated=[newScopeRevision,newVaultRevision,progressRevision];
 for(const x of allocated)id(x);
 // The new revisions may not alias any original plan identity or terminal
 // revision; the exact original/terminal relation is checked by inspector.
 if(new Set(allocated).size!==3||allocated.some(v=>prepared.includes(v)||j.includes(v)||context?.historicalIds.has(v)))fail();
 const result=await inspector.inspect(terminalIntent,observedRaw,globalThis.crypto.randomUUID());
 if(result.status!=='requires-finalization'||result.expectedIntent!==terminalIntent||j[26]!=='acknowledged')fail();
 const changed=j[25]==='changed';
 const stageDigest=changed?await hash(o.stage):null,receiptDigest=changed?await hash(o.receipt):null;
 if(changed&&stageDigest===receiptDigest)fail();
 const sourceDigest=await hash(o.sourceReceipt),cursorDigest=await hash(o.cursor);
 const digests=[sourceDigest,cursorDigest,...(changed?[stageDigest,receiptDigest]:[])];
 if(new Set(digests).size!==digests.length)fail();
 const row=[j[9],j[10],j[5],j[19],j[23],null,j[24],stageDigest,receiptDigest,sourceDigest,cursorDigest,context?.previousVault??null,newVaultRevision];
 const witness=tuple('h1-completion-witness',p.scopeId,p.profileId,p.roleId,j[3],'source-import',j[4],
  await hash(terminalIntent),context?.previousScope??null,newScopeRevision,[row]);
 const witnessDigest=await hash(witness);
 const artifacts=changed?[['stage',j[5],stageDigest,'retained'],['receipt',j[5],receiptDigest,'retained']]:[];
 const progress=tuple('h1-completion-progress',j[3],progressRevision,witnessDigest,'finalized',[[j[10],j[5],artifacts]]);
 return Object.freeze({status:'projection-only',witness,witnessDigest,progress,
  scopeAnchor:tuple('h1-scope-anchor',p.scopeId,p.profileId,p.roleId,newScopeRevision,j[3],witnessDigest),
  vaultAnchor:tuple('h1-vault-anchor',j[10],newVaultRevision,j[3],witnessDigest)});
}
