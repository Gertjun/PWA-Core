import {replaySource} from './mix-source-evidence.js';
import {anchorsFor,admitPlan,auditHistory} from './mix-history.js';
// MIX-1: original group evidence with opt-in mixed source and history replay.
// A read-only verifier of synthetic host captures, NOT a mutator, authority,
// native settlement proof, general history verifier or recovery resolver.
import {mixHash,verifyMixAllocationPrefix,createMixAllocationReplay,MIX_PREFIX_BOUNDS} from './mix-evidence-prefix.js';
import {createProfileCatalog,physicalVaultName} from './profile.js';
import {createAdmissionValidator} from './admission-index.js';
import {replayGroupCleanup} from './mix-group-cleanup.js';
import {snapshotDigest} from './snapshot-codec.js';

const raw=JSON.stringify,same=(a,b)=>raw(a)===raw(b);
const fail=()=>{throw new Error('H1 MIX-overgangsbewijs niet bevestigd.');};
const encoder=new TextEncoder();
const hashPattern=/^[0-9a-f]{64}$/;
function parse(s){
 if(typeof s!=='string'||s.length>MIX_PREFIX_BOUNDS.bytes||encoder.encode(s).length>MIX_PREFIX_BOUNDS.bytes)fail();
 const a=JSON.parse(s);if(raw(a)!==s)fail();return a;
}
function array(a,n){if(!Array.isArray(a)||(n!==undefined&&a.length!==n))fail();return a;}
function shape(a,mixed){
 if(!a||!same(Object.keys(a),['frontier','events','objects',...(mixed?['sessions','checks']:[])]))fail();
 array(a.frontier,4);array(a.events);array(a.objects);
 if(!a.events.length||a.events.length>MIX_PREFIX_BOUNDS.events||
  a.objects.length>MIX_PREFIX_BOUNDS.events||a.frontier[1]!==a.events.length-1||a.frontier[3]!==a.events.length)fail();
 return a;
}
const order=(a,b)=>a<b?-1:a>b?1:0;
const scope=p=>[p.scopeId,p.profileId,p.roleId];
const epochValid=x=>Number.isSafeInteger(x)&&x>0;
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

