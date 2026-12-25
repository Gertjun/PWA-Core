import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {fixture} from '../h1/mix-source-fixture.js';
import {createMixTransitionHost} from '../h1/mix-transition-host.js';
import {U} from '../h1/fixtures.js';
import {capacityLimits} from '../h1/mix-r3.mjs';
const seed=JSON.parse((await fixture()).h.snapshot());
const [profiles,,registry,vaultRows,staticIds]=JSON.parse(seed.events[0])[13],objects=new Map(seed.objects);
const digest=s=>createHash('sha256').update(s).digest('hex');
async function load(count,payload){
 const vaults=vaultRows.map(([v,h],i)=>{
  const db=JSON.parse(objects.get(h));
  db['vault-record'][0][1].snapshot.envelope+='x'.repeat(Math.floor((payload+i)/vaultRows.length));
  return [v,db];
 });
 const host=await createMixTransitionHost({allocationOnly:true,profiles,runId:seed.frontier[0],
  registry:JSON.parse(objects.get(registry)),vaults,staticIds});
 const owner=host.bindOwner(profiles[0],U(800)),id=U(10000);
 await host.reserve(owner,id,[[id,'intent',[null,0]]]);
 const inspect=(i,ordinal=0)=>host.reserve(owner,id,[[U(10000+i),'temporary-inspect',[null,ordinal]]],'inspect');
 for(let i=2;i<count;i++)await inspect(i);
 return {host,inspect};
}
async function audit(host,dimension,refused){
 const snapshot=host.snapshot(),proof=await host.verify(snapshot);
 const exact=host.vector();
 assert.equal(exact[dimension],capacityLimits[dimension]);
 assert.equal(proof.allocations.length,exact[1]-1);
 console.log(JSON.stringify({exact,refused,allocations:proof.allocations.length,sha256:digest(snapshot)}));
}
{
 const {host,inspect}=await load(32768,0),before=digest(host.snapshot());
 await assert.rejects(inspect(32768),/capacity/);
 assert.equal(digest(host.snapshot()),before);
 await audit(host,1,32769);
}
{
 // Calibrate only the synthetic payload. Each real reserve independently
 // computes its frontier and rejects excess before burning the slot.
 const n=4096,small=await load(n+1,0);
 const {host,inspect}=await load(n,capacityLimits[3]-small.host.vector()[3]);
 const prior=digest(host.snapshot());
 await assert.rejects(inspect(n,10),/capacity/);
 assert.equal(digest(host.snapshot()),prior);
 await inspect(n,9);
 await audit(host,3,134217729);
}
