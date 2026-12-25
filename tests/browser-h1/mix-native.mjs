import {diagnosisOracle,measureEvidence,investigationBook,requireCapacity,capacityLimits} from '../h1/mix-r3.mjs';
import {probeBlockedHistory,continuation,replayContinuation,auditSettlement} from './mix-read.mjs';
import {groupPath,routes,positions} from '../h1/mix-r2.mjs';
import {verifyRetiredInventory} from '../../js/core/h1/retired-history.js';
import {createProfileCatalog,sessionLockNames} from '../../js/core/h1/profile.js';
import {verifyMixTransitionEvidence} from '../../js/core/h1/mix-transition-evidence.js';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {fixture,options} from '../h1/mix-source-fixture.js';
import {bindReader,readIds,readAuthority,verifyRead} from './mix-read.mjs';
import {realm} from './mix-realm.mjs';
import {MIX_PREFIX_BOUNDS as limits} from '../../js/core/h1/mix-evidence-prefix.js';
import {scanRows,scanGrowth,longestSetup} from '../h1/mix-transition-host.js';
const raw=JSON.stringify,hash=x=>createHash('sha256').update(raw(x)).digest('hex');
const physical=v=>'pwa-core-h1-v1-vault:'+v;
const invoke=(handle,key,arg)=>Promise.resolve(handle.evaluate((api,[k,x])=>api[k](x),[key,arg]));
const digestSet=(state,vs)=>vs.map(v=>[v,hash(state[physical(v)])]);

