import test from 'node:test';
import assert from 'node:assert/strict';
import {MIX_REGISTRY_STORES,MIX_PHYSICAL_STORES,MIX_PREFIX_BOUNDS,mixHash,verifyMixAllocationPrefix} from '../js/core/h1/mix-evidence-prefix.js';
import {createMixEvidenceHost} from './h1/mix-evidence-host.js';
import {U,makeDomain,profile} from './h1/fixtures.js';

const raw=JSON.stringify,empty=names=>Object.fromEntries(names.map(k=>[k,[]]));
function inputs(){
 const profiles=[profile({domains:[makeDomain(10,20,'Personal'),makeDomain(11,21,'shared')]}),
  profile({scope:4,id:5,domains:[makeDomain(13,20,'Personal')]}),
  profile({scope:6,id:7,domains:[makeDomain(14,24,'unrelated')]})];
 const vaults=[20,21,24].map((n,i)=>[U(n),{...empty(MIX_PHYSICAL_STORES),'vault-record':[['current',{
  version:1,revision:U(100+i*2),state:'active',snapshot:{envelope:'synthetic-'+n,sync:null,device:null,deviceId:null},
  migrationId:U(101+i*2),sourceKind:'fresh'}]]}]);
 return {runId:U(700),profiles,registry:empty(MIX_REGISTRY_STORES),vaults,staticIds:[U(600),U(601)]};
}
async function fixture(){
 const initial=inputs(),h=await createMixEvidenceHost(initial);
 return {h,a:h.bindOwner(initial.profiles[0],U(800)),b:h.bindOwner(initial.profiles[2],U(801)),c:h.bindOwner(initial.profiles[1],U(802)),initial};
}
const batch=(intent,n)=>[[intent,'intent',[null,0]],[U(n),'prepared-revision',[null,0]],[U(n+1),'operation',[0,0]],[U(n+2),'stage-revision',[0,0]],[U(n+3),'commit-revision',[0,0]]];
async function rechain(c){
 let previous=null;for(let i=0;i<c.events.length;i++){
  const e=JSON.parse(c.events[i]);e[4]=i;e[5]=previous;
  if(e[6]==='allocate')e[13][1]=[e[3],i-1,previous,i];
  c.events[i]=raw(e);previous=await mixHash(c.events[i]);
 }
 c.frontier=[c.frontier[0],c.events.length-1,previous,c.events.length];return c;
}
test('MIX prefix verifies full fresh genesis and static references without any admission capability',async()=>{
 const {h}=await fixture(),q=await h.verify(h.snapshot());
 assert.equal(q.status,'mix-allocation-prefix-verified');assert.equal(q.eventCount,1);assert.equal(q.intentCount,0);
 for(const n of [1,2,3,4,5,6,7,10,11,13,14,20,21,24,90,91,100,101,102,103,104,105,600,601])assert.ok(q.excludedIds.includes(U(n)));
 assert.deepEqual(q.allocations,[]);assert.ok(Object.isFrozen(q.excludedIds));assert.ok(!('run' in q));
});
test('MIX prefix reserves independent original IDs across overlapping and disjoint profiles',async()=>{
 const {h,a,b,c}=await fixture();
 await h.reserve(a,U(1000),batch(U(1000),1010));
 await h.reserve(b,U(1100),batch(U(1100),1110));
 const q=await h.reserve(c,U(1200),batch(U(1200),1210));
 assert.equal(q.intentCount,3);assert.equal(q.allocations.length,15);assert.equal(q.eventCount,4);
 assert.ok(q.excludedIds.includes(U(1213)));assert.equal((await h.verify(h.snapshot())).eventCount,4);
});
test('MIX reserved unused and temporary inspection revisions stay excluded across all intents',async()=>{
 const {h,a,b}=await fixture();
 await h.reserve(a,U(1000),batch(U(1000),1010));
 await h.reserve(a,U(1000),[[U(1050),'temporary-inspect',[0,0]]],'inspect');
 const before=h.snapshot();
 for(const v of [U(1010),U(1050),U(20),U(100),U(600)]){
  await assert.rejects(h.reserve(b,U(1100),[[U(1100),'intent',[null,0]],[v,'prepared-revision',[null,0]]]));
  assert.deepEqual(h.snapshot(),before);
 }
 assert.equal((await h.reserve(b,U(1100),batch(U(1100),1110))).intentCount,2);
});
test('MIX allocation batch rejects duplicate IDs, duplicate semantic slots and invalid domain before append',async()=>{
 const {h,a}=await fixture(),before=h.snapshot(),i=U(1000);
 for(const list of [
  [[i,'intent',[null,0]],[U(1010),'operation',[0,0]],[U(1010),'stage-revision',[0,0]]],
  [[i,'intent',[null,0]],[U(1010),'operation',[0,0]],[U(1011),'operation',[0,0]]],
  [[i,'intent',[null,0]],[U(1010),'operation',[2,0]]],
  [[i,'intent',[0,0]]],[[i,'intent',[null,0]],[U(1010),'unknown',[null,0]]]
 ]){
  await assert.rejects(h.reserve(a,i,list));assert.deepEqual(h.snapshot(),before);
 }
});
test('MIX allocation prefix rejects cross-scope intent claims and copied owner identity',async()=>{
 const {h,a,b}=await fixture();
 await h.reserve(a,U(1000),batch(U(1000),1010));const before=h.snapshot();
 await assert.rejects(h.reserve(b,U(1000),[[U(1050),'journal-revision',[null,0]]]));
 await assert.rejects(h.reserve({...a},U(1000),[[U(1050),'journal-revision',[null,0]]]));
 await assert.rejects(h.reserve(a,U(2000),[[U(1050),'journal-revision',[null,0]]]));
 assert.deepEqual(h.snapshot(),before);
});
test('MIX concurrent allocations cannot race independent host reservation',async()=>{
 const {h,a,b}=await fixture(),p=h.reserve(a,U(1000),batch(U(1000),1010));
 await assert.rejects(h.reserve(b,U(1100),batch(U(1100),1010)));
 await p;const before=h.snapshot();await assert.rejects(h.reserve(b,U(1100),batch(U(1100),1010)));
 assert.deepEqual(h.snapshot(),before);
});
test('MIX immutable host rejects missing, replaced, reordered or rehashed original captures',async()=>{
 const {h,a,b}=await fixture();await h.reserve(a,U(1000),batch(U(1000),1010));await h.reserve(b,U(1100),batch(U(1100),1110));
 const before=h.snapshot();
 for(const alter of [
  c=>{c.events.pop();},c=>{c.events.splice(1,1);},c=>{const e=JSON.parse(c.events[1]);e[13][0][1][0]=U(9999);c.events[1]=raw(e);},
  c=>{[c.events[1],c.events[2]]=[c.events[2],c.events[1]];},
  c=>{const e=JSON.parse(c.events[1]);e[8]=U(9999);c.events[1]=raw(e);}
 ]){
  const c=h.snapshot();alter(c);await rechain(c);await assert.rejects(h.verify(c));
 }
 assert.deepEqual(h.snapshot(),before);
});
test('MIX independent byte catalog rejects substituted, missing and additional original objects',async()=>{
 const {h}=await fixture();for(const alter of [c=>{c.objects[0][1]='[]';},c=>{c.objects.pop();},
  c=>{c.objects.push(['f'.repeat(64),'[]']);c.objects.sort(([a],[b])=>a<b?-1:1);}]){const c=h.snapshot();alter(c);await assert.rejects(h.verify(c));}
});
test('MIX structural verification rejects wrong event kind, noncanonical bytes, and scope/vault aliases even with recomputed chain',async()=>{
 const {h,a}=await fixture();await h.reserve(a,U(1000),batch(U(1000),1010));
 for(const alter of [e=>{e[6]='dispatch';},e=>{e[10]=[U(24)];},e=>{e[13][0][1][0]=U(20);},e=>{e[7][0]=U(9999);},e=>{e[11]='inspect';}]){
  const c=h.snapshot(),e=JSON.parse(c.events[1]);alter(e);c.events[1]=raw(e);await rechain(c);
  // This is a structural negative with an independently supplied malformed
  // fixture original, not a bypass of the real host original comparison.
  await assert.rejects(verifyMixAllocationPrefix(c,c));
 }
 const c=h.snapshot();c.events[1]=' '+c.events[1];c.frontier[2]=await mixHash(c.events[1]);
 await assert.rejects(verifyMixAllocationPrefix(c,c));
});
test('MIX genesis refuses nonempty history, unknown store and duplicate initial revisions',async()=>{
 for(const alter of [
  x=>{x.registry.journal.push([U(999),'unknown']);},x=>{x.registry.extra=[];},
  x=>{x.vaults[1][1]['vault-record'][0][1].revision=x.vaults[0][1]['vault-record'][0][1].revision;},
  x=>{x.vaults[0][1]['source-cursor'].push([[U(600),U(601)],'unknown']);},
  x=>{x.vaults[0][1]['vault-record'][0][1].sourceKind='legacy';}
 ]){const x=inputs();alter(x);await assert.rejects(createMixEvidenceHost(x));}
});
test('MIX prefix enforces event bound before parsing and cannot mutate original captures',async()=>{
 const {h}=await fixture(),c=h.snapshot();c.events=Array(MIX_PREFIX_BOUNDS.events+1).fill(c.events[0]);
 await assert.rejects(verifyMixAllocationPrefix(c,c));const q=h.snapshot();q.events[0]='[]';
 assert.notEqual(h.snapshot().events[0],'[]');assert.equal((await h.verify(h.snapshot())).eventCount,1);
});
test('MIX actual intent-count bound rejects 257 independently reserved intent definitions',async()=>{
 const {h}=await fixture(),c=h.snapshot(),p=inputs().profiles[0];
 for(let i=0;i<MIX_PREFIX_BOUNDS.intents+1;i++){
  const intent=U(2000+i),seq=c.events.length;
  c.events.push(raw(['pwa-core','h1-mix-fixture-event',1,c.frontier[0],seq,null,'allocate',[p.scopeId,p.profileId,p.roleId],U(800),intent,[U(20),U(21)],'plan',U(4000+i),[[[intent,'intent',[null,0]]],null]]));
 }
 await rechain(c);await assert.rejects(verifyMixAllocationPrefix(c,c));
 const valid=c;valid.events.pop();await rechain(valid);
 assert.equal((await verifyMixAllocationPrefix(valid,valid)).intentCount,MIX_PREFIX_BOUNDS.intents);
});

for(const location of ['registry',0,1,2])
 test('M12 exact genesis inventory rejects extra store at '+location,async()=>{
  const initial=inputs(),valid=await createMixEvidenceHost(initial);
  const original=valid.snapshot(),copy=structuredClone(initial);
  (location==='registry'?copy.registry:copy.vaults[location][1]).unknown=[];
  await assert.rejects(createMixEvidenceHost(copy));
  assert.deepEqual(valid.snapshot(),original);
  assert.equal((await valid.verify(original)).eventCount,1);
 });
