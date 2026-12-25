import {diagnosisOracle} from './h1/mix-r3.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {capacityLimits,capacityPlan,measureEvidence,requireCapacity,createCapacityBook} from './h1/mix-r3.mjs';
const raw=JSON.stringify;
const event=(i,kind,intent=null,body=null)=>raw(['pwa-core','h1-mix-fixture-event',1,'run',i,null,kind,null,null,intent,[],null,null,body]);
const genesis=event(0,'genesis');
const allocation=(i,id)=>event(i,'allocate',id,[[[id,'intent',[null,0]]],[]]);
const frame=(events=[genesis],objects=[],log=[],privateRecords=[])=>({capture:raw({events,objects}),log:raw(log),privateRecords});

test('M14 D1 counts UTF-8, nested escaping, shared objects and retained copies',()=>{
 const s=raw({value:'é😀\n"\\'}),f=frame([genesis,allocation(1,'A')],[['hash',s]],[['native',s]],[s,s]);
 const expected=Buffer.byteLength(f.capture)+Buffer.byteLength(f.log)+Buffer.byteLength(raw(f.privateRecords));
 assert.deepEqual(measureEvidence(f),[1,2,1,expected]);
 assert.ok(expected>f.capture.length+f.log.length+raw(f.privateRecords).length);
 const fewer={...f,privateRecords:[s]};
 assert.equal(measureEvidence(f)[3]-measureEvidence(fewer)[3],Buffer.byteLength(raw(s))+1);
 assert.throws(()=>measureEvidence(frame([genesis],[['hash',s],['hash',s]])),/capacity/);
 assert.throws(()=>measureEvidence(frame([genesis,allocation(1,'A'),allocation(2,'A')])),/capacity/);
});

test('M14 D1 exact and +1 in every dimension and all combined',()=>{
 assert.deepEqual(requireCapacity(capacityLimits),capacityLimits);
 for(let i=0;i<4;i++)assert.throws(()=>requireCapacity(capacityLimits.map((v,j)=>v+Number(i===j))),/capacity/);
 assert.throws(()=>requireCapacity(capacityLimits.map(v=>v+1)),/capacity/);
 for(const v of [[0,0,0,NaN],[0,0,0,Infinity],[0,0,0,-1],[0,0,0,Number.MAX_SAFE_INTEGER+1],new Array(4)])assert.throws(()=>requireCapacity(v),/capacity/);
 assert.throws(()=>requireCapacity([0,0,0,0],capacityLimits.map(v=>v+1)),/capacity/);
});

test('M14 D1 concrete routes retain both A and B, including stale observation',()=>{
 const a=frame([genesis,allocation(1,'A')],[],[],['A retained']);
 const b=frame([genesis,allocation(1,'A'),allocation(2,'B')],[],[],['A retained','B retained']);
 const both={...b,privateRecords:[...b.privateRecords,a.capture,b.capture,'A stale observation']};
 const settled={...b,privateRecords:['A retained','B retained','A stale observation']};
 const alternative=frame([genesis,allocation(1,'A')],[],[],['x'.repeat(1000)]);
 const routes=[{id:'A then B',frames:[b,both,settled]},{id:'A only',frames:[alternative]}];
 const before=raw([a,routes]),p=capacityPlan(a,routes);
 const expected=measureEvidence(both),other=measureEvidence(alternative);
 assert.deepEqual(p.peak,expected.map((v,i)=>Math.max(v,other[i])));
 assert.deepEqual(p.booking,p.peak.map((v,i)=>v-p.base[i]));
 assert.deepEqual(p.branches[0].steps[1].remaining,expected.map((v,i)=>v-measureEvidence(b)[i]));
 assert.deepEqual(p.branches[0].steps.at(-1).remaining,[0,0,0,0]);
 assert.deepEqual(capacityPlan(a,routes,p.peak).peak,p.peak);
 for(let i=0;i<4;i++)if(p.peak[i]>0)assert.throws(()=>capacityPlan(a,routes,p.peak.map((v,j)=>v-Number(i===j))),/capacity/);
 assert.equal(raw([a,routes]),before);
});

test('M14 D1 missing routes or images fail closed; no inferred zero cost',()=>{
 const a=frame();
 for(const routes of [[],[null],[{id:'A',frames:[]}],[{id:'A',frames:[null]}],[{id:'A',frames:new Array(1)}],[{id:'A',frames:[a]},{id:'A',frames:[a]}]])assert.throws(()=>capacityPlan(a,routes),/capacity/);
 for(const f of [{...a,log:undefined},{...a,capture:' {}'},{...a,privateRecords:[undefined]},{...a,privateRecords:new Array(1)}])assert.throws(()=>measureEvidence(f),/capacity/);
});

// Model frames are intentionally not native receipts. Each step is bound to
// the exact preceding frontier and candidate bytes, not just its cost vector.
function bookedFrame(events,log=[],privateRecords=[],objects=[]){
 const frontier=['run',events.length-1,'f'+(events.length-1),events.length];
 return {capture:raw({frontier,events,objects}),log:raw(log),privateRecords};
}
function bookedStep(before,intent,attempt,gate='g1',note=''){
 const c=JSON.parse(before.capture),f=c.frontier;
 const e=raw(['pwa-core','h1-mix-fixture-event',1,'run',f[3],f[2],'prepare',null,null,intent,[],null,attempt,note]);
 const next=bookedFrame([...c.events,e],[...JSON.parse(before.log),note],[...before.privateRecords,note],c.objects);
 return {binding:['run',intent,attempt,f[2],gate,'delta-'+attempt],frame:next};
}
function bookingFixture(){
 const initial=bookedFrame([genesis]);
 const a=bookedStep(initial,'A','a'),b=bookedStep(initial,'B','b');
 const ab=bookedStep(a.frame,'B','b'),ba=bookedStep(b.frame,'A','a');
 const stale=bookedStep(ab.frame,'A','stale','g2','é"\\'.repeat(100));
 const deny=bookedStep(ab.frame,'A','deny','g2','denied');
 return {initial,a,b,ab,ba,stale,deny,routes:[{id:'AB-stale',steps:[a,ab,stale]},{id:'AB-deny',steps:[a,ab,deny]},{id:'BA',steps:[b,ba]}]};
}

test('M14 D2a joint book preserves shared branches and exact stale-observe rest',()=>{
 const {initial,a,ab,stale,routes}=bookingFixture(),book=createCapacityBook(initial,routes);
 const start=book.snapshot();assert.deepEqual(start.live,['AB-stale','AB-deny','BA']);
 const first=book.commit(book.prepare(a.binding,a.frame),a.binding,initial);
 assert.deepEqual(first.live,['AB-stale','AB-deny']);
 const second=book.commit(book.prepare(ab.binding,ab.frame),ab.binding,a.frame);
 assert.deepEqual(second.live,first.live);assert.ok(second.remaining[3]>0);
 const end=book.commit(book.prepare(stale.binding,stale.frame),stale.binding,ab.frame);
 assert.deepEqual(end.live,['AB-stale']);assert.deepEqual(end.remaining,[0,0,0,0]);
 assert.equal(end.frame,raw(stale.frame));
 assert.throws(()=>book.prepare(stale.binding,stale.frame),/capacity/);
 const other=bookingFixture(),reverse=createCapacityBook(other.initial,other.routes);
 reverse.commit(reverse.prepare(other.b.binding,other.b.frame),other.b.binding,other.initial);
 assert.deepEqual(reverse.commit(reverse.prepare(other.ba.binding,other.ba.frame),other.ba.binding,other.b.frame).remaining,[0,0,0,0]);
});

test('M14 D2a preflight rejects short budget and unknown concrete candidate',()=>{
 const {initial,a,routes}=bookingFixture(),book=createCapacityBook(initial,routes),before=book.snapshot();
 assert.deepEqual(createCapacityBook(initial,routes,before.peak).snapshot().peak,before.peak);
 for(let i=0;i<4;i++)if(before.peak[i]>0)assert.throws(()=>createCapacityBook(initial,routes,before.peak.map((v,j)=>v-Number(i===j))),/capacity/);
 const changed={...a.frame,privateRecords:['different']};
 assert.throws(()=>book.prepare(a.binding,changed),/capacity/);
 assert.throws(()=>book.prepare([...a.binding.slice(0,5),'different delta'],a.frame),/capacity/);
 assert.deepEqual(book.snapshot(),before);
});

