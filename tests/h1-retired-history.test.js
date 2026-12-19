import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createFirstFinalization} from '../js/core/h1/first-finalization.js';
import {createFirstRetirement} from '../js/core/h1/first-retirement.js';
import {createRetiredHistoryReader} from '../js/core/h1/retired-history.js';
import {projectCompletionWitness} from '../js/core/h1/completion-witness.js';
import {snapshotDigest} from '../js/core/h1/snapshot-codec.js';
import {setup} from './h1/first-finalization-fixture.js';
import {U} from './h1/fixtures.js';
const hash=x=>createHash('sha256').update(x,'utf8').digest('hex');
const tuple=(tag,...tail)=>JSON.stringify(['pwa-core',tag,1,...tail]);
const edit=(raw,fn)=>{const a=JSON.parse(raw);fn(a);return JSON.stringify(a);};
const progress=x=>x.db.data['completion-progress'].get(x.intentId);
const step=x=>createFirstRetirement(x.args()).run(progress(x));
const read=(x,digest,patch={})=>createRetiredHistoryReader({...x.args(),...patch}).inspect(x.intentId,digest);
async function retired(n=2,loseAck=false){
 const x=await setup(n);
 const out=await createFirstFinalization(x.args()).run();
 for(let i=0;i<6*n;i++)await step(x);
 if(loseAck){
  x.db.afterWrite=()=>x.coordinator.revoke(x.handle);
  await assert.rejects(step(x));x.db.afterWrite=null;await x.reopen();
 }else await step(x);
 return {...x,digest:out.witnessDigest};
}
// Synthetic successor projected by the actual component, then seeded as
// retired fixture metadata. NOT proof of a subsequent durable write cycle.
async function successor(x,overlap=false){
 const oldRaw=x.db.data['completion-witness'].get(x.intentId),old=JSON.parse(oldRaw),
  p=overlap?x.profiles[1]:x.profile;
 const j=JSON.parse(x.preparedJournal);
 j[3]=U(500);j[4]=U(501);j[6]=p.scopeId;j[7]=p.profileId;j[8]=p.roleId;
 j[10]=j[10].slice(0,p.required.length);
 const obs=[],baselines=[];
 for(const [i,d] of j[10].entries()){
  const prior=old[12][i],active=x.vaultDbs[i].data['vault-record'].get('current');
  const snapshot={...active.snapshot,envelope:'synthetic-successor-'+i};
  const digest=await snapshotDigest(snapshot);d[0]=p.required[i];d[1]=U(510+i*10);d[4]=prior[4];
  d[6]=U(511+i*10);d[7]=U(512+i*10);d[11]=digest;
  baselines.push([d[0],prior[1],d[4],d[5],await snapshotDigest(active.snapshot)]);
  obs.push([d[0],prior[1],d[7],d[5],snapshot,tuple('h1-stage',j[3],d[0],d[1],d[6],d[4],d[7],d[5],digest),snapshot,
   tuple('h1-receipt',j[3],d[0],d[1],'group-write',d[4],d[6],d[5],d[7],null,digest)]);
 }
 const preparedJournal=JSON.stringify(j),terminalJournal=edit(preparedJournal,a=>{
  a[4]=U(550);a[9]='complete';for(const d of a[10]){d[13]=3;d[14]=d[7];}
 });
 const priorScope=[...x.db.data['scope-anchor'].values()][0];
 const q=await projectCompletionWitness({profile:p,profiles:x.profiles,preparedJournal,terminalJournal,baselineRaw:JSON.stringify(baselines),
  observedRaw:JSON.stringify(obs),historyRaw:[oldRaw],scopeAnchorRaw:overlap?null:priorScope,
  vaultAnchorRaws:obs.map(a=>x.db.data['vault-anchor'].get(a[1])),firstScope:overlap,firstVaults:obs.map(()=>false),
  newScopeRevision:U(551),newVaultRevisions:obs.map((_,i)=>U(552+i)),progressRevision:U(554)});
 const db=x.db.data;
 db['completion-witness'].set(j[3],q.witness);
 db['completion-progress'].set(j[3],edit(q.progress,a=>{a[6]='retired';for(const d of a[7])for(const artifact of d[2])artifact[3]='deleted';}));
 if(!overlap)db['scope-anchor'].clear();
 db['scope-anchor'].set([p.scopeId,p.profileId,p.roleId],q.scopeAnchor);
 obs.forEach((a,i)=>db['vault-anchor'].set(a[1],q.vaultAnchors[i]));
 return {q,intentId:j[3],oldScope:priorScope};
}
test('retired readback after final CAS loss verifies exact permanent history without writes',async()=>{
 for(const n of [1,2]){
  const x=await retired(n,true);try{
   const before=structuredClone(x.db.data),w=x.db.writes,v=x.vaultDbs.map(d=>d.writes);
   const out=await read(x,x.digest);
   assert.equal(out.status,'historical-retirement-verified');assert.equal(out.witnessDigest,x.digest);
   assert.deepEqual(x.db.data,before);assert.equal(x.db.writes,w);assert.deepEqual(x.vaultDbs.map(d=>d.writes),v);
  }finally{await x.close();}
 }
});
test('historical receipt does not require the prior active revision after later valid metadata',async()=>{
 const x=await retired();try{
  const {q,intentId}=await successor(x);
  // Explicitly fail any physical DB access: this is historical metadata only.
  x.vaultDbs.forEach(v=>v.transaction=()=>{throw Error('unexpected physical access');});
  const out=await read(x,x.digest);assert.equal(out.intentId,x.intentId);
  assert.equal((await createRetiredHistoryReader(x.args()).inspect(intentId,q.witnessDigest)).intentId,intentId);
 }finally{await x.close();}
});
test('overlapping scope advances only shared physical anchor, original scope remains historical',async()=>{
 const x=await retired();try{
  const {q,oldScope}=await successor(x,true);
  assert.equal(x.db.data['scope-anchor'].size,2);
  assert([...x.db.data['scope-anchor'].values()].includes(oldScope));
  assert.equal(x.db.data['vault-anchor'].get(x.domains[0].vaultId),q.vaultAnchors[0]);
  assert.equal((await read(x,x.digest)).status,'historical-retirement-verified');
 }finally{await x.close();}
});
test('missing witness, missing progress, active index, unresolved journal or wrong expected digest blocks readback',async()=>{
 for(const fault of ['witness','progress','index','journal','digest']){
  const x=await retired(1);try{
   if(fault==='witness')x.db.data['completion-witness'].clear();
   if(fault==='progress')x.db.data['completion-progress'].clear();
   if(fault==='index')x.db.data['unresolved-index'].set(x.domains[0].vaultId,'foreign');
   if(fault==='journal')x.db.data.journal.set(x.intentId,x.terminalJournal);
   const w=x.db.writes;await assert.rejects(read(x,fault==='digest'?'a'.repeat(64):x.digest));assert.equal(x.db.writes,w);
  }finally{await x.close();}
 }
});
test('nonretired progress, extra artifact, altered anchor or broken successor history fails closed',async()=>{
 for(const fault of ['progress','artifact','anchor','missing-link']){
  const x=await retired();try{
   const {intentId}=await successor(x);
   if(fault==='progress')x.db.data['completion-progress'].set(x.intentId,edit(progress(x),a=>a[6]='retiring'));
   if(fault==='artifact')x.db.data['completion-progress'].set(x.intentId,edit(progress(x),a=>a[7][0][2].push(a[7][0][2][0])));
   if(fault==='anchor')x.db.data['vault-anchor'].set(x.domains[0].vaultId,'bad');
   if(fault==='missing-link'){x.db.data['completion-witness'].delete(intentId);x.db.data['completion-progress'].delete(intentId);}
   await assert.rejects(read(x,x.digest));
  }finally{await x.close();}
 }
});
test('rehashed successor with wrong predecessor revision or competing genesis is rejected',async()=>{
 for(const fork of [false,true]){
  const x=await retired();try{
   const {q,intentId}=await successor(x);
   const w=edit(q.witness,a=>{if(fork)a[10]=null;else a[12][0][11][0]=U(999);}),h=hash(w),db=x.db.data;
   db['completion-witness'].set(intentId,w);db['completion-progress'].set(intentId,edit(db['completion-progress'].get(intentId),a=>a[5]=h));
   const scopeKey=[...db['scope-anchor'].keys()][0];
   db['scope-anchor'].set(scopeKey,edit(q.scopeAnchor,a=>a[8]=h));
   x.domains.forEach((d,i)=>db['vault-anchor'].set(d.vaultId,edit(q.vaultAnchors[i],a=>a[6]=h)));
   await assert.rejects(read(x,x.digest));
  }finally{await x.close();}
 }
});
test('separate approval, one-shot, changed registry and lost owner prevent historical acknowledgement',async()=>{
 for(const fault of ['deny','change','revoke']){
  const x=await retired(1);try{
   const reader=createRetiredHistoryReader({...x.args(),authorizeFixture:async a=>{
    if(fault==='deny')return {...a};
    if(fault==='change')x.db.data['completion-progress'].clear();
    if(fault==='revoke')x.coordinator.revoke(x.handle);
    return a;
   }});
   const w=x.db.writes;await assert.rejects(reader.inspect(x.intentId,x.digest));
   await assert.rejects(reader.inspect(x.intentId,x.digest));assert.equal(x.db.writes,w);
  }finally{await x.close();}
 }
});