const auditRecords=new WeakMap(),externalCosts=new WeakMap();
// Keep only what a later audit reads, not the scope of the whole read.
function auditor({authority,ticket,subject,original,scan,snapshot}){
 return candidate=>{
  authority.verify(ticket,subject);
  assert.deepEqual(snapshot().events.slice(0,subject.frontier[3]),JSON.parse(original).events);
  return verifyRead(candidate,subject,scan);
 };
}
export async function controller(ctx,origin,recovery,overlap=false,trace=console.log,sample=null,accounting=null,pressure=null,witness=null){
 const sessions=new Map(),used=new Set(),log=[],checks=[];
 let controllerScans=0,consumedRead=null;
 // Scans and write answers in hand. A value is listed from the moment it
 // arrives until its reader has adopted, compared or refused it. A second
 // reading keeps its own scans, each as a priced record of its own book.
 const flight=[],seats=new WeakMap();
 let holding=!!accounting;
 const release=value=>{
  if(!holding)return;
  const at=flight.indexOf(value);
  assert(at>=0,'released twice');
  flight.splice(at,1);
 };
 const call=(handle,key,arg,label)=>{
  if(key==='scan')controllerScans++;
  if(!sample)return invoke(handle,key,arg).then(value=>{
   if(key==='scan')pressure?.arrived?.(value);
   // A frozen book measures nothing more, also when a step still unlocks.
   if(accounting&&!(key==='leave'&&h.frozen())){
    witness?.push({answer:[label??key,seats.get(handle)]});
    if(holding&&['scan','write'].includes(key))flight.push(value);
    // Synthetic evidence that exists only during this one check.
    const extra=key==='leave'?null:pressure?.transient?.(key);
    if(extra)checks.push(extra);
    try{h.validate();}finally{if(extra)assert.equal(checks.pop(),extra);}
   }
   return value;
  });
  observe('before '+key);
  return invoke(handle,key,arg).then(value=>{
   observe('after '+key,h.snapshot(),value);
   return value;
  });
 };
 let interleave=null,donor,retiredGate;
 let busy=false,pending,active,fault,halted=false,groupGenesis;
 let inspectedSource=null;
 // Test-only accounting. Keep evidence of failed transitions as well as
 // successful ones. Never serialize handles or give the meter an authority.
 const tickets=[],inFlight=[];let temporary=null,draft=null;
 const ticketState=sample||accounting?(state,frozen,ticket)=>{
  // A recheck owns a separate fixed-width book (ticket plus receipt).
  // Do not duplicate its lifecycle in the first reader's ledger.
  if(accounting&&spent)return;
  witness?.push({ticket:[state,frozen,ticket??null]});
  tickets.push(raw([state,frozen,ticket]));
  if(accounting&&!spent)h.intermediate('ticket '+state,null);
  observe('ticket '+state);
 }:undefined;
 const transient=sample?(kind,next,locals)=>observe('host '+kind,next,locals):undefined;
 const f=await fixture(undefined,{step,commit,recovery,overlap,environment:{acquire,foreign,flight,gateId:async()=>{
  const {s}=active,value=await call(s.handle,'gateId');
  witness?.push({gate:value});
  // Only a proof takes the lease away, right after a chosen answer.
  if(pressure?.lose&&--pressure.lose===0){await invoke(s.handle,'leave');await invoke(s.handle,'enter');}
  return value;
 },route:accounting?'proof':'regression',accounting,inventory,pressure,witness,get signal(){return pressure?.signal;},nativeTerminal:first=>log.at(first?-1:-4),transient,ticketState,beforeReserve,diagnosticHistory,diagnosticInventory:id=>inspectedSource===id}}),h=f.h;
 const snapshot=()=>JSON.parse(h.snapshot());
 const frontier=()=>snapshot().frontier;
 const verify=()=>h.verify(h.snapshot());
 const vaults=i=>f.profiles[i].domains.map(d=>d.vaultId);
 // Candidate already contains the allocation. Include prepare, approval,
 // dispatch and a complete four-event read. Never prune to make it fit.
 function budget(bytes,events,extra,count){
  assert([bytes,events,extra,count].every(x=>Number.isSafeInteger(x)&&x>=0));
  assert(bytes+extra<=limits.bytes&&events+count<=limits.events,'MIX capacity');
 }
 const size=value=>Buffer.byteLength(raw(value));
 const samples=[];
 // Optional external recorder. Never feed sampled maxima back into
 // admission. Host hooks supply selected locals at candidate construction.
 function observe(point,capture=h.snapshot(),value){
  if(!sample)return;
  const slots={prefix:h.prefix(),checks:raw(checks),samples:raw(samples),model:raw([f.reg(),...f.db])};
  slots.source=f.retainedSource();
  slots.tickets=raw(tickets);
  slots.inFlight=raw(inFlight);
  if(value!==undefined)slots.value=raw(value);
  if(active)slots.before=raw(active.before);
  if(pending){
   for(const k of ['original','prior','successor','read','unproved'])
    if(pending[k]!==undefined)slots[k]=pending[k];
  }
  if(consumedRead)slots.receipt=consumedRead;
  const records=Object.values(slots);
  const used=measureEvidence({capture,log:raw(log),privateRecords:records});
  requireCapacity(used);
  const lengths=Object.fromEntries(Object.entries(slots).map(([k,v])=>[k,size(v)]));
  const parts={capture:Buffer.byteLength(capture),log:size(log),array:1+records.length,...lengths};
  assert.equal(Object.values(parts).reduce((a,b)=>a+b),used[3]);
  sample({point,used,parts});
 }
 // Fixture margin, not a general upper bound.
 function account(point,capture,events,images,count){
  if(sample)observe(point,capture,images);
  // Legacy runs still retain their independent regression guard. R5
  // checks the concrete plan inside the host, including no-allocation steps.
  if(accounting)return;
  const bytes=Buffer.byteLength(capture)+size(log),extra=65536+32*size(images);
  budget(bytes,events,extra,count);
  samples.push([point,bytes,events,extra,count]);
 }
 function beforeReserve(candidate,count){
  account('reserve',candidate,count,[f.reg(),...f.db],7);
 }
 let debt;
 function inventory(){
  const {s,before:prior}=active??{};
  return {prior,tickets:raw(tickets),temporary:raw(temporary),profile:s&&createProfileCatalog(f.profiles).resolve(f.profiles[s.i]),
   foreign:s&&[...f.db].filter(([v])=>!vaults(s.i).includes(v)),log,debt,
   source:f.retainedSource(),model:raw([f.reg(),...f.db]),checks:raw(checks),samples:raw(samples),
   // The first scan, the second scan before dispatch and the readback
   // stay retained until the step ends. Each is its own observation.
   before:active?raw(active.before):'null',
   // The computed target is a candidate until its bytes are pending or it
   // is dropped. A suspended owner shares it with its open debt.
   target:raw(active&&active.after!==debt?.after?active.after??null:null),flight:raw(flight),proposal:f.retainedProposals(),
   current:raw(active?.current??null),readback:raw(active?.readback??null),
   // The unpublished part of a read: its subject, events and objects.
   draft:draft?raw(draft()):'null',
   pending:retainedPending()};
 }
 function retainedPending(){
  return pending?raw([pending.original,pending.event,pending.prior,pending.successor,pending.link,pending.terminal??null,
   pending.classification??null,pending.unproved??null,pending.subject??null]):'null';
 }
 function expected(i){
  return {registry:f.reg(),...Object.fromEntries(vaults(i).map(v=>[physical(v),f.db.get(v)]))};
 }
 async function acquire(i,seed=null,reader=false,identity,browserContext=ctx){
  const page=await browserContext.newPage();
  await page.goto(origin);
  const handle=await page.evaluateHandle(realm,{profiles:f.profiles,index:i,seed,reader,identity});
  seats.set(handle,i);
  if(identity)witness?.push({reader:{index:i,reader,identity}});
  return {page,handle,i};
 }
 async function lock(s){
  // Only a proof keeps the gate busy, once, so that this owner is refused.
  const busy=pressure?.busy;
  if(busy){pressure.busy=false;await invoke(s.handle,'enter');}
  try{await call(s.handle,'enter');s.locked=true;}
  finally{if(busy)await invoke(s.handle,'leave');}
 }
 // The last answer of a step is reported as its end.
 async function unlock(s,last=false){
  if(s.locked&&!s.page.isClosed())await call(s.handle,'leave',undefined,last?'end':'leave');
  s.locked=false;
 }
 async function bind(i,seed,session=i){
  assert(!used.has(session)&&!sessions.has(i)&&!pending&&!busy);
  const s=await acquire(i,seed);
  await lock(s);
  try{
   await call(s.handle,'open');
   const initial=await call(s.handle,'scan');
   assert.deepEqual(initial,expected(i));
   if(session===1){groupGenesis=raw(initial);log.push(groupGenesis);}
   release(initial);
   [s.session,,s.epoch]=snapshot().sessions[session];
   sessions.set(i,s);used.add(session);
  }finally{await unlock(s,true);}
 }
 async function drop(i){
  const s=sessions.get(i);
  await call(s.handle,'close');await s.page.close();sessions.delete(i);
 }
 // Initial full catalog under disjoint owners, once in a fresh context.
 if(accounting)h.genesis(raw(expected(1)));
 await bind(1,expected(1));await bind(2,{[physical(vaults(2)[0])]:f.db.get(vaults(2)[0])});
 if(accounting)h.meter('binding');
 async function foreign(i,settling=false,owners=sessions){
  const evidence=[];
  for(const [j,s] of owners)if(j!==i){
   const image=await call(s.handle,'scan');
   try{
    for(const v of vaults(j)){
     if(!settling)assert.deepEqual(image[physical(v)],f.db.get(v));
     evidence.push([v,image[physical(v)]]);
    }
   }finally{release(image);}
  }
  return evidence;
 }
 // Both owners again, as one text for a single comparison.
 async function rescan(handle,i){
  const image=await call(handle,'scan');
  try{return raw([image,await foreign(i,true)]);}finally{release(image);}
 }
 function matchInventory(state,i){
  assert.deepEqual(state,expected(i));
 }
 async function preflight(s,owners=sessions){
  const state=await call(s.handle,'scan');
  try{
   matchInventory(state,s.i);
   await foreign(s.i,false,owners);
   await verify();
   await call(s.handle,'check');
   return state;
  }finally{release(state);}
 }
 async function step(i,prepare){
  assert(!halted&&!pending&&!busy&&sessions.has(i),'blocked');
  busy=true;
  const s=sessions.get(i);
  let begun=false;
  try{
   await lock(s);begun=true;
   active={s,before:await preflight(s)};
   return await prepare();
  }catch(error){halted=true;throw error;}finally{
   active=null;f.release(i);
   // Without the gate there is no last answer: the page is gone, or the
   // gate was refused to an owner that wanted to resume.
   if(begun&&!s.locked||s.page.isClosed())witness?.push({over:i});
   await unlock(s,true);busy=false;
  }
 }
 async function commit({which,step,epoch,append,delta,local,target,image,registry,id,source}){
  if(sample){
   const record=append;
   append=async(kind,payload)=>{
    observe('before '+kind,h.snapshot(),payload);
    const result=await record(kind,payload);
    observe('after '+kind,h.snapshot(),payload);
    return result;
   };
  }
  const {s,before}=active;
  assert.equal(s.i,which);
  const name=local?physical(target):'registry',owner=active,after=()=>owner.after;
  owner.after={...before,[name]:image};
  if(!recovery&&donor){
   const probes=[];
   variations(before,[],donor,(label,copy)=>{
    assert.throws(()=>matchInventory(copy,which),assert.AssertionError);
    probes.push(label);
   });
   matchInventory(before,which);
   checks.push(['M12 preflight copies',which,step,probes]);
  }
  assert.deepEqual(after().registry,registry);
  assert.notDeepEqual(before,after());
  // The prepare and the approval stay in the published original. They are
  // read there again whenever they are needed, never kept as a second copy.
  const at=frontier()[1],event=()=>pending?.event??JSON.parse(snapshot().events[at]);
  const digestAt=n=>hash(JSON.parse(snapshot().events[n])),prep=()=>digestAt(at),approval=()=>digestAt(at+1);
  assert.equal(event()[6],'prepare');
  assert.equal(event()[9],id);
  assert.deepEqual(event()[10],vaults(which));
  assert.equal(event()[8],s.session);
  assert.equal(epoch,s.epoch);
  assert.equal(event()[11],step);
  assert.equal(frontier()[2],prep());
  if(retiredGate)await retiredGate('admission',s,before);
  assert.equal(event()[13][3],hash(before.registry));
  assert.deepEqual(event()[13][4],digestSet(before,event()[10]));
  assert.deepEqual(event()[13][event()[13].length===12?9:15],local?digestSet(after(),event()[10]):hash(registry));
  if(fault==='deny-plan'){
   owner.after=null;
   // The regression route only refuses an admission. A booked route may
   // refuse every step before its dispatch, with the unchanged journal.
   if(!accounting)assert.equal(step,'admission');
   const row=before.registry[source?'source-intent':'journal'].find(([k])=>k===id);
   assert.equal(!row,step==='admission');
   await append('approve',[prep(),epoch,'deny']);
   await pressure?.late?.('observe');
   await append('observe',[prep(),'not-dispatched',hash(before.registry),digestSet(before,event()[10]),row?hash(row[1]):null]);
   assert.deepEqual(await preflight(s),before);
   fault=null;
   return {committed:false,denied:true};
  }
  if(pressure?.interrupt){
   const prefix=h.snapshot(),ledger=h.ledger(),db=await fullImage(),count=measure();
   const signal=pressure.interrupt();
   if(!signal.aborted)await new Promise(resolve=>signal.addEventListener('abort',resolve,{once:true}));
   assert.throws(h.validate,/interrupted booking/);
   assert.equal(h.ledger(),ledger);assert.equal(h.snapshot(),prefix);
   assert.deepEqual(await fullImage(),db);assert.equal(measure(),count);
   pressure.result={prefix:hash(prefix),ledger:hash(ledger),db:hash(db),dispatches:count};
   throw Error('interrupted booking');
  }
  await unlock(s);
  await append('approve',[prep(),epoch,'allow']);
  if(interleave){
   const advance=interleave,outer=active;
   interleave=null;busy=false;
   if(accounting)debt={event:event(),prep:prep(),before,after:after(),approval:approval(),delta};
   if(sample)inFlight.push([before,after(),event(),approval(),delta]);
   try{await advance();}finally{
    if(sample)inFlight.pop();
    busy=true;active=outer;
   }
  }
  await lock(s);
  const current=await preflight(s);
  if(accounting)active.current=current;
  if(frontier()[2]!==approval()||raw(current)!==raw(before)){
   assert.notDeepEqual(current.registry,before.registry);
   assert.notEqual(frontier()[2],approval());
   const journal=current.registry.journal.find(([k])=>k===id)[1];
   await append('observe',[prep(),'not-dispatched',hash(current.registry),digestSet(current,event()[10]),hash(journal)]);
   assert.deepEqual(await preflight(s),current);
   assert(!snapshot().events.map(JSON.parse).some(e=>e[12]===event()[12]&&e[6]==='dispatch'));
   debt=null;
   checks.push(['stale approval burned',event()[12],approval(),hash(current.registry)]);
   return {committed:false,stale:true,proof:await verify()};
  }
  assert.deepEqual(current,before);
  assert.equal(frontier()[2],approval());
  // Reserve for both hypotheses, native observation and resolver before dispatch.
  account('dispatch',h.snapshot(),frontier()[3],[before,after(),...f.db],6);
  await append('dispatch',[approval(),name,delta,true]);
  const link=frontier()[2];
  pending={s,original:h.snapshot(),event:event(),link,prior:raw(before),successor:raw(after())};
  owner.after=null;
  if(fault==='contend')await assert.rejects(call(sessions.get(2).handle,'enter'),/busy/);
  const channel=fault==='live'?link:null;
  if(channel)await call(sessions.get(2).handle,'listen',channel);
  const tx=await write({name,delta,before:before[name],fault:fault==='unknown'?'abort':fault==='withhold-abort'?'revoke':fault,channel});
  // The answer itself, with its image, ends as one line of the log. Only
  // the outcome is used after that.
  async function write(command){
   const tx=await call(s.handle,'write',command);
   try{
    if(channel){
     assert.equal(tx.reply,'busy');
     checks.push(['live transaction contention',link,tx.reply]);
    }
    assert.deepEqual(tx.image,before[name]);
    assert.equal(tx.revoked,fault==='revoke'||fault==='withhold-abort');
    assert.equal(tx.requests,delta.length);
    log.push(raw([link,name,tx]));
    return {outcome:tx.outcome,revoked:tx.revoked};
   }finally{release(tx);}
  }
  if(fault==='loss'||fault==='withhold'||fault==='reader-revoke'||tx.revoked){
   pending.terminal=tx.outcome;
   assert.equal(tx.outcome,tx.revoked?'abort':'complete');
   await s.page.close();sessions.delete(which);
   throw Error('owner lost');
  }
  if(step==='admission'&&tx.outcome==='complete')s.admitted=id;
  const committed=tx.outcome==='complete';
  const actual=await call(s.handle,'scan');
  if(accounting)active.readback=actual;
  release(actual);
  assert.equal(raw(actual),committed?pending.successor:pending.prior);
  await foreign(which);
  const journal=actual.registry[source?'source-intent':'journal'].find(([k])=>k===id)?.[1];
  await call(s.handle,'check');
  if(fault==='unknown-complete'){
   assert(committed&&accounting);
   await append('observe',[link,'unknown',null,null,null]);
   halted=true;pending=null;
   return {committed:false};
  }
  if(fault==='unknown'){
   // Harness-only rollback check above. The evidence gets no terminal or bytes.
   assert(!committed);
   if(!accounting)assert(source&&step==='promote');
   await append('observe',[link,'unknown',null,null,null]);
   halted=true;pending=null;
   return {committed:false};
  }
  await append('observe',[link,tx.outcome,hash(actual.registry),digestSet(actual,event()[10]),journal?hash(journal):null]);
  await call(s.handle,'check');
  if(retiredGate)await retiredGate('readback',s,actual);
  log.push(raw([link,actual]));
  await pressure?.late?.('readback');
  if(accounting)h.meter('readback');
  pending=null;
  if(!committed)halted=true;
  assert.equal(committed,fault!=='abort');
  fault=null;
  return {committed,proof:await verify()};
 }
 // A fresh group reader acquires both prefix locks only after the previous
 // owner closes. The source realm never opens the second group vault.
 async function groupScan(){
  assert(!busy&&!pending&&!sessions.has(1)&&!sessions.has(0));
  const reader=await acquire(1,null,true);
  const binding=await bindReader(reader,f.profiles,1);
  await lock(reader);
  try{
   await binding.check(reader,true);
   await call(reader.handle,'open');
   const image=await preflight(reader),others=await foreign(1);
   await binding.check(reader,true);
   const record=raw([frontier(),binding.profile,binding.locks,image,others]);
   log.push(record);
   return record;
  }finally{
   await unlock(reader);await call(reader.handle,'close');await reader.page.close();
  }
 }
 async function sourceCycle(){
  await drop(1);
  const before=await groupScan();
  await bind(0);
  await f.operation().complete();
  await drop(0);
  const after=await groupScan();
  const key=physical(vaults(1)[1]);
  const [,profile,locks,initial,foreignBefore]=JSON.parse(before);
  const [,current,held,final,foreignAfter]=JSON.parse(after);
  assert.deepEqual([current,held],[profile,locks]);
  assert.deepEqual(foreignAfter,foreignBefore);
  assert.notDeepEqual(initial[physical(vaults(1)[0])],final[physical(vaults(1)[0])]);
  const preserve=candidate=>assert.equal(raw(candidate[key]),raw(initial[key]),'second vault drift');
  // The actual earlier inventory of the same vault must not pass for
  // its post-group bytes. No additional write or reseed is involved.
  assert.throws(()=>preserve(JSON.parse(groupGenesis)),/second vault drift/);
  // Substitute a genuinely different native active row only in the candidate.
  const drift=structuredClone(final);
  drift[key]['vault-record']=final[physical(vaults(1)[0])]['vault-record'];
  assert.throws(()=>preserve(drift),/second vault drift/);
  preserve(final);
  checks.push(['F1 group scans / drift rejected',hash(initial[key]),hash(final[key])]);
 }
 // Terminal read-only evidence extension. Never feed an inferred mutation
 // observation back into the ordinary verifier or resume this fixture.
 async function resolve(probe){
  assert(pending&&!pending.started&&!busy);
  pending.started=true;
  const {s,original,event,link,prior,successor}=pending;
  await assert.rejects(h.verify(undefined),/overgangsbewijs/);
  const dispatch=JSON.parse(snapshot().events.at(-1));
  assert.equal(dispatch[6],'dispatch');
  assert.equal(hash(dispatch),link);
  assert.deepEqual(dispatch.slice(7,13),event.slice(7,13));
  const [,,version,run,,,,scope,,intent,vs,,attempt]=event;
  const i=s.i;
  assert(s.page.isClosed());
  assert.equal(h.snapshot(),original);
  assert.equal((await verify()).outstanding,attempt);
  assert.equal(frontier()[2],link);
  if(recovery)assert.throws(()=>h.checkHistory(original),/history/);
  const {reader:observer,identity,binding:shared}=recovery?await h.investigate(original,f.recovery):
   {reader:await acquire(i,null,true)};
  assert(await observer.handle.evaluate(api=>!('write' in api)));
  const binding=shared??await bindReader(observer,f.profiles,i,identity);
  // The verifier's result follows from the retained original alone. Build it
  // again for each comparison instead of keeping it through the read.
  const proof=()=>verifyMixTransitionEvidence(original,original,h.prefix(),options);
  assert.deepEqual(await verify(),await proof());
  const [session,read]=readIds(snapshot(),await proof(),identity?.[3],identity?.[4]);
  const {profile,locks}=binding;
  assert.deepEqual([profile.scopeId,profile.profileId,profile.roleId],scope);
  assert.deepEqual(vaults(i),vs);
  assert.notEqual(observer.page,s.page);
  const local=['stage','promote','remove-artifact','abandon-remove-stage'].includes(event[11]);
  if(!recovery)assert.equal(event[11],'stage');
  assert.equal(event[13][3],hash(JSON.parse(prior).registry));
  assert.deepEqual(event[13][4],digestSet(JSON.parse(prior),vs));
  {
   const next=JSON.parse(successor);
   assert.deepEqual(event[13][event[13].length===12?9:15],local?digestSet(next,vs):hash(next.registry));
   if(local)assert.deepEqual(JSON.parse(prior).registry,next.registry);
   else assert.deepEqual(event[13][4],digestSet(next,vs));
  }
  const external=raw([...f.db].filter(([v])=>!vs.includes(v)));
  let [,,previous,count]=frontier();
  const events=[],objects=new Map();
  function retain(value){
   const key=hash(value);objects.set(key,raw(value));return key;
  }
  function record(kind,payload){
   const e=['pwa-core','h1-mix-fixture-event',version,run,count++,previous,kind,scope,session,intent,vs,'resolve-readback',read,payload];
   events.push(raw(e));previous=hash(e);return previous;
  }
  const a=retain(JSON.parse(prior)),b=retain(JSON.parse(successor));
  assert.notEqual(a,b);
  await lock(observer);
  try{
   await call(observer.handle,'open');
   await binding.check(observer,true);
   const prepare=record('prepare',[attempt,link,frontier(),a,b]);
   const subject=Object.freeze({frontier:frontier(),scope,intent,vs,attempt,link,session,read,
    prior,successor,profile,locks,prepare,foreign:external});
   draft=()=>[subject,events,[...objects]];
   // The independent authority checks the exact proposed read prefix before
   // allowing any scan. Only the linked approval may extend it under this gate.
   // Both events are rebuilt for each check, never kept as further copies.
   const permitted=()=>[raw(['pwa-core','h1-mix-fixture-event',1,run,subject.frontier[3],link,
     'prepare',scope,session,intent,vs,'resolve-readback',read,[attempt,link,subject.frontier,a,b]]),
    raw(['pwa-core','h1-mix-fixture-event',1,run,subject.frontier[3]+1,prepare,
     'approve',scope,session,intent,vs,'resolve-readback',read,[prepare,attempt,link,session,'read-only','allow']])];
   const currentRead=approved=>{
    assert.equal(h.snapshot(),original);
    assert.equal(pending.event,event);
    assert.deepEqual(events,permitted().slice(0,approved?2:1));
    assert.equal(previous,hash(JSON.parse(events.at(-1))));
    assert.equal(count,subject.frontier[3]+events.length);
    return raw({...subject,frontier:frontier(),link:pending.link,prior:pending.prior,successor:pending.successor});
   };
   if(probe?.reject){
    const reason=probe.reject;
    if(reason==='owner')await assert.rejects(binding.check(s,true),/foreign reader/);
    else if(reason==='gate')await assert.rejects(binding.check(observer,false),assert.AssertionError);
    else if(reason==='original'||reason==='private-missing'){
     await assert.rejects(h.verifyWithoutOriginal(original),/overgangsbewijs/);
    }else if(reason==='offered-copy'||reason==='stale-prefix'){
     const offered=JSON.parse(original);
     if(reason==='offered-copy')offered.events.reverse();
     else offered.events.pop();
     await assert.rejects(h.verify(raw(offered)),/overgangsbewijs/);
    }else if(reason==='target'){
     const changed=JSON.parse(original),d=JSON.parse(changed.events.at(-1));
     d[13][1]=d[13][1]==='registry'?physical(vs[0]):'registry';
     changed.events[changed.events.length-1]=raw(d);
     changed.frontier[2]=hash(d);
     await assert.rejects(h.verify(raw(changed)),/overgangsbewijs/);
    }else if(reason==='frontier'){
     assert.throws(()=>h.authorize({...subject,frontier:JSON.parse(h.prefix()).frontier}),/testhost/);
    }else{
     const [field,action]=(reason==='attestation'?'observer-absent':reason).split('-');
     const expected={owner:identity[0],epoch:identity[1],dispatch:identity[2],observer:session,scope,vaults:vs};
     assert(Object.hasOwn(expected,field));
     const offered=structuredClone(expected);
     if(action==='absent')delete offered[field];
     else offered[field]=identity;
     const candidate={...subject,link:offered.dispatch,session:offered.observer,scope:offered.scope,vs:offered.vaults};
     assert.throws(()=>h.authorize(candidate,offered.owner??null,offered.epoch??null),/testhost/);
    }
    assert.equal(h.snapshot(),original);
    h.meter('refusal');
    return (await h.freezeStatus()).result;
   }
   if(recovery){
    for(const key of ['prior','successor'])assert.throws(()=>h.authorize({...subject,[key]:external}));
    // Rebuild every affected link so a broken hash cannot mask the error.
    for(const mutate of [
     (approval,dispatch)=>dispatch[13][2].pop(),
     (approval,dispatch)=>dispatch[8]=sessions.get(3-i).session,
     approval=>approval[13][1]++
    ]){
     const changed=JSON.parse(original),[approval,dispatch]=changed.events.slice(-2).map(JSON.parse);
     mutate(approval,dispatch);
     dispatch[5]=dispatch[13][0]=hash(approval);
     changed.events.splice(-2,2,raw(approval),raw(dispatch));
     changed.frontier[2]=hash(dispatch);
     await assert.rejects(verifyMixTransitionEvidence(raw(changed),raw(changed),h.prefix(),options),/overgangsbewijs/);
    }
   }
   const authority=recovery?h.authorize(subject):readAuthority(binding,subject,currentRead);
   assert.equal(currentRead(false),raw(subject));
   await unlock(observer);
   const ticket=await authority.issue(observer);
   await assert.rejects(authority.receive(observer,{...ticket}),/invalid approval/);
   await assert.rejects(authority.receive(sessions.get(3-i),ticket),/foreign reader/);
   await authority.receive(observer,ticket);
   await assert.rejects(authority.receive(observer,ticket),/invalid approval/);
   const approval=record('approve',[prepare,attempt,link,session,ticket.mode,ticket.decision]);
   assert.equal(currentRead(true),raw(subject));
   await authority.beforeLock(observer,ticket);
   await lock(observer);
   assert.equal((await verify()).outstanding,attempt);
   assert.equal(previous,approval);
   if(fault==='reader-revoke'){
    await call(observer.handle,'revoke');
    await assert.rejects(authority.consume(observer,ticket),/niet meer geldig/);
    assert.equal(original,h.snapshot());
    assert.equal((await verify()).outstanding,attempt);
    pending.denied=raw({events,objects:[...objects],frontier:[run,count-1,previous,count]});
    log.push(raw(subject),pending.denied);
    checks.push(['F3 revoked before scan / outstanding',session,read]);
    throw Error('revoked reader denied');
   }
   let scan=null;
   if(recovery)try{
    scan=await authority.settle(observer,ticket,fault==='withhold'||fault==='withhold-abort');
   }catch(error){
    if(error.message!=='MIX recovery: contradictory settlement')throw error;
    const state=await h.freezeStatus();
    assert(state.consumed&&state.contradiction);
    await assert.rejects(authority.consume(observer,ticket),/invalid approval/);
    await assert.rejects(h.integrate(original,'{}',ticket,f.recovery));
    await assert.rejects(h.acquireSuccessor(f.recovery));
    assert.throws(()=>h.authorize(subject));
    assert.deepEqual(await h.freezeStatus(),state);
    pending.contradiction=state.contradiction;
    return state.result;
   }
   else await authority.consume(observer,ticket);
   await assert.rejects(authority.consume(observer,ticket),/invalid approval/);
   if(!recovery&&fault!=='withhold'){
    const image=await call(observer.handle,'scan');
    const other=await foreign(i);
    assert.equal(raw(other),external);
    assert.deepEqual(await call(observer.handle,'scan'),image);
    scan=raw([image,other]);
   }
   if(!recovery)await authority.finish(observer,ticket);
   // The parsed scan is only used here and in the probe below.
   const parsed=()=>scan?JSON.parse(scan):[];
   const [result,seen]=(()=>{
    const [image,other]=parsed();
    return [raw(other)!==external?'blocked':raw(image)===prior?'prior':raw(image)===successor?'successor':'blocked',scan?
     ['settled',retain(image.registry),vs.map(v=>[v,retain(image[physical(v)])]),retain(other)]:['unproved',null,null,null]];
   })();
   const observed=record('observe',[approval,attempt,link,session,...seen]);
   record('resolve',[observed,attempt,link,session,a,b,result]);
   const bytes=raw({events,objects:[...objects],frontier:[run,count-1,previous,count]});
   // Keep provenance and native inputs outside the submitted extension.
   if(accounting){temporary=bytes;h.intermediate('quartet',[events,scan,bytes]);}
   const audit=auditor({authority,ticket,subject,original,scan,snapshot});
   const altered=JSON.parse(bytes);
   let previousHash=link;
   altered.events=altered.events.map(value=>{
    const row=JSON.parse(value);row[8]=event[8];row[5]=previousHash;
    previousHash=hash(row);return raw(row);
   });
   altered.frontier[2]=previousHash;
   assert.throws(()=>audit(raw(altered)));
   for(const change of [
    c=>c.objects.pop(),
    c=>c.frontier[3]--,
    c=>c.events.pop(),
    c=>{
     const row=JSON.parse(c.events[3]);
     row[13][6]=result==='prior'?'successor':'prior';
     c.events[3]=raw(row);c.frontier[2]=hash(row);
    }
   ]){
    const copy=JSON.parse(bytes);change(copy);
    assert.throws(()=>audit(raw(copy)));
   }
   if(scan){
    const labels=[];
    variations(...parsed(),null,(label,copy,others)=>{
     assert.throws(()=>verifyRead(bytes,subject,raw([copy,others])),assert.AssertionError);
     labels.push(label);
    });
    checks.push(['M12 read proof mismatches',labels]);
   }
   assert.equal(audit(bytes),result);
   await binding.check(observer,true);
   if(recovery){
    assert.equal(h.snapshot(),original);
    const forged=JSON.parse(bytes),row=JSON.parse(forged.events[3]);
    row[13][6]=result==='successor'?'prior':'successor';
    forged.events[3]=raw(row);forged.frontier[2]=hash(row);
    for(const bad of [undefined,{...ticket},()=>row[13][6]]){
     await assert.rejects(h.integrate(original,bytes,bad,f.recovery),/recovery: approval/);
    }
    await assert.rejects(h.integrate(original,raw(forged),ticket,f.recovery),assert.AssertionError);
    // Build an internally valid alternative history, including the opposite
    // image, object table, observation link and terminal frontier. It passes
    // structural replay against that invented scan, never the host scan.
    const hypothetical=result==='successor'?prior:successor;
    const fakeImage=JSON.parse(hypothetical),fakeOther=JSON.parse(external);
    const table=new Map(JSON.parse(bytes).objects.slice(0,2));
    function insert(x){table.set(hash(x),raw(x));return hash(x);}
    const fake=JSON.parse(bytes),observation=JSON.parse(fake.events[2]);
    observation[13]=[approval,attempt,link,session,'settled',insert(fakeImage.registry),
     vs.map(v=>[v,insert(fakeImage[physical(v)])]),insert(fakeOther)];
    fake.events[2]=raw(observation);
    row[5]=row[13][0]=hash(observation);
    fake.events[3]=raw(row);fake.frontier[2]=hash(row);fake.objects=[...table];
    const invented=raw(fake);
    assert.equal(verifyRead(invented,subject,raw([fakeImage,fakeOther])),row[13][6]);
    await assert.rejects(h.integrate(original,invented,()=>row[13][6],f.recovery),/recovery: approval/);
    await assert.rejects(h.integrate(original,invented,ticket,f.recovery),assert.AssertionError);
    await assert.rejects(h.integrate(original,raw(altered),ticket,f.recovery),assert.AssertionError);
    await assert.rejects(h.integrate(h.prefix(),bytes,ticket,f.recovery),/recovery: stale frontier/);
    if(scan)assert.equal(await rescan(observer.handle,i),scan);
    assert.deepEqual(await verify(),await proof());
    checks.push(['integration denied: missing, copied, substituted, forged, foreign, stale frontier',result]);
    await assert.rejects(h.integrate(original,bytes,ticket,{...f.recovery}),/recovery: reservation/);
    assert.equal(h.snapshot(),original);
    // Rehash a partial own index and a missing foreign inventory. Neither
    // can replace the independently settled scan, even with the real ticket.
    for(const foreignMismatch of [false,true]){
     const partial=JSON.parse(successor),foreignRows=JSON.parse(external);
     if(foreignMismatch)foreignRows.pop();
     else{
      const index=partial.registry['unresolved-index'];
      const row=index.findIndex(([v])=>vs.includes(v));
      if(row<0)index.push(JSON.parse(prior).registry['unresolved-index'].find(([v])=>vs.includes(v)));
      else index.splice(row,1);
     }
     const bad=JSON.parse(bytes),objects=new Map(bad.objects.slice(0,2));
     const put=x=>{objects.set(hash(x),raw(x));return hash(x);};
     const obs=JSON.parse(bad.events[2]),end=JSON.parse(bad.events[3]);
     obs[13]=[approval,attempt,link,session,'settled',put(partial.registry),
      vs.map(v=>[v,put(partial[physical(v)])]),put(foreignRows)];
     bad.events[2]=raw(obs);end[5]=end[13][0]=hash(obs);end[13][6]='successor';
     bad.events[3]=raw(end);bad.frontier[2]=hash(end);bad.objects=[...objects];
     await assert.rejects(h.integrate(original,raw(bad),ticket,f.recovery),assert.AssertionError);
     if(result!=='blocked'){
      end[13][6]='blocked';
      bad.events[3]=raw(end);bad.frontier[2]=hash(end);
      await assert.rejects(h.integrate(original,raw(bad),ticket,f.recovery),assert.AssertionError);
     }
     assert.equal(h.snapshot(),original);
    }
    if(pairs.has(probe)){
     const otherTicket=await pairs.get(probe)(ticket);
     await assert.rejects(h.integrate(original,bytes,otherTicket,f.recovery),/recovery: approval/);
     await unlock(observer);await lock(observer);
     await assert.rejects(h.integrate(original,bytes,ticket,f.recovery),/recovery: stale gate/);
     assert.equal(h.snapshot(),original);
     assert.equal((await verify()).outstanding,attempt);
     assert.equal(await rescan(observer.handle,i),scan);
     return 'stale';
    }
    const integrated=await h.integrate(original,bytes,ticket,f.recovery);
    assert.deepEqual(integrated.results.at(-1),[attempt,result]);
    assert.equal(integrated.outstanding,result==='blocked'?attempt:null);
    assert.deepEqual(integrated.allocationProof,(await proof()).allocationProof);
    assert.deepEqual(frontier(),JSON.parse(bytes).frontier);
    await assert.rejects(h.integrate(original,bytes,ticket,f.recovery));
    await assert.rejects(h.integrate(h.snapshot(),bytes,ticket,f.recovery),/recovery: consumed/);
    assert.deepEqual(snapshot().events,[...JSON.parse(original).events,...events]);
    const exact=h.snapshot();
    await assert.rejects(h.verify(original));
    // Validate structurally as well as against the private high-water.
    await assert.rejects(verifyMixTransitionEvidence(exact,exact,h.prefix(),options));
    const duplicate=JSON.parse(original),copy=JSON.parse(duplicate.events.at(-1));
    copy[4]++;copy[5]=link;
    duplicate.events.push(raw(copy));
    duplicate.frontier=[run,copy[4],hash(copy),copy[4]+1];
    await assert.rejects(verifyMixTransitionEvidence(raw(duplicate),raw(duplicate),h.prefix(),options));
    await assert.rejects(h.verify(raw({...snapshot(),events:[...snapshot().events,...events]})));
    assert.equal(h.snapshot(),exact);
    if(result==='blocked'){
     const replay=await verify(),before=await proof();
     assert.deepEqual(replay,integrated);
     for(const key of ['registryDigest','physicalDigests','allocationProof'])
      assert.deepEqual(replay[key],before[key]);
     await assert.rejects(h.acquireSuccessor(f.recovery));
     if(scan){
      assert.equal(await rescan(observer.handle,i),scan);
      const changed=snapshot(),obs=JSON.parse(changed.events.at(-2)),end=JSON.parse(changed.events.at(-1));
      obs[13][5]=a;
      changed.events[changed.events.length-2]=raw(obs);
      end[5]=end[13][0]=hash(obs);
      changed.events[changed.events.length-1]=raw(end);changed.frontier[2]=hash(end);
      await assert.rejects(h.verify(raw(changed)));
      // Challenge structural replay even when the candidate and frontier are
      // changed together. Keep the actual private settlement bytes fixed.
      const replayWith=(candidate,rows)=>verifyMixTransitionEvidence(candidate,candidate,h.prefix(),
       {...options,readProof:raw([link,rows,identity[0],identity[1],scan,null])});
      assert.deepEqual(await replayWith(exact,events),await verify());
      await assert.rejects(replayWith(raw(changed),changed.events.slice(-4)));
     }
    }
    if(result==='blocked'&&!scan)pending.unproved=raw(subject);
    pending.classification=result;
    pending.observer=observer;
    checks.push(['integrated '+event[11],result,link,previous]);
   }
   // The audit keeps the subject. Its scan and quartet are the very
   // strings of the native log.
   pending.audit=audit;pending.read=bytes;pending.subject=subject;
   log.push(raw(subject),scan,bytes);
   temporary=draft=null;
   if(accounting)h.meter('read');
   if(sample)observe('resolve',h.snapshot(),scan);
   checks.push(['F3 bound read / copy, foreign, reuse and rehashed owner rejected',session,read]);
   return result;
  }finally{draft=null;await unlock(observer,true);}
 }
 // A separate terminal read-only chain. h continues to own and verify
 // the exact original path through the first blocked quartet.
 let settlementWitness=null,realmId;
 let extension=null,spent=false,readBook=null;
 async function race(bound){
  const first=h.snapshot(),dispatches=measure();
  const winner=reexamine(bound);
  // Async functions run synchronously through the first await. The loser
  // must fail here, before investigation, ticket allocation or consumption.
  assert(busy&&!spent&&!consumedRead&&!extension);
  const loser=reexamine();
  await assert.rejects(loser,/no new settlement/);
  assert.equal(first,h.snapshot());
  assert.equal(measure(),dispatches);
  assert(busy&&!spent&&!consumedRead&&!extension);
  return winner;
 }
 async function reexamine(bound=capacityLimits,revokeAt=0,omit){
  assert(recovery&&halted&&!busy&&!spent&&!extension&&pending?.unproved&&
   pending.classification==='blocked'&&(!pending.changed||pending.drift),'no new settlement');
  h.checkHistory(h.snapshot());
  busy=true;
  const first=h.snapshot(),base=JSON.parse(first),F=base.frontier;
  const {s,observer,link,original,unproved,terminal}=pending;
  const i=s.i,b=sessions.get(3-i),old=JSON.parse(unproved);
  let reader,ticket;
  try{
   assert(s.page.isClosed()&&b&&!b.page.isClosed());
   const proof=await h.verify(first);
   assert.equal(proof.outstanding,old.attempt);
   assert.deepEqual(proof.results.at(-1),[old.attempt,'blocked']);
   assert.deepEqual(base.events.slice(0,-4),JSON.parse(original).events);
   pending.audit(pending.read);
   const dispatch=JSON.parse(base.events.at(-5)),name=dispatch[13][1];
   assert.equal(hash(dispatch),link);
   const [session,read]=readIds(base,proof);
   const identity=[session,read,link,F[2]];
   const subject={...old,session,read};
   const handle=b.handle,profile=f.profiles[b.i],scope=[profile.scopeId,profile.profileId,profile.roleId];
   const owner=[b.session,b.epoch],vs=vaults(b.i);
   const admission=base.events.map(JSON.parse).find(e=>e[6]==='dispatch'&&e[8]===owner[0]&&e[11]==='admission');
   const intent=b.admitted,reads=[];
   assert.equal(admission[9],intent);
   const witness=(transaction,scans)=>raw([owner,scope,intent,vs,transaction,scans,identity]);
   const logBytes=raw(log);
   const previous=raw([old.frontier,F,pending.read,unproved,original,h.prefix(),logBytes]);
   const fixed=[previous,first,original,h.prefix(),pending.read,unproved,old.prior,old.successor,
    old.foreign,raw(proof),raw(identity),raw(checks),raw(samples),raw([f.reg(),...f.db])];
   if(accounting)fixed.push(raw(tickets),h.ledger(),f.retainedSource(),f.retainedProposals(),retainedPending(),...h.retained());
   const stable=()=>{
    assert(busy&&s.page.isClosed()&&h.snapshot()===first&&raw(log)===logBytes);
    assert(b.handle===handle&&b.session===owner[0]&&b.epoch===owner[1]);
    assert(b===sessions.get(3-i)&&!b.page.isClosed()&&pending.link===link);
   };
   function meter(book,description){
    // Retain every charged intermediate through publication. The witness
    // and audit strings are extra serializations, not aliases of this list.
    const records=[...fixed,raw(description)];
    const add=(name,value,...copies)=>{
     records.push(raw(value),...copies);
     book.charge(name,first,logBytes,records);
    };
    return {add,records};
   }
   function build(scan,barrier,book=investigationBook(),live=null){
    const forecast=!live;
    const {prepare,bytes}=continuation(subject,F,scan);
    const description={...subject,prepare};
    const part=JSON.parse(bytes),objects=new Map(base.objects);
    for(const [key,value] of part.objects){
     if(objects.has(key))assert.equal(objects.get(key),value);
     objects.set(key,value);
    }
    const candidate=raw({...base,events:[...base.events,...part.events],
     objects:[...objects].sort(([a],[b])=>a<b?-1:1),frontier:part.frontier});
    const result=replayContinuation(first,description,scan,bytes,candidate);
    const record=raw([hash(previous),link,F,identity,description,barrier,scan,
     [b.session,b.epoch],bytes,part.frontier,result,'consumed']);
    const approval={subject:raw(description),mode:'read-only',decision:'allow'};
    const receipt=raw([F,identity,approval]);
    const retained=raw({previous,barrier,foreignOwner:[b.session,b.epoch],scan,receipt,
     terminal,original,prefix:h.prefix(),log:logBytes,unproved,blocked:pending.read});
    const otherBytes=raw(JSON.parse(scan)[1]);
    const observed=forecast?witness(raw(barrier),[otherBytes,otherBytes]):settlementWitness;
    const history=live??meter(book,description);
    if(forecast){
     const {add}=history,[own,other]=JSON.parse(scan);
     add('reserved',[F,identity,'reserved']);
     add('ticket',approval,receipt);
     add('barrier',barrier,raw(barrier),barrier[0]);
     add('A1',own);add('B1',other,otherBytes);add('A2',own);add('B2',other,otherBytes);
    }
    const privateRecords=[...history.records,observed,receipt,scan,bytes,record,retained];
    const simultaneous=[...privateRecords,candidate,raw(barrier),raw(identity),scan,bytes,record,retained,retained];
    book.charge('candidate',candidate,logBytes,simultaneous);
    const audit=[...simultaneous,raw(part),raw(proof),raw(approval),candidate,scan,record];
    if(forecast){
     book.charge('audit',candidate,logBytes,audit);
     book.charge('published',candidate,logBytes,privateRecords);
     return {description,peak:book.snapshot().peak};
    }
    return {candidate,description,record,scan,bytes,result,receipt,retained,privateRecords,audit};
   }
   // Closed original fixture only. Price both concrete outcomes with
   // full native log and simultaneous copies before opening a fresh reader.
   const routes=[old.prior,old.successor].map(value=>{
    const image=JSON.parse(value);
    const db=name==='registry'?'pwa-core-h1-v1-registry':name;
    const {peak,description}=build(raw([image,JSON.parse(old.foreign)]),
     [session,db,1,Object.keys(image[name]),1,'complete',image[name]]);
    return {peak,description};
   });
   if(pending.drift){
    const image=JSON.parse(pending.drift)[0];
    routes.push(build(pending.drift,[session,name==='registry'?'pwa-core-h1-v1-registry':name,
     1,Object.keys(image[name]),1,'complete',image[name]]));
   }
   const budget=requireCapacity(routes[0].peak.map((_,k)=>Math.max(...routes.map(r=>r.peak[k]))),bound);
   assert.equal(routes[0].description.prepare,routes[1].description.prepare);
   for(let mask=1;mask<16;mask++){
    const short=budget.map((v,k)=>v-Number(!!(mask&(1<<k))));
    assert.throws(()=>requireCapacity(budget,short),/capacity/);
   }
   requireCapacity(budget,budget);
   stable();
   const inventory=[];
   readBook=investigationBook(budget,(stage,capture,log,slots,used)=>{
    // Arithmetic consistency only. Count every escaped slot, including the
    // updated ledger, and array delimiters without serializing the array.
    const bytes=[Buffer.byteLength(capture),Buffer.byteLength(log),
     2+Math.max(0,slots.length-1),...slots.map(v=>Buffer.byteLength(JSON.stringify(v)))];
    assert.equal(bytes.reduce((a,b)=>a+b,0),used[3]);
    inventory.push([stage,bytes]);
   });
   const history=meter(readBook,routes[0].description),{add}=history;
   add('reserved',[F,identity,'reserved']);
   const investigation=h.beginRecheck(first,identity);
   assert(!flight.length);
   spent=true;holding=false;consumedRead=raw([F,identity,'reserved']);
   await call(observer.handle,'close');await observer.page.close();
   stable();
   reader=await investigation.open();
   async function boundary(label){
    stable();
    if(revokeAt===label)await call(reader.handle,'revoke');
   }
   await boundary('acquire');
   const binding=await bindReader(reader,f.profiles,i,identity);
   await boundary('binding');
   const description=routes[0].description;
   const authority=readAuthority(binding,description,()=>{stable();return raw(description);},ticketState);
   ticket=await authority.issue(reader);
   await boundary('issue');
   consumedRead=raw([F,identity,ticket]);
   add('ticket',ticket,consumedRead);
   await authority.receive(reader,ticket);
   await boundary('receive');
   await authority.beforeLock(reader,ticket);
   await boundary('beforeLock');
   await lock(reader);
   await boundary('lock');
   await call(reader.handle,'open');
   await boundary('open');
   await authority.consume(reader,ticket);
   await boundary('consume');
   const lease=await call(reader.handle,'generation');
   assert.equal(lease,1);
   await boundary('lease');
   const guard=async()=>{
    stable();await binding.check(reader,true);
    await boundary('attest');
    assert.equal(await call(reader.handle,'generation'),lease);
    await boundary('generation');
    await call(b.handle,'check');stable();
    await boundary('foreign');
   };
   const writesBefore=await call(handle,'writeCount');
   await boundary('counter');
   let checkpoint=0;
   async function checked(fn){
    await guard();
    const value=await fn();
    if(++checkpoint===revokeAt)await call(reader.handle,'revoke');
    await guard();
    return value;
   }
   const barrier=await checked(()=>invoke(reader.handle,'barrier',{name,interrupt:revokeAt}));
   const transactionBytes=await checked(()=>call(reader.handle,'takeBarrier'));
   assert.equal(transactionBytes,raw(barrier));
   realmId=JSON.parse(transactionBytes)[0];
   add('barrier',barrier,transactionBytes,realmId);
   const [transaction,db,version,stores,generation,outcome,image]=barrier;
   assert.match(transaction,/^[0-9a-f-]{36}$/);
   assert.deepEqual([db,version,stores,generation,outcome],
    [name==='registry'?'pwa-core-h1-v1-registry':name,1,Object.keys(JSON.parse(old.prior)[name]),lease,'complete']);
   async function scanBoth(n){
    const a=await checked(()=>call(reader.handle,'scan'));
    add('A'+n,a);
    const imageB=await checked(()=>call(handle,'scan'));
    assert.deepEqual(Object.keys(imageB).sort(),['registry',...vs.map(physical)].sort());
    const other=vs.map(v=>[v,imageB[physical(v)]]);
    reads.push(raw(other));
    add('B'+n,other,reads.at(-1));
    assert.deepEqual(a[name],image);
    return raw([a,other]);
   }
   const scan=await scanBoth(1),repeat=await scanBoth(2);
   assert.equal(repeat,scan);
   const writes=[await checked(()=>call(reader.handle,'writeCount')),
    await checked(()=>call(handle,'writeCount'))-writesBefore];
   assert.deepEqual(writes,[0,0]);
   await checked(()=>authority.finish(reader,ticket));
   authority.verify(ticket,description);
   settlementWitness=witness(transactionBytes,reads);
   const {audit,privateRecords,...candidate}=build(scan,barrier,readBook,history);
   assert.equal(candidate.receipt,consumedRead);
   assert.equal(candidate.description.prepare,description.prepare);
   readBook.charge('audit',candidate.candidate,logBytes,audit);
   await guard();
   await investigation.compare(candidate.result,revokeAt==='conflict'||revokeAt==='conflict-prior');
   await guard();
   for(let n=0;n<4;n++){
    const partial=JSON.parse(candidate.candidate);
    partial.events.length=F[3]+n;
    assert.throws(()=>replayContinuation(first,description,scan,candidate.bytes,raw(partial)));
   }
   const altered=JSON.parse(candidate.candidate);
   altered.events[F[3]-1]=altered.events[0];
   assert.throws(()=>replayContinuation(first,description,scan,candidate.bytes,raw(altered)));
   assert.throws(()=>replayContinuation(first,{...description,link:F[2]},scan,candidate.bytes,candidate.candidate));
   assert.throws(()=>authority.verify({...ticket},description),/invalid approval|false|assert/i);
   assert.deepEqual(await checked(()=>h.verify(first)),proof);
   await guard();stable();
   authority.verify(ticket,description);
   const {retained}=candidate;
   const proposed=Object.freeze({...candidate,budget,first,ticket,authority,retained});
   const verifyPrivate=(proof,facts=retained)=>auditSettlement(first,proof,JSON.parse(facts),settlementWitness,realmId);
   assert.equal(verifyPrivate(proposed),candidate.result);
   for(const replaceOwner of [true,false]){
    const q=JSON.parse(retained),r=JSON.parse(proposed.record),t=base.sessions[0];
    if(replaceOwner)q.foreignOwner=r[7]=[t[0],t[2]];
    else q.barrier[0]=r[5][0]='aaaa0000-0000-4000-8000-000000000001';
    assert.throws(()=>verifyPrivate({...proposed,record:raw(r)},raw(q)),
     replaceOwner?/unobserved B owner/:/unobserved transaction/);
    if(!replaceOwner){
     const forged=JSON.parse(settlementWitness);
     forged[4]=raw(q.barrier);
     assert.throws(()=>auditSettlement(first,{...proposed,record:raw(r)},q,raw(forged),realmId),
      /realm transaction mismatch/);
    }
    assert.equal(verifyPrivate(proposed),candidate.result);
   }
   // Every field of the private record must match independently retained
   // inputs. A valid public chain does not repair private record loss.
   const fields=JSON.parse(candidate.record);
   for(const at of fields.keys()){
    const altered=fields.slice();
    altered[at]=null;
    assert.throws(()=>verifyPrivate({...proposed,record:raw(altered)}),assert.AssertionError);
   }
   for(const mutate of [
    q=>{q.terminal=q.terminal==='abort'?'complete':'abort';},
    q=>{q.barrier[0]=old.read;},
    q=>{q.barrier[3].pop();},
    q=>{q.foreignOwner[1]++;},
    q=>{q.original=first;},
    q=>{q.receipt=null;}
   ]){
    const changed=JSON.parse(retained);
    mutate(changed);
    assert.throws(()=>verifyPrivate(proposed,raw(changed)),assert.AssertionError);
   }
   await guard();stable();
   assert.equal(verifyPrivate(proposed),candidate.result);
   const durable=readBook.charge('published',candidate.candidate,logBytes,privateRecords);
   const {peak,complete}=readBook.snapshot();
   assert(complete);
   const sealed=Object.freeze({...proposed,peak,durable});
   investigation.publish(sealed);
   extension=sealed;
   if(accounting&&candidate.result!=='blocked')await inspection(reader,JSON.parse(scan)[0],omit,JSON.parse(candidate.candidate).frontier,identity);
   externalCosts.set(extension,raw({inventory,forecasts:routes.map(r=>r.peak)}));
   trace('H1_M14_READ_WINDOW '+raw({writes,scanHashes:[hash(scan),hash(repeat)],
    dispatches:JSON.parse(candidate.bytes).events.map(JSON.parse).filter(e=>e[6]==='dispatch').length}));
   return candidate.result;
  }finally{
   if(reader){await unlock(reader);await reader.page.close();}
   busy=false;
  }
 }
 async function auditExtension(){
  assert(extension&&spent&&!busy);
  const {first,candidate,peak,durable,budget,retained}=extension;
  await h.verify(first);
  const facts=JSON.parse(retained);
  assert.equal(facts.receipt,consumedRead);
  assert.equal(facts.log,raw(log));
  assert.equal(facts.original,pending.original);
  assert.equal(facts.prefix,h.prefix());
  assert.equal(facts.blocked,pending.read);
  const result=auditSettlement(first,extension,facts,settlementWitness,realmId);
  probeBlockedHistory(facts.original,JSON.parse(facts.unproved),facts.blocked);
  auditRecords.set(auditExtension,extension.record);
  assert.deepEqual(readBook.snapshot(),{count:10,failed:false,peak,complete:true});
  const [booked,measurements]=JSON.parse(readBook.ledger());
  assert.deepEqual(booked.map(Number),budget);
  for(const [,used,remaining] of measurements)
   assert.deepEqual(used.map((x,i)=>Number(x)+Number(remaining[i])),budget);
  const {inventory,forecasts}=JSON.parse(externalCosts.get(extension));
  assert.deepEqual(peak,forecasts[result==='blocked'?2:result==='prior'?0:1]);
  assert.deepEqual(inventory.map(r=>r[0]),measurements.map(r=>r[0]));
  return {result,peak,durable,budget,measurements,inventory,forecasts,events:JSON.parse(candidate).events.length};
 }
 async function diagnosticHistory(before){
  assert.equal(before,h.snapshot());
  if(!extension)return before;
  await auditExtension();
  assert.equal(extension.first,before);
  return extension.candidate;
 }
 async function diagnoseClassification(emit=true){
  assert(extension&&pending.s.i===2);
  const {candidate,result}=extension;
  const dispatch=JSON.parse(JSON.parse(pending.original).events.at(-1));
  const end=JSON.parse(candidate).frontier[1];
  const own=JSON.parse(pending.original).events.map(JSON.parse).filter(e=>e[9]===dispatch[9]);
  const {dispatch:forbidden,wrong}=diagnosisOracle(own,{result,end});
  for(const offered of [candidate,pending.original,extension.first]){
   const diagnosis=await h.diagnoseSource(dispatch[9],offered);
   assert.equal(diagnosis.forbiddenDispatch,forbidden===null?null:true);
   assert.equal(diagnosis.first.dispatch,forbidden);
   assert.equal(diagnosis.wrongPhase,wrong!==null);
   assert.equal(diagnosis.first.phase,wrong);
   // Both old writer and new reader are closed. Classification must
   // never be mistaken for current ownership or cancellation authority.
   assert(diagnosis.incompleteEvidence);
   assert(diagnosis.currentGaps.includes('owner')&&diagnosis.currentGaps.includes('gate'));
   assert.equal(diagnosis.first.incomplete,offered===candidate?end:JSON.parse(offered).events.length);
   assert.equal(h.snapshot(),extension.first);
  }
  const db=await image(),count=measure(),outcomes=[];
  const diagnose=()=>h.diagnoseSource(dispatch[9],candidate);
  async function cross(privateLoss){
   const control=await diagnose();
   for(const [field,gap] of Object.entries({markerDrift:'marker',publication:'publication',
    badCopy:'copy',badProof:'proof'})){
    const old=f.control[field];
    f.control[field]=field==='publication'?'unknown':true;
    const d=await diagnose();
    assert(d.currentGaps.includes(gap)&&!control.currentGaps.includes(gap));
    assert.equal(d.currentGaps.includes('private-chain'),privateLoss);
    assert.deepEqual(d.first,control.first);
    assert.equal(d.wrongPhase,control.wrongPhase);
    assert.equal(d.first.dispatch,forbidden);
    f.control[field]=old;
    assert.deepEqual(await diagnose(),control);
    outcomes.push({privateLoss,gap,first:d.first,wrongPhase:d.wrongPhase});
   }
  }
  await cross(false);
  settlementWitness=null;
  await assert.rejects(auditExtension(),/missing settlement witness/);
  await cross(true);
  assert.deepEqual(await image(),db);
  assert.equal(measure(),count);
  if(emit)console.log('H1_M14_CROSS '+raw({result,outcomes}));
  const lost=await h.diagnoseSource(dispatch[9],candidate);
  assert(lost.currentGaps.includes('private-chain'));
  assert.equal(lost.first.dispatch,forbidden);
  assert.equal(lost.first.incomplete,dispatch[4]);
  assert.equal(lost.wrongPhase,null);
  assert.equal(h.snapshot(),extension.first);
  return {result,outcomes};
 }
 async function diagnoseNative(id,result,mode,target){
  const before=h.snapshot(),full=JSON.parse(before),events=full.events.map(JSON.parse);
  const own=events.filter(e=>e[9]===id&&e[6]==='dispatch');
  const prohibited=own.find(e=>['enter-committing','promote','source-ack','finalize',
   'record-delete-intent','remove-artifact','acknowledge-deletion','retire'].includes(e[11]));
  const last=own.at(-1),cut=structuredClone(full),conflict=structuredClone(full);
  cut.events.length=last[4];
  conflict.events[last[4]]=full.events[0];
  const outcomes=[];
  const reader=result==='blocked'?null:sessions.get(2);
  const image=reader?await call(reader.handle,'scan'):null;
  if(reader){
   assert.equal(raw(image),result==='prior'?pending.prior:pending.successor);
   inspectedSource=id;
  }
  for(const offered of [before,raw(cut),raw(conflict)]){
   const d=await h.diagnoseSource(id,offered);
   assert.equal(d.first.dispatch,prohibited?.[4]??null);
   assert.equal(d.forbiddenDispatch,prohibited?true:null);
   assert(d.incompleteEvidence&&d.currentGaps.includes('owner')&&d.currentGaps.includes('gate'));
   assert(!d.currentGaps.includes('copy')&&!d.currentGaps.includes('marker'));
   if(result==='blocked')assert.equal(d.wrongPhase,null);
   else{
    assert(!d.currentGaps.includes('inventory'));
    const journal=image.registry['source-intent'].find(([key])=>key===id)?.[1];
    const phase=journal?JSON.parse(journal)[26]:null;
    assert.equal(d.wrongPhase,!['prepared','staged'].includes(phase));
   }
   if(offered!==before)assert(d.first.incomplete<=last[4]);
   outcomes.push(d);
  }
  assert(f.loseCopy(id));
  const lost=await h.diagnoseSource(id,before);
  assert(lost.currentGaps.includes('copy')&&lost.currentGaps.includes('proof'));
  assert.equal(lost.first.dispatch,outcomes[0].first.dispatch);
  assert.equal(lost.wrongPhase,outcomes[0].wrongPhase);
  assert.equal(h.snapshot(),before);
  if(reader)assert.deepEqual(await call(reader.handle,'scan'),image);
  inspectedSource=null;
  console.log('H1_M14_DIAGNOSIS '+raw({mode,target,id,step:last[11],result,outcomes,lost}));
 }
 // The same live permission check gates publication of readiness for a
 // separate ACK. Read-only rechecks never set readiness.
 async function inspection(s,actual,omit,frontier,[owner,epoch]){
  const gate=await call(s.handle,'gateId');
  const offered=(change=()=>{})=>()=>{
   const dispatch=snapshot().events.map(JSON.parse).findLast(e=>e[6]==='dispatch');
   const offer={owner,gate,inventory:actual,
    approval:dispatch[13][0],epoch,schema:Object.entries(actual).map(([k,v])=>[k,Object.keys(v)]),
    locks:sessionLockNames(createProfileCatalog(f.profiles).resolve(f.profiles[s.i])),catalog:f.profiles,frontier,
    index:actual.registry['unresolved-index'],
    anchors:Object.entries(actual.registry).filter(([k])=>k.includes('anchor')),
    capacity:accounting.at(-1).peak};
   change(offer);
   return offer;
  };
  if(omit){
   assert(Object.hasOwn(offered()(),omit));
   if(omit==='gate'){
    await unlock(s);
    await assert.rejects(h.inspectCurrent(offered(),s),assert.AssertionError);
   }else if(omit==='owner'){
    await assert.rejects(h.inspectCurrent(offered(),sessions.get(3-s.i)),/inspection owner/);
   }else{
    const change=offer=>{if(omit==='epoch')offer.epoch='expired';else delete offer[omit];};
    await assert.rejects(h.inspectCurrent(offered(change),s),new RegExp('incomplete inspection '+omit));
   }
   assert(!pending.ready);
   return;
  }
  assert.equal(await h.inspectCurrent(offered(),s),extension?.result??pending.classification);
 }
 async function inspect(omit){
  assert(recovery&&halted&&!busy&&pending);
  const {observer,classification,event,successor,prior}=pending;
  assert(['prior','successor'].includes(classification));
  await call(observer.handle,'close');await observer.page.close();
  const s=await h.acquireSuccessor(f.recovery);
  assert.deepEqual([s.session,s.epoch],[snapshot().sessions[3][0],snapshot().sessions[3][2]]);
  assert.notEqual(s.session,event[8]);
  assert.notEqual(s.epoch,event[13][event[13].length===12?10:16]);
  await lock(s);
  try{
   await call(s.handle,'open');
   const actual=await call(s.handle,'scan');
   try{
    assert.equal((await verify()).status,'mix-transition-evidence-verified');
    assert.equal(raw(actual),classification==='prior'?prior:successor);
    const others=(await foreign(s.i)).map(([v,x])=>[v,hash(x)]),proof=await verify();
    const observed=new Map([...digestSet(actual,event[10]),...others]);
    assert.equal(hash(actual.registry),proof.registryDigest);
    assert.deepEqual(proof.physicalDigests,[...f.db.keys()].map(v=>[v,observed.get(v)]));
    const again=await call(s.handle,'scan');
    release(again);
    assert.deepEqual(again,actual);
    await call(s.handle,'check');
    if(accounting){
     await inspection(s,actual,omit,snapshot().frontier,[s.session,s.epoch]);
     if(omit){witness?.push({omitted:true});return;}
    }
   }finally{release(actual);}
   sessions.set(s.i,s);
   checks.push(['fresh full P',s.session,s.epoch,classification]);
   if(classification==='successor'){
    for(const v of event[10])f.db.set(v,actual[physical(v)]);
    pending.ready=event[13].length===19?null:event[11]==='stage'?'stage-ack':event[11]==='promote'?'commit-ack':null;
   }
  }finally{await unlock(s,true);}
 }
 async function acknowledge(op,revoke=false){
  assert(pending?.ready&&op.id===pending.event[9]&&halted&&!busy);
  const count=frontier()[3],ack=pending.ready,domain=pending.event[13][0];
  pending=null;fault=null;halted=false;
  try{
   op.recover();
   const result=await step(1,async()=>{
    const q=await op.plan(ack,domain),s=active.s;
    // An unchanged original has an unchanged verified result.
    const before=h.snapshot(),same=async()=>{assert.equal(h.snapshot(),before);await verify();};
    async function denied(change,pattern){
     const copy=structuredClone(q);change(copy);
     await assert.rejects(op.execute(copy),pattern);
     assert.equal(h.snapshot(),before);
     await same();
     assert.deepEqual(await preflight(s),active.before);
    }
    const foreignIntent=snapshot().events.map(JSON.parse).find(e=>e[8]===sessions.get(2).session)[9];
    await denied(x=>x.payload[13][0][1]=foreignIntent,accounting?/unplanned append prepare/:/overgangsbewijs/);
    const copied={...f.recovery};
    await assert.rejects(ack==='stage-ack'?h.startStageAck(copied,q.attempt,q.payload,q.values):
     h.startCommitStep(copied,q.attempt,ack,q.payload,q.values),/testhost/);
    const handle=s.handle;
    s.handle=sessions.get(2).handle;
    await assert.rejects(op.execute(q),/foreign reader/);
    s.handle=handle;
    assert.equal(h.snapshot(),before);
    await denied(x=>x.payload[16]++,/testhost/);
    for(const key of ['session','epoch']){
     const saved=s[key];s[key]=sessions.get(2)[key];
     await denied(()=>{},/recovery: identity/);
     s[key]=saved;
    }
    await unlock(s);
    await assert.rejects(op.execute(q),assert.AssertionError);
    await lock(s);
    assert.equal(h.snapshot(),before);
    assert.deepEqual(await preflight(s),active.before);
    checks.push(['ACK denied: wrong journal, epoch, session, lost gate',q.attempt]);
    if(revoke?.progress){
     const expected=structuredClone(active.before);
     const row=expected.registry.journal.find(([id])=>id===op.id);
     const journal=JSON.parse(row[1]);
     assert.equal(domain,0);
     assert.equal(journal[10][0][13],1);
     journal[10][0][13]=2;
     row[1]=raw(journal);
     const extra=Object.fromEntries((await foreign(1)).map(([v,x])=>[physical(v),x]));
     const images=await revoke.progress({name:'registry',store:'journal',key:op.id,value:row[1],replace:true},{...active.before,...extra});
     assert.equal(raw(images),raw([{...active.before,...extra},{...expected,...extra}]));
     await assert.rejects(op.execute(q),/recovery: inventory/);
     assert.equal(h.snapshot(),before);
     await same();
     assert.equal(raw(await call(s.handle,'scan')),raw(expected));
     await foreign(1);
     checks.push(['wrong progress denied before prepare',domain]);
     return {revoked:true};
    }
    if(typeof revoke==='function'){
     // Disposable intervention after valid full P and allocation, before prepare.
     const name=physical(vaults(1)[domain]),expected=structuredClone(active.before);
     const [[key]]=expected[name].receipt;
     expected[name].receipt=[];
     const extra=Object.fromEntries((await foreign(1)).map(([v,x])=>[physical(v),x]));
     const images=await revoke({name,store:'receipt',key,value:null},{...active.before,...extra});
     assert.equal(raw(images),raw([{...active.before,...extra},{...expected,...extra}]));
     await assert.rejects(op.execute(q),/recovery: inventory/);
     assert.equal(h.snapshot(),before);
     await same();
     assert.equal(raw(await call(s.handle,'scan')),raw(expected));
     await foreign(1);
     checks.push(['missing receipt denied before prepare',domain,key]);
     return {revoked:true};
    }
    if(revoke){
     await call(s.handle,'revoke');
     await assert.rejects(op.execute(q),/niet meer geldig/);
     assert.equal(h.snapshot(),before);
     await same();
     await unlock(s);await s.page.close();
     const reader=await acquire(1,null,true);
     await lock(reader);
     try{
      await call(reader.handle,'open');
      assert.deepEqual(await call(reader.handle,'scan'),active.before);
      await foreign(1);
     }finally{await unlock(reader);await reader.page.close();}
     return {revoked:true};
    }
    return op.execute(q);
   });
   if(revoke){
    assert(result.revoked);
    assert.deepEqual(snapshot().events.slice(count).map(x=>JSON.parse(x)[6]),['allocate']);
    return;
   }
   assert(result.committed);
   const trail=snapshot().events.slice(count).map(JSON.parse);
   assert.deepEqual(trail.map(e=>e[6]),['allocate','prepare','approve','dispatch','observe']);
   assert(trail.every(e=>e[8]===sessions.get(1).session&&e[9]===op.id));
   assert.equal(trail[3][11],ack);
   assert.equal(trail[3][13][1],'registry');
   assert.equal((await verify()).outstanding,null);
   checks.push(['separate '+(ack==='stage-ack'?'stage':'commit')+' ACK',trail[3][12]]);
  }finally{halted=true;}
 }
 // Isolated fixture preparation only. Never exposed to the observer or host.
 async function prepareFault(kind,mutate){
  assert(kind.length<=longestSetup.length,'unpriced setup note');
  assert(recovery&&pending&&!pending.started&&pending.s.page.isClosed());
  const {prior,successor,terminal}=pending;
  const owner=pending.s.i,databases=()=>nativeFault(ctx,origin,null,catalogImage(baseline));
  const baseline=[JSON.parse(terminal==='abort'?prior:successor),vaults(3-owner).map(v=>[v,f.db.get(v)])];
  const [image,other]=structuredClone(baseline);
  let name,store,key,value=null;
  if(kind==='both'){
   for(const [dbName,db] of [[physical(vaults(owner)[0]),image[physical(vaults(owner)[0])]],[physical(other[0][0]),other[0][1]]]){
    const before=catalogImage([image,other]);
    const [old,after]=await mutate({name:dbName,store:'vault-record',key:'current',value:null},before);
    assert.deepEqual(old,before);
    db['vault-record']=[];
    assert.deepEqual(after,catalogImage([image,other]));
   }
   pending.changed=true;
   return raw([image,other]);
  }
  if(kind==='opposite'){
   // The database shows exactly the other hypothesis. One request per
   // changed row of the actual transaction, outside the read-only resolver.
   const wanted=JSON.parse(terminal==='abort'?successor:prior),bytes=raw([wanted,other]);
   h.scanAdmission(raw(baseline),bytes);
   for(const [dbName,db] of Object.entries(wanted))for(const [store,rows] of Object.entries(db)){
    const have=image[dbName][store],same=(a,b)=>raw(a)===raw(b);
    const changes=[...have.filter(([k])=>!rows.some(r=>same(r[0],k))).map(([k])=>[k,null,false]),
     ...rows.filter(r=>!have.some(x=>same(x,r))).map(([k,v])=>[k,v,have.some(x=>same(x[0],k))])];
    for(const [key,value,replace] of changes){
     await mutate({name:dbName,store,key,value,replace},catalogImage([image,other]));
    }
   }
   pending.changed=true;
   const [,after]=await mutate(null,catalogImage([wanted,other]));
   assert.equal(raw(after),raw(catalogImage([wanted,other])));
   checks.push(['synthetic setup',kind,terminal,1,hash(baseline),hash([wanted,other])]);
   return bytes;
  }
  if(kind==='mix-max'){
   // Both bounds at once, from the independent R7-D review: one row less
   // in the own vault, then 256 different rows in the store with the
   // longest name, together with exactly the allowed bytes.
   const seen=structuredClone(baseline),registry=()=>seen[0].registry,start=size(registry());
   store=Object.keys(image.registry).sort((a,b)=>b.length-a.length)[0];
   const own=physical(vaults(owner)[0]),steps=[[own,'vault-record','current',null]];
   for(let n=0;n<scanRows;n++){const id=String(n).padStart(3,'0');steps.push(['registry',store,'~'+id,id]);}
   const install=(target,rows)=>{for(const [db,table,key,value] of rows){
    const list=target[0][db][table];
    if(value===null)list.splice(list.findIndex(([k])=>k===key),1);else list.push([key,value]);
   }return target;};
   const draft=install(structuredClone(baseline),steps),room=scanGrowth-(size(draft[0].registry)-start),last=steps.at(-1);
   last[3]+='"'.repeat(Math.floor(room/2))+'x'.repeat(room%2);
   const full=install(structuredClone(baseline),steps),bytes=raw(full);
   assert.equal(size(full[0].registry)-start,scanGrowth);
   const state=raw([h.snapshot(),h.ledger()]),db=await databases();
   // One byte or one row more is refused before the first change.
   const over=structuredClone(full);over[0].registry[store].at(-1)[1]+='x';
   assert.throws(()=>h.scanAdmission(raw(baseline),raw(over)),/scan field|unbounded/);
   const extra=structuredClone(full),tail=extra[0].registry[store];
   tail.at(-1)[1]=tail.at(-1)[1].slice(0,-60);tail.push(['~zzz','']);
   assert.throws(()=>h.scanAdmission(raw(baseline),raw(extra)),/scan rows/);
   assert.deepEqual([raw([h.snapshot(),h.ledger()]),await databases()],[state,db]);
   h.scanAdmission(raw(baseline),bytes);
   for(const [db,table,key,value] of steps){
    await mutate({name:db,store:table,key,value},catalogImage(seen));
    install(seen,[[db,table,key,value]]);
   }
   pending.changed=true;
   assert.equal(raw(seen),bytes);
   checks.push(['synthetic setup',kind,terminal,1,hash(baseline),hash(seen)]);
   return bytes;
  }
  if(kind.startsWith('rows-')){
   // Many short rows stay far below the byte bound of the scan, but each
   // costs its own labels in the retained notes.
   name=physical(other[0][0]);store='source-cursor';
   const rows=other[0][1][store],n=scanRows+Number(kind==='rows-over'),ids=Array.from({length:n},(_,i)=>'r'+String(i).padStart(3,'0'));
   assert.equal(rows.length,0);
   rows.push(...ids.map(id=>[id,'']));
   const bytes=raw([image,other]);
   h.scanAdmission(raw(baseline),bytes);
   const seen=structuredClone(baseline);
   for(const key of ids){
    await mutate({name,store,key,value:''},catalogImage(seen));
    seen[1][0][1][store].push([key,'']);
   }
   pending.changed=true;
   assert.equal(raw(seen),bytes);
   checks.push(['synthetic setup',kind,terminal,1,hash(baseline),hash(seen)]);
   return bytes;
  }
  function catalogImage([own,others]){
   return {...own,...Object.fromEntries(others.map(([v,db])=>[physical(v),db]))};
  }
  if(kind.startsWith('scan-')){
   const [,side,action]=kind.split('-');
   const own=side==='index';
   name=own?'registry':physical(other[0][0]);
   store=own?'unresolved-index':'vault-record';
   const rows=own?image.registry[store]:other[0][1][store];
   const i=own?rows.findIndex(([v])=>v===vaults(owner)[0]):0;
   assert(i>=0);
   key=rows[i][0];
   const bytes=size(rows[i][1]);
   const literal='é😀"\\\n';
   const n=['growth','quotes'].includes(action)?bytes+300000:action==='shrink'?bytes-1:bytes;
   // Only quotes double again in every further string layer.
   const part=(action==='quotes'?'"':literal).repeat(Math.floor((n-2)/(action==='quotes'?2:size(literal)-2)));
   value=part+'x'.repeat(n-size(part));
   assert.equal(size(value),n);
   rows[i][1]=value;
   const before=raw(baseline),after=raw([image,other]);
   const plus=structuredClone([image,other]);
   (own?plus[0].registry[store]:plus[1][0][1][store])[i][1]+='x';
   const limit=Math.max(0,n-bytes),ledger=h.ledger(),prefix=h.snapshot(),db=await nativeFault(ctx,origin,null,catalogImage(baseline));
   assert.equal(h.scanAdmission(before,after,limit,n),limit);
   assert.throws(()=>h.scanAdmission(before,raw(plus),limit, n),/capacity/);
   assert.equal(h.ledger(),ledger);assert.equal(h.snapshot(),prefix);
   assert.deepEqual(await nativeFault(ctx,origin,null,catalogImage(baseline)),db);
   assert(!pending.started);
  }else if(kind.includes('-artifact')){
   const [action,type]=kind.split('/');
   const stores=type?[type==='stage'?'staged-candidate':'receipt']:['staged-candidate','receipt'];
   const missing=action==='missing-artifact';
   const possible=vaults(owner).flatMap(v=>stores.map(k=>[physical(v),k]));
   const opposite=JSON.parse(terminal==='abort'?successor:prior);
   // Prefer the actual transaction's artifact, also for the second vault.
   const changed=possible.find(([n,k])=>raw(image[n][k])!==raw(opposite[n][k]));
   const target=changed&&!!image[changed[0]][changed[1]].length===missing?changed:possible.find(([n,k])=>!!image[n][k].length===missing);
   if(!target)return {unreachable:missing?'absent':'present',rows:possible.map(([n,k])=>[n,k,image[n][k].length])};
   [name,store]=target;
   if(missing)key=image[name][store].pop()[0];
   else{
    if(action==='retained-artifact-original'){
     assert(changed&&opposite[name][store].length===1);
     [key,value]=opposite[name][store][0];
    }else{key=pending.event[9];value='unexpected';}
    image[name][store].push([key,value]);
   }
  }else if(kind.includes('-index/')){
   const [role,action]=kind.split('/');
   name='registry';store='unresolved-index';
   key=vaults(role==='own-index'?owner:3-owner)[0];
   const rows=image.registry[store],i=rows.findIndex(([v])=>v===key);
   if((action==='unexpected')===(i>=0))return {unreachable:i>=0?'present':'absent',rows:[[name,store,Number(i>=0),key]]};
   if(action==='missing')rows.splice(i,1);
   else{
    value=pending.event[12];
    if(i>=0)rows[i][1]=value;
    else{rows.push([key,value]);rows.sort(([a],[b])=>a<b?-1:1);}
   }
  }else if(['unknown-metadata','invalid-ledger','wrong-index','wrong-foreign-index'].includes(kind)){
   if(kind==='unknown-metadata'){
    name=physical(vaults(2)[0]);store='source-cursor';key=['unknown','unknown'];value='unknown';
    other[0][1][store].push([key,value]);
   }else{
    name='registry';store=kind==='invalid-ledger'?'source-intent':'unresolved-index';
    const rows=image.registry[store];
    const row=rows.find(([k])=>store==='source-intent'||k===vaults(kind==='wrong-index'?1:2)[0]);
    key=row[0];value=store==='source-intent'?'[]':rows.find(([k])=>k!==key)[1];
    row[1]=value;
   }
  }else if(kind==='artifact'||kind==='mixed'){
   name=physical(vaults(owner)[0]);store=kind==='artifact'?'staged-candidate':'receipt';
   const rows=image[name][store];
   assert.equal(rows.length,1);
   key=rows.pop()[0];
  }else if(kind==='foreign-index'||kind==='foreign-intent'){
   name='registry';store=kind==='foreign-index'?'unresolved-index':'source-intent';
   const rows=image.registry[store];
   const index=rows.findIndex(([v])=>store==='source-intent'||v===vaults(3-owner)[0]);
   assert(index>=0);
   key=rows.splice(index,1)[0][0];
  }else if(kind==='own-index'){
   name='registry';store='unresolved-index';key=vaults(owner)[0];
   const rows=image.registry[store],i=rows.findIndex(([v])=>v===key);
   if(i>=0)rows.splice(i,1);
   else{
    const opposite=JSON.parse(terminal==='abort'?successor:prior);
    value=opposite.registry[store].find(([v])=>v===key)[1];
    rows.push([key,value]);rows.sort(([a],[b])=>a<b?-1:1);
   }
  }else if(kind==='index'){
   name='registry';store='unresolved-index';key=vaults(1)[0];
   const rows=image.registry[store];
   if(terminal==='abort'){
    value=JSON.parse(successor).registry[store].find(([v])=>v===key)[1];
    rows.push([key,value]);rows.sort(([a],[b])=>a<b?-1:1);
   }else{
    const index=rows.findIndex(([v])=>v===key);
    assert(index>=0);rows.splice(index,1);
   }
  }else{
   const foreign=kind==='B'||kind==='growth';
   name=physical(vaults(foreign?3-owner:owner)[0]);store='vault-record';key='current';
   const db=foreign?other[0][1]:image[name];
   assert.equal(db[store].length,1);
   if(kind==='growth'){
    value=structuredClone(db[store][0][1]);
    value.snapshot.envelope+='x'.repeat(300000);
    db[store][0][1]=value;
   }else db[store]=[];
  }
  const bytes=raw([image,other]);
  if(accounting)h.scanAdmission(raw(baseline),bytes);
  assert.notEqual(bytes,raw(baseline));
  const catalog=catalogImage;
  const replace=kind.startsWith('scan-')||kind.endsWith('/wrong')||['growth','invalid-ledger','wrong-index','wrong-foreign-index'].includes(kind);
  pending.changed=true;
  const [before,after]=await mutate({name,store,key,value,replace},catalog(baseline));
  assert.equal(raw(before),raw(catalog(baseline)));
  assert.equal(raw(after),raw(catalog([image,other])));
  checks.push(['synthetic setup',kind,terminal,1,hash(baseline),hash([image,other])]);
  return bytes;
 }
 function checkFault(before){
  const {read,event}=pending;
  assert.equal(pending.classification,'blocked');
  const [observe,resolve]=JSON.parse(read).events.slice(2).map(JSON.parse);
  assert.equal(observe[13][4],'settled');
  assert.equal(resolve[13][6],'blocked');
  const objects=new Map(snapshot().objects),get=digest=>JSON.parse(objects.get(digest));
  const [,,,,,registry,owned,other]=observe[13];
  assert.deepEqual(owned.map(([v])=>v),event[10]);
  const image=Object.fromEntries([...owned].reverse().map(([v,d])=>[physical(v),get(d)]));
  assert.equal(raw([{...image,registry:get(registry)},get(other)]),before);
  checks.push(['settled blocked / exact before and after',hash(JSON.parse(before))]);
 }
 function report(label){
  if(pending?.read)pending.audit(pending.read);
  const extension=JSON.parse(pending?.read??pending?.denied??'null');
  const events=snapshot().events.map(JSON.parse);
  const bytes=Buffer.byteLength(h.snapshot())+Buffer.byteLength(raw(log));
  assert(bytes<=limits.bytes);
  const costs=samples.map(([point,start,n,extra,count],i)=>{
   const end=samples[i+1]?.[1]??bytes;
   assert(end-start<=extra);
   return [point,start,n,extra,count,end-start];
  });
  const setups=checks.filter(c=>c[0]==='synthetic setup');
  const metrics={controllerScans,readQuartets:events.filter(e=>e[11]==='resolve-readback'&&e[6]==='resolve').length,
   setupTransactions:setups.length,setupRequests:setups.length+setups.filter(c=>c[2]?.[2]==='swap').length,
   originalComparisons:checks.filter(c=>c[0]==='original comparison').length,
   sampledPeak:Math.max(bytes,...samples.map(s=>s[1])),reservedWorstCase:null};
  console.log('H1_MIX_NATIVE '+raw({label,bytes,checks,costs,metrics,events:events.length+(pending?.classification?0:extension?.events.length??0),
   dispatches:events.filter(e=>e[6]==='dispatch').length,frontier:frontier()[2],
   phases:events.filter(e=>e[6]==='dispatch').map(e=>e[11]),readFrontier:extension?.frontier,resolution:pending?.read&&extension.frontier}));
 }
 async function forbidden(changed,mode){
  const op=f.operation(2,changed);
  await f.operation(1).run('admission');
  await op.begin();
  const prior=await step(2,()=>active.before),name=physical(vaults(2)[0]);
  assert.deepEqual(prior[name]['source-receipt'],[]);
  assert.deepEqual(prior[name].receipt,[]);
  if(mode!=='committing'){
   fault=mode;
   assert.equal((await op.run('promote')).committed,false);
  }
  const before=snapshot(),rows=before.events.map(JSON.parse);
  const commits=rows.filter(e=>e[6]==='dispatch'&&e[11]==='promote');
  assert.equal(commits.length,Number(mode!=='committing'));
  if(commits.length){
   assert.deepEqual(commits[0][13][2].map(d=>d[0]).sort(),[
    ...(changed?['receipt','vault-record']:[]),'source-cursor','source-receipt'].sort());
   assert.equal(rows.at(-1)[13][1],mode);
   assert.equal((await verify()).outstanding,mode==='unknown'?commits[0][12]:null);
   const cut=structuredClone(before);
   cut.events.splice(-2);cut.checks.splice(-2);
   cut.frontier=[rows[0][3],cut.events.length-1,hash(rows.at(-3)),cut.events.length];
   await assert.rejects(h.verify(raw(cut)));
   const missing=structuredClone(before);
   missing.events.splice(-2,1);
   await assert.rejects(h.verify(raw(missing)));
  }
  // Exercise replay directly, independently of the halted controller.
  const s=sessions.get(2);
  await lock(s);
  try{
   assert.equal(raw(await preflight(s)),raw(prior));
   if(mode==='unknown')await assert.rejects(op.plan('abandon-register'),/overgangsbewijs/);
   else{
    const proposal=await op.plan('abandon-register');
    await assert.rejects(op.execute(proposal),/bronbewijs/);
   }
   assert.deepEqual(snapshot().events.slice(before.events.length).map(x=>JSON.parse(x)[6]),
    mode==='unknown'?[]:['allocate']);
   assert.deepEqual(snapshot().events.slice(0,before.events.length),before.events);
   assert.equal(raw(await preflight(s)),raw(prior));
   checks.push(['cancel denied',mode,hash(prior)]);
  }finally{await unlock(s);}
 }
 async function switchProfile(from,to,session){
  assert(overlap&&!busy&&!pending&&!halted);
  assert.equal(f.reg()['unresolved-index'].length,0);
  await drop(from);
  await bind(to,null,session);
 }
 async function rejectOwners(){
  await step(1,async()=>{
   for(const i of [1,0]){
    const page=await ctx.newPage();
    try{
     await page.goto(origin);
     await assert.rejects(page.evaluateHandle(realm,{profiles:f.profiles,index:i}),/bezet/);
     assert.deepEqual(await preflight(active.s),active.before);
     checks.push(['owner denied',i]);
    }finally{await page.close();}
   }
  });
 }
 async function graph(extended=false){
  const a=f.operation(1);
  await a.complete();
  const [v1,v2]=vaults(1);
  assert.equal(vaults(0)[0],v2);
  assert.notEqual(f.profiles[0].domains[0].domainRef,f.profiles[1].domains[1].domainRef);
  const scope=f.reg()['scope-anchor'][0][1],first=raw(f.db.get(v1));
  const oldVault=f.reg()['vault-anchor'].find(([k])=>k===v2)[1];
  await switchProfile(1,0,0);
  const c=f.operation(0,true,false);
  await c.complete();
  assert.equal(raw(f.db.get(v1)),first);
  await switchProfile(0,1,3);
  const next=f.operation(1,true,false,true);
  const heads=[scope,[v1,v2].map(v=>f.reg()['vault-anchor'].find(([k])=>k===v))];
  assert.deepEqual(heads[1].map(([,row])=>JSON.parse(row).at(-2)),[a.id,c.id]);
  await step(1,async()=>{
   const q=await next.plan('admission'),before=h.snapshot();
   assert.deepEqual(q.payload[10],heads);
   for(const [label,change] of [
    ...(extended?[['valid old physical',p=>p[10][1][1][1]=oldVault]]:[]),
    ['stale physical',p=>p[10][1][1][1]=null],
    ['missing scope',p=>p[10][0]=null],
    ['swapped heads',p=>p[10][1].reverse()],
    ['wrong baseline',p=>p[5][1][1]=p[5][0][1]],
    ['wrong revision',p=>p[10][1][1][1]=heads[1][1][1].replace(JSON.parse(heads[1][1][1]).at(-3),a.id)],
    ['wrong digest',p=>p[10][1][1][1]=heads[1][1][1].replace(JSON.parse(heads[1][1][1]).at(-1),'0'.repeat(64))]
   ]){
    const copy=structuredClone(q);change(copy.payload);
    assert.notDeepEqual(copy.payload,q.payload);
    await assert.rejects(next.execute(copy),/overgangsbewijs/);
    assert.equal(h.snapshot(),before);
    assert.deepEqual(await preflight(active.s),active.before);
    checks.push(['graph denied',label]);
   }
   assert((await next.execute(q)).committed);
  });
  for(const i of [0,1])for(const phase of ['stage','stage-ack'])await next.run(phase,i);
  await next.run('enter-committing');await next.finish();
  const w=JSON.parse(f.reg()['completion-witness'].find(([id])=>id===next.id)[1]);
  assert.deepEqual(w[10],JSON.parse(scope).slice(-3));
  assert.deepEqual(w[12].map(row=>row[11]),heads[1].map(([,x])=>JSON.parse(x).slice(-3)));
  await step(1,verify);
  if(extended)await step(1,async()=>{
   const proof=await verify(),original=h.snapshot();
   for(const id of [a.id,c.id]){
    const revisions=proof.allocationProof.allocations.filter(r=>r[1]===id&&r[3]==='journal-revision');
    assert(revisions.length);
    for(const [rev] of revisions){
     await assert.rejects(f.reserve(1,a.id,[[rev,'temporary-inspect',[0,0]]],'inspect'));
     assert.equal(h.snapshot(),original);
    }
    checks.push(['cross-kind inspect denied',id,revisions.length]);
   }
   await f.reserve(1,a.id,[[crypto.randomUUID(),'temporary-inspect',[0,0]]],'inspect');
   await auditCases([a.id,c.id,next.id],scope);
   assert.deepEqual(await preflight(active.s),active.before);
  });
 }
 async function auditCases(finalized,oldScope){
  const {auditHistory}=await import('../../js/core/h1/mix-history.js');
  const genesis=JSON.parse(snapshot().events[0])[13],objects=new Map(snapshot().objects);
  const read=k=>JSON.parse(objects.get(k));
  const audit=reg=>auditHistory({reg,live:new Map(),read,profiles:f.profiles,genesis,
   physical:new Map([...f.db].map(([v,x])=>[v,hash(x)])),finalized,abandoned:[]});
  // Physical map in this projection is addressed by digest.
  const actual=structuredClone(f.reg()),rows=actual['completion-witness'];
  const witness=n=>JSON.parse(rows.find(r=>r[0]===finalized[n])[1]);
  const pointer=(n,i)=>[witness(n)[12][i][12],finalized[n],hash(witness(n))];
  for(const [label,edit] of [
   ['fork',w=>w[12][1][11]=pointer(0,1)],
   ['cycle',w=>w[12][1][11]=pointer(2,1)],
   ['disconnected',w=>w[12][1][11]=null],
   ['stale scope',(_,r)=>r['scope-anchor'].find(x=>raw(x[0])===raw(witness(2).slice(3,6)))[1]=oldScope]
  ]){
   const reg=structuredClone(actual),w=witness(2);edit(w,reg);
   reg['completion-witness'].find(r=>r[0]===finalized[2])[1]=raw(w);
   await assert.rejects(audit(reg),label==='cycle'?/afsluitbewijs/:/historie/);
   checks.push(['audit denied',label]);
  }
  // Keep the terminal graph internally bound even for a wrong parent.
  for(const [label,parent] of [['correct',pointer(1,0)],['fork',pointer(0,1)],['disconnected',null]]){
   const reg=structuredClone(actual),w=witness(2),id=finalized[2];
   w[12][1][11]=parent;
   const digest=hash(w);
   reg['completion-witness'].find(r=>r[0]===id)[1]=raw(w);
   const progress=reg['completion-progress'].find(r=>r[0]===id),g=JSON.parse(progress[1]);
   g[5]=digest;progress[1]=raw(g);
   let updated=0;
   for(const store of ['scope-anchor','vault-anchor'])for(const row of reg[store]){
    const anchor=JSON.parse(row[1]);
    if(anchor.at(-2)===id){anchor[anchor.length-1]=digest;row[1]=raw(anchor);updated++;}
   }
   assert.equal(updated,3);
   if(label==='correct'){assert.deepEqual(reg,actual);await audit(reg);}
   else{
    assert.notDeepEqual(parent,pointer(1,0));
    // The error text is shared. Pin the caller of check to the physical comparison.
    await assert.rejects(audit(reg),e=>/historie/.test(e.message)&&/auditHistory .*mix-history.js:58:/.test(e.stack));
   }
   checks.push(['F1 physical parent',label,digest]);
  }
  await audit(actual);
 }
 async function retired(i,extended=false){
  const group=f.operation(i,true,false);
  await group.run('admission');
  await step(i,async()=>{
   await f.reserve(i,group.id,[[crypto.randomUUID(),'temporary-inspect',[0,0]]],'inspect');
   await f.reserve(i,group.id,[[crypto.randomUUID(),'journal-revision',[null,99]]]);
  });
  for(const k of vaults(i).keys())for(const phase of ['stage','stage-ack'])await group.run(phase,k);
  await group.run('enter-committing');await group.finish();
  if(extended)await step(i,async()=>{
   const denied=f.operation(i,true,false),plan=await denied.plan('admission');
   const retained=h.snapshot(),bad=structuredClone(plan);
   bad.payload[10][0]=null;
   await assert.rejects(denied.execute(bad),/overgangsbewijs/);
   assert.equal(h.snapshot(),retained);
   assert.deepEqual(await preflight(active.s),active.before);
   fault='deny-plan';
   assert.equal((await denied.execute(plan)).denied,true);
   const trail=snapshot().events.map(JSON.parse).filter(e=>e[12]===plan.attempt);
   assert.deepEqual(trail.map(e=>e[6]),['allocate','prepare','approve','observe']);
   assert.equal(trail.at(-1)[13][1],'not-dispatched');
   checks.push(['issued plan denied at approval',denied.id,plan.attempt]);
  });
  const original=h.snapshot(),c=snapshot(),events=c.events.map(JSON.parse);
  const proof=await verify();
  assert.equal(f.reg().journal.length,0);
  assert.equal(f.reg()['unresolved-index'].length,0);
  assert.equal(f.reg()['completion-witness'][0][0],group.id);
  const variants=[];
  const ids=proof.allocationProof.allocations.filter(row=>extended||row[1]===group.id);
  assert(ids.some(row=>row[3]==='temporary-inspect'));
  await step(i,async()=>{
   async function deny(label,edit){
    const rows=structuredClone(events);
    edit(rows);
    const copy=structuredClone(c);
    // Rebuild even the allocation backlinks. Authority remains the retained original.
    for(let n=1;n<rows.length;n++){
     const e=rows[n];e[4]=n;e[5]=hash(rows[n-1]);
     if(e[6]==='allocate')e[13][1]=[e[3],n-1,e[5],n];
    }
    copy.events=rows.map(raw);
    copy.frontier=[c.frontier[0],rows.length-1,hash(rows.at(-1)),rows.length];
    assert.notEqual(raw(copy),original);
    if(extended){
     variants.push([label,raw(copy)]);
     // Independent malformed synthetic originals for the pure verifier only.
     if(label==='suffix'){
      assert.equal((await verifyMixTransitionEvidence(raw(copy),raw(copy),h.prefix(),options)).status,'mix-transition-incomplete');
      checks.push(['incomplete prefix without denial observation',label]);
     }else await assert.rejects(verifyMixTransitionEvidence(raw(copy),raw(copy),h.prefix(),options),label);
     if(label!=='suffix')checks.push(['structural replay denied',label]);
    }
    await assert.rejects(h.verify(raw(copy)),/overgangsbewijs/);
    assert.equal(h.snapshot(),original);
    assert.equal(raw(await call(active.s.handle,'scan')),raw(active.before));
    await foreign(i);
    checks.push(['retained denial',label]);
   }
   for(const [n,e] of events.entries()){
    if(e[6]==='prepare'&&['stage-ack','commit-ack','domain-ack','record-delete-intent','acknowledge-deletion'].includes(e[11])){
     await deny('omit '+e[11]+' '+n,r=>r.splice(n,4));
     await deny('replace '+e[11]+' '+n,r=>r[n-1][13][0][0][0]=crypto.randomUUID());
     await deny('duplicate '+e[11]+' '+n,r=>r[n-1][13][0][0][0]=ids[1][0]);
    }
   }
   const n=events.findIndex(e=>e[6]==='prepare');
   if(extended){
    // Substitute an intermediate ACK consistently, including nested JSON,
    // inventory digests and every event backlink. It is structurally valid
    // but cannot replace the independent original.
    const at=events.findIndex(e=>e[6]==='prepare'&&e[11]==='stage-ack');
    const changed=substitute(c,events[at-1][13][0][0][0]);
    variants.push(['consistent replacement',changed]);
    const alternate=await verifyMixTransitionEvidence(changed,changed,h.prefix(),options);
    assert.equal(alternate.registryDigest,proof.registryDigest);
    assert.deepEqual(alternate.physicalDigests,proof.physicalDigests);
    await assert.rejects(h.verify(changed),/overgangsbewijs/);
    checks.push(['consistent replacement denied by original only',at]);
    const catalog=createProfileCatalog(f.profiles);
    const legacy=Object.fromEntries(['abandon-progress','completion-progress','completion-witness',
     'journal','scope-anchor','source-intent','unresolved-index','vault-anchor'].map(k=>[k,f.reg()[k]]));
    await verifyRetiredInventory(legacy,f.profiles.map(p=>catalog.resolve(p)));
    await assert.rejects(h.verify(raw(legacy)),/overgangsbewijs/);
    variants.push(['legacy',raw(legacy)]);
    await assert.rejects(verifyMixTransitionEvidence(raw(legacy),raw(legacy),h.prefix(),options));
    checks.push(['G4.5 retired inventory valid, original retained',hash(legacy)]);
    const donor=events.find(e=>e[6]==='prepare'&&e[11]==='admission')[13][11];
    if(donor.length>1)await deny('valid other domain row',r=>r[n][13][11][0]=donor[1]);
    await deny('missing object',r=>r[n][13][1]='0'.repeat(64));
    await deny('missing genesis',r=>r.shift());
    await verifyMixTransitionEvidence(original,original,h.prefix(),options);
   }
   for(const [label,edit] of [
    ['reorder',r=>r.splice(n,2,r[n+1],r[n])],['suffix',r=>r.pop()],
    ['terminal only',r=>r.splice(1,r.length-5)],['foreign scope',r=>r[n][7][0]=crypto.randomUUID()],
    ['foreign owner',r=>r[n][8]=crypto.randomUUID()],['foreign attempt',r=>r[n][12]=crypto.randomUUID()],
    ['foreign vault',r=>r[n][10][0]=crypto.randomUUID()],['foreign domain',r=>r[n][13][11][0][1]=raw(['foreign'])],
    ['unknown kind',r=>r[n][6]='unsupported']
   ])await deny(label,edit);
   assert.deepEqual(await preflight(active.s),active.before);
  });
  // Keep the retired prefix as a distinct trust boundary. Subsequent
  // admission and readback use the real host capture at that point.
  if(extended){
   retiredGate=async (point,s,inventory)=>{
    const current=h.snapshot();
    const intact=await verify();
    assert.equal(intact.status,point==='admission'?'mix-transition-incomplete':'mix-transition-evidence-verified');
    for(const [label,candidate] of variants){
     const full=JSON.parse(current),bad=JSON.parse(candidate);
     if(bad.events){
      full.events.splice(0,events.length,...bad.events);
      if(point==='projection')assert.notEqual(candidate,original);
     }
     const offered=point==='projection'||!bad.events?candidate:raw(full);
     await assert.rejects(h.verify(offered),e=>/overgangsbewijs/.test(e.message)&&/mix-transition-evidence.js:38:/.test(e.stack));
     assert.equal(h.snapshot(),current);
     assert.deepEqual(await call(s.handle,'scan'),inventory);
     await foreign(s.i);
     checks.push(['original comparison',point,label]);
    }
   };
   await step(i,()=>retiredGate('projection',active.s,active.before));
  }
  checks.push(['retired allocations',ids.map(([id,,,kind,slot])=>[id,kind,slot])]);
  if(i===1){await drop(1);await bind(0);}
  const next=f.operation(i===1?0:2,false);
  await next.run('admission');
  retiredGate=undefined;
  await revision(next,ids[0][0],1,'enter-committing',ids.slice(1).map(row=>row[0]),i===1?0:2);
  await next.finish();
 }
 async function aborted(){
  const op=f.operation(1);
  fault='abort';
  assert.equal((await op.run('admission')).committed,false);
  const original=h.snapshot(),c=snapshot(),proof=await verify();
  assert.equal(JSON.parse(c.events.at(-1))[13][1],'abort');
  // Controller stays halted. Only pure replay may examine a continuation.
  await assert.rejects(op.run('admission'),/blocked/);
  const allocation=JSON.parse(c.events[1]);
  async function replay(id){
   const copy=structuredClone(c),e=structuredClone(allocation);
   e[4]=c.events.length;e[5]=c.frontier[2];e[11]='inspect';e[12]=crypto.randomUUID();
   e[13]=[[[id,'temporary-inspect',[0,0]]],c.frontier];
   copy.events.push(raw(e));copy.frontier=[e[3],e[4],hash(e),e[4]+1];
   return verifyMixTransitionEvidence(raw(copy),raw(copy),h.prefix(),options);
  }
  for(const [id,,,kind] of proof.allocationProof.allocations){
   await assert.rejects(replay(id));checks.push(['aborted reuse denied',kind,id]);
  }
  await replay(crypto.randomUUID());
  assert.equal(h.snapshot(),original);
  const s=sessions.get(1);await lock(s);
  try{await preflight(s);}finally{await unlock(s);}
 }
 async function capacity(){
  await step(1,async()=>{
   const original=h.snapshot(),prefix=h.prefix(),c=snapshot(),[owner,scope]=c.sessions[1];
   const replay=()=>verifyMixTransitionEvidence(raw(c),raw(c),prefix,options);
   let intent;
   function add(fresh){
    const seq=c.events.length,id=crypto.randomUUID();
    if(fresh)intent=id;
    const batch=[[id,fresh?'intent':'temporary-inspect',[null,0]]];
    const e=['pwa-core','h1-mix-fixture-event',1,c.frontier[0],seq,c.frontier[2],
     'allocate',scope,owner,intent,vaults(1),fresh?'plan':'inspect',crypto.randomUUID(),[batch,c.frontier]];
    c.events.push(raw(e));c.frontier=[e[3],seq,hash(e),seq+1];
   }
   for(let n=0;n<limits.intents;n++)add(true);
   assert.equal((await replay()).allocationProof.intentCount,limits.intents);
   const saved=c.frontier;add(true);await assert.rejects(replay());
   c.events.pop();c.frontier=saved;intent=JSON.parse(c.events.at(-1))[9];
   while(c.events.length<limits.events)add(false);
   assert.equal((await replay()).eventCount,limits.events);
   const measured=size(c);add(false);await assert.rejects(replay(),/overgangsbewijs/);
   checks.push(['structural limits',limits.intents,limits.events,measured]);
   for(const [phase,count] of [['reserve',7],['dispatch',6]]){
    const bytes=Buffer.byteLength(original)+size(log),events=limits.events-count;
    // Count actual UTF-8 bytes of a synthetic canonical continuation,
    // streamed as chunks to avoid holding another 128 MiB in memory.
    const chunk=raw(['synthetic','é'.repeat(524270)]);
    let extra=0;
    while(limits.bytes-bytes-extra>=size(chunk)+2)extra+=size(chunk);
    extra+=size('x'.repeat(limits.bytes-bytes-extra-2));
    assert.equal(bytes+extra,limits.bytes);
    budget(bytes,events,extra,count);
    assert.throws(()=>budget(bytes,events,extra+1,count),/capacity/);
    assert.throws(()=>budget(bytes,events+1,extra,count),/capacity/);
    checks.push(['budget exact and +1',phase,bytes,limits.bytes-bytes,events,count]);
   }
   assert.equal(h.snapshot(),original);
   assert.deepEqual(await preflight(active.s),active.before);
  });
 }
 async function reservations(){
  const a=crypto.randomUUID(),b=crypto.randomUUID(),x=crypto.randomUUID();
  const batch=(id,v)=>[[id,'intent',[null,0]],[v,'prepared-revision',[null,0]]];
  await step(1,()=>f.reserve(1,a,batch(a,x)));
  await step(2,async()=>{
   const original=h.snapshot();
   for(const [label,list] of [['reserved',batch(b,x)],['duplicate',batch(b,b)],
    ['unknown',[[b,'unsupported',[null,0]]]],['missing',[]]]){
    await assert.rejects(f.reserve(2,b,list));
    assert.equal(h.snapshot(),original);
    assert.deepEqual(await preflight(active.s),active.before);
    checks.push(['reservation denied',label]);
   }
   await f.reserve(2,b,batch(b,crypto.randomUUID()));
   assert.deepEqual(await preflight(active.s),active.before);
  });
 }
 async function chain(mode,changed,groupFirst=false){
  const i=overlap?0:2;
  if(groupFirst){
   await f.operation(overlap?1:2,true,false).complete();
   assert.deepEqual(f.db.get(vaults(i)[0])['source-cursor'],[]);
   assert.deepEqual(f.db.get(vaults(i)[0])['source-receipt'],[]);
  }
  if(overlap)await switchProfile(1,0,0);
  async function challenge(op,phase){
   await step(i,async()=>{
    const q=await op.plan(phase),original=h.snapshot();
    const admission=phase==='admission';
    if(donor){
     const copy=structuredClone(q);
     if(admission){
      const old=snapshot().events.map(JSON.parse).find(e=>e[9]===first.id&&e[6]==='prepare');
      copy.payload[8]=old[13][8];
      assert.notEqual(copy.payload[8],q.payload[8]);
     }else copy.payload[18][0]=JSON.parse(h.prefix()).frontier;
     await assert.rejects(op.execute(copy),/testhost/);
     assert.equal(h.snapshot(),original);
     checks.push(['M12 stale valid '+(admission?'binding':'frontier'),phase]);
    }
    const cases=admission?['previewDrift','binding']:['badCopy','badProof','frontier'];
    for(const key of [...cases,'markerDrift','publication']){
     const copy=structuredClone(q),saved=f.control[key];
     if(key==='binding')copy.payload[8]=copy.payload[7];
     else if(key==='frontier')copy.payload[18][0][1]--;
     else f.control[key]=true;
     try{await assert.rejects(op.execute(copy),/testhost/);}
     finally{if(key in f.control)f.control[key]=saved;}
     assert.equal(h.snapshot(),original);
     assert.deepEqual(await preflight(active.s),active.before);
     checks.push(['denied',phase,key]);
    }
    assert((await op.execute(q)).committed);
   });
  }
  const first=f.operation(i,mode!=='unchanged'&&mode!=='unchangedPrepared');
  const cancel=['prepared','unchangedPrepared','ahead','staged'].includes(mode);
  if(cancel){
   await first.run('admission');
   if(['ahead','staged'].includes(mode))await first.run('stage');
   if(mode==='staged')await first.run('stage-ack');
   await challenge(first,'abandon-register');
   for(const phase of sourcePaths[mode].slice(1))await first.run(phase);
   const trail=snapshot().events.map(JSON.parse).filter(e=>e[6]==='dispatch'&&e[9]===first.id);
   assert.deepEqual(trail.map(e=>e[11]),['admission',...(['ahead','staged'].includes(mode)?['stage']:[]),
    ...(mode==='staged'?['stage-ack']:[]),...sourcePaths[mode]]);
  }else await first.complete();
  const v=vaults(i)[0],db=()=>f.db.get(v);
  const metadata=()=>raw([db()['source-cursor'],db()['source-receipt']]);
  const prior=metadata(),archive=raw(f.reg()['abandon-archive']);
  assert.equal(f.reg()['abandon-archive'].length,Number(cancel));
  assert.equal(db()['source-cursor'].length,Number(!cancel));
  if(overlap)await switchProfile(0,1,3);
  const group=f.operation(overlap?1:2,true,false,overlap);
  await group.complete();
  assert.equal(metadata(),prior);
  if(overlap)await switchProfile(1,0,4);
  const activeBefore=raw(db()['vault-record']);
  const next=f.operation(i,changed,true,overlap);
  await challenge(next,'admission');
  if(changed){await next.run('stage');await next.run('stage-ack');}
  await next.run('enter-committing');await next.finish();
  assert.equal(raw(db()['vault-record'])!==activeBefore,changed);
  assert.notEqual(metadata(),prior);
  assert.equal(raw(f.reg()['abandon-archive']),archive);
  assert.equal(f.reg()['unresolved-index'].length,0);
  const proof=await step(i,verify);
  for(const op of [first,group,next])assert(proof.allocationProof.excludedIds.includes(op.id));
  if(donor)await step(i,async()=>{
   const original=h.snapshot(),copy=snapshot(),n=copy.checks.length;
   assert(n>0);
   for(let j=0;j<n;j++){
    const partial=structuredClone(copy);partial.checks.splice(j,1);
    await assert.rejects(h.verify(raw(partial)),/overgangsbewijs/);
    await assert.rejects(verifyMixTransitionEvidence(raw(partial),raw(partial),h.prefix(),options));
   }
   assert.equal(h.snapshot(),original);
   assert.deepEqual(await preflight(active.s),active.before);
   checks.push(['M12 missing source check positions',Array.from({length:n},(_,j)=>j)]);
  });
  checks.push(['chain',first.id,group.id,next.id,hash(prior),hash(metadata()),hash(archive)]);
 }
 async function priorCancel(changed){
  const a=f.operation(2,changed);
  await f.operation(1).run('admission');await a.begin();
  fault='revoke';
  await assert.rejects(a.run('promote'),/owner lost/);
  assert.equal(await resolve(),'prior');
  await inspect();
  const original=h.snapshot(),before=snapshot();
  const promotions=before.events.map(JSON.parse).filter(e=>e[6]==='dispatch'&&e[11]==='promote');
  assert.equal(promotions.length,1);
  assert.equal(hash(promotions[0]),pending.link);
  const s=sessions.get(2);
  await lock(s);
  try{
   const actual=await preflight(s);
   assert.equal(raw(actual),pending.prior);
   assert.equal(actual.registry['abandon-witness'].length,0);
   assert.equal(actual.registry['unresolved-index'].length,3);
   await assert.rejects(a.plan('abandon-register'),/recovery: owner/);
   assert.equal(h.snapshot(),original);
   assert.deepEqual(await preflight(s),actual);
   checks.push(['prior promotion cancellation allocation denied',pending.link]);
  }finally{await unlock(s);}
 }
 async function ordinaryIndex(phase,own,wrong,mutate){
  const a=f.operation(1),b=f.operation(2);
  await b.run('admission');
  if(phase==='stage')await a.run('admission');
  const original=h.snapshot(),catalog={...expected(1),...expected(2)};
  const store='unresolved-index',key=vaults(own?1:2)[0],rows=catalog.registry[store];
  const other=rows.find(([v])=>v!==key)?.[1]??JSON.parse(b.current())[3];
  const value=wrong?other:null;
  const [before,after]=await mutate({name:'registry',store,key,value,replace:true},catalog);
  assert.deepEqual(before,catalog);
  const target=structuredClone(before),index=target.registry[store],n=index.findIndex(([v])=>v===key);
  assert(n>=0);
  if(wrong)index[n][1]=value;else index.splice(n,1);
  assert.deepEqual(after,target);
  await assert.rejects(a.run(phase),assert.AssertionError);
  assert.equal(h.snapshot(),original);
  for(const [i,s] of sessions){
   await lock(s);
   try{assert.deepEqual(await call(s.handle,'scan'),{...expected(i),registry:target.registry});}
   finally{await unlock(s);}
  }
  checks.push(['synthetic setup',phase,own?'own':'foreign',1,hash(before),hash(after)]);
 }
 // Each destructive probe gets an independent IDB replica of this exact
 // native prefix. No restore writes, no owner transfer, no new host events.
 async function challengeRoute(route,context,rows){
  const {mode,path,prefix}=route,source=!mode.startsWith('group'),i=mode==='group2'?1:2;
  const lineage=overlap?0:2;
  if(overlap)await switchProfile(1,0,0);
  for(let n=0;n<2;n++){
   const cancel=f.operation(lineage);
   for(const phase of ['admission','abandon-register','abandon-retire'])await cancel.run(phase);
  }
  await f.operation(lineage,false).complete();
  if(overlap)await switchProfile(0,1,3);
  const prior=snapshot().events.map(JSON.parse).find(e=>e[11]==='abandon-register'&&e[6]==='prepare')[13][18][0];
  const b=f.operation(3-i);
  await b.run('admission');
  const op=f.operation(i,!mode.startsWith('unchanged'),source,overlap);
  for(const phase of prefix)await op.run(phase);
  for(const [at,args] of path.entries()){
   const id=mode+'-'+at+'-'+args[0],original=h.snapshot();
   const base={...expected(1),...expected(2)};
   async function probe(name,store,row,value,kind){
    const isolated=await context();
    try{
     const owners=new Map();
     for(const j of [1,2]){
      const s=await acquire(j,base,false,undefined,isolated);
      owners.set(j,s);
      await lock(s);
      try{await call(s.handle,'open');assert.deepEqual(await call(s.handle,'scan'),expected(j));}
      finally{await unlock(s);}
     }
     const target=structuredClone(base),list=target[name][store],key=list[row][0];
     const swap=kind==='swap'?list[1][0]:undefined;
     if(swap!==undefined)list[1][1]=list[0][1];
     if(value===null)list.splice(row,1);else list[row][1]=value;
     assert.notDeepEqual(base,target);
     const [before,after]=await nativeFault(isolated,origin,{name,store,key,value,replace:true,swap},base);
     assert.deepEqual(before,base);assert.deepEqual(after,target);
     const s=owners.get(i);
     await lock(s);
     try{
      const boundary=name==='registry'||Object.hasOwn(expected(i),name)?'matchInventory':'foreign';
      await assert.rejects(preflight(s,owners),e=>e instanceof assert.AssertionError&&e.stack.includes('at '+boundary+' '));
      checks.push(['synthetic setup',id,[store,row,kind,boundary],1,hash(before),hash(after)]);
     }finally{await unlock(s);}
     for(const [j,owner] of owners){
      await lock(owner);
      try{
       const seen=await call(owner.handle,'scan');
       for(const k of Object.keys(expected(j)))assert.deepEqual(seen[k],target[k]);
      }finally{await unlock(owner);}
     }
     assert.equal(h.snapshot(),original);
    }finally{await isolated.close();}
   }
   const index=base.registry['unresolved-index'];
   for(const [n,[key]] of index.entries()){
    const role=vaults(i).includes(key)?'own':'foreign';
    await probe('registry','unresolved-index',n,null,role+' missing');
    await probe('registry','unresolved-index',n,index.find(([v])=>v!==key)?.[1]??b.id,role+' wrong');
   }
   for(const store of ['source-cursor','source-receipt','abandon-archive']){
    const name=store==='abandon-archive'?'registry':physical(vaults(lineage)[0]);
    if(base[name][store].length===2)
     await probe(name,store,0,base[name][store][1][1],'swap');
    for(const [n,[,value]] of base[name][store].entries()){
     await probe(name,store,n,null,'missing');
     const other=base[name][store].find(r=>r[1]!==value)?.[1]??rows[store][0][1];
     await probe(name,store,n,other,'substitution');
    }
   }
   if(source)await step(i,async()=>{
    const q=await op.plan(...args),start=h.snapshot();
    for(const kind of ['publication','markerDrift',...(args[0]==='admission'?['previewDrift']:[]),
     ...(args[0]==='abandon-register'?['foreign frontier']:[])]){
     const copy=structuredClone(q),saved=f.control[kind];
     if(kind==='foreign frontier'){
      assert.notDeepEqual(copy.payload[18][0],prior);
      copy.payload[18][0]=prior;
     }else f.control[kind]=kind==='publication'?null:true;
     try{await assert.rejects(op.execute(copy),/testhost/);}
     finally{if(kind in f.control)f.control[kind]=saved;}
     assert.equal(h.snapshot(),start);
     assert.deepEqual(await preflight(active.s),active.before);
     checks.push(['prepare refused',id,kind]);
    }
    assert((await op.execute(q)).committed);
   });
   else assert((await op.run(...args)).committed);
  }
  await verify();
 }
 async function unknownStore(context,location){
  const isolated=await context(),original=h.snapshot();
  try{
   const i=location===2?2:1,base=expected(i),name=location<0?'registry':physical([...f.db.keys()][location]);
   const s=await acquire(i,base,false,undefined,isolated);
   const inspect=seed=>s.page.evaluate(({name,image,seed})=>new Promise((resolve,reject)=>{
    const req=indexedDB.open(name==='registry'?'pwa-core-h1-v1-registry':name,1);
    req.onupgradeneeded=()=>{
     if(!seed)return req.transaction.abort();
     for(const [k,rows] of Object.entries({...image,unknown:[]})){
      const store=req.result.createObjectStore(k);
      for(const [key,value] of rows)store.add(value,key);
     }
    };
    req.onerror=()=>reject(req.error);
    req.onsuccess=()=>{
     const db=req.result,tx=db.transaction([...db.objectStoreNames]),result={};
     tx.onabort=()=>reject(tx.error);
     tx.oncomplete=()=>{db.close();resolve(result);};
     for(const k of db.objectStoreNames){
      result[k]=[];
      const cursor=tx.objectStore(k).openCursor();
      cursor.onsuccess=()=>{
       const c=cursor.result;
       if(c){result[k].push([c.key,c.value]);c.continue();}
      };
     }
    };
   }),{name,image:base[name],seed});
   const before=await inspect(true);
   assert.deepEqual(before,{...base[name],unknown:[]});
   await lock(s);
   try{await assert.rejects(call(s.handle,'open'),/MIX CAS/);}finally{await unlock(s);}
   assert.deepEqual(await inspect(false),before);
   assert.equal(h.snapshot(),original);
   await step(i,async()=>assert.deepEqual(active.before,base));
   checks.push(['extra store at open',name,hash(before)]);
  }finally{await isolated.close();}
 }
 async function shortage(){
  const baseline=await image(),count=measure();
  await assert.rejects(f.operation(1).run('admission'),/capacity/);
  assert.equal(pressure.prefix,h.snapshot());
  assert.equal(pressure.log,raw(log));
  assert.equal(count,measure());
  assert.deepEqual(await image(),baseline);
  assert(!spent&&!consumedRead&&!pending&&!extension);
  const c=snapshot(),last=JSON.parse(c.events.at(-1));
  assert.equal(last[6],pressure.point==='reserve'?'genesis':'approve');
  return {point:pressure.point,mask:pressure.mask,padding:pressure.padding,peak:pressure.peak,last:last[6],
   dispatches:count,before:hash(baseline),after:hash(await image())};
 }
 async function secondBlocked(){
  const first=h.snapshot(),db=await image(),count=measure(),state=h.recheckStatus();
  const c=JSON.parse(first),rows=c.events.slice(-4);
  for(const suffix of [[],rows.slice(1),[...rows,...rows],[...rows,...rows,...rows],
   [...rows].reverse(),rows.map(x=>x.replace(pending.link,'0'.repeat(64)))]){
   const offered=raw({...c,events:[...c.events.slice(0,-4),...suffix]});
   assert.throws(()=>h.beginRecheck(offered,[]),/history/);
   assert.equal(h.recheckStatus(),state);
   assert.equal(h.snapshot(),first);
  }
  assert.equal(await reexamine(),'blocked');
  const frozen=h.recheckStatus(),receipt=consumedRead,chain=extension.candidate;
  assert.equal(JSON.parse(frozen).result,'blocked');
  assert.equal((await auditExtension()).result,'blocked');
  assert.throws(()=>h.beginRecheck(chain,[]),/consumed/);
  await assert.rejects(reexamine(),/no new settlement/);
  assert.equal(h.recheckStatus(),frozen);
  assert.equal(extension.candidate,chain);
  assert.equal(consumedRead,receipt);
  assert.equal(h.snapshot(),first);
  assert.deepEqual(await image(),db);
  assert.equal(measure(),count);
 }
 async function revokedRead(point,foreignFact){
  const before=h.snapshot();
  const db=await image(),count=measure();
  const conflict=String(point).startsWith('conflict');
  if(foreignFact){
   assert.notEqual(foreignFact[0],pending.link);
   assert.throws(()=>h.checkFactScope(foreignFact),/foreign settlement/);
   assert(!spent&&!consumedRead&&!extension);
   assert.equal(h.snapshot(),before);
  }
  await assert.rejects(reexamine(capacityLimits,point),conflict?/contradictory settlement/:/niet meer geldig/);
  if(conflict){
   const state=h.recheckStatus(),[original,fact]=JSON.parse(JSON.parse(state).contradiction);
   assert.throws(()=>h.beginRecheck(before,[]),/permanent contradiction/);
   assert.equal(h.recheckStatus(),state);
   h.checkFactScope(fact);
   assert.equal(original,pending.terminal);
   assert.notEqual(fact[5],original);
  }
  assert(spent&&consumedRead&&!extension);
  assert.equal(h.snapshot(),before);
  await assert.rejects(reexamine(),/no new settlement/);
  assert.equal((await h.verify(before)).outstanding,pending.event[12]);
  assert.deepEqual(await image(),db);
  assert.equal(measure(),count);
  if(conflict){
   assert.throws(()=>h.checkHistory(before),/permanent contradiction/);
   return JSON.parse(JSON.parse(h.recheckStatus()).contradiction)[1];
  }
 }
 function rejectSwap(other){
  const record=auditRecords.get(other.auditExtension);
  assert(record&&record!==extension.record);
  assert.throws(()=>auditSettlement(extension.first,{...extension,record},
   JSON.parse(extension.retained),settlementWitness,realmId),/settlement record mismatch/);
 }
 // R3 job 156128863685 fixed before this run. Exercise the actual
 // reservation path with one unit less available, not just its arithmetic.
 async function boundedRace(bound){
  const before=h.snapshot(),db=await image(),count=measure();
  for(let mask=1;mask<16;mask++){
   const short=bound.map((n,k)=>n-Number(!!(mask&(1<<k))));
   await assert.rejects(reexamine(short),/capacity/);
   assert(!spent&&!consumedRead&&!extension&&!busy);
   assert.equal(h.snapshot(),before);
   assert.equal(measure(),count);
   assert.deepEqual(await image(),db);
  }
  const result=await race(bound);
  assert.deepEqual(extension.budget,bound);
  return result;
 }
 const measure=()=>snapshot().events.map(JSON.parse).filter(e=>e[6]==='dispatch').length;
 const fullImage=()=>image();
 const image=()=>nativeFault(ctx,origin,null,{...expected(1),...expected(2)});
 const alter=kind=>prepareFault(kind,async(change,catalog)=>{
  const result=await nativeFault(ctx,origin,change,catalog);
  return change===null?[null,result]:result;
 });
 return {state:()=>[h.snapshot(),h.ledger(),raw(log),measure(),h.prefix()],measuring:()=>h.meter('read'),contradiction:()=>pending?.contradiction,measure,image,shortage,secondBlocked,drift:async()=>{pending.drift=await alter('own');},boundedRace,race,events:()=>snapshot().events.map(JSON.parse),alter,rejectSwap,diagnoseNative,diagnoseClassification,revokedRead,reexamine,auditExtension,unknownStore,challengeRoute,ordinaryIndex,setDonor:x=>{donor=x;},aborted,capacity,priorCancel,chain,retired,reservations,graph,switchProfile,rejectOwners,forbidden,prepareFault,checkFault,between:fn=>{interleave=fn;},inspect,acknowledge,operation:f.operation,sourceCycle,resolve,report,inject:value=>{fault=value;},
  revision,tamper};
 async function revision(op,id,ordinal,phase,alsoReject=[],owner=2){
   const old=await verify();
   assert(old.allocationProof.allocations.some(([v,intent,,kind])=>intent===op.id&&kind==='intent'&&v===intent));
   const slot=[null,ordinal];
   await step(owner,async()=>{
    for(const usedId of [id,...alsoReject]){
     assert(old.allocationProof.excludedIds.includes(usedId));
     const original=h.snapshot();
     await assert.rejects(op.reserveId(usedId,ordinal));
     assert.equal(h.snapshot(),original);
     assert.deepEqual(await preflight(active.s),active.before);
    }
   });
   // The actual next CAS must succeed with a fresh ID in the identical slot.
   await op.run(phase);
   const fresh=JSON.parse(op.current())[4];
   const {allocationProof:proof}=await verify();
   assert(!old.allocationProof.excludedIds.includes(fresh));
   assert(proof.excludedIds.includes(fresh));
   const rows=proof.allocations.filter(([v])=>v===fresh);
   assert.equal(rows.length,1);
   const allocations=snapshot().events.map(JSON.parse).filter(e=>e[6]==='allocate');
   const issued=allocations.at(-1);
   assert.deepEqual(issued[13][0],[[fresh,'source-intent-revision',slot]]);
   assert.deepEqual(rows[0],[fresh,op.id,issued[12],'source-intent-revision',slot]);
   checks.push(['F2 collision / fresh CAS',id,op.id,slot,fresh]);
   return fresh;
  }
  async function tamper(){
   const c=snapshot(),idx=c.events.findIndex(x=>JSON.parse(x)[11]==='stage-ack');
   assert(idx>0);
   c.events.splice(idx,1);
   for(let n=idx;n<c.events.length;n++){
    const e=JSON.parse(c.events[n]);e[4]=n;e[5]=hash(JSON.parse(c.events[n-1]));c.events[n]=raw(e);
   }
   c.frontier=[c.frontier[0],c.events.length-1,hash(JSON.parse(c.events.at(-1))),c.events.length];
   await assert.rejects(h.verify(raw(c)));
   await step(1,verify);
  }
}