test('M14 D2a stale recheck and competing tickets cannot advance the book',async()=>{
 const {initial,a,b,routes}=bookingFixture(),book=createCapacityBook(initial,routes),before=book.snapshot();
 const lost=book.prepare(a.binding,a.frame);
 await Promise.resolve();
 assert.throws(()=>book.commit(lost,[...a.binding.slice(0,4),'revoked',a.binding[5]],initial),/capacity/);
 assert.throws(()=>book.commit(lost,a.binding,initial),/capacity/);
 assert.deepEqual(book.snapshot(),before);
 const foreign=book.prepare(a.binding,a.frame);
 assert.throws(()=>book.commit(foreign,a.binding,{...initial,log:raw(['new evidence'])}),/capacity/);
 const one=book.prepare(a.binding,a.frame),two=book.prepare(b.binding,b.frame);
 const committed=book.commit(one,a.binding,initial);
 assert.throws(()=>book.commit(two,b.binding,initial),/capacity/);
 assert.deepEqual(book.snapshot(),committed);
});

test('M14 D2a malformed or pruning routes cannot enter a booking',()=>{
 const {initial,a,ab,routes}=bookingFixture();
 for(const frame of [{...ab.frame,log:'[]'},{...ab.frame,privateRecords:[]},initial]){
  assert.throws(()=>createCapacityBook(initial,[{id:'bad',steps:[a,{...ab,frame}]}]),/capacity/);
 }
 assert.throws(()=>createCapacityBook(initial,[{id:'bad',steps:[{...a,binding:a.binding.map((x,i)=>i===3?'wrong':x)}]}]),/capacity/);
 assert.throws(()=>createCapacityBook(initial,[...routes,routes[0]]),/capacity/);
});

test('M14 D2b actual fixture inspect preflight rejects one byte shortage before allocation',async()=>{
 const {fixture}=await import('./h1/mix-source-fixture.js');
 let f,enabled=false,short=true,prepared;
 const frameOf=capture=>({capture,log:'[]',privateRecords:[f.h.prefix()]});
 const beforeReserve=candidate=>{
  if(!enabled)return;
  const initial=frameOf(f.h.snapshot()),frame=frameOf(candidate),c=JSON.parse(candidate),e=JSON.parse(c.events.at(-1));
  assert.equal(e[11],'inspect');
  // The host supplies the exact allocation candidate, not an estimate.
  // This is a Node inspection-only probe; gate/delta labels are synthetic.
  const binding=[e[3],e[9],e[12],e[5],'fixture-gate','inspect-only'];
  const routes=[{id:'inspect',steps:[{binding,frame}]}];
  const peak=createCapacityBook(initial,routes).snapshot().peak;
  const limits=peak.map((v,i)=>v-Number(short&&i===3));
  const book=createCapacityBook(initial,routes,limits);
  prepared={book,initial,frame,binding,ticket:book.prepare(binding,frame)};
 };
 f=await fixture(undefined,{environment:{beforeReserve}});
 const id=crypto.randomUUID();
 await f.reserve(1,id,[[id,'intent',[null,0]]]);
 const original=f.h.snapshot(),db=raw([f.reg(),...f.db]),prefix=f.h.prefix();
 const inspect=()=>f.reserve(1,id,[[crypto.randomUUID(),'temporary-inspect',[null,0]]],'inspect');
 enabled=true;
 await assert.rejects(inspect(),/MIX capacity/);
 assert.equal(f.h.snapshot(),original);assert.equal(f.h.prefix(),prefix);assert.equal(raw([f.reg(),...f.db]),db);
 assert.equal(prepared,undefined);
 short=false;await inspect();
 const proof=await f.h.verify(f.h.snapshot());
 assert.equal(proof.eventCount,JSON.parse(original).events.length+1);
 assert.equal(f.h.snapshot(),prepared.frame.capture);
 // The actual host append has already happened; this comparison is not
 // an atomic publication of the host ledger and the capacity book.
 const end=prepared.book.commit(prepared.ticket,prepared.binding,prepared.initial);
 assert.deepEqual(end.remaining,[0,0,0,0]);assert.equal(raw([f.reg(),...f.db]),db);
});

// D3a is deliberately Node-only. The ordinary native fixture is unchanged.
for(const outcome of ['not-dispatched','abort','complete'])test('M14 D3a exact closed group admission '+outcome,async()=>{
 const {fixture}=await import('./h1/mix-source-fixture.js');
 let booked;
 const f=await fixture(undefined,null,peak=>{booked=[...peak];return peak;});
 const before=f.h.snapshot(),registry=raw(f.reg()),db=raw([...f.db]);
 const op=f.operation(1),proof=await op.run('admission',0,outcome);
 const end=f.h.capacityStatus(),events=JSON.parse(f.h.snapshot()).events.map(JSON.parse);
 assert.equal(JSON.parse(end.frame).capture,f.h.snapshot());
 assert.deepEqual(end.live,[outcome]);assert.deepEqual(end.remaining,[0,0,0,0]);
 assert.ok(end.current.every((v,i)=>v<=booked[i]));
 assert.deepEqual(events.slice(0,1),JSON.parse(before).events.map(JSON.parse));
 assert.deepEqual(events.slice(1).map(e=>e[6]),outcome==='not-dispatched'?
  ['allocate','prepare','approve','observe']:['allocate','prepare','approve','dispatch','observe']);
 assert.equal(events.at(-1)[13][1],outcome);
 assert.equal(proof.eventCount,events.length);assert.equal((await f.h.verify(f.h.snapshot())).eventCount,events.length);
 assert.equal(raw([...f.db]),db);
 if(outcome==='complete')assert.notEqual(raw(f.reg()),registry);else assert.equal(raw(f.reg()),registry);
 const stopped=f.h.snapshot();
 await assert.rejects(op.run('stage'),/capacity/);
 assert.equal(f.h.snapshot(),stopped);
});

test('M14 D3a all four joint peak shortages refuse before allocation',async()=>{
 const {fixture}=await import('./h1/mix-source-fixture.js');
 for(let dimension=0;dimension<4;dimension++){
  let short=true,peak;
  const f=await fixture(undefined,null,p=>{peak=p;return p.map((v,i)=>v-Number(short&&i===dimension));});
  const original=f.h.snapshot(),prefix=f.h.prefix(),db=raw([f.reg(),...f.db]),op=f.operation(1);
  await assert.rejects(op.run('admission'),/MIX capacity/);
  assert.ok(peak[dimension]>0);
  assert.equal(f.h.snapshot(),original);assert.equal(f.h.prefix(),prefix);
  assert.equal(f.h.capacityStatus(),null);assert.equal(raw([f.reg(),...f.db]),db);
  short=false;await op.run('admission',0,'not-dispatched');
  assert.equal(f.h.capacityStatus().remaining[dimension],0);
  assert.equal(raw([f.reg(),...f.db]),db);
 }
});

test('M14 D3a unbooked routes and altered readback cannot advance private book',async()=>{
 const {fixture}=await import('./h1/mix-source-fixture.js');
 const f=await fixture(undefined,null,p=>p),original=f.h.snapshot(),db=raw([f.reg(),...f.db]);
 await assert.rejects(f.operation(0).run('admission'),/capacity/);
 const op=f.operation(1);
 await assert.rejects(op.run('admission',0,'unknown'),/capacity/);
 assert.equal(f.h.snapshot(),original);assert.equal(f.h.capacityStatus(),null);
 const q=await op.plan('admission');
 const allocated=f.h.snapshot(),booked=f.h.capacityStatus();
 assert.deepEqual(booked.live,['not-dispatched','abort','complete']);
 assert.equal(JSON.parse(booked.frame).capture,allocated);
 assert.ok(booked.remaining[1]>0);
 await assert.rejects(op.execute(q,'unknown'),/capacity/);
 assert.equal(f.h.snapshot(),allocated);assert.deepEqual(f.h.capacityStatus(),booked);
 await assert.rejects(op.execute(q,'complete',()=>[null,null,null]));
 const capture=f.h.snapshot(),book=f.h.capacityStatus(),events=JSON.parse(capture).events.map(JSON.parse);
 assert.equal(events.at(-1)[6],'dispatch');
 assert.equal(JSON.parse(book.frame).capture,capture);
 assert.deepEqual(book.live,['abort','complete']);assert.ok(book.remaining[1]>0);
 assert.equal(raw([f.reg(),...f.db]),db);
});

