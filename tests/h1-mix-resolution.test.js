import {U} from './h1/fixtures.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture} from './h1/mix-source-fixture.js';
import {verifyRead} from './browser-h1/mix-read.mjs';
import {createHash} from 'node:crypto';

const raw=JSON.stringify,hash=x=>createHash('sha256').update(raw(x)).digest('hex');
test('MIX resolution cannot replace unknown observation, append twice or bypass the original frontier',async()=>{
 const f=await fixture(),a=f.operation(1),b=f.operation(2);
 await b.run('admission');await a.run('admission');
 const prior=f.h.snapshot();
 await a.run('stage',0,'unknown');
 const original=f.h.snapshot(),c=JSON.parse(original);
 const extension=raw({frontier:c.frontier,events:[],objects:[]});
 for(const before of [prior,original]){
  await assert.rejects(f.h.integrate(before,extension,()=> 'successor'));
  assert.equal(f.h.snapshot(),original);
 }
 await assert.rejects(b.run('stage'));
 assert.equal(f.h.snapshot(),original);
 assert((await f.h.verify(original)).outstanding);
});

test('MIX readback refuses a forged successor even with a recomputed terminal digest',()=>{
 const frontier=['run',3,'dispatch',4],vs=[U(20)],scope=['s','p','r'];
 const image={registry:{},['pwa-core-h1-v1-vault:'+vs[0]]:[]};
 const successor={...image,registry:{changed:true}};
 const subject={frontier,scope,intent:'i',vs,attempt:'a',link:'dispatch',session:'observer',read:'read',
  prior:raw(image),successor:raw(successor),foreign:'[]'};
 const events=[],objects=new Map();
 function keep(x){objects.set(hash(x),raw(x));return hash(x);}
 let last='dispatch';
 function add(kind,payload){
  const row=['pwa-core','h1-mix-fixture-event',1,'run',4+events.length,last,kind,
   scope,'observer','i',vs,'resolve-readback','read',payload];
  events.push(raw(row));last=hash(row);
 }
 const a=keep(image),b=keep(successor);
 add('prepare',['a','dispatch',frontier,a,b]);subject.prepare=last;
 add('approve',[last,'a','dispatch','observer','read-only','allow']);
 add('observe',[last,'a','dispatch','observer','settled',keep({}),[[vs[0],keep([])]],keep([])]);
 const observation=last;
 add('resolve',[last,'a','dispatch','observer',a,b,'prior']);
 const valid=raw({events,objects:[...objects],frontier:['run',7,last,8]});
 assert.equal(verifyRead(valid,subject,raw([image,[]])),'prior');
 assert.throws(()=>verifyRead(valid,subject,raw([image,[['foreign',[]]]])));
 assert.throws(()=>verifyRead(valid,subject,raw([successor,[]])));
 events.pop();last=observation;
 add('resolve',[last,'a','dispatch','observer',a,b,'successor']);
 const bytes=raw({events,objects:[...objects],frontier:['run',7,last,8]});
 assert.throws(()=>verifyRead(bytes,subject,raw([image,[]])));

});
