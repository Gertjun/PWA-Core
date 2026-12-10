// Isolated first-source witness projection (§15.2/15.4).
// Explicit trusted genesis and observed facts, not actual independent
// authority or persistence proof. No history inferred from absence.
import {requireVerifiedProfile} from './profile.js';
import {createSourceIntentInspector} from './source-intent-inspector.js';
const fail=()=>{throw new Error('H1-bronafsluitbewijs geweigerd.');};
const tuple=(tag,...tail)=>JSON.stringify(['pwa-core',tag,1,...tail]);
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const id=x=>{if(typeof x!=='string'||x.length!==36||!uuid.test(x))fail();};
async function hash(raw){
 if(typeof raw!=='string')fail();
 const h=await globalThis.crypto.subtle.digest('SHA-256',new TextEncoder().encode(raw));
 return Array.from(new Uint8Array(h),b=>b.toString(16).padStart(2,'0')).join('');
}
export async function projectFirstSourceCompletion(args){
 const {profile,preparedIntent,terminalIntent,observedRaw,firstScope,firstVault,priorCursorRaw,
  positiveInitialCursorAbsence,newScopeRevision,newVaultRevision,progressRevision}=args;
 const p=requireVerifiedProfile(profile);
 if(p.required.length!==1||firstScope!==true||firstVault!==true||priorCursorRaw!==null||positiveInitialCursorAbsence!==true)fail();
 const inspector=createSourceIntentInspector(args);
 const j=JSON.parse(terminalIntent),o=JSON.parse(observedRaw),prepared=JSON.parse(preparedIntent);
 const allocated=[newScopeRevision,newVaultRevision,progressRevision];
 for(const x of allocated)id(x);
 // The new revisions may not alias any original plan identity or terminal
 // revision; the exact original/terminal relation is checked by inspector.
 if(new Set(allocated).size!==3||allocated.some(v=>prepared.includes(v)||j.includes(v)))fail();
 const result=await inspector.inspect(terminalIntent,observedRaw,globalThis.crypto.randomUUID());
 if(result.status!=='requires-finalization'||result.expectedIntent!==terminalIntent||j[26]!=='acknowledged')fail();
 const changed=j[25]==='changed';
 const stageDigest=changed?await hash(o.stage):null,receiptDigest=changed?await hash(o.receipt):null;
 if(changed&&stageDigest===receiptDigest)fail();
 const sourceDigest=await hash(o.sourceReceipt),cursorDigest=await hash(o.cursor);
 const digests=[sourceDigest,cursorDigest,...(changed?[stageDigest,receiptDigest]:[])];
 if(new Set(digests).size!==digests.length)fail();
 const row=[j[9],j[10],j[5],j[19],j[23],null,j[24],stageDigest,receiptDigest,sourceDigest,cursorDigest,null,newVaultRevision];
 const witness=tuple('h1-completion-witness',p.scopeId,p.profileId,p.roleId,j[3],'source-import',j[4],
  await hash(terminalIntent),null,newScopeRevision,[row]);
 const witnessDigest=await hash(witness);
 const artifacts=changed?[['stage',j[5],stageDigest,'retained'],['receipt',j[5],receiptDigest,'retained']]:[];
 const progress=tuple('h1-completion-progress',j[3],progressRevision,witnessDigest,'finalized',[[j[10],j[5],artifacts]]);
 return Object.freeze({status:'projection-only',witness,witnessDigest,progress,
  scopeAnchor:tuple('h1-scope-anchor',p.scopeId,p.profileId,p.roleId,newScopeRevision,j[3],witnessDigest),
  vaultAnchor:tuple('h1-vault-anchor',j[10],newVaultRevision,j[3],witnessDigest)});
}