test('M14 D3a missing bound is not an implicit full budget',async()=>{
 const {fixture}=await import('./h1/mix-source-fixture.js');
 const f=await fixture(undefined,null,()=>undefined),original=f.h.snapshot(),db=raw([f.reg(),...f.db]);
 await assert.rejects(f.operation(1).run('admission'),/MIX capacity/);
 assert.equal(f.h.snapshot(),original);assert.equal(f.h.capacityStatus(),null);
 assert.equal(raw([f.reg(),...f.db]),db);
});

test('M14 D3b settled booking evidence remains charged during later books',()=>{
 const {initial,a,ab,routes}=bookingFixture(),book=createCapacityBook(initial,[{id:'one',steps:[a]}]);
 assert.throws(()=>book.seal(),/capacity/);
 book.commit(book.prepare(a.binding,a.frame),a.binding,initial);
 const archive=book.seal(),next=createCapacityBook(a.frame,[{id:'two',steps:[ab]}],undefined,archive);
 assert.deepEqual(next.evidence().slice(0,archive.length),archive);
 const noArchive=createCapacityBook(a.frame,[{id:'two',steps:[ab]}]);
 assert.ok(next.snapshot().peak[3]>noArchive.snapshot().peak[3]);
 assert.throws(()=>createCapacityBook(a.frame,[{id:'two',steps:[ab]}],noArchive.snapshot().peak,archive),/capacity/);
 assert.equal(archive.length,2);
 assert.equal(routes.length,3);
});

test('M14 D3b complete two-vault group with retained per-transition books',async()=>{
 const {fixture}=await import('./h1/mix-source-fixture.js');
 let count=0;
 const f=await fixture(undefined,null,p=>{count++;return p;},true),op=f.operation(1);
 const steps=[['admission'],['stage',0],['stage-ack',0],['stage',1],['stage-ack',1],['enter-committing'],
  ['promote',0],['commit-ack',0],['domain-ack',0],['promote',1],['commit-ack',1],['domain-ack',1],['complete'],['finalize']];
 for(let i=0;i<2;i++)for(let n=0;n<2;n++)steps.push(['record-delete-intent',i],['remove-artifact',i],['acknowledge-deletion',i]);
 steps.push(['retire']);
 let archived=[];
 for(const [step,i] of steps){
  await op.run(step,i);
  const status=f.h.capacityStatus(),evidence=f.h.capacityEvidence();
  assert.equal(JSON.parse(status.frame).capture,f.h.snapshot());
  assert.deepEqual(status.live,['complete']);assert.deepEqual(status.remaining,[0,0,0,0]);
  assert.deepEqual(evidence.slice(0,archived.length),archived);
  assert.equal(evidence.length,archived.length+2);archived=evidence;
 }
 assert.equal(count,27);assert.equal(archived.length,54);
 const proof=await f.h.verify(f.h.snapshot());
 assert.equal(proof.eventCount,JSON.parse(f.h.snapshot()).events.length);
 assert.equal(f.reg().journal.length,0);assert.equal(f.reg()['unresolved-index'].length,0);
 assert.equal(f.reg()['completion-witness'].length,1);
 for(const d of f.profiles[1].domains){const v=f.db.get(d.vaultId);assert.equal(v['staged-candidate'].length,0);assert.equal(v.receipt.length,0);}
});

for(const [step,i] of [['stage',0],['stage-ack',0]])test('M14 D3b shortage keeps prior book and DB '+step,async()=>{
 const {fixture}=await import('./h1/mix-source-fixture.js');
 let short=false;
 const f=await fixture(undefined,null,p=>p.map((v,j)=>v-Number(short&&j===3)),true),op=f.operation(1);
 await op.run('admission');
 if(step==='stage-ack')await op.run('stage',0);
 const original=f.h.snapshot(),old=f.h.capacityEvidence(),status=f.h.capacityStatus(),db=raw([f.reg(),...f.db]);
 short=true;
 await assert.rejects(op.run(step,i),/MIX capacity/);
 assert.equal(f.h.snapshot(),original);assert.deepEqual(f.h.capacityEvidence(),old);
 assert.deepEqual(f.h.capacityStatus(),status);assert.equal(raw([f.reg(),...f.db]),db);
 // Re-run the same legal stage with sufficient bound; no failed allocation
 // was published. This is a new explicit fixture call, not a mutator retry.
 short=false;await op.run(step,i);
 assert.deepEqual(f.h.capacityEvidence().slice(0,old.length),old);
});

for(const outcome of ['not-dispatched','abort'])test('M14 D3b physical stage '+outcome+' retains evidence and blocks continuation',async()=>{
 const {fixture}=await import('./h1/mix-source-fixture.js');
 const f=await fixture(undefined,null,p=>p,true),op=f.operation(1);
 await op.run('admission');const db=raw([f.reg(),...f.db]),old=f.h.capacityEvidence();
 await op.run('stage',0,outcome);
 assert.equal(raw([f.reg(),...f.db]),db);
 const before=f.h.snapshot(),evidence=f.h.capacityEvidence();
 assert.deepEqual(f.h.capacityStatus().live,[outcome]);assert.deepEqual(evidence.slice(0,old.length),old);
 await assert.rejects(op.run('stage-ack',0));
 assert.equal(f.h.snapshot(),before);assert.deepEqual(f.h.capacityEvidence(),evidence);
});

async function mixedFixture(bound=p=>p){
 const {fixture}=await import('./h1/mix-source-fixture.js');
 return fixture(undefined,null,bound,'mixed');
}
for(const [mode,changed,count] of [['group1',true,16],['changed',true,14],['unchanged',false,6],
 ['prepared',true,3],['prepared-empty',false,3],['ahead',true,7],['staged',true,8]]){
 test('M14 D3c closed Node path '+mode,async()=>{
  const f=await mixedFixture(),op=f.operation(0,changed,mode!=='group1');
  if(['group1','changed','unchanged'].includes(mode))await op.complete();
  else{
   await op.run('admission');
   const stage=['ahead','staged'].includes(mode);
   if(stage)await op.run('stage');
   if(mode==='staged')await op.run('stage-ack');
   await op.run('abandon-register');
   if(stage)for(const step of ['abandon-delete-intent','abandon-remove-stage','abandon-ack'])await op.run(step);
   await op.run('abandon-retire');
  }
  const c=JSON.parse(f.h.snapshot());
  await f.h.verify(f.h.snapshot());
  assert.equal(f.h.capacityEvidence().length,2*count);
  assert.equal(c.checks.length,mode==='group1'?0:3*count);
  assert.equal(f.reg()['unresolved-index'].length,0);
  assert.equal(JSON.parse(f.h.capacityStatus().frame).capture,f.h.snapshot());
 });
}

for(const changed of [true,false])test('M14 C independent dispatch and phase '+changed,async()=>{
 const {fixture}=await import('./h1/mix-source-fixture.js');
 const f=await fixture(),op=f.operation(0,changed),{h}=f;
 const diagnose=()=>h.diagnoseSource(op.id,h.snapshot());
 await op.run('admission');
 if(changed){await op.run('stage');await op.run('stage-ack');}
 assert.deepEqual((await diagnose()).first,{dispatch:null,incomplete:null,phase:null});
 const before=h.snapshot();
 await op.run('enter-committing',0,'abort');
 const dispatch=JSON.parse(h.snapshot()).events.length-2;
 assert.deepEqual((await diagnose()).first,{dispatch,incomplete:null,phase:null});
 assert.deepEqual((await h.diagnoseSource(op.id,before)).first,
  {dispatch,incomplete:JSON.parse(before).events.length,phase:null});
 const other=await fixture(),x=other.operation(0,changed);
 await x.begin();
 const original=other.h.snapshot(),last=JSON.parse(original).events.length-1;
 for(const key of ['markerDrift','publication']){
  const old=other.control[key];other.control[key]=true;
  const r=await other.h.diagnoseSource(x.id,original);
  assert.deepEqual(r.first,{dispatch:last-1,incomplete:last,phase:last});
  other.control[key]=old;
 }
 assert.equal(other.h.snapshot(),original);
 assert.equal((await other.h.diagnoseSource(x.id,original)).incompleteEvidence,false);
});

