// Independent synthetic test driver. It builds proposed rows and explicit
// observations without using the transition verifier to derive successors.
import {createHash} from 'node:crypto';
import {U,makeDomain,profile} from './fixtures.js';
import {createMixTransitionHost} from './mix-transition-host.js';
import {MIX_PHYSICAL_STORES,MIX_REGISTRY_STORES} from '../../js/core/h1/mix-evidence-prefix.js';
import {snapshotDigest} from '../../js/core/h1/snapshot-codec.js';
const raw=JSON.stringify,tuple=(tag,...fields)=>raw(['pwa-core',tag,1,...fields]);
const sha=s=>createHash('sha256').update(s).digest('hex'),hash=x=>sha(raw(x));
const empty=names=>Object.fromEntries(names.map(k=>[k,[]]));
const get=(rows,key)=>rows.find(r=>raw(r[0])===raw(key))?.[1]??null;
const pointer=s=>s?JSON.parse(s).slice(-3):null;
export const options={interleaved:true,groupStage:true,groupStageAck:true,groupPromote:true,groupComplete:true,groupCleanup:true,mixedHistory:true};
export async function fixture(third=U(802),native=null,capacityAdmission=null,capacityGroup=false){
 if(capacityGroup&&!capacityAdmission)throw Error('MIX capacity: missing group budget');
 if(capacityAdmission&&native)throw Error('MIX capacity: Node admission only');
 const A=makeDomain(10,20,'Personal'),B=makeDomain(11,21,'shared'),C=makeDomain(12,22,'third');
 const profiles=[profile({domains:[native?.overlap?{...B,domainRef:U(14)}:A]}),profile({scope:4,id:5,domains:[{...A,domainRef:U(13)},B]}),profile({scope:6,id:7,domains:[C]})];
 let reg=empty(MIX_REGISTRY_STORES),serial=1000;
 const vaults=[A,B,C].map(({vaultId},i)=>[vaultId,{...empty(MIX_PHYSICAL_STORES),'vault-record':[['current',{
  version:1,revision:U(100+i*2),state:'active',snapshot:{envelope:'synthetic-'+i,sync:null,device:null,deviceId:null},
  migrationId:U(101+i*2),sourceKind:'fresh'}]]}]);
 const db=new Map(vaults),copies=new Map(),observations=new Map();
 const control={publication:'positively-none',badCopy:false,badProof:false,markerDrift:false,previewDrift:false};
 // The model keeps its own installation bytes and never installs a
 // reference supplied by execute's caller. Native IDB has its own CAS.
 const inventory=()=>raw([reg,...db]);
 let installed=inventory(),pending=null,frozen=false;
 function requireModel(condition){
  if(!condition)throw Error('MIX model: candidate or prestate changed');
 }
 function checkModel(kind,attempt,step,body){
  if(frozen)throw Error('MIX model: frozen');
  if(!pending)return;
  pending.check();
  if(kind==='observe'){
   requireModel(pending.attempt===attempt&&step===pending.step&&pending.observe===raw(body));
   return pending.publish;
  }
 }
 const h=await createMixTransitionHost({
  checkModel:native?null:checkModel,
  currentSource:(id,session,epoch)=>{
   if(native){
    const fact=observations.get(id);
    return {original:fact?.session===session&&fact.epoch===epoch,
     copy:copies.get(id),proof:copies.has(id),owner:false,gate:false,
     inventory:native.environment?.diagnosticInventory?.(id)===true};
   }
   const fact=observations.get(id);
   return {
    original:!!fact&&!control.missingOriginal,
    inventory:inventory()===installed&&!control.missingInventory,
    owner:fact?.session===session&&fact.epoch===epoch&&!control.revoked,
    gate:!frozen&&!pending&&!control.gateLost,
    copy:copies.get(id),proof:!control.missingProof
   };
  },
  environment:native?.environment,capacityAdmission,capacityGroup,profiles,registry:reg,vaults,runId:U(700),staticIds:Array.from({length:50},(_,i)=>U(400+i)),
  readSourcePreview:id=>control.previewDrift?null:observations.get(id).preview,
  readSourceMarker:id=>control.markerDrift?null:observations.get(id).marker,
  readPublication:()=>control.publication,
  readRecoveryCopy:({id})=>({raw:control.badCopy?'[]':copies.get(id),proof:'synthetic-proof-'+id}),
  verifyRecoveryCopy:q=>!control.badProof&&q.proof==='synthetic-proof-'+q.id&&q.raw===copies.get(q.id)?q:null
 },options);
 const owners=profiles.map((p,i)=>h.bindOwner(p,i===2?third:U(800+i),i+1));
 const recovery=native?.recovery?h.bindOwner(profiles[native.recovery===2?2:1],U(803),4):null;
 // Independent pre-bound owners for new intents only. Never transfer an operation.
 const extra=native?.overlap?[1,0].map((i,n)=>h.bindOwner(profiles[i],U(810+n),4+n)):[];
 // W-5. Everything this driver keeps across a native answer and that is not
 // the same reference as something counted elsewhere: one row per started
 // operation, and the proposal of each running step.
 const started=[],running=[];
 const fresh=()=>U(serial++),frontier=()=>JSON.parse(h.snapshot()).frontier,last=()=>frontier()[2];
 function operation(which=0,changed=true,source=which!==1,newSession=false){
  const p=profiles[which];let owner=owners[which],epoch=which+1;
  if(newSession){
   if(!extra.length||which>1)throw Error('missing independent session');
   owner=extra[1-which];epoch=5-which;
  }
  const scope=[p.scopeId,p.profileId,p.roleId],domains=p.domains,vs=domains.map(d=>d.vaultId),v=vs[0];
  const id=fresh(),revision=serial++,plans=new WeakMap();
  let prepared,current=null,origin,refs,marker,binding,preview,copy,ds,prior,alloc,index,anchors,records,candidates;
  // Nothing of an operation exists before its first plan.
  const kept=()=>[prepared,candidates,records,ds,alloc,index,anchors,refs,binding??null,marker??null,preview??null,copy??null];
  function forget(){
   prepared=refs=marker=binding=preview=copy=ds=prior=alloc=index=anchors=records=candidates=undefined;
   copies.delete(id);observations.delete(id);
   const at=started.indexOf(kept);if(at>=0)started.splice(at,1);
  }
  async function initialize(){
   alloc=[[id,'intent',[null,0]],[U(revision),'prepared-revision',[null,0]]];
   index=domains.map(d=>[d.vaultId,tuple('h1-unresolved-owner',d.vaultId,id,source?'source':'group',...scope,d.domainRef)]);
   anchors=[get(reg['scope-anchor'],scope),vs.map(k=>[k,get(reg['vault-anchor'],k)])];
   records=vs.map(k=>structuredClone(db.get(k)['vault-record'][0][1]));
   candidates=records.map((r,i)=>changed?{...r.snapshot,envelope:'candidate-'+id+'-'+i}:r.snapshot);
   const rev=alloc[1][0];
   const allocate=(cls,i)=>{const x=fresh();alloc.push([x,cls,[i,0]]);return x;};
   ds=[];
   for(const [i,d] of domains.entries()){
    const r=records[i],op=allocate('operation',i),cursor=source?allocate('cursor-revision',i):null;
    const stage=changed?allocate('stage-revision',i):null,commit=changed?allocate('commit-revision',i):r.revision;
    const digest=await snapshotDigest(candidates[i]);
    ds.push([d.domainRef,op,'local','active',r.revision,r.migrationId,stage,commit,null,null,null,digest,null,0,null]);
    if(source){
     const old=await snapshotDigest(r.snapshot),outcome=changed?'changed':'no-change';
     prior=db.get(v)['source-cursor'][0]?.[1]??null;
     binding=[...scope,d.domainRef,v,U(400),U(401),U(402),U(403),sha(id).slice(0,40),U(404)];
     marker=[...binding.slice(0,5),'verified-absent',null];
     prepared=tuple('h1-source-intent',id,rev,op,...binding,prior?sha(prior):null,cursor,r.revision,r.migrationId,old,stage,commit,digest,outcome,'prepared');
     preview=[binding,id,op,r.revision,old,digest,outcome,prior,!prior,'approved'];
     observations.set(id,structuredClone({marker,preview,session:which===2?third:U(800+which),epoch}));
     copy=[binding,id,op,r.revision,r.migrationId,U(405+copies.size),'preserved-independent-copy',structuredClone(r.snapshot)];
     copies.set(id,raw(copy));
    }
   }
   if(!source)prepared=tuple('h1-journal',id,rev,'group-write',...scope,'prepared',ds);
   refs=alloc.map(r=>r[0]);
   started.push(kept);
  }
  const reserveId=(value,ordinal=9)=>h.reserve(owner,id,[[value,'source-intent-revision',[null,ordinal]]]);
  async function plan(step,i=0){
   if(!native)requireModel(!pending&&!frozen&&inventory()===installed);
   if(capacityAdmission&&capacityGroup!=='mixed'&&(which!==1||source||!changed||newSession||(!capacityGroup&&(step!=='admission'||i!==0))))throw Error('MIX capacity: Node group only');
   // The host checks its owner and gate first. No page answers between the
   // birth of a proposal and its own reservation.
   if(native)await h.begin(owner,step);
   const booked=native?.environment?.route==='proof',first=booked&&!prepared,known=booked&&h.ledger();
   if(!prepared)await initialize();
   try{return await propose(step,i);}
   catch(error){
    running.splice(running.findIndex(q=>q.which===which)>>>0,1);
    // Refused before its booking counted: the operation has not started.
    if(first&&h.ledger()===known)forget();
    throw error;
   }
  }
  async function propose(step,i){
   const j=JSON.parse(prepared),t=JSON.parse(current),d=ds[i],op=d[1],target=vs[i],inv=db.get(target);
   const registry=structuredClone(reg),physical=vs.map(k=>[k,hash(db.get(k))]),after=structuredClone(physical);
   const local=['stage','promote','remove-artifact','abandon-remove-stage'].includes(step),image=local?structuredClone(inv):registry;
   const delta=[],batch=[],reserve=(cls,n,k=null)=>{const x=fresh();batch.push([x,cls,[k,n]]);return x;};
   function write(store,key,value){
    const rows=image[store],old=get(rows,key);
    delta.push([store,key,old,value]);
    if(old!==null)rows.splice(rows.findIndex(r=>raw(r[0])===raw(key)),1);
    if(value!==null)rows.push([key,value]);
    rows.sort(([a],[b])=>raw(a)<raw(b)?-1:1);
   }
   let next=current,artifact=null,cancel=null;
   const store=source?'source-intent':'journal',abandon=step.startsWith('abandon-');
   const progressStore=abandon?'abandon-progress':'completion-progress',priorProgress=get(reg[progressStore],id);
   const stageDigest=d=>sha(tuple('h1-stage',id,d[0],d[1],d[6],d[4],d[7],d[5],d[11]));
   const generic=d=>tuple('h1-receipt',id,d[0],d[1],'group-write',d[4],d[6],d[5],d[7],null,d[11]);
   if(step==='admission'){
    next=prepared;batch.push(...alloc);write(store,id,next);for(const row of index)write('unresolved-index',...row);
   }else if(step==='stage'){
    artifact=source?[0,'stage']:i;
    write('staged-candidate',op,{version:1,intentId:id,domainRef:d[0],operationId:op,stageRevision:d[6],
     expectedRevision:d[4],plannedCommitRevision:d[7],migrationId:d[5],snapshotDigest:d[11],snapshot:candidates[i]});
   }else if(step==='promote'){
    if(source){
     write('source-receipt',op,tuple('h1-source-receipt',id,op,d[0],...binding.slice(5),d[4],d[7],j[25],d[11]));
     write('source-cursor',[j[11],j[14]],tuple('h1-source-cursor',...binding.slice(5,10),j[18],op,d[7],j[25]));
    }else artifact=i;
    if(changed){
     write('vault-record','current',{...records[i],revision:d[7],snapshot:candidates[i]});
     write('receipt',op,generic(d));
    }
   }else if(['stage-ack','enter-committing','source-ack','commit-ack','domain-ack','complete'].includes(step)){
    if(source){
     t[4]=reserve('source-intent-revision',step==='stage-ack'?1:Number(changed)+(step==='source-ack'?2:1));
     t[26]={'stage-ack':'staged','enter-committing':'committing','source-ack':'acknowledged'}[step];
    }else{
     const n=vs.length,ord={'stage-ack':i+1,'enter-committing':n+1,'commit-ack':n+2+2*i,'domain-ack':n+3+2*i,complete:3*n+2};
     t[4]=reserve('journal-revision',ord[step]);
     if(step==='enter-committing'||step==='complete')t[9]=step==='complete'?'complete':'committing';
     else {artifact=i;t[10][i][13]++;if(step==='domain-ack')t[10][i][14]=d[7];}
    }
    next=raw(t);write(store,id,next);
   }else if(step==='finalize'){
    const sr=reserve('scope-anchor-revision',0),rows=ds.map((r,k)=>{
     const dbRows=db.get(vs[k]);
     return [r[0],vs[k],r[1],r[4],r[7],null,r[11],changed?stageDigest(r):null,changed?sha(generic(r)):null,
      source?sha(get(dbRows['source-receipt'],r[1])):null,source?sha(dbRows['source-cursor'][0][1]):null,
      pointer(anchors[1][k][1]),reserve('vault-anchor-revision',0,k)];
    });
    const w=tuple('h1-completion-witness',...scope,id,source?'source-import':'group-write',t[4],sha(current),pointer(anchors[0]),sr,rows);
    write('completion-witness',id,w);write('scope-anchor',scope,tuple('h1-scope-anchor',...scope,sr,id,sha(w)));
    for(const row of rows)write('vault-anchor',row[1],tuple('h1-vault-anchor',row[1],row[12],id,sha(w)));
    write(progressStore,id,tuple('h1-completion-progress',id,reserve('completion-progress-revision',0),sha(w),'finalized',
     rows.map(r=>[r[1],r[2],changed?[['stage',r[2],r[7],'retained'],['receipt',r[2],r[8],'retained']]:[]])));
   }else if(step==='abandon-register'){
    const sd=inv['staged-candidate'].length?stageDigest(d):null;
    const bd=sha(tuple('h1-prestate',v,'active',d[4],d[5],null,j[21],null));
    const w=tuple('h1-abandon-witness','source',...scope,id,t[4],sha(current),
     [[d[0],v,op,bd,null,sd,null,null,null,null,null,j[17],j[21]]]);
    write('abandon-witness',id,w);
    write(progressStore,id,tuple('h1-abandon-progress',id,reserve('abandon-progress-revision',0),sha(w),'prepared',sd?[[v,op,sd,'retained']]:[]));
   }else{
    const g=JSON.parse(priorProgress),items=abandon?g[7]:g[7].flatMap(r=>r[2]);
    const pos=items.findIndex(r=>r[3]!=='deleted'),retire=step==='retire'||step==='abandon-retire';
    const kind=abandon?'stage':items[pos]?.[0];
    if(!retire)artifact=[i,kind];
    if(local)write(kind==='stage'?'staged-candidate':'receipt',op,null);
    else {
     const ack=step==='acknowledge-deletion'||step==='abandon-ack';
     g[4]=reserve(progressStore+'-revision',retire?items.length*2+1:2*pos+(ack?2:1));
     g[6]=retire?'retired':'retiring';if(!retire)items[pos][3]=ack?'deleted':'delete-intent';
     write(progressStore,id,raw(g));
     if(retire){
      if(abandon)write('abandon-archive',id,current);
      write(store,id,null);for(const [k] of index)write('unresolved-index',k,null);next=null;
     }
    }
   }
   // Native negative probes and their positive CAS controls call the
   // identical reservation primitive for this exact revision slot.
   const revision=native&&batch.length===1&&batch[0][1]==='source-intent-revision';
   const forecast=capacityAdmission||native?.environment?.route==='proof';
   let attempt=local||forecast?null:revision?await reserveId(batch[0][0],batch[0][2][1]):await h.reserve(owner,id,batch);
   if(step==='admission')origin=attempt;
   if(step==='abandon-register')cancel=[frontier(),hash(marker),hash(copy),'positively-none'];
   const values=[image];
   if(step==='admission')values.push(...records.map(r=>r.snapshot),...candidates,...(source?[binding,marker,preview]:[]));
   if(cancel)values.push(copy);
   if(next&&next!==current)values.push(next);
   if(local)after[i][1]=hash(image);
   const references=step==='admission'?refs:[...refs,...batch.map(r=>r[0])];
   const base=[artifact,hash(prepared),current?hash(current):null,hash(reg),physical];
   let payload;
   if(!source&&(priorProgress||step==='finalize')){
    payload=[artifact,hash(prepared),hash(current),hash(reg),physical,priorProgress,get(registry[progressStore],id),
     delta,references,local?after:hash(registry),epoch,origin];
   }else{
    const evidence=source?[hash(records[0].snapshot),hash(candidates[0]),hash(marker),hash(binding),hash(preview)]:
     [vs.map((k,n)=>[k,hash(records[n].snapshot)]),vs.map((k,n)=>[k,hash(candidates[n])]),null,null,null];
    payload=[...base,...evidence,anchors,index,next?hash(next):null,delta,references,local?after:hash(registry),epoch];
    if(source||step!=='admission')payload.push(origin);
    if(source)payload.push(cancel);
   }
   const proposal={step,payload,values,attempt,delta,registry,local,after:native&&!local?null:after,next,image,target};
   // Its delta, after set, image and next journal are parts of payload and
   // values. The registry is a copy of its own in a physical step.
   if(native)running.push({which,text:()=>[step,payload,values,proposal.attempt,local?registry:null,local?target:null]});
   if(forecast&&!local){attempt=proposal.attempt=await h.reserve(owner,id,batch,'plan',{payload,values,step});if(step==='admission'){
     origin=attempt;if(source)payload[17]=attempt;
    }
    if(cancel)cancel[0]=frontier();
   }
   if(native)return proposal;
   const bytes=raw(proposal),offered=structuredClone(proposal);
   plans.set(offered,{bytes,prior:installed,journal:current,frontier:raw(frontier())});
   return offered;
  }
  async function execute(q,outcome='complete',tamper=x=>x){
   if(capacityAdmission&&!(capacityGroup==='mixed'&&outcome==='unknown')&&!['complete','abort','not-dispatched'].includes(outcome))throw Error('MIX capacity: unbooked outcome');
   if(native)return apply(q,outcome,tamper);
   const sealed=plans.get(q);
   requireModel(sealed&&!pending&&!frozen&&raw(frontier())===sealed.frontier);
   const candidate=JSON.parse(sealed.bytes);
   const {registry,local,target,next,image,delta,step}=candidate;
   const check=()=>{
    requireModel(raw(q)===sealed.bytes&&inventory()===sealed.prior&&
     installed===sealed.prior&&current===sealed.journal);
   };
   check();
   // Apply the exact delta independently to an isolated copy. Include all
   // untouched stores, unrelated vaults and the journal in the comparison.
   const rows=structuredClone(local?db.get(target):reg);
   for(const [name,key,old,value] of delta){
    const table=rows[name];
    requireModel(raw(get(table,key))===raw(old));
    if(old!==null)table.splice(table.findIndex(r=>raw(r[0])===raw(key)),1);
    if(value!==null)table.push([key,value]);
    table.sort(([a],[b])=>raw(a)<raw(b)?-1:1);
   }
   requireModel(raw(rows)===raw(image)&&raw(registry)===raw(local?reg:rows)&&
    get(registry[source?'source-intent':'journal'],id)===next);
   const successor=raw([registry,...Array.from(db,([k,v])=>[k,local&&k===target?image:v])]);
   pending={check,step,publish:()=>{
    if(outcome==='complete'){
     current=next;reg=registry;
     if(local)Map.prototype.set.call(db,target,image);
     installed=successor;
    }
    if(outcome==='unknown')frozen=true;
   }};
   try{
    return await apply(candidate,outcome,tamper);
   }catch(error){
    if(pending.dispatched)frozen=true;
    throw error;
   }finally{pending=null;}
  }
  async function apply(q,outcome,tamper){
   const {step,payload,values,local,delta,next,registry,after,target}=q;
   let a=q.attempt;
   if(source)a=await h.startSource(owner,a,step,payload,values);
   else if(step==='admission')await h.append(owner,a,'prepare',payload,values);
   else if(step==='stage')a=await h.startStage(owner,origin,payload,values);
   else if(step==='promote')a=await h.startPromote(owner,origin,payload,values);
   else if(step==='stage-ack')await h.startStageAck(owner,a,payload,values);
   else if(payload.length===12)a=await h.startCleanup(owner,a,step,payload,values);
   else await h.startCommitStep(owner,a,step,payload,values);
   const append=(kind,p)=>h.append(owner,a,kind,p),denied=outcome==='not-dispatched';
   if(native){
    const result=await native.commit({which,step,epoch,append,delta,local,target,image:q.image,registry,id,source});
    if(result.committed){current=next;reg=registry;if(local)db.set(target,q.image);}
    return result;
   }
   const prep=last();
   pending.attempt=a;
   pending.check();
   await append('approve',[prep,epoch,denied?'deny':'allow']);
   if(!denied){
    pending.check();
    await append('dispatch',[last(),local?'pwa-core-h1-v1-vault:'+target:'registry',delta,true]);
    pending.dispatched=true;
   }
   const ok=outcome==='complete',journal=ok?next:current;
   const readback=outcome==='unknown'?[null,null,null]:[hash(ok?registry:reg),ok?after:vs.map(k=>[k,hash(db.get(k))]),journal?hash(journal):null];
   const link=denied?prep:last();
   pending.observe=raw([link,outcome,...readback]);
   const offered=await tamper(readback);
   pending.check();
   return append('observe',[link,outcome,...offered]);
  }
  const run=async(step,i=0,outcome)=>{
   if(capacityAdmission&&outcome!==undefined&&!(capacityGroup==='mixed'&&outcome==='unknown')&&!['complete','abort','not-dispatched'].includes(outcome))throw Error('MIX capacity: unbooked outcome');
   return native?native.step(which,()=>plan(step,i).then(q=>execute(q))):execute(await plan(step,i),outcome);
  };
  async function begin(){
   await run('admission');
   if(changed)for(const i of vs.keys()){await run('stage',i);await run('stage-ack',i);}
   await run('enter-committing');
  }
  async function finish(){
   for(const i of vs.keys()){
    await run('promote',i);await run(source?'source-ack':'commit-ack',i);
    if(!source)await run('domain-ack',i);
   }
   if(!source)await run('complete');
   await run('finalize');
   if(changed)for(const i of vs.keys())for(let n=0;n<2;n++){
    await run('record-delete-intent',i);await run('remove-artifact',i);await run('acknowledge-deletion',i);
   }
   return run('retire');
  }
  function recover(){
   if(!recovery||which!==1||owner===recovery)throw Error('invalid recovery');
   owner=recovery;epoch=4;
  }
  return {id,recover,reserveId,plan,execute,run,begin,finish,complete:async()=>{await begin();return finish();},current:()=>current};
 }
 const retainedSource=()=>raw([installed,[...copies],[...observations]]);
 const retainedProposals=()=>raw([started.map(f=>f()),running.map(q=>q.text())]);
 // A step has ended, whatever its outcome.
 function release(which){
  const at=running.findLastIndex(q=>q.which===which);
  if(at>=0)running.splice(at,1);
 }
 return {h,recovery,profiles,retainedSource,retainedProposals,release,operation,loseCopy:id=>copies.delete(id),reserve:(i,...args)=>h.reserve(owners[i],...args),control,reg:()=>reg,db};
}