// Each fault uses a fresh context. Stop at the first occurrence of the
// selected phase, leaving B live throughout the original and recovery reads.
export const recoverySteps=['admission','stage-ack','enter-committing','promote','commit-ack',
 'domain-ack','complete','finalize','record-delete-intent','acknowledge-deletion','retire'];
// One out-of-band fault in a disposable context after terminal and owner loss.
// This is neither an atomicity failure nor part of the read-only resolver.
async function nativeFault(ctx,origin,change,catalog){
 const page=change===null?ctx.pages()[0]:await ctx.newPage();
 try{
  if(change!==null)await page.goto(origin);
  // Independent test instrumentation, never an input to settlement.
  const snapshot=()=>page.evaluate(async layout=>{
   const result={};
   for(const [name,stores] of layout){
    result[name]=await new Promise((resolve,reject)=>{
     const open=indexedDB.open(name==='registry'?'pwa-core-h1-v1-registry':name,1);
     open.onupgradeneeded=()=>open.transaction.abort();
     open.onerror=()=>reject(open.error);
     open.onsuccess=()=>{
      const db=open.result,tx=db.transaction(stores,'readonly');
      const image=Object.fromEntries(stores.map(k=>[k,[]]));
      tx.onabort=()=>{db.close();reject(tx.error);};
      tx.oncomplete=()=>{db.close();resolve(image);};
      for(const k of stores){
       const request=tx.objectStore(k).openCursor();
       request.onsuccess=()=>{
        const c=request.result;
        if(c){image[k].push([c.key,c.value]);c.continue();}
       };
      }
     };
    });
   }
   return result;
  },Object.entries(catalog).map(([name,db])=>[name,Object.keys(db)]));
  const baseline=await snapshot();
  if(change===null)return baseline;
  await page.evaluate(({name,store,key,value,replace,swap})=>new Promise((resolve,reject)=>{
   const open=indexedDB.open(name==='registry'?'pwa-core-h1-v1-registry':name,1);
   open.onupgradeneeded=()=>open.transaction.abort();
   open.onerror=()=>reject(open.error);
   open.onsuccess=()=>{
    const db=open.result,tx=db.transaction(store,'readwrite'),table=tx.objectStore(store);
    tx.onabort=()=>{db.close();reject(tx.error);};
    tx.oncomplete=()=>{db.close();resolve();};
    if(swap!==undefined){
     const prior=table.get(key);
     prior.onsuccess=()=>table.put(prior.result,swap);
    }
    if(value===null)table.delete(key);
    else if(replace)table.put(value,key);
    else table.add(value,key);
   };
  }),change);
  return [baseline,await snapshot()];
 }finally{if(change!==null)await page.close();}
}
export const anomalies=[
 ['admission','index'],['admission','B'],['stage','own'],['promote','B']
];
export async function groupFault(h,target,fault,revokeAck=false,setup){
 const a=h.operation(1),b=h.operation(2);
 await b.run('admission');
 const path=groupPath();
 const [phase,occurrence=1]=target.split('#');
 const index=path.map(([step],i)=>step===phase?i:-1).filter(i=>i>=0)[occurrence-1];
 assert(index>=0);
 for(const args of path.slice(0,index))assert((await a.run(...args)).committed);
 h.inject(fault);
 await assert.rejects(a.run(...path[index]),/owner lost/);
 await assert.rejects(b.run('stage'),/blocked/);
 await assert.rejects(h.acknowledge(a));
 if(setup){
  const before=await h.prepareFault(setup.kind,setup.mutate);
  assert.equal(await h.resolve(),'blocked');
  h.checkFault(before);
  await assert.rejects(h.resolve());
  await assert.rejects(h.inspect());
  await assert.rejects(h.acknowledge(a));
  await assert.rejects(a.run('stage'),/blocked/);
  await assert.rejects(b.run('stage'),/blocked/);
  return index+2;
 }
 assert.equal(await h.resolve(),{revoke:'prior',loss:'successor',withhold:'blocked'}[fault]);
 await assert.rejects(h.resolve());
 await assert.rejects(a.run('promote',1),/blocked/);
 if(fault==='withhold')await assert.rejects(h.inspect());
 else await h.inspect();
 await assert.rejects(h.acknowledge(b));
 if(fault==='loss'&&['stage','promote'].includes(phase))await h.acknowledge(a,revokeAck);
 await assert.rejects(h.acknowledge(a));
 await assert.rejects(a.run('promote',1),/blocked/);
 await assert.rejects(b.run('stage'),/blocked/);
 return index+2;
}
const pairs=new WeakMap();
export async function crossHost(first,second){
 const token={};
 let waiting;
 pairs.set(token,ticket=>new Promise(resolve=>{
  if(!waiting)waiting={ticket,resolve};
  else{waiting.resolve(ticket);resolve(waiting.ticket);}
 }));
 await Promise.all([first,second].map(async h=>{
  const a=h.operation(1),b=h.operation(2);
  await b.run('admission');await a.run('admission');
  h.inject('loss');await assert.rejects(a.run('stage'),/owner lost/);
  assert.equal(await h.resolve(token),'stale');
  await assert.rejects(b.run('stage'),/blocked/);
  await assert.rejects(h.inspect());
 }));
}