for(const outcome of ['not-dispatched','abort','unknown'])test('M14 D3c source stop '+outcome,async()=>{
 const f=await mixedFixture(),x=f.operation(),db=raw([f.reg(),...f.db]);
 await x.run('admission',0,outcome);
 assert.deepEqual(f.h.capacityStatus().live,[outcome]);
 assert.equal(raw([f.reg(),...f.db]),db);
 const before=f.h.snapshot();
 await assert.rejects(x.run('stage'));
 assert.equal(f.h.snapshot(),before);
});

test('M14 D3c cancellation preflight preserves previous book on missing proof or byte shortage',async()=>{
 let short=false;
 const f=await mixedFixture(p=>p.map((v,i)=>v-Number(short&&i===3))),x=f.operation();
 await x.run('admission');
 const before=f.h.snapshot(),book=f.h.capacityEvidence(),db=raw([f.reg(),...f.db]);
 for(const key of ['badCopy','badProof','markerDrift','publication',null]){
  const old=f.control[key];
  if(key)f.control[key]=true;else short=true;
  await assert.rejects(x.run('abandon-register'));
  if(key)f.control[key]=old;
  assert.equal(f.h.snapshot(),before);
  assert.deepEqual(f.h.capacityEvidence(),book);
  assert.equal(raw([f.reg(),...f.db]),db);
 }
 short=false;
 await x.run('abandon-register');
});

test('M14 inventory keeps native results separate from Node bookings',async()=>{
 const {pendingNativeCases}=await import('./h1/mix-r3.mjs');
 const keys=new Set();
 for await(const row of pendingNativeCases()){
  assert.equal(row.status,'NOT RUN');
  assert.equal(row.evidence,null);
  assert.equal(keys.has(row.key),false);
  keys.add(row.key);
 }
 assert.equal(keys.size,3234);
});

for(const changed of [true,false])test('M14 C original survives substituted evidence '+changed,async()=>{
 const f=await mixedFixture(),x=f.operation(0,changed);
 await x.begin();
 await x.run('promote',0,'abort');
 const original=f.h.snapshot(),c=JSON.parse(original),events=c.events.map(JSON.parse);
 const dispatch=events.findIndex(e=>e[6]==='dispatch'&&e[11]==='enter-committing');
 for(const field of ['approve','dispatch','observe']){
  const i=events.findIndex(e=>e[6]===field);
  const copy=structuredClone(c);
  copy.events[i]=copy.events.at(-1);
  const r=await f.h.diagnoseSource(x.id,raw(copy));
  assert.deepEqual(r.first,{dispatch,incomplete:i,phase:dispatch+1});
 }
 const copy=structuredClone(c);
 copy.checks.shift();
 assert.equal((await f.h.diagnoseSource(x.id,raw(copy))).first.incomplete,2);
 assert.equal((await f.h.diagnoseSource('foreign',original)).forbiddenDispatch,null);
 assert.equal(f.h.snapshot(),original);
 assert.equal((await f.h.diagnoseSource(x.id,original)).incompleteEvidence,false);
});

for(const step of ['admission','abandon-register','stage'])test('M14-01 atomic installation '+step,async()=>{
 for(const when of ['before','hook','await','after']){
  const f=await mixedFixture(),x=f.operation();
  if(step!=='admission')await x.run('admission');
  const q=await x.plan(step),snapshot=()=>raw([f.reg(),...f.db,x.current()]);
  const before=snapshot(),archive=f.h.capacityEvidence().slice(0,-2);
  const mutate=()=>{
   if(q.local)q.image['staged-candidate']=[];
   else q.registry['unresolved-index']=[];
  };
  if(when==='before')mutate();
  if(when==='after'){
   await x.execute(q);
   const installed=snapshot();
   mutate();q.delta.length=0;q.next=null;
   assert.equal(snapshot(),installed);
   assert.equal(f.reg()['unresolved-index'].length,1);
   if(q.local)assert.equal(f.db.get(q.target)['staged-candidate'].length,1);
   await f.h.verify(f.h.snapshot());
  }else{
   await assert.rejects(x.execute(q,'complete',async v=>{
    if(when==='await')await Promise.resolve();
    mutate();return v;
   }),/prestate/);
   assert.equal(snapshot(),before);
   const events=JSON.parse(f.h.snapshot()).events.map(JSON.parse);
   if(when!=='before'){
    assert.equal(events.at(-1)[6],'dispatch');
    assert.deepEqual(f.h.capacityStatus().live,['abort','complete','unknown']);
    await assert.rejects(x.run('stage'));
    assert.equal(snapshot(),before);
   }
  }
  assert.deepEqual(f.h.capacityEvidence().slice(0,archive.length),archive);
 }
});

for(const changed of [true,false])test('M14-02 current source evidence '+changed,async()=>{
 const {fixture}=await import('./h1/mix-source-fixture.js');
 const f=await fixture(),x=f.operation(0,changed);
 await x.run('admission');
 const original=f.h.snapshot(),diagnose=()=>f.h.diagnoseSource(x.id,original);
 for(const [key,gap] of Object.entries({badCopy:'copy',badProof:'proof',revoked:'owner',gateLost:'gate',
  missingProof:'proof',missingOriginal:'original',missingInventory:'inventory',markerDrift:'marker'})){
  f.control[key]=true;
  const r=await diagnose();
  assert.equal(r.incompleteEvidence,true);
  assert.equal(r.first.incomplete,5);
  assert.ok(r.currentGaps.includes(gap));
  assert.equal(r.forbiddenDispatch,null);
  f.control[key]=false;
  assert.equal((await diagnose()).incompleteEvidence,false);
 }
 f.control.publication='published';
 assert.equal((await diagnose()).publicationBlocked,true);
 f.control.publication='positively-none';
 assert.equal((await diagnose()).publicationBlocked,false);
 assert.equal(f.h.snapshot(),original);
 await x.run('abandon-register');
});
test('M14-02 independent dispatch survives inventory drift and disjoint B',async()=>{
 const {fixture}=await import('./h1/mix-source-fixture.js');
 const f=await fixture(),x=f.operation(0,false);
 await x.begin();
 const i=JSON.parse(f.h.snapshot()).events.length-2;
 await f.operation(2).run('admission');
 const original=f.h.snapshot();
 assert.equal((await f.h.diagnoseSource(x.id,original)).incompleteEvidence,false);
 f.reg()['unresolved-index'].pop();
 const r=await f.h.diagnoseSource(x.id,original);
 assert.ok(r.currentGaps.includes('inventory'));
 assert.equal(r.first.dispatch,i);
 assert.equal(r.first.phase,i+1);
 assert.equal(r.forbiddenDispatch,true);
});

test('M14 B table only, both orders and fresh inspection across every planned position',async()=>{
 const {positions}=await import('./h1/mix-r2.mjs');
 const {sourcePaths}=await import('./browser-h1/mix-native.mjs');
 const {continuationCell:cell}=await import('./h1/mix-r3.mjs');
 let count=0;
 for(const {mode,phase} of positions(sourcePaths)){
  const kind=mode.startsWith('group')?'group':'source';
  for(const result of ['blocked','prior','successor']){
   const base={kind,step:phase,result,classified:'F',current:'F',inspected:'F'};
   const a={...base,side:'A',next:{kind,step:phase==='stage'?'stage-ack':'commit-ack'}};
   const b={...base,side:'B',next:{kind:'group',step:'stage'}};
   const expected=kind==='group'&&result==='successor'?({stage:'S',promote:'K'}[phase]??null):null;
   assert.equal(cell(a),expected);
   assert.equal(cell(b),result==='blocked'?null:'L');
   assert.equal(cell({...a,current:'B',inspected:'B'}),null);
   assert.equal(cell({...b,current:'A'}),null);
   assert.equal(cell({...b,current:'A',inspected:'A'}),result==='blocked'?null:'L');
   for(const step of ['admission','source-ack','abandon-register','resolve-readback','other'])
    assert.equal(cell({...b,next:{kind:'source',step}}),null);
   assert.equal(cell({...a,next:{kind,step:'promote'}}),null);
   count++;
  }
 }
 assert.equal(count,231);
});

