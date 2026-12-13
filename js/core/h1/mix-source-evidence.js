// Synthetic source evidence only. Every input comes from immutable ledger
// bytes, including independent host observations. No IDB or source access.
import {mixHash} from './mix-evidence-prefix.js';
import {snapshotDigest} from './snapshot-codec.js';
import {physicalVaultName} from './profile.js';
import {createSourceIntentInspector} from './source-intent-inspector.js';
import {admitPlan,anchorsFor,lookup,pointer} from './mix-history.js';

const raw=JSON.stringify,tuple=(tag,...fields)=>raw(['pwa-core',tag,1,...fields]);
const fail=()=>{throw new Error('H1 MIX-bronbewijs geweigerd.');};
const check=(x,y)=>{if(raw(x)!==raw(y))fail();};
const physicalSteps=['stage','promote','remove-artifact','abandon-remove-stage'];

export async function replaySource({e,a,read,profiles,admission,live,registryHash,physical,staticIds,priorFrontier,staticRoles}){
 const [scope,,id,vaults,step,attempt,payload]=e.slice(7);
 if(!Array.isArray(payload)||payload.length!==19||vaults.length!==1)fail();
 const [artifact,prepared,current,before,inventory,baselineHash,candidateHash,markerHash,bindingHash,previewHash,
  anchors,index,next,delta,refs,after,epoch,origin,cancel]=payload;
 const first=step==='admission',x=live.get(id),local=physicalSteps.includes(step);
 if(first?x||origin!==attempt:!x?.source||origin!==x.attempt||x.epoch!==epoch||x.currentJournalHash!==current)fail();
 if(!Number.isSafeInteger(epoch)||epoch<=0||before!==registryHash)fail();
 if(!first){check(x.binding,e.slice(7,11));check(x.evidence,payload.slice(5,12));check(x.journalHash,prepared);}
 if(local){if(a)fail();}else if(!a||a[11]!=='plan')fail();else check(e.slice(7,11),a.slice(7,11));
 check(inventory,physical);
 const reg=read(before),inv=read(physical[0][1]),old=inv['vault-record'][0][1];
 const plan=read(prepared),j=JSON.parse(plan),terminal=first?null:read(current),t=first?null:JSON.parse(terminal);
 const v=vaults[0],op=j[5],changed=j[25]==='changed',binding=read(bindingHash),candidate=read(candidateHash);
 const marker=read(markerHash),baseline=read(baselineHash);
 const prior=first?lookup(inv['source-cursor'],[j[11],j[14]]):x.prior;
 const cursor=tuple('h1-source-cursor',...j.slice(11,16),j[18],op,j[23],j[25]);
 const sourceReceipt=tuple('h1-source-receipt',id,op,j[9],...j.slice(11,17),j[19],j[23],j[25],j[24]);
 const stage=tuple('h1-stage',id,j[9],op,j[22],j[19],j[23],j[20],j[24]);
 const receipt=tuple('h1-receipt',id,j[9],op,'group-write',j[19],j[22],j[20],j[23],null,j[24]);
 const staged=lookup(inv['staged-candidate'],op),generic=lookup(inv.receipt,op);
 const expected=[],alloc=[],successor=structuredClone(local?inv:reg);
 function reserve(cls,i,n,value=a?.[13][0][alloc.length]?.[0]){
  if(!value)fail();alloc.push([value,cls,[i,n]]);return value;
 }
 function cas(store,key,value){
  const rows=successor[store],old=lookup(rows,key);
  if(old===value)fail();expected.push([store,key,old,value]);
  if(old!==null)rows.splice(rows.findIndex(r=>raw(r[0])===raw(key)),1);
  if(value!==null)rows.push([key,value]);
  rows.sort(([a],[b])=>raw(a)<raw(b)?-1:1);
 }
 const progress=lookup(reg['completion-progress'],id),abandon=lookup(reg['abandon-progress'],id);
 const p=profiles.find(p=>raw([p.scopeId,p.profileId,p.roleId])===raw(scope));
 let intent=terminal,expectedArtifact=null;
 if(step!=='abandon-register'&&cancel!==null)fail();
 if(!first&&lookup(reg['source-intent'],id)!==terminal)fail();
 if(!progress)check(anchors,anchorsFor(reg,scope,vaults));
 if(first){
  const q=admitPlan(admission,reg,live,read,'source-intent',plan,p);
  check(q.rows,index);
  if(current!==null||id!==j[3]||v!==j[10]||old.revision!==j[19]||old.migrationId!==j[20]||
   inv.receipt.length||inv['staged-candidate'].length||progress||abandon)fail();
  check(old.snapshot,baseline);check(Object.keys(candidate),['envelope','sync','device','deviceId']);
  if(await snapshotDigest(baseline)!==j[21]||await snapshotDigest(candidate)!==j[24])fail();
  if(!changed)check(candidate,baseline);
  const fixed=[...j.slice(11,15),j[16]];
  if(new Set(fixed).size!==5||fixed.some(k=>!staticIds.includes(k)))fail();
  for(const [role,key] of fixed.entries()){
   if(staticRoles.has(key)&&staticRoles.get(key)!==role)fail();
   staticRoles.set(key,role);
  }
  check(binding,j.slice(6,17));
  if(!Array.isArray(marker)||marker.length!==7)fail();
  check(marker.slice(0,5),j.slice(6,11));
  if(marker[5]==='present'){if(typeof marker[6]!=='string'||!marker[6].length)fail();}
  else check(marker.slice(5),['verified-absent',null]);
  check(read(previewHash),[binding,id,op,j[19],j[21],j[24],j[25],prior,prior===null,'approved']);
  if((prior===null)!==(inv['source-receipt'].length===0)||inv['source-cursor'].length!==Number(prior!==null)||
   (prior===null?null:await mixHash(prior))!==j[17])fail();
  for(const [,bytes] of inv['source-receipt']){
   const r=JSON.parse(bytes);check([...r.slice(6,10),r[11]],fixed);
  }
  createSourceIntentInspector({profile:p,profiles,preparedIntent:plan,priorCursorRaw:prior,
   positiveInitialCursorAbsence:prior===null,expectedBinding:binding});
  reserve('intent',null,0,id);reserve('prepared-revision',null,0,j[4]);reserve('operation',0,0,op);
  reserve('cursor-revision',0,0,j[18]);
  if(changed){reserve('stage-revision',0,0,j[22]);reserve('commit-revision',0,0,j[23]);}
  intent=plan;cas('source-intent',id,intent);cas('unresolved-index',v,index[0][1]);
 }else if(progress||abandon){
  const cancelling=abandon!==null,g=JSON.parse(abandon??progress);
  const items=cancelling?g[7]:g[7][0][2],pos=items.findIndex(row=>row[3]!=='deleted');
  const revision=n=>reserve(cancelling?'abandon-progress-revision':'completion-progress-revision',null,n);
  if(pos===-1){
   check(step,cancelling?'abandon-retire':'retire');
   if(staged||generic)fail();
   g[4]=revision(2*items.length+1);g[6]='retired';
  }else{
   const kind=cancelling?'stage':items[pos][0],present=kind==='stage'?staged:generic;
   expectedArtifact=[0,kind];
   if(items[pos][3]==='delete-intent'&&present){
    check(step,cancelling?'abandon-remove-stage':'remove-artifact');
    cas(kind==='stage'?'staged-candidate':'receipt',op,null);
   }else{
    const retained=items[pos][3]==='retained';
    if(retained!==Boolean(present))fail();
    check(step,cancelling?(retained?'abandon-delete-intent':'abandon-ack'):(retained?'record-delete-intent':'acknowledge-deletion'));
    g[4]=revision(2*pos+(retained?1:2));g[6]='retiring';items[pos][3]=retained?'delete-intent':'deleted';
   }
  }
  if(!local)cas(cancelling?'abandon-progress':'completion-progress',id,raw(g));
  if(pos===-1){
   if(cancelling)cas('abandon-archive',id,terminal);
   cas('source-intent',id,null);cas('unresolved-index',v,null);intent=null;
  }
 }else if(step==='stage'){
  if(!changed||t[26]!=='prepared'||staged)fail();
  expectedArtifact=[0,'stage'];
  cas('staged-candidate',op,{version:1,intentId:id,domainRef:j[9],operationId:op,stageRevision:j[22],
   expectedRevision:j[19],plannedCommitRevision:j[23],migrationId:j[20],snapshotDigest:j[24],snapshot:candidate});
 }else if(['stage-ack','enter-committing','source-ack'].includes(step)){
  const phase=step==='stage-ack'?'staged':step==='enter-committing'?'committing':'acknowledged';
  const ordinal=step==='stage-ack'?1:step==='enter-committing'?1+Number(changed):2+Number(changed);
  const rev=reserve('source-intent-revision',null,ordinal);
  const inspector=createSourceIntentInspector({profile:p,profiles,preparedIntent:plan,priorCursorRaw:prior,
   positiveInitialCursorAbsence:prior===null,expectedBinding:binding});
  const result=await inspector.inspect(terminal,raw({activeRevision:old.revision,migrationId:old.migrationId,
   activeSnapshot:old.snapshot,stage:staged?stage:null,stagedSnapshot:staged?.snapshot??null,receipt:generic,
   sourceReceipt:lookup(inv['source-receipt'],op),cursor:inv['source-cursor'][0]?.[1]??null}),rev);
  if(result.status!=='source-intent-only-proposal'||JSON.parse(result.nextIntent)[26]!==phase)fail();
  intent=result.nextIntent;cas('source-intent',id,intent);
 }else if(step==='promote'){
  if(t[26]!=='committing'||x.promoted||Boolean(staged)!==changed||generic||old.revision!==j[19])fail();
  cas('source-receipt',op,sourceReceipt);cas('source-cursor',[j[11],j[14]],cursor);
  if(changed){cas('vault-record','current',{...old,revision:j[23],snapshot:candidate});cas('receipt',op,receipt);}
 }else if(step==='finalize'){
  if(t[26]!=='acknowledged'||!x.promoted)fail();
  const sr=reserve('scope-anchor-revision',null,0),vr=reserve('vault-anchor-revision',0,0);
  const sd=changed?await mixHash(stage):null,rd=changed?await mixHash(receipt):null;
  const row=[j[9],v,op,j[19],j[23],null,j[24],sd,rd,await mixHash(sourceReceipt),await mixHash(cursor),pointer(anchors[1][0][1]),vr];
  const witness=tuple('h1-completion-witness',...scope,id,'source-import',t[4],await mixHash(terminal),pointer(anchors[0]),sr,[row]);
  const digest=await mixHash(witness),items=changed?[['stage',op,sd,'retained'],['receipt',op,rd,'retained']]:[];
  cas('completion-witness',id,witness);cas('scope-anchor',scope,tuple('h1-scope-anchor',...scope,sr,id,digest));
  cas('vault-anchor',v,tuple('h1-vault-anchor',v,vr,id,digest));
  cas('completion-progress',id,tuple('h1-completion-progress',id,reserve('completion-progress-revision',null,0),digest,'finalized',[[v,op,items]]));
 }else if(step==='abandon-register'){
  if(!['prepared','staged'].includes(t[26])||x.commitDispatched||generic||lookup(inv['source-receipt'],op)||
   !Array.isArray(cancel)||cancel.length!==4)fail();
  const [frontier,observedMarker,recoveryHash,publication]=cancel;
  check(frontier,priorFrontier);check(observedMarker,markerHash);check(publication,'positively-none');
  const copy=read(recoveryHash),copyId=copy[5];
  if(!staticIds.includes(copyId)||binding.includes(copyId)||staticRoles.has(copyId))fail();
  staticRoles.set(copyId,'recovery-copy');
  check(copy,[binding,id,op,j[19],j[20],copyId,'preserved-independent-copy',baseline]);
  if(await snapshotDigest(copy[7])!==j[21])fail();
  const md=marker[6]===null?null:await mixHash(marker[6]),sd=staged?await mixHash(stage):null;
  const baselineDigest=await mixHash(tuple('h1-prestate',v,'active',j[19],j[20],null,j[21],md));
  const row=[j[9],v,op,baselineDigest,md,sd,null,null,null,null,null,j[17],j[21]];
  const witness=tuple('h1-abandon-witness','source',...scope,id,t[4],await mixHash(terminal),[row]);
  cas('abandon-witness',id,witness);
  cas('abandon-progress',id,tuple('h1-abandon-progress',id,reserve('abandon-progress-revision',null,0),
   await mixHash(witness),'prepared',staged?[[v,op,sd,'retained']]:[]));
 }else fail();
 check(artifact,expectedArtifact);check(delta,expected);
 if(!local)check(a[13][0],alloc);
 check(refs,[...(first?[]:x.refs),...alloc.map(r=>r[0])]);
 if(intent===null)check(next,null);else check(read(next),intent);
 if(local){check(after,[[v,await mixHash(raw(successor))]]);check(read(after[0][1]),successor);}
 else check(read(after),successor);
 return {source:true,binding:e.slice(7,11),evidence:payload.slice(5,12),prior,sourceReceipt,cursor,refs,index,
  epoch,before,after:local?before:after,physical,afterPhysical:local?after:physical,delta:expected,
  db:local?physicalVaultName(v):'registry',journalHash:next,priorJournal:current};
}