// These cases have their own marker. Never merge them into old label counts.
export async function reexaminationCases(context,origin){
 // Barrier, receipt, two A/B scan pairs, two write counters, finish and replay.
 let priorFact;
 for(const point of ['second-blocked',...Array.from({length:10},(_,i)=>i+1),'acquire','binding','issue','receive',
  'beforeLock','lock','open','consume','lease','counter','attest','generation','foreign','tx-open','tx-cursor','tx-terminal','conflict','conflict-prior']){
  const ctx=await context();
  try{
   const host=await controller(ctx,origin,true);
   const a=host.operation(1),b=host.operation(2);
   await b.run('admission');await a.run('admission');
   host.inject(point==='conflict-prior'?'withhold-abort':'withhold');
   await assert.rejects(a.run('stage'),/owner lost/);
   if(point==='second-blocked')await host.drift();
   assert.equal(await host.resolve(),'blocked');
   if(point==='second-blocked')await host.secondBlocked();
   else priorFact=await host.revokedRead(point,priorFact);
   await assert.rejects(b.run('stage'),/blocked/);
   console.log((typeof point==='number'?'H1_M14_REVOKED ':'H1_M14_STOP ')+point+' PASS');
  }finally{await ctx.close();}
 }
 for(const [owner,step,changed] of [[1,'stage',true],[2,'enter-committing',false],[2,'enter-committing',true]]){
  let peer;
  for(const [fault,expected] of [['withhold','successor'],['withhold-abort','prior']]){
   const ctx=await context();
   try{
    const host=await controller(ctx,origin,owner);
    const a=host.operation(owner,changed),b=host.operation(3-owner);
    await b.run('admission');await a.run('admission');
    if(owner===2&&changed){
     await a.run('stage');
     await a.run('stage-ack');
    }
    host.inject(fault);
    await assert.rejects(a.run(step),/owner lost/);
    assert.equal(await host.resolve(),'blocked');
    await assert.rejects(host.reexamine([256,32768,32768,1]),/capacity/);
    const prior=expected==='prior';
    const bound=owner===1?[2,22,21,prior?2391425:2391466]:
     changed?[2,32,25,prior?3148298:3148339]:[2,23,21,prior?2417450:2417491];
    assert.equal(await host.boundedRace(bound),expected);
    console.log('H1_M14_BUSY first=busy consumed=0 append=0 PASS');
    const evidence=await host.auditExtension();
    assert.equal(evidence.result,expected);
    await assert.rejects(host.reexamine(),/no new settlement/);
    await assert.rejects(a.run(step),/blocked/);
    await assert.rejects(b.run('stage'),/blocked/);
    assert.deepEqual(await host.auditExtension(),evidence);
    if(peer){
     host.rejectSwap(peer);
     assert.deepEqual(await host.auditExtension(),evidence);
    }
    peer=host;
    if(owner===2)await host.diagnoseClassification();
    console.log('H1_M14_REEXAMINE '+raw({owner,step,changed,fault,...evidence}));
   }finally{await ctx.close();}
  }
 }
}
export async function runMix(context,origin){
 await reexaminationCases(context,origin);
 async function scenario(label,test,recovery=false,overlap=false){
  const ctx=await context();
  try{
   const host=await controller(ctx,origin,recovery,overlap);
   await test(host,ctx);host.report(label);
  }finally{await ctx.close();}
 }
 const donor=await foreignRows();
 await r2(scenario,origin,context);
 await revisionMatrix(scenario,origin,donor);
 await matrix(scenario,origin,donor);
 await scenario('T01/02/04/05/07 group + live source, first source',async h=>{
  const group=h.operation(1),b=h.operation(2);
  await b.run('admission');
  await group.run('admission');
  h.inject('contend');await group.run('stage');
  await group.run('stage-ack');await group.run('stage',1);await group.run('stage-ack',1);
  await group.run('enter-committing');
  await b.run('stage');
  await group.finish();
  await h.tamper();
  await b.run('stage-ack');await b.run('enter-committing');await b.finish();
  await h.sourceCycle();
 });
 await scenario('T01/07/09 staged abandon, one-vault group, no-change',async h=>{
  const cancelled=h.operation(2);
  for(const phase of ['admission','stage','stage-ack','abandon-register','abandon-delete-intent',
   'abandon-remove-stage','abandon-ack','abandon-retire'])await cancelled.run(phase);
  const group=h.operation(2,true,false);
  await group.complete();
  const next=h.operation(2,false);
  await next.run('admission');
  const first=await h.revision(next,cancelled.id,1,'enter-committing');
  await next.run('promote');
  await h.revision(next,group.id,2,'source-ack',[first]);
  await next.run('finalize');await next.run('retire');
 });
 await scenario('T06 second promotion rollback',async h=>{
  const a=h.operation(1);
  await h.operation(2).run('admission');await a.begin();
  for(const step of ['promote','commit-ack','domain-ack'])await a.run(step);
  h.inject('abort');
  assert.equal((await a.run('promote',1)).committed,false);
  await assert.rejects(a.run('promote',1),/blocked/);
 });
 for(const fault of ['revoke','loss','withhold','reader-revoke']){
  const result={loss:'successor',revoke:'prior',withhold:'blocked','reader-revoke':'denied'}[fault];
  await scenario('T05/08 '+fault+' '+result,async h=>{
   const a=h.operation(1),b=h.operation(2);
   await b.run('admission');await a.run('admission');
   h.inject(fault);await assert.rejects(a.run('stage'),/owner lost/);
   await assert.rejects(b.run('stage'),/blocked/);
   if(result==='denied')await assert.rejects(h.resolve(),/revoked reader denied/);
   else assert.equal(await h.resolve(),result);
   await assert.rejects(h.resolve());
   await assert.rejects(b.run('stage'),/blocked/);
  });
 }
 for(const fault of ['revoke','loss','withhold']){
  await scenario('T05/08 integrated group stage '+fault,async h=>{
   const a=h.operation(1),b=h.operation(2);
   await b.run('admission');await a.run('admission');
   h.inject(fault);await assert.rejects(a.run('stage'),/owner lost/);
   await assert.rejects(h.acknowledge(a));
   assert.equal(await h.resolve(),{revoke:'prior',loss:'successor',withhold:'blocked'}[fault]);
   await assert.rejects(h.resolve());
   await assert.rejects(a.run('stage'),/blocked/);
   await assert.rejects(b.run('stage'),/blocked/);
   await assert.rejects(h.acknowledge(a));
   if(fault==='withhold')await assert.rejects(h.inspect());
   else await h.inspect();
   await assert.rejects(h.acknowledge(b));
   if(fault==='loss')await h.acknowledge(a);
   await assert.rejects(h.acknowledge(a));
   await assert.rejects(a.run('stage'),/blocked/);
  },true);
 }
 // Independent destructive negative control, outside the 13 positive records.
 const isolated=await context();
 try{
  const h=await controller(isolated,origin,true),a=h.operation(1),b=h.operation(2);
  await b.run('admission');await a.run('admission');
  h.inject('loss');await assert.rejects(a.run('stage'),/owner lost/);
  assert.equal(await h.resolve(),'successor');
  await h.inspect();await h.acknowledge(a,true);
  console.log('H1_MIX_ACK_REVOKED PASS after allocation, no ACK dispatch, full rescan');
 }finally{await isolated.close();}
 await scenario('T05 disjoint source ACK invalidates group stage / live contention',async h=>{
  const a=h.operation(1),b=h.operation(2);
  await b.run('admission');await a.run('admission');await b.run('stage');
  h.between(async()=>assert((await b.run('stage-ack')).committed));
  assert((await a.run('stage')).stale);
  h.inject('live');
  assert((await a.run('stage')).committed);
  assert((await b.run('enter-committing')).committed);
 });
 await scenario('T04/07 live group across prepared and stage-ahead abandon, group, changed source',async h=>{
  const live=h.operation(1);
  await live.run('admission');
  for(const staged of [false,true]){
   const op=h.operation(2);
   await op.run('admission');
   if(staged)await op.run('stage');
   await op.run('abandon-register');
   if(staged)for(const step of ['abandon-delete-intent','abandon-remove-stage','abandon-ack'])await op.run(step);
   await op.run('abandon-retire');
  }
  await h.operation(2,true,false).complete();
  await h.operation(2).complete();
  assert((await live.run('stage')).committed);
 });
 await scenario('T07 no-change source, group, changed source',async h=>{
  await h.operation(2,false).complete();
  await h.operation(2,true,false).complete();
  await h.operation(2).complete();
 });
 const revoked=await context();
 try{
  await groupFault(await controller(revoked,origin,true),'promote','loss',true);
  console.log('H1_MIX_COMMIT_ACK_REVOKED PASS');
 }finally{await revoked.close();}
 const pair=[await context(),await context()];
 try{
  await crossHost(...await Promise.all(pair.map(ctx=>controller(ctx,origin,true))));
  console.log('H1_MIX_FOREIGN_TICKET_GATE_CHANGE PASS');
 }finally{await Promise.all(pair.map(ctx=>ctx.close()));}
 for(const phase of recoverySteps)for(const fault of ['revoke','loss','withhold'])
  await scenario('T06/08 group '+phase+' '+fault,h=>groupFault(h,phase,fault),true);
 for(const [phase,kind] of anomalies)for(const fault of ['loss','revoke'])
  await scenario('T08 settled blocked '+phase+' '+kind+' '+fault,(h,ctx)=>
   groupFault(h,phase,fault,false,{kind,mutate:(change,catalog)=>nativeFault(ctx,origin,change,catalog)}),true);
 for(const fault of ['loss','revoke','withhold'])
  await scenario('T07/08 mixed predecessors abandon-retire '+fault,h=>sourceFault(h,'mixed','abandon-retire',fault),2);
 for(const [mode,target] of driftCases)
  await scenario('T08 foreign drift '+mode+' '+target,(h,ctx)=>
   driftFault(h,mode,target,(change,catalog)=>nativeFault(ctx,origin,change,catalog)),mode==='group'?true:2);
 for(const changed of [true,false])for(const mode of ['committing','unknown','abort'])
  await scenario('T07 forbidden '+changed+' '+mode,h=>h.forbidden(changed,mode));
 for(const target of laterGroup)for(const fault of ['loss','revoke','withhold'])
  await scenario('T06/08 group '+target+' '+fault,h=>groupFault(h,target,fault),true);
 await scenario('T08 missing second promotion receipt',(h,ctx)=>groupFault(h,'promote#2','loss',
  (change,catalog)=>nativeFault(ctx,origin,change,catalog)),true);
 for(const [mode,path] of Object.entries(sourcePaths))for(const target of path)for(const fault of ['loss','revoke','withhold'])
  await scenario('T07/08 '+mode+' '+target+' '+fault,h=>sourceFault(h,mode,target,fault),2);
}