test('M14-01 delta, journal, prestate and await drift cannot be installed',async()=>{
 for(const fault of ['delta','journal','prestate','pending','intact']){
  const f=await mixedFixture(),x=f.operation(),q=await x.plan('admission');
  const before=f.h.snapshot();
  if(fault==='delta')q.delta[0][3]='[]';
  if(fault==='journal')q.next='[]';
  if(fault==='prestate')f.reg()['unresolved-index'].push(['foreign','drift']);
  const run=x.execute(q);
  if(fault==='pending')q.registry['source-intent'].length=0;
  if(fault==='intact'){
   await run;
   assert.equal(f.reg()['source-intent'][0][1],x.current());
  }else{
   await assert.rejects(run,/prestate/);
   assert.equal(f.h.snapshot(),before);
   assert.equal(x.current(),null);
   assert.equal(f.reg()['source-intent'].length,0);
  }
 }
});

test('M14-01 proof loss after plan and after dispatch preserves charged bytes',async()=>{
 const f=await mixedFixture(),x=f.operation();
 await x.run('admission');
 const q=await x.plan('abandon-register'),allocated=f.h.snapshot(),old=f.h.capacityEvidence();
 f.control.badProof=true;
 await assert.rejects(x.execute(q));
 assert.equal(f.h.snapshot(),allocated);
 assert.deepEqual(f.h.capacityEvidence(),old);
 f.control.badProof=false;
 await x.execute(q);
 assert.deepEqual(f.h.capacityEvidence().slice(0,-2),old.slice(0,-2));
 const status=f.h.capacityStatus(),frame=JSON.parse(status.frame);
 assert.equal(status.current[3],Buffer.byteLength(frame.capture)+Buffer.byteLength(frame.log)+
  Buffer.byteLength(raw([...frame.privateRecords,...f.h.capacityEvidence()])));
 const g=await mixedFixture(),y=g.operation();
 await y.run('admission');
 const db=raw([...g.db]),stage=await y.plan('stage');
 await assert.rejects(y.execute(stage,'complete',v=>{g.control.markerDrift=true;return v;}));
 assert.equal(JSON.parse(JSON.parse(g.h.snapshot()).events.at(-1))[6],'dispatch');
 assert.equal(raw([...g.db]),db);
 assert.deepEqual(g.h.capacityStatus().live,['abort','complete','unknown']);
 g.control.markerDrift=false;
 await assert.rejects(y.run('stage'));
});

test('M14 supplemental controls retain unknown observations separately',async()=>{
 const {pendingControls}=await import('./h1/mix-r3.mjs');
 const keys=new Set();
 for await(const row of pendingControls()){
  assert.equal(row.status,'NOT RUN');
  assert.equal(row.measuredWrites,null);
  assert.equal(row.positiveAbsence,null);
  assert.equal(keys.has(row.key),false);
  keys.add(row.key);
 }
 assert.equal(keys.size,77*3*39);
});

test('M14 D4 settlement ledger prices all ten frames and freezes on underestimation',async()=>{
 const {investigationBook}=await import('./h1/mix-r3.mjs');
 const {capture,log}=frame([genesis,allocation(1,'id')],[['a',raw('é😀')]],[['native','\\\"']]);
 const stages=['reserved','ticket','barrier','A1','B1','A2','B2','candidate','audit','published'];
 const records=stages.map((s,i)=>[raw([s,'é😀\\\"'.repeat(i===8?200:i)])]);
 const run=book=>{
  for(const [i,name] of stages.entries()){
   const cost=book.charge(name,capture,log,records[i]);
   assert.equal(cost[3],Buffer.byteLength(capture)+Buffer.byteLength(log)+Buffer.byteLength(raw([...records[i],book.ledger()])));
  }
  assert.equal(book.snapshot().complete,true);
  return book.snapshot().peak;
 };
 const peak=run(investigationBook());
 assert.deepEqual(run(investigationBook(peak)),peak);
 for(const mask of [1,2,4,8,15]){
  const book=investigationBook(peak.map((x,i)=>x-Number(!!(mask&(1<<i)))));
  assert.throws(()=>run(book),/capacity/);
  const old=book.ledger();
  assert.equal(book.snapshot().failed,true);
  assert.throws(()=>book.charge(stages[book.snapshot().count],capture,log,[]),/capacity/);
  assert.equal(book.ledger(),old);
 }
});

test('M14 independent joint inventory from genesis through AB/BA stale and denial',()=>{
 // Model only. Independently serialize each simultaneous set in full,
 // including the escaped archive, route catalogue and both book records.
 const initial=bookedFrame([genesis]);
 const archive=[raw(['prior block','é"\\']),raw(['rejected ticket',null])];
 const routes=[];
 for(const order of ['AB','BA']){
  const steps=[];
  let previous=initial;
  for(const id of order){
   const step=bookedStep(previous,id,'allocate-'+id);
   const c=JSON.parse(step.frame.capture),e=JSON.parse(c.events.at(-1));
   e[6]='allocate';e[13]=[[[id,'intent',[null,0]]],[]];
   c.events[c.events.length-1]=raw(e);
   c.objects.push([id,raw(['image',id])]);
   step.frame.capture=raw(c);
   steps.push(step);
   previous=step.frame;
  }
  for(const stop of ['stale','denied']){
   const last=bookedStep(previous,order[0],stop,'g2',raw([stop,previous.capture,previous.log]));
   routes.push({id:order+stop,steps:[...steps,last]});
  }
 }
 const retained=[...archive,raw(routes)];
 // Counter contents change, but each character has the same UTF-8 price.
 const record=raw(['1111','00000',Array(4).fill('000000000')]);
 function count(f,...copies){
  const c=JSON.parse(f.capture);
  const bytes=[f.capture,f.log,raw([...f.privateRecords,record,...copies,...retained])]
   .reduce((n,s)=>n+Buffer.byteLength(s),0);
  return [c.events.map(JSON.parse).filter(e=>e[6]==='allocate').length,c.events.length,c.objects.length,bytes];
 }
 function future(frame,live,index){
  const points=[count(frame)];
  for(const route of live){
   let prev=frame;
   for(const step of route.steps.slice(index)){
    points.push(count(prev,raw(step.frame),record),count(step.frame));
    prev=step.frame;
   }
  }
  return points[0].map((_,i)=>Math.max(...points.map(p=>p[i])));
 }
 const peak=future(initial,routes,0);
 for(const mask of [1,2,4,8,15]){
  const short=peak.map((x,i)=>x-Number(Boolean(mask&(1<<i))));
  assert.throws(()=>createCapacityBook(initial,routes,short,archive),/capacity/);
 }
 for(const route of routes){
  const book=createCapacityBook(initial,routes,peak,archive);
  let frame=initial;
  for(let i=0;i<=route.steps.length;i++){
   const snapshot=book.snapshot();
   const live=routes.filter(r=>raw(r.steps.slice(0,i))===raw(route.steps.slice(0,i)));
   const max=future(frame,live,i),current=count(frame);
   assert.deepEqual(snapshot.current,current);
   assert.deepEqual(snapshot.peak,max);
   assert.deepEqual(snapshot.remaining,max.map((n,j)=>n-current[j]));
   if(i===route.steps.length)break;
   const step=route.steps[i];
   const omitted={...step.frame,log:'[]'};
   assert.throws(()=>book.prepare(step.binding,omitted),/capacity/);
   assert.deepEqual(book.snapshot(),snapshot);
   book.commit(book.prepare(step.binding,step.frame),step.binding,frame);
   frame=step.frame;
  }
  assert.deepEqual(book.seal().slice(0,-1),retained);
 }
});

for(const changed of [true,false])for(const parallel of [true,false])
 test('M14 R3 C current facts × private faults '+JSON.stringify({changed,parallel}),async()=>{
  const {fixture}=await import('./h1/mix-source-fixture.js');
  for(const phase of ['prepared-or-staged','abort','complete']){
   const f=await fixture(),a=f.operation(0,changed);
   await a.run('admission');
   if(parallel)await f.operation(2).run('admission');
   if(changed){await a.run('stage');await a.run('stage-ack');}
   const current={markerDrift:'marker',missingInventory:'inventory',revoked:'owner',gateLost:'gate',
    publication:'publication'};
   const faults={missingOriginal:'original',missingProof:'proof',badCopy:'copy',badProof:'proof'};
   if(phase!=='prepared-or-staged')await a.run('enter-committing',0,phase);
   const before=f.h.snapshot(),db=raw([f.reg(),...f.db]),events=JSON.parse(before).events.map(JSON.parse);
   const end=events.length-1,dispatch=events.find(e=>e[6]==='dispatch'&&e[11]==='enter-committing')?.[4]??null;
   const diagnose=()=>f.h.diagnoseSource(a.id,before);
   const control=await diagnose();
   assert.deepEqual(control.first,{dispatch,incomplete:null,phase:phase==='complete'?end:null});
   for(const [key,gap] of Object.entries(current))for(const [fault,missing] of Object.entries(faults)){
    const old=f.control[key];
    f.control[key]=key==='publication'?'unknown':true;
    f.control[fault]=true;
    const d=await diagnose();
    assert.deepEqual(d.first,{...control.first,incomplete:end});
    assert.equal(d.forbiddenDispatch,dispatch===null?null:true);
    assert.equal(d.wrongPhase,control.wrongPhase);
    assert(d.currentGaps.includes(gap)&&d.currentGaps.includes(missing));
    f.control[key]=old;f.control[fault]=false;
    assert.deepEqual(await diagnose(),control);
    assert.equal(f.h.snapshot(),before);
    assert.equal(raw([f.reg(),...f.db]),db);
   }
  }
 });

