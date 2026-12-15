import test from 'node:test';
import assert from 'node:assert/strict';
import {capacityLimits,capacityPlan,measureEvidence,requireCapacity} from './h1/mix-r3.mjs';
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