export const laterGroup=['stage#2','stage-ack#2','promote#2','commit-ack#2','domain-ack#2',
 ...[1,2,3,4].flatMap(n=>[...(n===1?[]:['record-delete-intent','acknowledge-deletion']),'remove-artifact'].map(step=>step+'#'+n))];

export const sourcePaths={
 changed:['admission','stage','stage-ack','enter-committing','promote','source-ack','finalize',
  ...[1,2].flatMap(n=>['record-delete-intent','remove-artifact','acknowledge-deletion'].map(step=>step+'#'+n)),'retire'],
 unchanged:['admission','enter-committing','promote','source-ack','finalize','retire'],
 unchangedPrepared:['abandon-register','abandon-retire'],
 prepared:['abandon-register','abandon-retire'],
 ...Object.fromEntries(['ahead','staged'].map(mode=>[mode,['abandon-register','abandon-delete-intent','abandon-remove-stage','abandon-ack','abandon-retire']]))
};
export async function sourceFault(h,mode,target,fault,mutate,kind='B'){
 const mixed=mode==='mixed';
 let previous=0;
 if(mixed){
  await h.operation(2,false).complete();
  await h.operation(2,true,false).complete();
  previous=6+16; // no-change source, then single-vault group including both removals
  mode='ahead';
 }
 const a=h.operation(2,!mode.startsWith('unchanged')),b=h.operation(1);
 await b.run('admission');
 const prefix={unchangedPrepared:['admission'],prepared:['admission'],ahead:['admission','stage'],staged:['admission','stage','stage-ack']}[mode]??[];
 const path=[...prefix,...sourcePaths[mode]],index=path.indexOf(target);
 assert(index>=0);
 for(const step of path.slice(0,index))assert((await a.run(step.split('#')[0])).committed);
 h.inject(fault);
 await assert.rejects(a.run(target.split('#')[0]),/owner lost/);
 await assert.rejects(a.run('abandon-register'),/blocked/);
 const changed=mutate&&await h.prepareFault(kind,mutate);
 const result=changed?'blocked':{revoke:'prior',loss:'successor',withhold:'blocked'}[fault];
 assert.equal(await h.resolve(),result);
 if(changed)h.checkFault(changed);
 await assert.rejects(h.resolve());
 if(result==='blocked')await assert.rejects(h.inspect());
 else await h.inspect();
 await assert.rejects(h.acknowledge(a));
 await assert.rejects(a.run('abandon-register'),/blocked/);
 await assert.rejects(b.run('stage'),/blocked/);
 if(!mutate&&!mixed)await h.diagnoseNative(a.id,result,mode,target);
 return previous+index+2;
}