test('M14 R4 C all source positions × B × terminal × current and private faults',async()=>{
 const {positions}=await import('./h1/mix-r2.mjs');
 const {sourcePaths}=await import('./browser-h1/mix-native.mjs');
 const {fixture}=await import('./h1/mix-source-fixture.js');
 const current={markerDrift:'marker',missingInventory:'inventory',revoked:'owner',gateLost:'gate',
  publication:'publication'};
 const faults={missingOriginal:'original',missingProof:'proof',badCopy:'copy',badProof:'proof'};
 const covered=new Set();
 for(const {mode,phase,id,path,at,prefix} of positions(sourcePaths)){
  if(mode.startsWith('group'))continue;
  for(const parallel of [false,true])for(const terminal of ['abort','complete']){
   const f=await fixture(),a=f.operation(0,!mode.startsWith('unchanged'));
   if(parallel)await f.operation(2).run('admission');
   for(const step of [...prefix,...path.slice(0,at).map(([name])=>name)])await a.run(step);
   await a.run(phase,0,terminal);
   const before=f.h.snapshot(),db=raw([f.reg(),...f.db]),events=JSON.parse(before).events.map(JSON.parse);
   const own=events.filter(e=>e[9]===a.id),end=events.length-1;
   assert.equal(own.at(-1)[13][1],terminal);
   const {dispatch,wrong}=diagnosisOracle(own);
   const diagnose=()=>f.h.diagnoseSource(a.id,before);
   const control=await diagnose();
   assert.deepEqual(control.first,{dispatch,incomplete:null,phase:wrong},id);
   assert.equal(control.wrongPhase,wrong!==null);
   assert.equal(control.forbiddenDispatch,dispatch!==null);
   for(const [key,gap] of Object.entries(current))for(const [fault,missing] of Object.entries(faults)){
    const old=f.control[key],saved=f.control[fault];
    f.control[key]=key==='publication'?'unknown':true;
    f.control[fault]=true;
    const d=await diagnose();
    assert.deepEqual(d.first,{dispatch,incomplete:end,phase:wrong});
    assert.equal(d.forbiddenDispatch,dispatch===null?null:true);
    assert.equal(d.wrongPhase,control.wrongPhase);
    assert(d.currentGaps.includes(gap)&&d.currentGaps.includes(missing));
    f.control[key]=old;f.control[fault]=saved;
    assert.deepEqual(await diagnose(),control);
    assert.equal(f.h.snapshot(),before);
    assert.equal(raw([f.reg(),...f.db]),db);
    covered.add(raw([id,parallel,terminal,key,fault]));
   }
  }
 }
 assert.equal(covered.size,34*2*2*5*4);
});

test('M14 R5 native admission masks, UTF-8 and simultaneous retained read',async()=>{
 const {boundaryVectors,admitNative}=await import('./h1/mix-r3.mjs');
 for(const literal of ['ascii','é','😀','"\\\n','\ud800']){
  const value=raw([literal,literal]),table=[['shared',value]];
  const start=frame([genesis],table),next=frame([genesis,allocation(1,'A')],table,
   [raw([value])],[start.capture,value,raw([value,value])]);
  const {peak}=capacityPlan(start,[{id:'read',frames:[next]}]);
  assert.equal(peak[2],1);
  assert.equal(peak[3],Buffer.byteLength(next.capture+next.log+raw(next.privateRecords)));
  for(const {mask,held,over} of boundaryVectors(peak)){
   const exact=admitNative(peak,held);
   for(const [k,n] of exact.entries())if(mask&(1<<k))assert.equal(n,capacityLimits[k]);
   assert.throws(()=>admitNative(peak,over),/capacity/);
   if(mask===8)admitNative(measureEvidence(start),over);
  }
 }
});

test('M14 R5 §95.2.6 C separates forbidden dispatch from aborted observation',()=>{
 const make=(seq,kind,terminal)=>[null,null,null,null,seq,null,kind,null,null,null,null,
  'enter-committing',null,[null,terminal]];
 const rows=[make(5,'dispatch'),make(6,'observe','abort')];
 assert.deepEqual(diagnosisOracle(rows),{dispatch:5,wrong:null});
 rows.push(make(8,'dispatch'));
 assert.deepEqual(diagnosisOracle(rows,{result:'prior',end:12}),{dispatch:5,wrong:null});
 assert.deepEqual(diagnosisOracle(rows,{result:'successor',end:12}),{dispatch:5,wrong:12});
 rows.push(make(9,'observe','complete'));
 assert.deepEqual(diagnosisOracle(rows),{dispatch:5,wrong:9});
});

import {classify,sha} from './h1/mix-r6.mjs';
import {checkScan,scanGrowth} from './h1/mix-transition-host.js';

test('M14 R6 D-02/03/05 conflict, missing retained copy and UTF-8 scan growth',()=>{
 const s=raw(['é','"','\\','😀']);
 assert.throws(()=>measureEvidence(frame([genesis],[['h',s],['h','[]']])),/capacity/);
 const short=measureEvidence(frame([genesis],[],[],[s]));
 const actual=measureEvidence(frame([genesis],[],[],[s,s]));
 assert.throws(()=>requireCapacity(actual,short),/capacity/);
 for(const field of ['vault-record','unresolved-index']){
  const scan=value=>raw({[field]:[['key',value]]});
  const base=scan(s),growth=scan(s+'x'.repeat(scanGrowth));
  checkScan(base,growth);
  checkScan(growth,base);
  checkScan(base,scan('é😀\n"'));
  assert.throws(()=>checkScan(base,scan(s+'x'.repeat(scanGrowth+1))),/capacity/);
  assert.throws(()=>checkScan(base,undefined),/capacity/);
 }
});

test('M14 R6 D-11 B alone fits, A stale tail blocks before B, timeout cannot consume a ticket',async()=>{
 const {initial,a,ab,stale}=bookingFixture();
 const route=steps=>[{id:'AB',steps}];
 const limited=createCapacityBook(initial,route([a,ab])).snapshot().peak;
 assert.throws(()=>createCapacityBook(initial,route([a,ab,stale]),limited),/capacity/);
 const book=createCapacityBook(initial,route([a,ab,stale]));
 book.commit(book.prepare(a.binding,a.frame),a.binding,initial);
 const held=book.snapshot();
 const source=new AbortController();
 const interrupted=createCapacityBook(initial,route([a,ab,stale]),undefined,[],source.signal);
 interrupted.commit(interrupted.prepare(a.binding,a.frame),a.binding,initial);
 const ticket=interrupted.prepare(ab.binding,ab.frame);
 const signal=AbortSignal.timeout(1);
 signal.addEventListener('abort',()=>source.abort(signal.reason),{once:true});
 await new Promise(resolve=>setTimeout(resolve,10));
 assert.throws(()=>interrupted.commit(ticket,ab.binding,a.frame),{name:'TimeoutError'});
 assert.throws(()=>interrupted.prepare(ab.binding,ab.frame),{name:'TimeoutError'});
 assert.deepEqual(interrupted.snapshot(),held);
 book.commit(book.prepare(ab.binding,ab.frame),ab.binding,a.frame);
 assert.deepEqual(book.commit(book.prepare(stale.binding,stale.frame),stale.binding,ab.frame).remaining,[0,0,0,0]);
});

