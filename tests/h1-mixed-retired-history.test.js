import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createFreshSourceWrite} from '../js/core/h1/source-write.js';
import {createFirstSourceFinalization} from '../js/core/h1/source-finalization.js';
import {createFirstSourceRetirement} from '../js/core/h1/source-retirement.js';
import {createMixedRetiredHistoryReader,createRetiredHistoryReader,verifyMixedRetiredInventory,verifyRetiredInventory} from '../js/core/h1/retired-history.js';
import {decodeMixedWitness,decodeWitness} from '../js/core/h1/completion-witness.js';
import {registryName} from '../js/core/h1/profile.js';
import {Db} from './h1/fresh-group-write-fixture.js';
import {physical} from './h1/source-vault-fixture.js';
import {U} from './h1/fixtures.js';
const stores=['abandon-progress','completion-progress','completion-witness','journal','scope-anchor','source-intent','unresolved-index','vault-anchor'];
const hash=x=>createHash('sha256').update(x,'utf8').digest('hex');
const tuple=(tag,...tail)=>JSON.stringify(['pwa-core',tag,1,...tail]);
const edit=(raw,fn)=>{const a=JSON.parse(raw);fn(a);return JSON.stringify(a);};
const id=U(400),progress=x=>x.registry.data['completion-progress'].get(id);
const read=(x,intent=id,digest=x.digest,patch={})=>createMixedRetiredHistoryReader({...x.args(),...patch}).inspect(intent,digest);
const snapshot=x=>Object.fromEntries(stores.map(n=>[n,[...x.registry.data[n]].sort(([a],[b])=>JSON.stringify(a)<JSON.stringify(b)?-1:JSON.stringify(a)>JSON.stringify(b)?1:0)]));
async function retired(changed=true,loseAck=false){
 const x=await physical(changed,true),registry=new Db(registryName,stores);
 const args=()=>({...x.args(),db:registry,vaultDb:x.db,completionRegistry:true,firstScope:true,firstVault:true,mode:'fresh'});
 const out=await createFreshSourceWrite(args()).run();
 const q=await (await createFirstSourceFinalization({...args(),terminalIntent:out.intent})).run();
 const step=async()=>(await createFirstSourceRetirement({...args(),terminalIntent:out.intent,expectedWitnessDigest:q.witnessDigest})).run(registry.data['completion-progress'].get(id));
 for(let i=0;i<(changed?6:0);i++)await step();
 if(loseAck){
  registry.afterWrite=()=>x.coordinator.revoke(x.args().handle);
  await assert.rejects(step());registry.afterWrite=null;await x.reopen();
 }else await step();
 return {...x,registry,args,digest:q.witnessDigest};
}
// Explicit synthetic successor metadata, not actual source/group-write
// execution. Keep old source receipt/cursor and payload unmodified.
function successor(x,kind='group-write',noChange=false){
 const db=x.registry.data,old=JSON.parse(db['completion-witness'].get(id)),d=old[12][0],p=x.args().profile;
 const next=U(900),row=[d[0],d[1],U(901),d[4],noChange?d[4]:U(902),null,noChange?d[6]:'b'.repeat(64),
  noChange?null:'c'.repeat(64),noChange?null:'d'.repeat(64),kind==='source-import'?'e'.repeat(64):null,
  kind==='source-import'?'f'.repeat(64):null,[d[12],id,x.digest],U(904)];
 const w=tuple('h1-completion-witness',p.scopeId,p.profileId,p.roleId,next,kind,U(905),'a'.repeat(64),[old[11],id,x.digest],U(903),[row]);
 const digest=hash(w),g=tuple('h1-completion-progress',next,U(906),digest,'retired',[[d[1],row[2],noChange?[]:[['stage',row[2],row[7],'deleted'],['receipt',row[2],row[8],'deleted']]]]);
 db['completion-witness'].set(next,w);db['completion-progress'].set(next,g);
 db['scope-anchor'].clear();db['scope-anchor'].set([p.scopeId,p.profileId,p.roleId],tuple('h1-scope-anchor',p.scopeId,p.profileId,p.roleId,U(903),next,digest));
 db['vault-anchor'].set(d[1],tuple('h1-vault-anchor',d[1],U(904),next,digest));
 return {next,digest,w};
}
function alterSuccessor(x,next,fn){
 const db=x.registry.data,w=edit(db['completion-witness'].get(next),fn),digest=hash(w);
 db['completion-witness'].set(next,w);
 db['completion-progress'].set(next,edit(db['completion-progress'].get(next),a=>a[5]=digest));
 for(const [k,v] of db['scope-anchor'])db['scope-anchor'].set(k,edit(v,a=>a[8]=digest));
 for(const [k,v] of db['vault-anchor'])db['vault-anchor'].set(k,edit(v,a=>a[6]=digest));
 return digest;
}
test('mixed history reads actual changed and no-change retired source after final CAS loss without physical reads',async()=>{
 for(const changed of [true,false]){
  const x=await retired(changed,true);try{
   const before=structuredClone(x.registry.data),w=x.registry.writes;
   x.db.transaction=()=>{throw Error('historical reader must not access physical vault');};
   const out=await read(x);assert.equal(out.status,'historical-retirement-verified');assert.equal(out.witnessDigest,x.digest);
   await verifyMixedRetiredInventory(snapshot(x),x.args().profiles);
   assert.deepEqual(x.registry.data,before);assert.equal(x.registry.writes,w);
  }finally{await x.close();}
 }
});
test('mixed historical decoder preserves strict group-only default and old write admission boundary',async()=>{
 const x=await retired(false);try{
  const p=x.args().profile,catalog=new Map([[JSON.stringify([p.scopeId,p.profileId,p.roleId]),p]]),raw=x.registry.data['completion-witness'].get(id);
  assert.equal(decodeMixedWitness(raw,catalog)[7],'source-import');assert.throws(()=>decodeWitness(raw,catalog));
  await assert.rejects(verifyRetiredInventory(snapshot(x),x.args().profiles));
  await assert.rejects(createRetiredHistoryReader(x.args()).inspect(id,x.digest));
 }finally{await x.close();}
});
test('source then group-write and source then no-change successor metadata retain old historical proof',async()=>{
 for(const kind of ['group-write','source-import']){
  const x=await retired();try{
   const {next,digest}=successor(x,kind,kind==='source-import');
   x.db.transaction=()=>{throw Error('unexpected physical access');};
   assert.equal((await read(x)).intentId,id);assert.equal((await read(x,next,digest)).intentId,next);
   await verifyMixedRetiredInventory(snapshot(x),x.args().profiles);
  }finally{await x.close();}
 }
});
test('source witness decoder rejects changed/no-change mixed artifact and source digest relations',async()=>{
 for(const changed of [true,false]){
  const x=await retired(changed);try{
   const p=x.args().profile,catalog=new Map([[JSON.stringify([p.scopeId,p.profileId,p.roleId]),p]]),raw=x.registry.data['completion-witness'].get(id);
   for(const fn of [a=>a[12][0][9]=null,a=>a[12][0][10]=a[12][0][9],a=>a[12][0][5]=U(999),
    a=>a[12][0][7]=changed?null:'a'.repeat(64),a=>a[12][0][8]=changed?null:'b'.repeat(64),
    a=>a[12][0][4]=changed?a[12][0][3]:U(999),a=>a[12][0][1]=U(999)])assert.throws(()=>decodeMixedWitness(edit(raw,fn),catalog));
  }finally{await x.close();}
 }
});
test('no-change source successor cannot silently change digest despite same active revision and rehashed links',async()=>{
 const x=await retired();try{
  const {next}=successor(x,'source-import',true);
  const digest=alterSuccessor(x,next,a=>a[12][0][6]='9'.repeat(64));
  await assert.rejects(read(x,next,digest));await assert.rejects(read(x));
 }finally{await x.close();}
});
test('mixed reader rejects wrong predecessor identity, broken physical continuity and competing genesis',async()=>{
 for(const fault of ['pointer','revision','genesis','alias']){
  const x=await retired();try{
   const {next}=successor(x);
   const digest=alterSuccessor(x,next,a=>{
    if(fault==='pointer')a[12][0][11][0]=U(999);
    if(fault==='revision')a[12][0][3]=U(999);
    if(fault==='genesis')a[10]=null;
    if(fault==='alias')a[8]=JSON.parse(x.registry.data['completion-witness'].get(id))[8];
   });
   await assert.rejects(read(x,next,digest));
  }finally{await x.close();}
 }
});
test('retired source progress must be exact and full inventory cannot contain unknown or unresolved rows',async()=>{
 for(const fault of ['artifact','missing','index','extra','duplicate']){
  const x=await retired(false);try{
   const db=x.registry.data;
   if(fault==='artifact')db['completion-progress'].set(id,edit(progress(x),a=>a[7][0][2].push(['stage',U(402),'a'.repeat(64),'deleted'])));
   if(fault==='missing')db['completion-progress'].clear();
   if(fault==='index')db['unresolved-index'].set(U(20),'foreign');
   if(fault==='extra'){const s=snapshot(x);s.extra=[];await assert.rejects(verifyMixedRetiredInventory(s,x.args().profiles));continue;}
   if(fault==='duplicate'){const s=snapshot(x);s['completion-progress'].push(s['completion-progress'][0]);await assert.rejects(verifyMixedRetiredInventory(s,x.args().profiles));continue;}
   await assert.rejects(read(x));
  }finally{await x.close();}
 }
});
test('mixed historical verification requires explicit one-use permission and unchanged registry',async()=>{
 for(const fault of ['deny','change','revoke']){
  const x=await retired();try{
   const reader=createMixedRetiredHistoryReader({...x.args(),authorizeFixture:async q=>{
    assert.equal(q.action,'verify-mixed-retired-history');
    if(fault==='deny')return null;
    if(fault==='change')x.registry.data['completion-progress'].clear();
    if(fault==='revoke')x.coordinator.revoke(x.args().handle);
    return q;
   }});
   const w=x.registry.writes;
   await assert.rejects(reader.inspect(id,x.digest));await assert.rejects(reader.inspect(id,x.digest));assert.equal(x.registry.writes,w);
  }finally{await x.close();}
 }
});