// One authenticated divergent full scan per position, in isolated contexts.
export const driftCases=[
 ...[...recoverySteps,'stage',...laterGroup].filter(step=>!['admission','promote'].includes(step)).map(step=>['group',step]),
 ...Object.entries(sourcePaths).flatMap(([mode,path])=>path.map(step=>[mode,step]))
];
export function driftFault(h,mode,target,mutate){
 return mode==='group'?groupFault(h,target,'loss',false,{kind:'B',mutate}):sourceFault(h,mode,target,'loss',mutate);
}

export async function matrix(scenario,origin,donor){
 for(const overlap of [false,true])for(const mode of ['changed','unchanged'])for(const changed of [false,true])
  await scenario('M11 T07 group first '+(overlap?'overlap ':'same ')+mode+' to '+(changed?'changed':'unchanged'),
   h=>{h.setDonor(donor);return h.chain(mode,changed,true);},false,overlap);
 await scenario('M11 T04 abandon with original live group',async h=>{
  const a=h.operation(2),b=h.operation(1);
  await b.run('admission');await a.run('admission');await a.run('stage');
  await b.run('stage');
  for(const phase of sourcePaths.ahead)await a.run(phase);
  await b.run('stage-ack');await b.run('stage',1);await b.run('stage-ack',1);
  await b.run('enter-committing');await b.finish();
 });
 for(const changed of [true,false])
  await scenario('M11 T08 prior cancellation '+changed,h=>h.priorCancel(changed),2);
 for(const [phase,kind] of extraFaults)
  await scenario('M11 T04 T05 T08 '+phase+' '+kind,(h,ctx)=>groupFault(h,phase,'loss',false,
   {kind,mutate:(change,catalog)=>nativeFault(ctx,origin,change,catalog)}),true);
 for(const overlap of [false,true])for(const mode of Object.keys(sourcePaths))for(const changed of [false,true])
  await scenario('M11 T07 '+(overlap?'overlap ':'same ')+mode+' to '+(changed?'changed':'unchanged'),
   h=>{h.setDonor(donor);return h.chain(mode,changed);},false,overlap);
 await scenario('M11 T09 concurrent reservations',h=>h.reservations());
 for(const i of [2,1])await scenario('M11 T01 T02 retired '+(3-i)+' vault',h=>h.retired(i));
 await scenario('M11 T03 A C A independent heads',h=>h.graph(),false,true);
 await scenario('M11 T04 reverse live group completes',async h=>{
  const a=h.operation(2),b=h.operation(1);
  await b.run('admission');await a.begin();await h.rejectOwners();
  await b.run('stage');await a.finish();
  await b.run('stage-ack');await b.run('stage',1);await b.run('stage-ack',1);
  await b.run('enter-committing');await b.finish();
 });
 await scenario('M11 T06 first wrong progress',(h,ctx)=>groupFault(h,'promote','loss',
  {progress:(change,catalog)=>nativeFault(ctx,origin,change,catalog)}),true);
 await scenario('M11 T06 missing first receipt',(h,ctx)=>groupFault(h,'promote','loss',
  (change,catalog)=>nativeFault(ctx,origin,change,catalog)),true);
}