test('M14 R6 O4 paired evidence refuses gaps, duplicate orders, invalid N/A, writes and overflow',()=>{
 // Validator unit vectors only. No generated fixture is written to the register.
 const pos={id:'fixture',phase:'stage',prefix:[],at:0};
 const row={key:'fixture/abort/intact',outcome:'abort',challenge:'intact'};
 const records=['AB','BA','stale'].map(order=>{
  const append=kind=>[kind,[1,9,2,100],[0,0,0,0],5,sha('before'),sha('after'),1,75,80];
  const accounting=[{point:'reserve',step:'genesis',binding:sha('genesis'),masks:15,peak:[1,9,2,100],branches:[[]],
   points:['genesis','binding'].map(append)}];
  for(let i=0;i<2+Number(order==='stale');i++){
   for(const point of order==='stale'&&i===0?['reserve']:['reserve','dispatch']){
    accounting.push({point,binding:sha(i),masks:15,peak:[1,9,2,100],branches:Array(15).fill([]),
     points:['dispatch','investigate','authority','settle','integrate','read'].map(append)});
   }
  }
  const control={context:sha([order,0]),order,key:row.key,originalDB:true,seed:3,lead:0,
   before:sha(1),after:sha(1),final:sha(1),baseline:sha(1),writes:[['registry']],measuredWrites:1,
   stale:order==='stale'?[2]:[],targetEvent:5,resolveEvent:9,first:'prior',firstDeviation:null,
   intervention:[],delta:[],dbDiff:{target:[],intervention:[],recovery:[]},dispatches:2,
   recoveryDispatches:0,recoveryWrites:0,unauthorizedWrites:0,refusal:false,accounting};
  return {control,controlHash:sha(control),trial:{...structuredClone(control),context:sha([order,1])}};
 });
 assert.equal(classify(pos,row,records).status,'PASS');
 assert.equal(classify(pos,row,records.slice(1)).status,'NOT RUN');
 assert.throws(()=>classify(pos,row,[...records,records[0]]));
 for(const mutate of [p=>delete p.control,p=>p.trial.recoveryWrites++,p=>p.trial.unreachable={},
  p=>p.trial.accounting[1].points[0][1][3]++,p=>p.trial.accounting.shift(),p=>p.trial.accounting[0].points.pop(),
  p=>p.trial.accounting.push(p.trial.accounting.shift()),p=>p.trial.accounting[1].branches.pop(),p=>p.trial.originalDB=false,p=>p.trial.unauthorizedWrites++,
  p=>p.trial.accounting[1].points[0][3]++,p=>p.trial.accounting[1].points[0][6]=null,
  p=>p.control.context=p.trial.context,p=>delete p.trial.dbDiff]){
  const copy=structuredClone(records);mutate(copy[0]);
  assert.throws(()=>classify(pos,row,copy));
 }
});

test('M14 R6 forecast rejects every missing private read slot despite aggregate headroom',async()=>{
 const {checkReadInventory}=await import('./h1/mix-transition-host.js');
 const {continuation}=await import('./browser-h1/mix-read.mjs');
 const frontier=['run',4,'digest',5],D=raw({frontier}),scan=null;
 const subject={frontier,scope:['s','p','r'],intent:'i',vs:['v'],attempt:'a',link:'digest',
  session:'owner',read:'read',prior:'{}',successor:'{"changed":true}',foreign:'[]'};
 const {prepare,bytes}=continuation(subject,frontier,scan);
 const description=raw({...subject,prepare});
 const {events}=JSON.parse(bytes);
 const base={privateRecords:['prefix']};
 const frame={capture:raw({events}),log:raw([description,scan,bytes]),privateRecords:[
  ...base.privateRecords,D,subject.prior,subject.successor,description,bytes,raw(scan),
  raw([subject.link,events,subject.session,4,scan,null]),
  raw({subject:description,mode:'read-only',decision:'allow'})
 ]};
 checkReadInventory(frame,base,D);
 for(let i=0;i<frame.privateRecords.length;i++){
  const incomplete=structuredClone(frame);
  incomplete.privateRecords[i]='omitted';
  assert.throws(()=>checkReadInventory(incomplete,base,D));
  incomplete.privateRecords.splice(i,1);
  assert.throws(()=>checkReadInventory(incomplete,base,D),/incomplete read inventory/);
 }
});

test('M14 R7 host enumerates registry overtakes and excludes nested or physical overtakes',async()=>{
 const {interleavings}=await import('./h1/mix-transition-host.js');
 const rows=interleavings();
 assert.equal(rows.length,new Set(rows).size);
 assert.deepEqual(rows.slice(0,2),['AB','BA']);
 const {positions}=await import('./h1/mix-r2.mjs');
 const {sourcePaths}=await import('./browser-h1/mix-native.mjs');
 const registry=new Set([...positions(sourcePaths)].map(p=>p.phase));
 for(const local of ['stage','promote','remove-artifact','abandon-remove-stage'])
  assert(registry.delete(local));
 assert.deepEqual(new Set(rows.slice(2)),new Set([...registry].map(step=>'stage/registry/'+step+'/stale')));
});

test('M14 R7 incremental reserve burns IDs, binds the owner and freezes on invalid replay',async()=>{
 const {createMixTransitionHost}=await import('./h1/mix-transition-host.js');
 const {fixture}=await import('./h1/mix-source-fixture.js');
 const c=JSON.parse((await fixture()).h.snapshot()),objects=new Map(c.objects);
 const [profiles,,registry,vaults,staticIds]=JSON.parse(c.events[0])[13];
 const read=h=>JSON.parse(objects.get(h));
 const host=await createMixTransitionHost({profiles,registry:read(registry),runId:c.frontier[0],
  vaults:vaults.map(([v,h])=>[v,read(h)]),staticIds,allocationOnly:true});
 const owner=host.bindOwner(profiles[0],crypto.randomUUID());
 const id=crypto.randomUUID(),r=crypto.randomUUID(),batch=[[id,'intent',[null,0]]];
 await assert.rejects(host.reserve({...owner},id,batch));
 const [a,b]=await Promise.allSettled([host.reserve(owner,id,batch),host.reserve(owner,id,batch)]);
 assert.equal(a.status,'fulfilled');
 assert.equal(b.status,'rejected');
 const inspect=v=>host.reserve(owner,id,[[v,'temporary-inspect',[null,0]]],'inspect');
 await inspect(r);
 const old=host.snapshot();
 assert.equal((await host.verify(old)).eventCount,3);
 await assert.rejects(inspect(r));
 await assert.rejects(inspect(crypto.randomUUID()));
 assert.equal(old,host.snapshot());
 await assert.rejects(host.verify(raw({...JSON.parse(old),frontier:c.frontier})));
});

test('M14 R7-B remaining commitment cannot regrow inside the original peak',async()=>{
 const {remainingCeiling}=await import('./h1/mix-transition-host.js');
 const peak=[8,80,40,8000],used=[1,10,5,1000],rest=[1,4,2,500];
 const cap=remainingCeiling(peak,used,rest);
 assert.deepEqual(cap,[2,14,7,1500]);
 assert(Object.isFrozen(cap));
 assert.deepEqual(remainingCeiling(cap,cap,[0,0,0,0]),cap);
 for(let i=0;i<4;i++){
  const extra=rest.with(i,rest[i]+1);
  assert.doesNotThrow(()=>remainingCeiling(peak,used,extra));
  assert.throws(()=>remainingCeiling(cap,used,extra),/capacity/);
  assert.throws(()=>remainingCeiling(cap,used,rest.with(i,-1)),/capacity/);
 }
});

test('M14 R7-C each branch keeps its own costs and never borrows headroom from another',async()=>{
 const {branchBooking,coveringBranches,evidenceFields}=await import('./h1/mix-transition-host.js');
 const cost=change=>({...Object.fromEntries(evidenceFields.map(k=>[k,4])),...change});
 const point=(kind,change,vector)=>({kind,mid:false,cost:cost(change),vector});
 const a={id:'a',points:[point('prepare',{log:9},[1,2,3,50]),point('observe',{log:20},[1,3,3,70])]};
 const b={id:'b',points:[point('prepare',{scan:9},[1,2,5,60])]};
 const {peak,limits,costs}=branchBooking([1,1,1,40],[a,b]);
 assert.deepEqual(peak,[1,3,5,70]);
 assert.deepEqual(costs.map(x=>[x.id,x.peak,x.remaining]),[['a',[1,3,3,70],[0,2,2,30]],['b',[1,2,5,60],[0,1,4,20]]]);
 assert.equal(limits.log,20);
 assert.equal(limits.scan,9);
 assert.equal(costs[0].limits.scan,4);
 const options=[a.points[0],b.points[0]].map(point=>({point}));
 assert.equal(coveringBranches(options,cost({log:9}),[1,2,3,50]).length,1);
 // Both fields fit the joint maximum, but no single branch contains them.
 assert.equal(coveringBranches(options,cost({log:9,scan:9}),[1,2,3,55]).length,0);
 assert.equal(coveringBranches(options,cost({log:9}),[1,2,5,50]).length,0);
});

