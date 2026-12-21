// Isolated allocation host. Build the inspect prefix incrementally and replay
// the complete candidate once before publication (no quadratic reserialization).
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {fixture} from '../h1/mix-source-fixture.js';
import {U} from '../h1/fixtures.js';
import {capacityLimits,requireCapacity} from '../h1/mix-r3.mjs';
import {mixHash,verifyMixAllocationPrefix} from '../../js/core/h1/mix-evidence-prefix.js';
const raw=JSON.stringify;
const digest=s=>createHash('sha256').update(s).digest('hex');
const bytes=c=>Buffer.byteLength(raw(c))+4; // native log [] and private []
async function genesis(extra){
 const f=await fixture(),{events,objects,frontier}=JSON.parse(f.h.snapshot());
 const e=JSON.parse(events[0]),row=e[13][3][0],object=objects.find(([key])=>key===row[1]);
 const v=JSON.parse(object[1]);
 v['vault-record'][0][1].snapshot.envelope+='x'.repeat(extra);
 object[1]=raw(v);
 row[1]=object[0]=await mixHash(object[1]);
 events[0]=raw(e);
 frontier[2]=await mixHash(events[0]);
 return {frontier,events,objects:objects.sort()};
}
async function inspectLog(){
 let original=await genesis(0);
 const p=JSON.parse(original.events[0])[13][0][0];
 const scope=[p.scopeId,p.profileId,p.roleId],vs=p.required.map(r=>p.domains.find(d=>d.domainRef===r).vaultId);
 async function extend(count){
  const next=structuredClone(original);
  for(let i=next.events.length;i<count;i++){
   const first=i===1,previous=next.frontier;
   const list=first?[[U(10000),'intent',[null,0]]]:[[U(10000+i),'temporary-inspect',[null,0]]];
   const event=raw(['pwa-core','h1-mix-fixture-event',1,previous[0],i,previous[2],'allocate',
    scope,U(800),U(10000),vs,first?'plan':'inspect',U(100000+i),[list,previous]]);
   next.events.push(event);
   next.frontier=[previous[0],i,digest(event),i+1];
  }
  const vector=requireCapacity([1,next.events.length,next.objects.length,bytes(next)]);
  const proof=await verifyMixAllocationPrefix(structuredClone(next),next);
  assert.equal(proof.eventCount,count);
  original=next;
  return vector;
 }
 const exact=await extend(capacityLimits[1]),before=raw(original);
 await assert.rejects(extend(capacityLimits[1]+1),/capacity/);
 assert.equal(raw(original),before);
 console.log(raw({exact,refused:32769,sha256:digest(before)}));
}
async function byteLedger(){
 const fill=capacityLimits[3]-bytes(await genesis(0));
 let original;
 async function install(n){
  const next=await genesis(n);
  const measured=bytes(next);
  assert.equal(measured,capacityLimits[3]+n-fill);
  const vector=requireCapacity([0,1,next.objects.length,measured]);
  await verifyMixAllocationPrefix(structuredClone(next),next);
  original=next;
  return vector;
 }
 const exact=await install(fill),before=raw(original);
 await assert.rejects(install(fill+1),/capacity/);
 assert.equal(raw(original),before);
 console.log(raw({exact,refused:134217729,sha256:digest(before)}));
}
await inspectLog();
await byteLedger();
