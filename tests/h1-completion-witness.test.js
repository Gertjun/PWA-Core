import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {projectCompletionWitness} from '../js/core/h1/completion-witness.js';
import {fixture} from './h1/journal-acknowledgement-fixture.js';
import {U} from './h1/fixtures.js';
import {snapshotDigest} from '../js/core/h1/snapshot-codec.js';
const hash=x=>createHash('sha256').update(x,'utf8').digest('hex');
const tuple=(tag,...tail)=>JSON.stringify(['pwa-core',tag,1,...tail]);
const edit=(raw,fn)=>{const a=JSON.parse(raw);fn(a);return JSON.stringify(a);};
async function setup(n=2){
 const f=await fixture(n);
 const terminalJournal=edit(f.preparedJournal,a=>{a[4]=U(300);a[9]='complete';for(const d of a[10]){d[13]=3;d[14]=d[7];}});
 return {...f,terminalJournal,observedRaw:f.observe(Array(n).fill(2)),historyRaw:[],scopeAnchorRaw:null,
  vaultAnchorRaws:Array(n).fill(null),firstScope:true,firstVaults:Array(n).fill(true),
  newScopeRevision:U(301),newVaultRevisions:Array.from({length:n},(_,i)=>U(302+i)),progressRevision:U(304)};
}
async function successor(x,prior){
 const old=JSON.parse(x.observedRaw),j=JSON.parse(x.preparedJournal),baselines=[],obs=[];
 j[3]=U(400);j[4]=U(401);
 for(const [i,d] of j[10].entries()){
  const snapshot={...old[i][4],envelope:'synthetic-next-'+i};
  const expected=old[i][2],digest=await snapshotDigest(snapshot);
  d[1]=U(410+i*10);d[4]=expected;d[6]=U(411+i*10);d[7]=U(412+i*10);d[11]=digest;
  baselines.push([d[0],old[i][1],expected,d[5],await snapshotDigest(old[i][4])]);
  obs.push([d[0],old[i][1],d[7],d[5],snapshot,
   tuple('h1-stage',j[3],d[0],d[1],d[6],d[4],d[7],d[5],digest),snapshot,
   tuple('h1-receipt',j[3],d[0],d[1],'group-write',d[4],d[6],d[5],d[7],null,digest)]);
 }
 const preparedJournal=JSON.stringify(j),terminalJournal=edit(preparedJournal,a=>{
  a[4]=U(450);a[9]='complete';for(const d of a[10]){d[13]=3;d[14]=d[7];}
 });
 return {...x,preparedJournal,terminalJournal,observedRaw:JSON.stringify(obs),baselineRaw:JSON.stringify(baselines),
  historyRaw:[prior.witness],scopeAnchorRaw:prior.scopeAnchor,vaultAnchorRaws:[...prior.vaultAnchors],
  firstScope:false,firstVaults:x.firstVaults.map(()=>false),newScopeRevision:U(451),
  newVaultRevisions:x.newVaultRevisions.map((_,i)=>U(452+i)),progressRevision:U(454)};
}
test('canonical group-write witness and exact stage/receipt retirement projection for one and two vaults',async()=>{
 for(const n of [1,2]){
  const x=await setup(n),out=await projectCompletionWitness(x),w=JSON.parse(out.witness),p=JSON.parse(out.progress);
  const j=JSON.parse(x.terminalJournal),obs=JSON.parse(x.observedRaw);
  assert.equal(out.status,'projection-only');assert.equal(w[9],hash(x.terminalJournal));
  assert.equal(out.witnessDigest,hash(out.witness));assert.equal(w[10],null);
  assert.equal(p[5],out.witnessDigest);assert.equal(p[6],'finalized');
  for(let i=0;i<n;i++){
   const d=w[12][i];assert.equal(d[1],obs[i][1]);assert.equal(d[3],j[10][i][4]);
   assert.equal(d[4],j[10][i][7]);assert.equal(d[6],j[10][i][11]);
   assert.equal(d[7],hash(obs[i][5]));assert.equal(d[8],hash(obs[i][7]));assert.equal(d[11],null);
   assert.deepEqual(p[7][i],[d[1],d[2],[['stage',d[2],d[7],'retained'],['receipt',d[2],d[8],'retained']]]);
   assert.equal(out.vaultAnchors[i],tuple('h1-vault-anchor',d[1],d[12],w[6],out.witnessDigest));
  }
  assert.equal(out.scopeAnchor,tuple('h1-scope-anchor',w[3],w[4],w[5],w[11],w[6],out.witnessDigest));
  assert(Object.isFrozen(out));assert(Object.isFrozen(out.vaultAnchors));
 }
});
test('incomplete journal, missing receipt, wrong metadata or changed snapshot cannot form witness',async()=>{
 const x=await setup();
 for(const [field,value] of [
  ['terminalJournal',x.preparedJournal],
  ['observedRaw',edit(x.observedRaw,a=>a[1][7]=null)],
  ['observedRaw',edit(x.observedRaw,a=>a[0][5]=a[1][5])],
  ['observedRaw',edit(x.observedRaw,a=>a[0][6].envelope='wrong')]
 ])await assert.rejects(projectCompletionWitness({...x,[field]:value}));
});
test('positive genesis is required for every absent anchor, never inferred from missing history',async()=>{
 const x=await setup();
 await assert.rejects(projectCompletionWitness({...x,firstScope:false}));
 await assert.rejects(projectCompletionWitness({...x,firstVaults:[true,false]}));
 await assert.rejects(projectCompletionWitness({...x,firstVaults:[true,undefined]}));
});
test('successor binds exact prior scope and vault witness independently with revision continuity',async()=>{
 const x=await setup(),prior=await projectCompletionWitness(x),y=await successor(x,prior);
 const out=await projectCompletionWitness(y),w=JSON.parse(out.witness),old=JSON.parse(prior.witness);
 assert.deepEqual(w[10],[old[11],old[6],prior.witnessDigest]);
 for(const [i,d] of w[12].entries()){
  assert.deepEqual(d[11],[old[12][i][12],old[6],prior.witnessDigest]);
  assert.equal(d[3],old[12][i][4]);
 }
 assert.notEqual(out.witnessDigest,prior.witnessDigest);
});
test('missing history, tampered witness, wrong anchor revision or foreign vault fails closed',async()=>{
 const x=await setup(),prior=await projectCompletionWitness(x),y=await successor(x,prior);
 for(const patch of [
  {historyRaw:[]},
  {historyRaw:[edit(prior.witness,a=>a[9]='0'.repeat(64))]},
  {scopeAnchorRaw:edit(prior.scopeAnchor,a=>a[6]=U(999))},
  {vaultAnchorRaws:[prior.vaultAnchors[1],prior.vaultAnchors[0]]},
  {vaultAnchorRaws:[null,prior.vaultAnchors[1]],firstVaults:[true,false]},
  {historyRaw:[prior.witness,prior.witness]},
  {historyRaw:Array(257).fill(prior.witness)}
 ])await assert.rejects(projectCompletionWitness({...y,...patch}));
});
test('prior witness with foreign predecessor or mismatching predecessor revision rejects even with recomputed hash',async()=>{
 const x=await setup(),prior=await projectCompletionWitness(x),y=await successor(x,prior);
 for(const modify of [a=>a[10]=[U(990),U(991),'a'.repeat(64)],a=>a[12][0][11]=[U(990),U(991),'a'.repeat(64)]]){
  const raw=edit(prior.witness,modify),digest=hash(raw);
  await assert.rejects(projectCompletionWitness({...y,historyRaw:[raw],
   scopeAnchorRaw:edit(prior.scopeAnchor,a=>a[8]=digest),
   vaultAnchorRaws:prior.vaultAnchors.map(v=>edit(v,a=>a[6]=digest))}));
 }
});
test('fresh anchor revisions cannot alias one another, terminal revision or historical anchor revisions',async()=>{
 const x=await setup(),prior=await projectCompletionWitness(x),y=await successor(x,prior);
 for(const patch of [{newScopeRevision:x.newScopeRevision},{newVaultRevisions:[y.newScopeRevision,U(999)]},
  {progressRevision:JSON.parse(y.terminalJournal)[4]}])
  await assert.rejects(projectCompletionWitness({...y,...patch}));
});
