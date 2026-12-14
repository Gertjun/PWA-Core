import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture} from './h1/mix-source-fixture.js';
import {acceptance,positions} from './h1/mix-r2.mjs';
import {sourcePaths} from './browser-h1/mix-native.mjs';

test('M13 matrix enumerates positions without granting recovery',()=>{
 const steps=[...positions(sourcePaths)],rows=[...acceptance(sourcePaths)];
 assert.equal(steps.length,27+16+14+6+2+2+5+5);
 assert.equal(new Set(steps.map(x=>x.id)).size,steps.length);
 assert.equal(new Set(rows.map(JSON.stringify)).size,steps.length*3*14);
 assert.equal(steps.filter(x=>x.phase==='admission').length,4);
 assert.equal(steps.filter(x=>x.phase.endsWith('retire')).length,8);
});

for(const first of [1,2])test('M13 concurrent reservation, busy then collision, first owner '+first,async()=>{
 const f=await fixture(),other=3-first,initial=f.h.snapshot();
 const db=()=>JSON.stringify([f.reg(),...f.db]),before=db();
 const [a,b,x,y]=Array.from({length:4},()=>crypto.randomUUID());
 const reserve=(i,id,rev)=>f.reserve(i,id,[[id,'intent',[null,0]],[rev,'prepared-revision',[null,0]]]);
 const [winner,blocked]=await Promise.allSettled([reserve(first,a,x),reserve(other,b,x)]);
 assert.equal(winner.status,'fulfilled');
 assert.equal(blocked.status,'rejected');
 assert.match(blocked.reason.stack,/mix-transition-host.js:205:/);
 const original=f.h.snapshot(),events=JSON.parse(original).events;
 assert.deepEqual(events.slice(0,-1),JSON.parse(initial).events);
 assert.equal(JSON.parse(events.at(-1))[9],a);
 await assert.rejects(reserve(other,b,x),/allocatie/);
 assert.equal(f.h.snapshot(),original);
 await reserve(other,b,y);
 const proof=await f.h.verify(f.h.snapshot());
 assert.equal(proof.eventCount,3);
 assert.deepEqual(proof.allocationProof.allocations.map(r=>r[0]),[a,x,b,y]);
 assert.equal(db(),before);
});
