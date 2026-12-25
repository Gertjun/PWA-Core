import {anchorsFor,pointer} from './mix-history.js';
// Pure replay from a verified terminal group and the full retained inventories.
// No inspection UUIDs, physical requests, or inferred successful observations.
import {mixHash} from './mix-evidence-prefix.js';
import {decodeWitness} from './completion-witness.js';
import {physicalVaultName} from './profile.js';
const raw=JSON.stringify,tuple=(tag,...fields)=>raw(['pwa-core',tag,1,...fields]);
const fail=()=>{throw new Error('H1 MIX-afsluitbewijs geweigerd.');};
const check=(x,y)=>{if(raw(x)!==raw(y))fail();};
const lookup=(store,key)=>store.find(r=>raw(r[0])===raw(key))?.[1]??null;

export async function replayGroupCleanup({original,event,allocation,registryHash,physical,read,profiles,mixedHistory}){
 const [scope,owner,id,vaults,step,,payload]=event.slice(7);
 const [artifact,prepared,current,before,inventory,priorProgress,nextProgress,delta,refs,after,epoch,admission]=payload;
 if(!original||payload.length!==12||epoch!==original.epoch||admission!==original.attempt||
  current!==original.currentJournalHash||prepared!==original.journalHash||before!==registryHash)fail();
 check([scope,owner,id,vaults],original.binding);check(inventory,physical);
 const journal=read(current),j=JSON.parse(journal),reg=read(before);
 if(j[9]!=='complete'||lookup(reg.journal,id)!==journal||lookup(reg['completion-progress'],id)!==priorProgress)fail();
 for(const [k,v] of original.index)check(lookup(reg['unresolved-index'],k),v);
 const expected=[],alloc=[],next=structuredClone(reg);
 function cas(store,key,value){
  const rows=next[store],old=lookup(rows,key);
  if(old===value)fail();
  expected.push([store,key,old,value]);
  if(old!==null)rows.splice(rows.findIndex(r=>raw(r[0])===raw(key)),1);
  if(value!==null)rows.push([key,value]);
  rows.sort(([a],[b])=>raw(a)<raw(b)?-1:1);
 }
 const reserve=(cls,i,ordinal)=>{
  const v=allocation?.[13][0][alloc.length]?.[0];
  if(!v)fail();alloc.push([v,cls,[i,ordinal]]);return v;
 };
 let progress,ordinal=0;
 if(priorProgress===null){
  if(step!=='finalize'||artifact!==null||lookup(reg['completion-witness'],id)!==null||
   !mixedHistory&&(lookup(reg['scope-anchor'],scope)!==null||vaults.some(v=>lookup(reg['vault-anchor'],v)!==null)))fail();
  check(original.anchors,anchorsFor(reg,scope,vaults));
  const sr=reserve('scope-anchor-revision',null,0),rows=[];
  for(const [i,d] of j[10].entries()){
   const inv=read(physical[i][1]),stage=inv['staged-candidate'][0][1],receipt=inv.receipt[0][1];
   const meta=tuple('h1-stage',stage.intentId,stage.domainRef,stage.operationId,stage.stageRevision,
    stage.expectedRevision,stage.plannedCommitRevision,stage.migrationId,stage.snapshotDigest);
   rows.push([d[0],vaults[i],d[1],d[4],d[7],null,d[11],await mixHash(meta),await mixHash(receipt),
    null,null,pointer(original.anchors[1][i][1]),reserve('vault-anchor-revision',i,0)]);
  }
  const witness=tuple('h1-completion-witness',...scope,id,'group-write',j[4],await mixHash(journal),pointer(original.anchors[0]),sr,rows);
  decodeWitness(witness,new Map(profiles.map(p=>[raw([p.scopeId,p.profileId,p.roleId]),p])));
  const digest=await mixHash(witness);
  cas('completion-witness',id,witness);
  cas('scope-anchor',scope,tuple('h1-scope-anchor',...scope,sr,id,digest));
  for(const d of rows)cas('vault-anchor',d[1],tuple('h1-vault-anchor',d[1],d[12],id,digest));
  progress=['pwa-core','h1-completion-progress',1,id,null,digest,'finalized',
   rows.map(d=>[d[1],d[2],[['stage',d[2],d[7],'retained'],['receipt',d[2],d[8],'retained']]])];
 }else{
  progress=JSON.parse(priorProgress);
  const items=progress[7].flatMap(d=>d[2]),pos=items.findIndex(x=>x[3]!=='deleted');
  if(pos===-1){
   if(step!=='retire'||artifact!==null)fail();
   ordinal=2*items.length+1;progress[6]='retired';
  }else{
   const i=Math.floor(pos/2),[kind,key,,status]=items[pos],store=kind==='stage'?'staged-candidate':'receipt';
   check(artifact,[i,kind]);
   const inv=read(physical[i][1]),value=lookup(inv[store],key);
   if(status==='delete-intent'&&value!==null){
    if(step!=='remove-artifact'||nextProgress!==priorProgress||allocation)fail();
    check(refs,original.refs);check(delta,[[store,key,value,null]]);
    check(inv[store],[[key,value]]);inv[store]=[];
    const successor=structuredClone(physical);
    successor[i][1]=await mixHash(raw(inv));check(after,successor);check(read(after[i][1]),inv);
    return {after:before,afterPhysical:after,delta,db:physicalVaultName(vaults[i]),journalHash:current};
   }
   const retained=status==='retained';
   if(retained&&value===null||step!==(retained?'record-delete-intent':'acknowledge-deletion'))fail();
   items[pos][3]=retained?'delete-intent':'deleted';progress[6]='retiring';
   ordinal=2*pos+(retained?1:2);
  }
 }
 progress[4]=reserve('completion-progress-revision',null,ordinal);
 check(allocation[13][0],alloc);check(refs,[...original.refs,...alloc.map(r=>r[0])]);
 check(nextProgress,raw(progress));cas('completion-progress',id,nextProgress);
 if(step==='retire'){
  cas('journal',id,null);
  for(const [v] of original.index)cas('unresolved-index',v,null);
 }
 check(delta,expected);check(read(after),next);
 return {after,afterPhysical:physical,delta,db:'registry',journalHash:step==='retire'?null:current};
}
