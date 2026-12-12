// MIX-1.2a: isolated original group-admission transition evidence.
// A read-only verifier of synthetic host captures, NOT a mutator, authority,
// native settlement proof, general history verifier or recovery resolver.
import {mixHash,verifyMixAllocationPrefix,createMixAllocationReplay,MIX_PREFIX_BOUNDS} from './mix-evidence-prefix.js';
import {createProfileCatalog,physicalVaultName} from './profile.js';
import {createAdmissionValidator} from './admission-index.js';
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
function shape(a){
 if(!a||!same(Object.keys(a),['frontier','events','objects']))fail();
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
export async function verifyMixTransitionEvidence(candidate,trusted,prefix,{interleaved=false,groupStage=false}={}){
 if(candidate!==trusted)fail();
 const full=shape(parse(candidate)),initial=shape(parse(prefix));
 const allocationProof=await verifyMixAllocationPrefix(initial,initial);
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
 const completed=new Set(),results=[],admitted=new Map(),stageAttempts=new Map(),stageStarted=new Set();
 let previous=initial.frontier[2],registryHash=genesis[2],active=null,outstanding=null;
 for(let seq=n;seq<full.events.length;seq++){
  const s=full.events[seq],e=array(parse(s),14),kind=e[6],attempt=e[12],payload=e[13],a=attempts.get(attempt);
  if(!same(e.slice(0,6),['pwa-core','h1-mix-fixture-event',1,full.frontier[0],seq,previous])||outstanding)fail();
  const h=await mixHash(s);
  if(kind==='allocate'){
   if(!interleaved||active||attempts.has(attempt))fail();
   if(stageAttempts.has(attempt))fail();
   tracker.accept(e,[full.frontier[0],seq-1,previous,seq]);
   attempts.set(attempt,e);
   for(const [v,cls,slot] of e[13][0])allocated.set(v,[e[9],attempt,cls,slot]);
   previous=h;continue;
  }
  if(completed.has(attempt))fail();
  if(e[11]==='stage'){
   if(!groupStage||typeof attempt!=='string'||attempt.length!==36||!uuid.test(attempt)||a)fail();
   if(kind==='prepare'){
    if(active||stageAttempts.has(attempt)||stageStarted.has(e[9]))fail();
    const [domain,journalHash,current,before,physical,baselines,candidates,marker,source,preview,anchors,index,next,delta,refs,after,epoch,admissionAttempt]=array(payload,18);
    const original=admitted.get(e[9]);
    if(!original||original.attempt!==admissionAttempt||!same(e.slice(7,11),original.binding)||epoch!==original.epoch||domain!==0||
     journalHash!==original.journalHash||current!==journalHash||next!==journalHash||before!==registryHash||
     !same(baselines,original.baselines)||!same(candidates,original.candidates)||!same(refs,original.refs)||
     marker!==null||source!==null||preview!==null||!same(anchors,original.anchors)||!same(index,original.index))fail();
    const journal=read(journalHash),reg=read(before),j=parse(journal),d=j[10][0];
    if(!same(reg.journal.find(r=>r[0]===e[9]),[e[9],journal])||index.some(row=>!same(reg['unresolved-index'].find(r=>r[0]===row[0]),row)))fail();
    const expectedPhysical=e[10].map(v=>[v,originalPhysical.get(v)]);
    if(!same(physical,expectedPhysical))fail();
    const target=e[10][0],inv=read(expectedPhysical[0][1]),record=inv['vault-record'][0][1],candidate=read(candidates[0][1]);
    if(inv['staged-candidate'].length||inv.receipt.length||record.revision!==d[4]||record.migrationId!==d[5]||
     !same(record.snapshot,read(baselines[0][1]))||await snapshotDigest(candidate)!==d[11])fail();
    const stage={version:1,intentId:e[9],domainRef:d[0],operationId:d[1],stageRevision:d[6],expectedRevision:d[4],plannedCommitRevision:d[7],migrationId:d[5],snapshotDigest:d[11],snapshot:candidate};
    const exactDelta=[['staged-candidate',d[1],null,stage]],successor={...inv,'staged-candidate':[[d[1],stage]]};
    array(after,physical.length);
    if(!same(delta,exactDelta)||!same(after.slice(1),physical.slice(1))||!Array.isArray(after[0])||after[0].length!==2||after[0][0]!==target||
     after[0][1]===physical[0][1]||!same(read(after[0][1]),successor))fail();
    stageAttempts.set(attempt,e.slice(7,11));stageStarted.add(e[9]);
    active={attempt,prepare:h,epoch,before,after:before,physical,afterPhysical:after,delta:exactDelta,journalHash,journal,db:physicalVaultName(target),priorJournal:journalHash,phase:'prepared',step:'stage'};
    previous=h;continue;
   }
   if(!same(stageAttempts.get(attempt),e.slice(7,11)))fail();
  }else if(!a||a[11]!=='plan'||e[11]!=='admission'||!same(e.slice(7,11),a.slice(7,11)))fail();
  if(kind==='prepare'){
   if(active)fail();
   // Only original group admission from the verified genesis physical
   // baseline, with zero completed/abandoned history. Multiple disjoint
   // prepared intents are allowed; no projection hides registry rows.
   const p=profiles.find(p=>same(scope(p),e[7]));if(!p)fail();
   const [domain,journalHash,current,before,physical,baselines,candidates,marker,source,preview,anchors,index,next,delta,refs,after,epoch]=array(payload,17);
   if(domain!==null||current!==null||before!==registryHash||marker!==null||source!==null||preview!==null||
    !same(anchors,[null,e[10].map(v=>[v,null])])||next!==journalHash||!epochValid(epoch))fail();
   const journal=read(journalHash),j=array(parse(journal),11);
   const reg=read(before),plan=admission.check(reg,'journal',journal,p);
   if(plan.intentId!==e[9]||j[3]!==e[9]||!same(index,plan.rows)||
    Object.keys(reg).some(k=>!['journal','unresolved-index'].includes(k)&&reg[k].length))fail();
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
       registryHash=active.after;
       if(active.step==='admission')admitted.set(e[9],active);
       else for(const [vault,digest] of physical)originalPhysical.set(vault,digest);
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
 if(full.frontier[2]!==previous||used.size!==objects.size)fail();
 // A dispatched attempt without any observation is also unresolved.
 if(active?.phase==='dispatched')outstanding=active.attempt;
 return Object.freeze({status:outstanding?'mix-transition-outstanding':active?'mix-transition-incomplete':'mix-transition-evidence-verified',
  eventCount:full.events.length,registryDigest:registryHash,outstanding,results:Object.freeze(results),
  ...(interleaved?{allocationProof:tracker.proof()}:{}),
  ...(groupStage?{physicalDigests:Object.freeze([...originalPhysical].map(r=>Object.freeze([...r])))}:{})});
}
