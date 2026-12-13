import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {fixture} from './h1/mix-source-fixture.js';
import {U} from './h1/fixtures.js';
const raw=JSON.stringify,hash=x=>createHash('sha256').update(raw(x)).digest('hex');
const witness=(f,x)=>JSON.parse(f.reg()['completion-witness'].find(([k])=>k===x.id)[1]);

test('MIX source → overlapping group → no-change follows independent scope and physical heads',async()=>{
 const f=await fixture(),a=f.operation();await a.complete();
 const old=f.db.get(U(20)),group=f.operation(1);await group.complete();
 const w=witness(f,group),middle=f.db.get(U(20));
 assert.equal(w[10],null);assert.equal(w[12][0][11][1],a.id);assert.equal(w[12][1][11],null);
 assert.deepEqual(middle['source-cursor'],old['source-cursor']);
 assert.deepEqual(middle['source-receipt'],old['source-receipt']);
 assert.notEqual(middle['vault-record'][0][1].revision,old['vault-record'][0][1].revision);
 const other=f.db.get(U(21)),b=f.operation(0,false),r=await b.complete();
 const last=witness(f,b),current=f.db.get(U(20));
 assert.equal(last[10][1],a.id);assert.equal(last[12][0][11][1],group.id);
 assert.deepEqual(r.history.completionOrder,[a.id,group.id,b.id]);
 assert.equal(current['source-receipt'].length,2);assert.deepEqual(current['source-receipt'][0],old['source-receipt'][0]);
 assert.deepEqual(current['vault-record'],middle['vault-record']);assert.deepEqual(f.db.get(U(21)),other);
 assert.equal(JSON.parse(current['source-cursor'][0][1])[10],w[12][0][4]);
 assert.equal(new Set(r.allocationProof.allocations.map(a=>a[0])).size,r.allocationProof.allocations.length);
 const bytes=f.h.snapshot(),capture=JSON.parse(bytes);
 const events=capture.events.map(JSON.parse),k=events.findIndex(e=>e[11]==='source-ack'&&e[6]==='observe');
 // Rehash the candidate only. The controller's retained high-water is immutable.
 events.splice(k,1);
 for(let i=k;i<events.length;i++){events[i][4]=i;events[i][5]=hash(events[i-1]);}
 capture.events=events.map(raw);capture.frontier=[capture.frontier[0],events.length-1,hash(events.at(-1)),events.length];
 await assert.rejects(f.h.verify(raw(capture)));assert.equal(f.h.snapshot(),bytes);
});
test('MIX staged abandon → group → first changed source keeps archive and disjoint live B intact',async()=>{
 const f=await fixture(),b=f.operation(2);await b.run('admission');await b.run('stage');
 const foreign=structuredClone(f.db.get(U(22))),index=f.reg()['unresolved-index'][0];
 const a=f.operation();
 for(const s of ['admission','stage','stage-ack','abandon-register','abandon-delete-intent','abandon-remove-stage','abandon-ack','abandon-retire'])await a.run(s);
 const archive=structuredClone(f.reg()['abandon-archive']);
 const group=f.operation(1);await group.complete();const x=f.operation(),r=await x.complete();
 assert.deepEqual(f.reg()['abandon-archive'],archive);assert.deepEqual(r.history.abandonOrder,[a.id]);
 assert.deepEqual(r.history.completionOrder,[group.id,x.id]);assert.equal(r.history.liveCount,1);
 assert.equal(witness(f,x)[12][0][11][1],group.id);assert.equal(witness(f,x)[10],null);
 assert.deepEqual(f.reg()['unresolved-index'],[index]);assert.deepEqual(f.db.get(U(22)),foreign);
 assert.deepEqual(f.reg()['source-intent'],[[b.id,b.current()]]);
});
test('MIX index exclusion, stale scope anchor, skipped physical predecessor and foreign rows fail closed',async()=>{
 const f=await fixture(),x=f.operation(0,false);await x.run('admission');
 await assert.rejects(f.operation(1).run('admission'));
 await x.run('enter-committing');await x.finish();
 const y=f.operation(0,false),q=await y.plan('admission');
 for(const k of [0,1]){
  const altered=structuredClone(q);
  if(k===0)altered.payload[10][0]=null;else altered.payload[10][1][0][1]=null;
  await assert.rejects(y.execute(altered));
 }
 const drift=structuredClone(q);drift.registry['unresolved-index']=[];
 drift.payload[15]=hash(drift.registry);await assert.rejects(y.execute(drift));
 await y.execute(q);await y.run('enter-committing');await y.run('promote');await y.run('source-ack');
 const fin=await y.plan('finalize'),w=JSON.parse(fin.delta[0][3]);
 w[12][0][11]=null;fin.registry['completion-witness'].find(r=>r[0]===y.id)[1]=fin.delta[0][3]=raw(w);
 fin.payload[15]=hash(fin.registry);await assert.rejects(y.execute(fin));
});
test('MIX global exclusions include retired, aborted, static and original intermediate revisions',async()=>{
 const f=await fixture(),x=f.operation();const r=await x.complete(),before=raw(f.reg());
 const y=f.operation(0,false);await y.run('admission');
 const initial=f.h.snapshot();
 for(const id of [...r.allocationProof.allocations.map(a=>a[0]),U(400),U(100),U(700),U(800)]){
  await assert.rejects(y.reserveId(id));assert.equal(f.h.snapshot(),initial);
 }
 assert.equal(raw(f.reg()['completion-witness']),raw(JSON.parse(before)['completion-witness']));
 await y.run('enter-committing');await y.run('promote',0,'abort');
 const used=JSON.parse(y.current())[4];await assert.rejects(y.reserveId(used));
});
test('MIX returning group follows two distinct physical predecessors and its own earlier scope',async()=>{
 const f=await fixture(),first=f.operation(1);await first.complete();
 const source=f.operation(0,false);await source.complete();
 const cursor=structuredClone(f.db.get(U(20))['source-cursor']);
 const next=f.operation(1),r=await next.complete(),w=witness(f,next);
 assert.deepEqual(r.history.completionOrder,[first.id,source.id,next.id]);
 assert.equal(w[10][1],first.id);
 assert.deepEqual(w[12].map(d=>d[11][1]),[source.id,first.id]);
 assert.deepEqual(f.db.get(U(20))['source-cursor'],cursor);
 assert.equal(f.reg()['unresolved-index'].length,0);
 assert.equal(f.reg()['vault-anchor'].length,2);
});