export const extraFaults=[
 ['promote','mixed'],['finalize','artifact'],['stage','foreign-index'],['stage','foreign-intent'],
 ['commit-ack','index'],['retire','foreign-index']
];

export const inventoryFaults=['unknown-metadata','invalid-ledger','wrong-index','wrong-foreign-index'];
async function revisionMatrix(scenario,origin,donor){
 for(const [phase,own] of [['admission',false],['stage',true],['stage',false]])for(const wrong of [false,true])
  await scenario('M12 T04 '+phase+' '+(own?'own':'foreign')+(wrong?' wrong':' missing'),
   (h,ctx)=>h.ordinaryIndex(phase,own,wrong,(change,catalog)=>nativeFault(ctx,origin,change,catalog)));
 await scenario('M12 T04 ordinary both owners',async h=>{
  h.setDonor(donor);
  const a=h.operation(1),b=h.operation(2);
  await b.run('admission');await a.complete();
  await b.run('stage');await b.run('stage-ack');await b.run('enter-committing');await b.finish();
 });
 for(const kind of inventoryFaults)
  await scenario('M12 T05 T08 '+kind,(h,ctx)=>groupFault(h,'stage','loss',false,
   {kind,mutate:(change,catalog)=>nativeFault(ctx,origin,change,catalog)}),true);
 await scenario('M12 T09 aborted plan',h=>h.aborted());
 await scenario('M12 T09 capacity',h=>h.capacity());
 for(const i of [1,2])await scenario('M12 retired '+(3-i),h=>h.retired(i,true));
 await scenario('M12 graph',h=>h.graph(true),false,true);
}

