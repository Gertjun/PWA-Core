import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture,allStaged,enter,cas,promote,terminal,commitPlan,prepareCommit,hash} from './h1/mix-group-fixture.js';
import {verifyMixTransitionEvidence} from '../js/core/h1/mix-transition-evidence.js';
for(const two of [true,false])test('MIX ordered complete with retained index and artifacts, two='+two,async()=>{
 const {f,state:s}=await terminal(two),bytes=f.h.snapshot(),objects=new Map(JSON.parse(bytes).objects);
 const reg=JSON.parse(objects.get(s.registry)),j=JSON.parse(JSON.parse(objects.get(s.current)));
 assert.equal(j[9],'complete');assert.equal(reg['unresolved-index'].length,s.physical.length+1);
 assert.equal(reg.journal.find(r=>r[0]===f.B.intent)[1],f.B.journal);
 for(const [i,d] of j[10].entries()){
  const inv=JSON.parse(objects.get(s.physical[i][1]));
  assert.deepEqual(d.slice(13),[3,d[7]]);assert.equal(inv['vault-record'][0][1].revision,d[7]);
  assert.equal(inv.receipt.length,1);assert.equal(inv['staged-candidate'].length,1);
 }
 await assert.rejects(verifyMixTransitionEvidence(bytes,bytes,f.h.prefix(),{interleaved:true,groupStage:true,groupStageAck:true,groupPromote:true}));
 await assert.rejects(cas(f,s,'complete'));
});
async function first(){
 const f=await fixture(),s=await promote(f,await enter(f,await allStaged(f)),0);
 return {f,s};
}
test('MIX cannot skip commit, domain confirmation or second promotion',async()=>{
 const {f,s}=await first();await assert.rejects(cas(f,s,'domain-ack',0));
 const a=await cas(f,s,'commit-ack',0);
 await assert.rejects(promote(f,a,1));await assert.rejects(cas(f,a,'complete'));
 const b=await cas(f,a,'domain-ack',0);
 await assert.rejects(cas(f,b,'commit-ack',1));await assert.rejects(promote(f,b,0));
});
test('MIX rejects internally consistent CAS with wrong confirmed revision',async()=>{
 const {f,s}=await first(),a=await cas(f,s,'commit-ack',0),q=await commitPlan(f,a,'domain-ack',0);
 const j=JSON.parse(q.values[0]);j[10][0][14]=j[10][1][7];
 q.values[0]=q.delta[0][3]=q.values[1].journal.find(r=>r[0]===f.A.intent)[1]=JSON.stringify(j);
 q.payload[12]=await hash(q.values[0]);q.payload[15]=await hash(q.values[1]);
 await assert.rejects(prepareCommit(f,q));
});
test('MIX aborted domain ACK burns attempt and blocks next promotion',async()=>{
 const {f,s}=await first(),a=await cas(f,s,'commit-ack',0);
 await cas(f,a,'domain-ack',0,'abort');
 await assert.rejects(cas(f,a,'domain-ack',0));await assert.rejects(promote(f,a,1));
});
test('MIX unknown second promotion freezes ledger',async()=>{
 const {f,s}=await first(),a=await cas(f,await cas(f,s,'commit-ack',0),'domain-ack',0);
 await promote(f,a,1,'unknown');assert.ok((await f.h.verify(f.h.snapshot())).outstanding);
 await assert.rejects(cas(f,a,'commit-ack',1));
});