test('M14 R7-C reconstructed evidence refuses empty, substituted, missing and extra categories',async()=>{
 const {comparePoint}=await import('./h1/mix-r6.mjs');
 const expected={capture:'{}',log:'["x"]',scan:'"y"'},actual={capture:2,log:5,scan:7};
 const point={kind:'read',expected,actual};
 comparePoint(point,{...expected},{...actual});
 for(const k of Object.keys(expected)){
  for(const value of ['null','[]','"z"'])assert.throws(()=>comparePoint(point,{...expected,[k]:value},actual),/missing or changed/);
  assert.throws(()=>comparePoint(point,{...expected},{...actual,[k]:actual[k]-1}),/evidence size/);
  const less={...expected};delete less[k];
  assert.throws(()=>comparePoint(point,less,actual),/unknown category/);
 }
 assert.throws(()=>comparePoint(point,{...expected,other:'null'},actual),/unknown category/);
});

test('M14 R7-D sealed cost book has a fixed width and returns its own costs',async()=>{
 const {sealForecast,openForecast,evidenceFields}=await import('./h1/mix-transition-host.js');
 const cost=n=>Object.fromEntries(evidenceFields.map((k,i)=>[k,n+i]));
 const make=n=>({branches:[{id:'complete',points:[{kind:'swap',mid:false,digest:'a'.repeat(64),cost:cost(n),vector:[1,2,3,n]},
  {kind:'scan',mid:true,digest:null,cost:cost(n+1),vector:[1,2,3,n+1]}]}],windows:[['complete',cost(n)]]});
 const small=sealForecast(make(4)),large=sealForecast(make(134217728));
 assert.equal(small.length,large.length);
 const {branches,windows}=openForecast(large);
 assert.deepEqual(branches,make(134217728).branches);
 assert.deepEqual(windows.get('complete'),cost(134217728));
 // A counter outside the fixed width is refused, never truncated.
 for(const n of [1e9,-1,0.5])assert.throws(()=>sealForecast(make(n)),/counter/);
});

test('M14 R7-D scan bound counts added rows per store and prices all their labels',async()=>{
 const {scanRows,scanRowGrowth,labelBound,readLabels}=await import('./h1/mix-transition-host.js');
 const vault='00000000-0000-4000-8000-00000000abcd',other='00000000-0000-4000-8000-00000000ef01';
 const image=()=>[{registry:{'unresolved-index':[['a','1'],['b','2']],journal:[]},['pwa-core-h1-v1-vault:'+vault]:{'vault-record':[['current','x']],'source-cursor':[]}},
  [[other,{'vault-record':[['current','y']],'source-cursor':[]}]]];
 const base=image(),stores=([own,foreign])=>[...Object.values(own),...foreign.map(([,db])=>db)].flatMap(db=>Object.values(db));
 assert.equal(scanRowGrowth(base,image()),0);
 for(const i of stores(base).keys()){
  for(const values of ['same','different']){
   const next=image(),rows=stores(next)[i];
   for(let n=0;n<scanRows;n++)rows.push(['r'+n,values==='same'?'':String(n)]);
   assert.equal(scanRowGrowth(base,next),scanRows);
   const exact=Buffer.byteLength(JSON.stringify(JSON.stringify(readLabels(...next))));
   assert(exact<=labelBound(...base,scanRows)+4,'unpriced labels '+i);
   // One priced row, as before R7-D, does not cover these notes.
   assert(exact>labelBound(...base,1)+4);
   rows.push(['z','']);
   assert.equal(scanRowGrowth(base,next),scanRows+1);
  }
 }
 // Removed rows elsewhere do not make room for more added ones.
 const moved=image(),[index]=stores(moved);
 stores(moved).at(-1).push(...index.splice(0,2));
 assert.equal(scanRowGrowth(base,moved),2);
 const strange=image();strange[0].registry.extra=[];
 assert.throws(()=>scanRowGrowth(base,strange),/scan catalog/);
});

test('M14 R7-E gaps between points have their own sealed price and enter peak and book',async()=>{
 const {sealForecast,openForecast,branchBooking,evidenceFields}=await import('./h1/mix-transition-host.js');
 const cost=n=>Object.fromEntries(evidenceFields.map(k=>[k,n])),point=(kind,n)=>({kind,mid:false,digest:null,cost:cost(n),vector:[1,2,3,n]});
 const branches=[{id:'a',points:[point('swap',10),point('observe',20)]},{id:'b',points:[point('swap',10)]}];
 const gaps=[['a',[[4,0],[7,90]]],['b',[[4,0]]]],sealed=sealForecast({branches,windows:[],gaps});
 assert.deepEqual([...openForecast(sealed).gaps],gaps);
 // Scans in hand before a point can exceed the point itself.
 const without=branchBooking([1,1,1,5],branches),booking=branchBooking([1,1,1,5],branches,gaps);
 assert.deepEqual(without.peak,[1,2,3,20]);
 assert.deepEqual(booking.peak,[1,2,3,90]);
 assert.deepEqual(booking.costs.map(({id,remaining})=>[id,remaining]),[['a',[0,1,2,85]],['b',[0,1,2,5]]]);
 for(const n of [1e9,-1,0.5])assert.throws(()=>sealForecast({branches,windows:[],gaps:[['a',[[4,n]]]]}),/counter/);
 for(const k of ['target','flight'])assert(evidenceFields.includes(k),'unmeasured '+k);
});

test('M14 R7-E the evidence host hands over its only genesis and keeps no second one',async()=>{
 const {createMixEvidenceHost}=await import('./h1/mix-evidence-host.js');
 const {fixture}=await import('./h1/mix-source-fixture.js');
 const c=JSON.parse((await fixture()).h.snapshot()),table=new Map(c.objects);
 const [profiles,,registry,vaults,staticIds]=JSON.parse(c.events[0])[13],read=h=>JSON.parse(table.get(h));
 const make=()=>createMixEvidenceHost({profiles,registry:read(registry),runId:c.frontier[0],vaults:vaults.map(([v,h])=>[v,read(h)]),staticIds});
 const host=await make(),copy=host.snapshot(),{genesis,profiles:own}=host.handover();
 assert.deepEqual(genesis,copy);assert.notEqual(genesis,copy);
 assert.deepEqual(own,profiles);
 // The very same strings and arrays, unchangeable for either side.
 assert.throws(()=>genesis.events.push('x'),TypeError);
 assert.throws(()=>{own[0].domains[0].vaultId='x';},TypeError);
 assert.throws(()=>host.handover(),/weigert/);
 const owner=host.bindOwner(own[1],c.frontier[0]);
 await assert.rejects(host.reserve(owner,c.frontier[0],[]),/weigert/);
 // Without a handover the host keeps working on its own original.
 const separate=await make();
 assert.deepEqual(separate.snapshot().events,genesis.events);
 separate.snapshot().events.push('x');
 assert.equal(separate.snapshot().events.length,1);
});

test('M14 R7-F an operation keeps nothing before its first plan and its proposal is an own category',async()=>{
 const {evidenceFields}=await import('./h1/mix-transition-host.js'),{fixture}=await import('./h1/mix-source-fixture.js');
 assert(evidenceFields.includes('proposal'));
 const f=await fixture(),op=f.operation();
 assert.equal(f.retainedProposals(),'[[],[]]');
 await op.run('admission');
 const [[row,...more],running]=JSON.parse(f.retainedProposals());
 assert.deepEqual([more,running],[[],[]]);
 // The first journal, one candidate, one record and one line per domain.
 assert.equal(JSON.parse(row[0])[3],op.id);
 assert.deepEqual(row.slice(1,4).map(x=>x.length),[1,1,1]);
 assert.deepEqual(row[7],row[4].map(x=>x[0]));
 assert(row.slice(8).every(x=>x!==null));
});