// A real independent synthetic lineage in another scope. Only rows, never
// authority, are copied into challenges. No fixture or application writes.
async function foreignRows(){
 const f=await fixture();
 const cancelled=f.operation(0);
 for(const step of ['admission','abandon-register','abandon-retire'])await cancelled.run(step);
 await f.operation(0).complete();
 await f.h.verify(f.h.snapshot());
 return {...f.reg(),...f.db.get(f.profiles[0].domains[0].vaultId)};
}

function variations(image,others,donor,probe){
 const entries=[...Object.entries(image),...others.map(([v,x])=>[physical(v),x])];
 for(const [name,db] of entries){
  for(const [store,rows] of Object.entries(db)){
   if(donor&&!['unresolved-index','source-cursor','source-receipt','abandon-archive'].includes(store))continue;
   const challenge=(kind,index,edit)=>{
    const [copy,foreign]=structuredClone([image,others]);
    const target=copy[name]??foreign.find(([v])=>physical(v)===name)[1];
    edit(target[store]);
    probe([name==='registry'?name:name.slice(-4),store,index,kind],copy,foreign);
   };
   for(const [i,row] of rows.entries()){
    challenge('missing',i,x=>x.splice(i,1));
    challenge('wrong key',i,x=>x[i][0]='unknown');
    const other=rows.find(r=>r[1]!==row[1]);
    if(other)challenge('swapped value',i,x=>x[i][1]=other[1]);
   }
   if(donor?.[store]?.length&&raw(rows)!==raw(donor[store]))
    challenge('foreign',0,x=>x.splice(0,x.length,...donor[store]));
  }
 }
}

function substitute(original,revision){
 const c=structuredClone(original),replace=new Map([[revision,crypto.randomUUID()]]);
 const apply=s=>s.replace(/[0-9a-f]{64}|[0-9a-f-]{36}/g,id=>replace.get(id)??id);
 for(let pass=0;;pass++){
  assert(pass<=c.objects.length);
  let changed=false;
  for(const entry of c.objects){
   const value=apply(entry[1]);
   if(value===entry[1])continue;
   const digest=hash(JSON.parse(value));
   replace.set(entry[0],digest);entry.splice(0,2,digest,value);changed=true;
  }
  if(!changed)break;
 }
 c.objects.sort(([a],[b])=>a<b?-1:1);
 c.events=c.events.map(s=>{
  const next=apply(s);
  if(s!==next)replace.set(hash(JSON.parse(s)),hash(JSON.parse(next)));
  return next;
 });
 c.frontier[2]=hash(JSON.parse(c.events.at(-1)));
 return raw(c);
}

export async function r2(scenario,origin,context){
 for(const {mode,at,path,phase,id} of positions(sourcePaths)){
  // Single-vault group replay has no bound group successor in this harness.
  if(mode==='group1')continue;
  const group=mode==='group2',kind='foreign-index';
  await scenario('M13 T05 T08 '+id,async(h,ctx)=>{
   const mutate=(change,catalog)=>nativeFault(ctx,origin,change,catalog);
   if(group){
    const occurrence=path.slice(0,at+1).filter(([step])=>step===phase).length;
    await groupFault(h,phase+'#'+occurrence,'loss',false,{kind,mutate});
   }else await sourceFault(h,mode,sourcePaths[mode][at],'loss',mutate,kind);
  },group?true:2);
 }
 for(const location of [-1,0,1,2])
  await scenario('M13 T09 extra store '+location,h=>h.unknownStore(context,location));
 const rows=await foreignRows();
 for(const route of routes(sourcePaths))
  await scenario('M13 inventory '+route.mode,h=>h.challengeRoute(route,context,rows));
 const group=routes(sourcePaths).next().value;
 await scenario('M13 inventory overlap',h=>h.challengeRoute(group,context,rows),false,true);
}

// Closed synthetic routes only. Keep the candidate and predecessor
// simultaneously, including the native log before and after the write.