// All three arguments are immutable canonical strings. trusted and prefix
// MUST be privately retained original host captures, not another writer copy.
// Prefix remains a separate proof; no historical hashes are recalculated to
// remove or disguise transition events.
export async function verifyMixTransitionEvidence(candidate,trusted,prefix,{interleaved=false,groupStage=false,groupStageAck=false,groupPromote=false,groupComplete=false,groupCleanup=false,mixedHistory=false,readProof=null}={}){
 if(candidate!==trusted||typeof mixedHistory!=='boolean')fail();
 const full=shape(parse(candidate),mixedHistory),initial=shape(parse(prefix),mixedHistory);
 const {sessions:bindings,checks,...base}=initial;
 if(mixedHistory&&(!same(checks,[])||!same(bindings,full.sessions)||!Array.isArray(full.checks)))fail();
 const allocationProof=await verifyMixAllocationPrefix(base,base);
 const n=initial.events.length;
 if(full.frontier[0]!==initial.frontier[0]||full.events.length<n||
  !same(full.events.slice(0,n),initial.events))fail();
 const objects=new Map(),used=new Set();
 let last=null;
 for(const row of full.objects){
  const [h,s]=array(row,2);
  if(typeof h!=='string'||h.length!==64||!hashPattern.test(h)||(last!==null&&last>=h)||await mixHash(s)!==h)fail();
  parse(s);objects.set(h,s);last=h;
 }
 for(const [h,s] of initial.objects){if(objects.get(h)!==s)fail();used.add(h);}
 function read(h){if(!objects.has(h))fail();used.add(h);return parse(objects.get(h));}
 const genesis=parse(initial.events[0])[13],catalog=createProfileCatalog(genesis[0]);
 const profiles=genesis[0].map(p=>catalog.resolve(p)),admission=createAdmissionValidator(profiles);
 const originalPhysical=new Map(genesis[3]),allocated=new Map(allocationProof.allocations.map(r=>[r[0],r.slice(1)]));
 const attempts=new Map(initial.events.slice(1).map(s=>{const e=parse(s);return [e[12],e];}));
 const tracker=createMixAllocationReplay(profiles,allocationProof.excludedIds.filter(v=>!allocated.has(v)));
 for(const a of attempts.values())tracker.accept(a,[a[3],a[4]-1,a[5],a[4]]);
 const completed=new Set(),results=[],admitted=new Map(),stageAttempts=new Map(),stageStarted=new Set(),stageObserved=new Set(),ackStarted=new Set(),promoteStarted=new Set(),promoteObserved=new Set(),commitStarted=new Set();
 const finalized=[],abandoned=[],sourceStarted=new Set(),staticRoles=new Map();
 // Session and attempt identities must never alias operational, genesis or
 // static IDs, including denied/unused reservations and local-only attempts.
 const hostIds=new Set([full.frontier[0]]),sessions=new Map();
 if(mixedHistory)for(const row of array(bindings)){
  const [id,key,epoch]=array(row,3);
  if(typeof id!=='string'||id.length!==36||!uuid.test(id)||hostIds.has(id)||
   !epochValid(epoch)||!profiles.some(p=>same(scope(p),key)))fail();
  sessions.set(id,{key,epoch});hostIds.add(id);
 }
 function hostIdentity(attempt,owner){
  if(!mixedHistory)return;
  if(!sessions.has(owner))fail();
  if(hostIds.has(attempt))fail();
  hostIds.add(attempt);
 }
 for(const a of attempts.values())hostIdentity(a[12],a[8]);
 const cleanupStarted=new Set();
 const cleanupSteps=['finalize','record-delete-intent','remove-artifact','acknowledge-deletion','retire'];
 const domainKey=(intent,domain)=>raw([intent,domain]);
 // Replay the independent host observations in event order, even after
 // removal of the source intent. The event digest commits to the prior chain.
 const registrations=new Map();
 let checkIndex=0;
 function checkSource(e,h){
  const [kind,,owner,id,,step,attempt,payload]=e.slice(6);
  const preparedSource=kind==='prepare'?payload:active.sourcePlan;
  if(!['prepare','dispatch','observe'].includes(kind))return;
  const marker=preparedSource[7],reads=[];
  if(step.startsWith('abandon-')){
   if(step==='abandon-register'&&kind==='prepare')registrations.set(id,preparedSource[18]);
   const [frontier,registered,recovery,absence]=array(registrations.get(id),4);
   if(registered!==marker||absence!=='positively-none')fail();
   const copy=read(recovery);
   for(const index of [0,1])reads.push([index,id,copy[2],owner,preparedSource[16],step,attempt,kind,
    raw(frontier),preparedSource[2],recovery,'synthetic-proof-'+id,true,marker,absence]);
  }
  if(!same(full.checks[checkIndex++],[h,marker,'positively-none',reads]))fail();
 }
 let suspended=null,recovery=null;
 let previous=initial.frontier[2],registryHash=genesis[2],active=null,outstanding=null;
 const audit=()=>auditHistory({reg:read(registryHash),live:admitted,read,profiles,
  genesis,physical:originalPhysical,finalized,abandoned});
 // Both ordinary completion and a proven successor apply the original verified delta.
 function fold(intent,physical){
  registryHash=active.after;
  if(active.step==='finalize')finalized.push(intent);
  if(active.step==='abandon-register')abandoned.push(intent);
  if(active.source&&active.step!=='admission'){
   const original=admitted.get(intent);
   original.currentJournalHash=active.journalHash;
   if(active.step==='promote')original.promoted=true;
   for(const [vault,digest] of physical)originalPhysical.set(vault,digest);
   if(active.journalHash===null)admitted.delete(intent);
  }else if(active.step==='admission')admitted.set(intent,{...active,currentJournalHash:active.journalHash});
  else if(active.step==='stage'){
   stageObserved.add(domainKey(intent,active.domain));
   for(const [vault,digest] of physical)originalPhysical.set(vault,digest);
  }else if(active.step==='promote'){
   const original=admitted.get(intent);
   (original.promotedDomains??=new Set()).add(active.domain);
   promoteObserved.add(domainKey(intent,active.domain));for(const [vault,digest] of physical)originalPhysical.set(vault,digest);
  }else if(['stage-ack','enter-committing','commit-ack','domain-ack','complete'].includes(active.step))admitted.get(intent).currentJournalHash=active.journalHash;
  else if(cleanupSteps.includes(active.step)){
   for(const [vault,digest] of physical)originalPhysical.set(vault,digest);
   if(active.step==='retire')admitted.delete(intent);
  }else fail();
 }
 for(let seq=n;seq<full.events.length;seq++){
  const s=full.events[seq],e=array(parse(s),14),kind=e[6],attempt=e[12],payload=e[13],a=attempts.get(attempt);
  if(!same(e.slice(0,6),['pwa-core','h1-mix-fixture-event',1,full.frontier[0],seq,previous])||outstanding)fail();
  const h=await mixHash(s);
  // A classified dispatch is terminal in this probe except for one explicit
  // fresh-owner journal ACK. Never let the old session resume the plan.
  if(recovery){
   if(!recovery.ack||!recovery.attested||recovery.result!=='successor'||e[8]!==recovery.owner||e[9]!==recovery.intent||
    !same(e[7],recovery.scope)||!same(e[10],recovery.vaults))fail();
   if(seq===recovery.next){
    if(kind!=='allocate'||e[11]!=='plan')fail();
    recovery.attempt=attempt;
   }else if(attempt!==recovery.attempt||e[11]!==recovery.ack)fail();
  }
  // The host retains the observer proof separately from the supplied ledger.

  if(e[11]==='resolve-readback'){
   if(!mixedHistory||active?.phase!=='dispatched'||recovery||
    active.dispatch!==previous||!readProof||seq+4>full.events.length)fail();
   const ack=active.source?null:active.step==='stage'?'stage-ack':active.step==='promote'?'commit-ack':null;
   const permitted=active.source?
    ['admission','stage','stage-ack','enter-committing','promote','source-ack',...cleanupSteps,
     'abandon-register','abandon-delete-intent','abandon-remove-stage','abandon-ack','abandon-retire']:
    ['admission','stage','stage-ack','enter-committing','promote','commit-ack','domain-ack','complete',...cleanupSteps];
   if(!permitted.includes(active.step))fail();
   // The original prepare has already passed group or source replay.
   // Source and cleanup reads are terminal, including physical removals.
   const binding=parse(full.events[seq-1]).slice(7,11),[key,,intent,vs]=binding;
   const observer=e[8],run=e[3],link=previous;
   for(const id of [observer,attempt]){
    if(typeof id!=='string'||id.length!==36||!uuid.test(id)||hostIds.has(id))fail();
    hostIds.add(id);
   }
   // Match the exact native scan order, including registry last.
   const image=(rows,registry)=>({...Object.fromEntries(
    [...rows].reverse().map(([v,digest])=>[physicalVaultName(v),read(digest)])),registry:read(registry)});
   const prior=image(active.physical,active.before),successor=image(active.afterPhysical,active.after);
   const other=[...originalPhysical].filter(([v])=>!vs.includes(v)).map(([v,d])=>[v,read(d)]);
   const [a0,a1]=await Promise.all([prior,successor].map(value=>mixHash(raw(value))));
   if(a0===a1||!same(read(a0),prior)||!same(read(a1),successor))fail();
   const rows=full.events.slice(seq,seq+4);
   // The trusted host supplies canonical retained facts, never executable policy.
   const [dispatch,events,owner,epoch,scan,attestation]=array(parse(readProof),6);
   if(dispatch!==link||!same(events,rows)||sessions.get(owner)?.epoch!==epoch||
    epoch===sessions.get(binding[1]).epoch)fail();
   let result='blocked',observation=['unproved',null,null,null];
   if(scan!==null){
    const [actual,foreignRows]=array(parse(scan),2);
    // Settlement proves a stable full inventory, not membership in H0/H1.
    // Rebind every observed object to the private scan, including anomalies.
    function inventory(value,reference){
     if(!same(Object.keys(value),Object.keys(reference)))fail();
     for(const rows of Object.values(value))for(const row of array(rows))array(row,2);
    }
    if(!same(Object.keys(actual),Object.keys(prior))||array(foreignRows).length!==other.length)fail();
    for(const name of Object.keys(prior))inventory(actual[name],prior[name]);
    for(const [i,row] of foreignRows.entries()){
     const [v,db]=array(row,2);
     if(v!==other[i][0])fail();
     inventory(db,other[i][1]);
    }
    async function observed(value){
     const digest=await mixHash(raw(value));
     if(!same(read(digest),value))fail();
     return digest;
    }
    const owned=await Promise.all(vs.map(async v=>[v,await observed(actual[physicalVaultName(v)])]));
    observation=['settled',await observed(actual.registry),owned,await observed(foreignRows)];
    if(same(foreignRows,other))result=same(actual,prior)?'prior':same(actual,successor)?'successor':'blocked';
   }
   const attested=same(attestation,[owner,epoch,link,observer,key,vs]);
   if(!sessions.has(owner)||!same(sessions.get(owner).key,key)||owner===binding[1]||
    full.events.slice(0,seq).some(value=>parse(value)[8]===owner))fail();
   recovery={ack,result,attested,owner,intent,scope:key,vaults:vs,next:seq+4};
   if(!['prior','successor','blocked'].includes(result))fail();
   const physical=result==='successor'?active.afterPhysical:active.physical;
   const pending=[active.attempt,link],start=[run,seq-1,link,seq];
   async function expect(offset,type,body){
    const row=raw(['pwa-core','h1-mix-fixture-event',1,run,seq+offset,previous,type,
     key,observer,intent,vs,'resolve-readback',attempt,body]);
    if(row!==rows[offset])fail();
    previous=await mixHash(row);
   }
   await expect(0,'prepare',[...pending,start,a0,a1]);
   await expect(1,'approve',[previous,...pending,observer,'read-only','allow']);
   await expect(2,'observe',[previous,...pending,observer,...observation]);
   await expect(3,'resolve',[previous,...pending,observer,a0,a1,result]);
   if(result==='blocked')outstanding=active.attempt;
   else{
    completed.add(active.attempt);
    if(result==='successor'){
     fold(intent,physical);
     if(ack)admitted.get(intent).recoveredDomain=active.domain;
    }
   }
   results.push(Object.freeze([active.attempt,result]));
   active=null;seq+=3;continue;
  }
  if(mixedHistory){
   const session=sessions.get(e[8]);
   if(!session||!same(session.key,e[7])||
    kind==='prepare'&&payload[payload.length===12?10:16]!==session.epoch)fail();
  }
  // One approved, undispatched group stage may be overtaken by a
  // disjoint owner's registry step. Its only remaining exit is stale.
  if(mixedHistory&&kind==='allocate'&&active?.phase==='approved'&&active.step==='stage'&&!active.source){
   const binding=stageAttempts.get(active.attempt);
   if(suspended||binding[0][0]===e[7][0]||binding[3].some(v=>e[10].includes(v)))fail();
   suspended={...active,binding,other:attempt};active=null;
  }
  if(suspended&&attempt===suspended.attempt){
   const {binding,other,domain,physical,priorJournal,prepare}=suspended;
   if(active||kind!=='observe'||e[11]!=='stage'||!same(e.slice(7,11),binding)||
    !completed.has(other)||registryHash===suspended.before||
    !same(payload,[prepare,'not-dispatched',registryHash,physical,priorJournal])||
    !same(physical,e[10].map(v=>[v,originalPhysical.get(v)])))fail();
   stageStarted.delete(domainKey(e[9],domain));
   completed.add(attempt);results.push(Object.freeze([attempt,'not-dispatched']));
   suspended=null;previous=h;continue;
  }
  if(suspended&&attempt!==suspended.other)fail();
  if(kind==='allocate'){
   if(!interleaved||active||attempts.has(attempt))fail();
   if(stageAttempts.has(attempt))fail();
   tracker.accept(e,[full.frontier[0],seq-1,previous,seq]);
   hostIdentity(attempt,e[8]);attempts.set(attempt,e);
   for(const [v,cls,slot] of e[13][0])allocated.set(v,[e[9],attempt,cls,slot]);
   previous=h;continue;
  }
  if(completed.has(attempt))fail();
  if(kind==='prepare'&&!a)hostIdentity(attempt,e[8]);
  if(mixedHistory&&kind==='prepare'&&e[11]==='admission')await audit();
  const source=kind==='prepare'?(e[11]==='admission'?payload.length===19:admitted.get(e[9])?.source):active?.source;
  if(source){
   checkSource(e,h);
   if(!mixedHistory||typeof attempt!=='string'||attempt.length!==36||!uuid.test(attempt))fail();
   if(kind==='prepare'){
    const key=raw([e[9],e[11],payload[0]]);
    if(active||sourceStarted.has(key)||stageAttempts.has(attempt))fail();
    const physical=e[10].map(v=>[v,originalPhysical.get(v)]);
    const result=await replaySource({e,a,read,profiles,admission,live:admitted,registryHash,physical,
     staticIds:genesis[4],priorFrontier:[e[3],seq-1,previous,seq],staticRoles});
    sourceStarted.add(key);
    if(!a)stageAttempts.set(attempt,e.slice(7,11));
    active={attempt,prepare:h,sourcePlan:payload,phase:'prepared',step:e[11],...result};
    previous=h;continue;
   }
   if(!same(e.slice(7,11),active.binding))fail();
  }else if(cleanupSteps.includes(e[11])){
   const step=e[11],remove=step==='remove-artifact';
   if(!groupComplete||!groupCleanup)fail();
   if(remove){
    if(a||typeof attempt!=='string'||attempt.length!==36||!uuid.test(attempt))fail();
   }else if(!a||a[11]!=='plan'||!same(a.slice(7,11),e.slice(7,11)))fail();
   if(kind==='prepare'){
    const key=raw([e[9],step,payload[0]]);
    if(active||cleanupStarted.has(key)||stageAttempts.has(attempt))fail();
    const original=admitted.get(e[9]),physical=e[10].map(v=>[v,originalPhysical.get(v)]);
    const result=await replayGroupCleanup({original,event:e,allocation:a,registryHash,physical,read,profiles,mixedHistory});
    cleanupStarted.add(key);
    if(remove)stageAttempts.set(attempt,e.slice(7,11));
    active={attempt,prepare:h,epoch:original.epoch,before:registryHash,physical,priorJournal:original.currentJournalHash,
     phase:'prepared',step,...result};
    previous=h;continue;
   }
   if(remove&&!same(stageAttempts.get(attempt),e.slice(7,11)))fail();
  }else if(e[11]==='stage'){
   if(!groupStage||typeof attempt!=='string'||attempt.length!==36||!uuid.test(attempt)||a)fail();
   if(kind==='prepare'){
    if(active||stageAttempts.has(attempt))fail();
    const [domain,journalHash,current,before,physical,baselines,candidates,marker,source,preview,anchors,index,next,delta,refs,after,epoch,admissionAttempt]=array(payload,18);
    const original=admitted.get(e[9]);
    if(!original||original.attempt!==admissionAttempt||!same(e.slice(7,11),original.binding)||epoch!==original.epoch||!Number.isInteger(domain)||domain<0||domain>=e[10].length||(!groupStageAck&&domain!==0)||
     stageStarted.has(domainKey(e[9],domain))||journalHash!==original.journalHash||current!==original.currentJournalHash||next!==current||before!==registryHash||
     !same(baselines,original.baselines)||!same(candidates,original.candidates)||!same(refs,original.refs)||
     marker!==null||source!==null||preview!==null||!same(anchors,original.anchors)||!same(index,original.index))fail();
    const journal=read(current),reg=read(before),j=parse(journal),d=j[10][domain];
    if(j[9]!=='prepared'||!same(j[10].map(d=>d[13]),j[10].map((_,i)=>i<domain?1:0)))fail();
    if(!same(reg.journal.find(r=>r[0]===e[9]),[e[9],journal])||index.some(row=>!same(reg['unresolved-index'].find(r=>r[0]===row[0]),row)))fail();
    const expectedPhysical=e[10].map(v=>[v,originalPhysical.get(v)]);
    if(!same(physical,expectedPhysical))fail();
    const target=e[10][domain],inv=read(expectedPhysical[domain][1]),record=inv['vault-record'][0][1],candidate=read(candidates[domain][1]);
    if(inv['staged-candidate'].length||inv.receipt.length||record.revision!==d[4]||record.migrationId!==d[5]||
     !same(record.snapshot,read(baselines[domain][1]))||await snapshotDigest(candidate)!==d[11])fail();
    const stage={version:1,intentId:e[9],domainRef:d[0],operationId:d[1],stageRevision:d[6],expectedRevision:d[4],plannedCommitRevision:d[7],migrationId:d[5],snapshotDigest:d[11],snapshot:candidate};
    const exactDelta=[['staged-candidate',d[1],null,stage]],successor={...inv,'staged-candidate':[[d[1],stage]]};
    array(after,physical.length);
    if(!same(delta,exactDelta)||after.some((row,i)=>i!==domain&&!same(row,physical[i]))||!Array.isArray(after[domain])||after[domain].length!==2||after[domain][0]!==target||
     after[domain][1]===physical[domain][1]||!same(read(after[domain][1]),successor))fail();
    stageAttempts.set(attempt,e.slice(7,11));stageStarted.add(domainKey(e[9],domain));
    active={attempt,prepare:h,epoch,before,after:before,physical,afterPhysical:after,delta:exactDelta,journalHash:current,journal,db:physicalVaultName(target),priorJournal:current,phase:'prepared',step:'stage',domain};
    previous=h;continue;
   }
   if(!same(stageAttempts.get(attempt),e.slice(7,11)))fail();
  }else if(e[11]==='promote'){
   if(!groupStage||!groupStageAck||!groupPromote||typeof attempt!=='string'||attempt.length!==36||!uuid.test(attempt)||a)fail();
   if(kind==='prepare'){
    if(active||stageAttempts.has(attempt)||promoteStarted.has(domainKey(e[9],payload[0])))fail();
    const [domain,journalHash,current,before,physical,baselines,candidates,marker,source,preview,anchors,index,next,delta,refs,after,epoch,admissionAttempt]=array(payload,18);
    const original=admitted.get(e[9]);
    if(!original||original.attempt!==admissionAttempt||!same(e.slice(7,11),original.binding)||epoch!==original.epoch||!Number.isInteger(domain)||domain<0||domain>=e[10].length||(!groupComplete&&domain!==0)||
     journalHash!==original.journalHash||current!==original.currentJournalHash||next!==current||before!==registryHash||
     !same(baselines,original.baselines)||!same(candidates,original.candidates)||!same(refs,original.refs)||
     marker!==null||source!==null||preview!==null||!same(anchors,original.anchors)||!same(index,original.index)||
     !same(physical,e[10].map(v=>[v,originalPhysical.get(v)])))fail();
    const journal=read(current),reg=read(before),j=parse(journal),d=j[10][domain];
    if(j[9]!=='committing'||j[10].some((d,i)=>d[13] !== (i<domain?3:1))||!same(reg.journal.find(r=>r[0]===e[9]),[e[9],journal])||
     index.some(row=>!same(reg['unresolved-index'].find(r=>r[0]===row[0]),row)))fail();
    const target=e[10][domain],inv=read(physical[domain][1]),old=inv['vault-record'][0][1],candidate=read(candidates[domain][1]);
    const stage={version:1,intentId:e[9],domainRef:d[0],operationId:d[1],stageRevision:d[6],expectedRevision:d[4],plannedCommitRevision:d[7],migrationId:d[5],snapshotDigest:d[11],snapshot:candidate};
    if(!stageObserved.has(domainKey(e[9],domain))||!same(inv['staged-candidate'],[[d[1],stage]])||inv.receipt.length||old.revision!==d[4]||old.migrationId!==d[5]||!same(old.snapshot,read(baselines[domain][1]))||await snapshotDigest(candidate)!==d[11])fail();
    const promoted={...old,revision:d[7],snapshot:candidate},receipt=raw(['pwa-core','h1-receipt',1,e[9],d[0],d[1],'group-write',d[4],d[6],d[5],d[7],null,d[11]]);
    const exactDelta=[['vault-record','current',old,promoted],['receipt',d[1],null,receipt]],successor={...inv,'vault-record':[['current',promoted]],receipt:[[d[1],receipt]]};
    array(after,physical.length);
    if(!same(delta,exactDelta)||after.some((row,i)=>i!==domain&&!same(row,physical[i]))||!Array.isArray(after[domain])||after[domain].length!==2||after[domain][0]!==target||after[domain][1]===physical[domain][1]||!same(read(after[domain][1]),successor))fail();
    stageAttempts.set(attempt,e.slice(7,11));promoteStarted.add(domainKey(e[9],domain));
    active={attempt,prepare:h,epoch,before,after:before,physical,afterPhysical:after,delta:exactDelta,journalHash:current,journal,db:physicalVaultName(target),priorJournal:current,phase:'prepared',step:'promote',domain};
    previous=h;continue;
   }
   if(!same(stageAttempts.get(attempt),e.slice(7,11)))fail();
  }else if(['stage-ack','enter-committing','commit-ack','domain-ack','complete'].includes(e[11])){
   if(!groupStage||!groupStageAck||(e[11]!=='stage-ack'&&!groupPromote)||!a||a[11]!=='plan'||!same(e.slice(7,11),a.slice(7,11)))fail();
   if(kind==='prepare'){
    if(active)fail();
    const [domain,journalHash,current,before,physical,baselines,candidates,marker,source,preview,anchors,index,next,delta,refs,after,epoch,admissionAttempt]=array(payload,18);
    const original=admitted.get(e[9]),key=domainKey(e[9],domain),step=e[11];
    const recovered=original?.recoveredDomain!==undefined;
    if(!original||original.attempt!==admissionAttempt||
     (recovered?(step!==recovery.ack||domain!==original.recoveredDomain||e[8]===original.binding[1]||
      epoch===original.epoch||!same(e.slice(7,11),[original.binding[0],e[8],...original.binding.slice(2)])):
      (!same(e.slice(7,11),original.binding)||epoch!==original.epoch))||
     (step==='stage-ack'?(!Number.isInteger(domain)||domain<0||domain>=e[10].length||!stageObserved.has(key)||ackStarted.has(key)):
      step==='enter-committing'?(domain!==null||commitStarted.has(e[9])||!e[10].every((_,i)=>stageObserved.has(domainKey(e[9],i)))):
      step==='complete'?(!groupComplete||domain!==null||ackStarted.has(step+key)):
      (!Number.isInteger(domain)||!promoteObserved.has(key)||(!groupComplete&&(domain!==0||step==='domain-ack'))||ackStarted.has(step+key)))||
     journalHash!==original.journalHash||current!==original.currentJournalHash||before!==registryHash||
     !same(baselines,original.baselines)||!same(candidates,original.candidates)||marker!==null||source!==null||preview!==null||
     !same(anchors,original.anchors)||!same(index,original.index)||!same(physical,e[10].map(v=>[v,originalPhysical.get(v)])))fail();
    const journal=read(current),reg=read(before),j=parse(journal),successor=read(next),nextTuple=parse(successor);
    const nDomains=e[10].length;
    const prepared=step==='stage-ack'||step==='enter-committing';
    const expectedK=i=>{
     if(prepared)return step==='enter-committing'||i<domain?1:0;
     if(step==='complete'||i<domain)return 3;
     return i===domain&&step==='domain-ack'?2:1;
    };
    if(j[9] !== (prepared?'prepared':'committing')||j[10].some((d,i)=>d[13]!==expectedK(i))||
     !same(reg.journal.find(r=>r[0]===e[9]),[e[9],journal])||index.some(row=>!same(reg['unresolved-index'].find(r=>r[0]===row[0]),row)))fail();
    const revision=nextTuple[4],ordinal=step==='stage-ack'?domain+1:step==='enter-committing'?nDomains+1:
     step==='complete'?3*nDomains+2:nDomains+2+2*domain+(step==='domain-ack'?1:0);
    if(!same(a[13][0],[[revision,'journal-revision',[null,ordinal]]])||!same(allocated.get(revision),[e[9],attempt,'journal-revision',[null,ordinal]])||
     !same(refs,[...original.refs,revision]))fail();
    j[4]=revision;
    if(step==='enter-committing')j[9]='committing';else if(step==='complete')j[9]='complete';
    else {
     const d=j[10][domain];d[13]++;
     if(step==='domain-ack')d[14]=d[7];
    }
    if(raw(j)!==successor)fail();
    const exactDelta=[['journal',e[9],journal,successor]];
    const nextRegistry={...reg,journal:reg.journal.map(([k,x])=>[k,k===e[9]?successor:x])};
    if(!same(delta,exactDelta)||after===before||!same(read(after),nextRegistry))fail();
    if(step==='enter-committing')commitStarted.add(e[9]);else ackStarted.add(step==='stage-ack'?key:step+key);
    active={attempt,prepare:h,epoch,before,after,physical,afterPhysical:physical,delta:exactDelta,journalHash:next,journal:successor,db:'registry',priorJournal:current,phase:'prepared',step,domain};
    previous=h;continue;
   }
  }else if(!a||a[11]!=='plan'||e[11]!=='admission'||!same(e.slice(7,11),a.slice(7,11)))fail();
  if(kind==='prepare'){
   if(active)fail();
   // Legacy admission stays restricted to genesis plus disjoint prepared plans.
   const p=profiles.find(p=>same(scope(p),e[7]));if(!p)fail();
   const [domain,journalHash,current,before,physical,baselines,candidates,marker,source,preview,anchors,index,next,delta,refs,after,epoch]=array(payload,17);
   if(domain!==null||current!==null||before!==registryHash||marker!==null||source!==null||preview!==null||
    !same(anchors,mixedHistory?anchorsFor(read(before),e[7],e[10]):[null,e[10].map(v=>[v,null])])||next!==journalHash||!epochValid(epoch))fail();
   const journal=read(journalHash),j=array(parse(journal),11);
   const reg=read(before),plan=mixedHistory?admitPlan(admission,reg,admitted,read,'journal',journal,p):admission.check(reg,'journal',journal,p);
   if(plan.intentId!==e[9]||j[3]!==e[9]||!same(index,plan.rows)||
    !mixedHistory&&Object.keys(reg).some(k=>!['journal','unresolved-index'].includes(k)&&reg[k].length))fail();
   const expectedPhysical=e[10].map(v=>[v,originalPhysical.get(v)]);
   if(!same(physical,expectedPhysical))fail();
   array(baselines,e[10].length);array(candidates,e[10].length);
   const requiredRefs=[j[3],j[4]];
   function allocation(id,cls,slot){
    if(!same(allocated.get(id),[e[9],attempt,cls,slot]))fail();
   }
   allocation(j[3],'intent',[null,0]);allocation(j[4],'prepared-revision',[null,0]);
   for(let i=0;i<e[10].length;i++){
    const v=e[10][i],d=j[10][i],inv=read(expectedPhysical[i][1]),record=inv['vault-record'][0][1];
    const [bv,bh]=array(baselines[i],2),[cv,ch]=array(candidates[i],2);
    if(bv!==v||cv!==v||!same(read(bh),record.snapshot)||d[4]!==record.revision||d[5]!==record.migrationId||
     await snapshotDigest(read(ch))!==d[11])fail();
    allocation(d[1],'operation',[i,0]);allocation(d[6],'stage-revision',[i,0]);allocation(d[7],'commit-revision',[i,0]);
    requiredRefs.push(d[1],d[6],d[7]);
   }
   if(!same(refs,requiredRefs))fail();
   const exactDelta=[['journal',j[3],null,journal],...plan.rows.map(([k,v])=>['unresolved-index',k,null,v])];
   if(!same(delta,exactDelta))fail();
   const successor=JSON.parse(raw(reg));
   for(const [store,key,old,value] of exactDelta){
    if(old!==null||successor[store].some(r=>r[0]===key))fail();
    successor[store].push([key,value]);successor[store].sort((a,b)=>order(a[0],b[0]));
   }
   if(!same(read(after),successor)||before===after)fail();
   active={attempt,prepare:h,epoch,before,after,physical,afterPhysical:physical,delta:exactDelta,journalHash,journal,priorJournal:null,db:'registry',phase:'prepared',step:'admission',binding:e.slice(7,11),baselines,candidates,refs,index,anchors};
  }else{
   if(!active||active.attempt!==attempt||active.step!==e[11])fail();
   if(kind==='approve'){
    const [prep,epoch,decision]=array(payload,3);
    if(active.phase!=='prepared'||prep!==active.prepare||epoch!==active.epoch||!['allow','deny'].includes(decision))fail();
    active.approve=h;active.phase=decision==='allow'?'approved':'denied';
   }else if(kind==='dispatch'){
    const [approval,db,delta,consumed]=array(payload,4);
    if(active.phase!=='approved'||approval!==active.approve||db!==active.db||!same(delta,active.delta)||consumed!==true)fail();
    // Classify only after exact approval, database and delta verification.
    // Once dispatched, even an observed abort cannot erase a source commit.
    if(active.source&&active.db!=='registry'&&active.delta.some(([store])=>
     ['vault-record','source-receipt','source-cursor'].includes(store)))admitted.get(e[9]).commitDispatched=true;
    active.dispatch=h;active.phase='dispatched';
   }else if(kind==='observe'){
    const [link,outcome,actual,physical,journal]=array(payload,5);
    if(active.phase==='denied'){
     if(link!==active.prepare||outcome!=='not-dispatched'||actual!==active.before||!same(physical,active.physical)||journal!==active.priorJournal)fail();
    }else if(active.phase==='dispatched'){
     if(link!==active.dispatch)fail();
     if(outcome==='unknown'){
      if(actual!==null||physical!==null||journal!==null)fail();
      outstanding=attempt;
     }else if(outcome==='abort'||outcome==='complete'){
      const committed=outcome==='complete';
      if(actual!==(committed?active.after:active.before)||!same(physical,committed?active.afterPhysical:active.physical)||
       journal!==(committed?active.journalHash:active.priorJournal))fail();
      if(committed){
       fold(e[9],physical);
      }
     }else fail();
    }else fail();
    if(outcome!=='unknown'){
     read(actual);for(const [,digest] of physical)read(digest);
     if(journal!==null)read(journal);
     completed.add(attempt);
    }
    results.push(Object.freeze([attempt,outcome]));active=null;
   }else fail();
  }
  previous=h;
 }
 const proof=tracker.proof();
 if(mixedHistory&&(checkIndex!==full.checks.length||proof.excludedIds.some(id=>hostIds.has(id))))fail();
 const history=mixedHistory?await audit():null;
 if(full.frontier[2]!==previous||used.size!==objects.size)fail();
 // A dispatched attempt without any observation is also unresolved.
 if(active?.phase==='dispatched')outstanding=active.attempt;
 return Object.freeze({status:outstanding?'mix-transition-outstanding':active||suspended?'mix-transition-incomplete':'mix-transition-evidence-verified',
  eventCount:full.events.length,registryDigest:registryHash,outstanding,results:Object.freeze(results),
  ...(interleaved?{allocationProof:proof}:{}),
  ...(mixedHistory?{history}:{}),
  ...(groupStage||mixedHistory?{physicalDigests:Object.freeze([...originalPhysical].map(r=>Object.freeze([...r])))}:{})});
}
