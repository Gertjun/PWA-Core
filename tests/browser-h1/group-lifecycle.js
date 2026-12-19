// G4.5 native ordinary group cycles and recovery boundaries.
// Explicit separate 4-/8-store registry fixtures, never an actual migration.
// Ordinary group storage has 3 stores; do NOT project away source evidence.
import {fixture} from '../h1/journal-acknowledgement-fixture.js';
import {createOwnerCoordinator} from '../../js/core/h1/owner.js';
import {registryName,physicalVaultName} from '../../js/core/h1/profile.js';
import {snapshotDigest} from '../../js/core/h1/snapshot-codec.js';
import {createFreshGroupWrite} from '../../js/core/h1/fresh-group-write.js';
import {createFreshTwoVaultWrite} from '../../js/core/h1/fresh-two-vault-write.js';
import {createSubsequentGroupWrite} from '../../js/core/h1/subsequent-group-write.js';
import {createFirstFinalization,createSubsequentFinalization} from '../../js/core/h1/first-finalization.js';
import {createFirstRetirement,createSubsequentRetirement} from '../../js/core/h1/first-retirement.js';
import {createSubsequentRecoveryPreview} from '../../js/core/h1/recovery-preview.js';
import {createRetiredHistoryReader,createMixedRetiredHistoryReader,verifyRetiredInventory} from '../../js/core/h1/retired-history.js';
import {registryStores,makeProfile,nativeSession,genesis,openNative,inventory,empty,row,raw,same,hash,U,denied,report,nativeFault} from './native-fixtures.js';

const baseStores=['abandon-progress','journal','source-intent','unresolved-index'];
const physicalStores=['receipt','staged-candidate','vault-record'];
const state=journal=>{const j=JSON.parse(journal);return [j[9],j[10].map(d=>d[13])];};
const approval=async q=>q;
const vaultRows=baseline=>({...empty(physicalStores),'vault-record':[['current',baseline]]});
async function groupSession(f,stores,registry,physical,third){
 const p=f.profile,domains=p.required.map(ref=>p.domains.find(d=>d.domainRef===ref)),coordinator=createOwnerCoordinator(navigator.locks);
 const names=domains.map(d=>physicalVaultName(d.vaultId)),thirdName=physicalVaultName(f.profiles[2].domains[0].vaultId);
 let db,thirdDb,handle,vaultDbs=[];
 async function close(){
  db?.close();for(const v of vaultDbs)v.close();thirdDb?.close();
  if(handle)await coordinator.close(handle);
  db=thirdDb=handle=undefined;vaultDbs=[];
 }
 async function start(fresh){
  try{
   handle=await coordinator.acquire(p);
   db=await openNative(registryName,stores,fresh,registry);
   for(const [i,name] of names.entries())vaultDbs.push(await openNative(name,physicalStores,fresh,physical[i]));
   thirdDb=await openNative(thirdName,physicalStores,fresh,third);
  }catch(e){await close();throw e;}
 }
 await start(true);
 return Object.freeze({get db(){return db;},get vaultDbs(){return vaultDbs;},get thirdDb(){return thirdDb;},
  args(){return {db,vaultDbs,profile:p,profiles:f.profiles,coordinator,handle,epoch:coordinator.inspect(handle).epoch};},
  async reopen(){await close();await start(false);},close});
}
async function physical(x){return Promise.all(x.vaultDbs.map(inventory));}
async function nextPlan(f,x,prior,offset){
 const j=JSON.parse(f.preparedJournal),baselines=(await physical(x)).map(v=>row(v,'vault-record','current'));
 const candidates=baselines.map((b,i)=>({...b.snapshot,envelope:'synthetic-group-'+offset+'-'+i}));
 j[3]=U(offset);j[4]=U(offset+1);
 const baseline=[];
 for(const [i,d] of j[10].entries()){
  const b=baselines[i],domain=f.profile.domains.find(v=>v.domainRef===d[0]),k=offset+10+i*10;
  d[1]=U(k);d[4]=b.revision;d[5]=b.migrationId;d[6]=U(k+1);d[7]=U(k+2);
  d[11]=await snapshotDigest(candidates[i]);
  baseline.push([d[0],domain.vaultId,d[4],d[5],await snapshotDigest(b.snapshot)]);
 }
 const p=f.profile;
 return {preparedJournal:raw(j),baselineRaw:raw(baseline),baselines,candidates,firstScope:false,
  expectedScopeAnchor:row(prior,'scope-anchor',[p.scopeId,p.profileId,p.roleId]),
  expectedVaultAnchors:baseline.map(b=>row(prior,'vault-anchor',b[1]))};
}
await report(async record=>{
 const url=new URL(location.href),mode=url.searchParams.get('mode'),phase=url.searchParams.get('phase'),n=Number(url.searchParams.get('n'));
 const seed=globalThis.__h1NativeSeed;delete globalThis.__h1NativeSeed;
 if(mode==='mixed-denial'){
  const p=makeProfile(),x=await nativeSession(p,registryStores,seed.registry,seed.physical);
  try{
   const r=await inventory(x.db),v=await inventory(x.vaultDb);
   record(same(r,seed.registry)&&same(v,seed.physical),'actual retained source inventory provisioned exactly');
   for(const [id,w] of r['completion-witness']){
    const digest=await hash(w);
    const mixed=await createMixedRetiredHistoryReader({...x.args(),authorizeFixture:approval}).inspect(id,digest);
    record(mixed.status==='historical-retirement-verified'&&mixed.intentId===id,'mixed reader verifies actual source witness');
    await denied(()=>createRetiredHistoryReader({...x.args(),authorizeFixture:approval}).inspect(id,digest),'group-only native reader refuses source history');
   }
   await denied(()=>verifyRetiredInventory(r,[p]),'ordinary group admission history verifier refuses source witnesses');
   record(same(await inventory(x.db),r)&&same(await inventory(x.vaultDb),v),'strict mixed boundary preserves all source receipts and history');
  }finally{await x.close();}
  return;
 }
 record([1,2].includes(n)&&['complete','partial-ack','second-abort'].includes(mode)&&['prepare','finish'].includes(phase)&&
  (mode==='complete'||n===2),'explicit group matrix');
 const f=await fixture(n),p=f.profile;
 const old=JSON.parse(f.observe(Array(n).fill(0))),next=JSON.parse(f.observe(Array(n).fill(1)));
 const baselines=old.map(v=>({version:1,revision:v[2],state:'active',snapshot:v[4],migrationId:v[3],sourceKind:'fresh'}));
 const candidates=next.map(v=>v[6]);
 const third=vaultRows({...genesis(),revision:U(9700),migrationId:U(9701)});
 if(phase==='prepare'){
  const x=await groupSession(f,baseStores,empty(baseStores),baselines.map(vaultRows),third);
  try{
   const steps=[],authorizeFixture=async q=>{steps.push(q.step);return q;};
   const args={...x.args(),preparedJournal:f.preparedJournal,baselineRaw:f.baselineRaw,authorizeFixture};
   const writer=n===1?createFreshGroupWrite({...args,vaultDb:x.vaultDbs[0],baseline:baselines[0],candidate:candidates[0]}):
    createFreshTwoVaultWrite({...args,baselines,candidates});
   const terminal=await writer.run(),j=JSON.parse(terminal.journal);
   record(terminal.status==='requires-finalization'&&same(state(terminal.journal),['complete',Array(n).fill(3)]),'actual fresh group terminal');
   record(same(steps,['admit',...Array.from({length:n},()=>['stage','stage-ack']).flat(),'enter-committing',
    ...Array.from({length:n},()=>['promote','commit-ack','domain-ack']).flat(),'complete']),'exact ordered group approvals');
   await x.reopen();const r=await inventory(x.db),v=await physical(x);
   record(row(r,'journal',j[3])===terminal.journal&&r['unresolved-index'].length===n,'terminal group index retained after reopen');
   for(const [i,d] of j[10].entries()){
    const current=row(v[i],'vault-record','current');
    record(current.revision===d[7]&&same(current.snapshot,candidates[i]),'committed group active '+i);
    record(v[i].receipt.length===1&&v[i]['staged-candidate'].length===1,'owned temporary artifacts '+i);
   }
   record(same(await inventory(x.thirdDb),third),'unrelated third vault unchanged');
   await denied(()=>writer.run(),'fresh writer one-use');
   globalThis.__h1NativeSeed={registry:r,physical:v,terminalJournal:terminal.journal};
  }finally{await x.close();}
  return;
 }
 record(seed?.terminalJournal&&seed.physical?.length===n,'original terminal native evidence captured');
 const initial=Object.fromEntries(registryStores.map(k=>[k,seed.registry[k]??[]]));
 const x=await groupSession(f,registryStores,initial,seed.physical,third);
 try{
  record(same(await inventory(x.db),initial)&&same(await physical(x),seed.physical),'explicit new registry shape provisioned from exact bytes');
  const current=()=>inventory(x.db);
  const immutable=async before=>{
   const now=await current();
   for(const name of ['completion-progress','completion-witness'])for(const [k,v] of before[name])
    record(row(now,name,k)===v,'prior immutable '+name);
   record(same(await inventory(x.thirdDb),third),'unrelated vault unchanged');
  };
  async function complete(plan,terminalJournal,prior,subsequent){
   const j=JSON.parse(terminalJournal),id=j[3],fin=subsequent?createSubsequentFinalization:createFirstFinalization,
    retire=subsequent?createSubsequentRetirement:createFirstRetirement;
   const args=()=>({...x.args(),...plan,terminalJournal,authorizeFixture:approval,
    ...(subsequent?{}:{firstScope:true,firstVaults:Array(n).fill(true)})});
   const active=(await physical(x)).map(v=>v['vault-record']);
   const done=await fin({...args(),mode:'fresh'}).run();
   record(done.status==='finalized-retained','group finalization '+id);
   const sealed=await current();
   record(sealed['unresolved-index'].length===n&&sealed.journal.length===1,'finalization retains every reservation');
   await x.reopen();
   record(same(await fin({...args(),mode:'readback'}).run(),done),'group finalization exact readback');
   for(const [i,d] of j[10].entries())for(const [kind,store] of [['stage','staged-candidate'],['receipt','receipt']]){
    for(const action of ['record-delete-intent','artifact-removed','acknowledge-deletion']){
     const before=await current(),physicalBefore=await physical(x),progress=row(before,'completion-progress',id);
     const result=await retire(args()).run(progress);
     record(result.status===action,'ordered retirement '+i+' '+kind+' '+action);
     await x.reopen();
     const after=await current(),v=await physical(x);
     record(after['unresolved-index'].length===n&&after.journal.length===1,'all reservations retained until retirement');
     const expected=structuredClone(physicalBefore);
     if(action==='artifact-removed')expected[i][store]=[];
     record(same(v,expected),'only authorized physical artifact changes');
     for(const name of ['completion-witness','scope-anchor','vault-anchor'])record(same(after[name],sealed[name]),'sealed '+name+' retained');
    }
   }
   const final=await retire(args()).run(row(await current(),'completion-progress',id));
   record(final.status==='retired','group retirement complete');
   await x.reopen();
   const r=await current(),v=await physical(x);
   record(!r.journal.length&&!r['unresolved-index'].length&&v.every(d=>!d.receipt.length&&!d['staged-candidate'].length),'positive retirement absence for all vaults');
   record(same(v.map(d=>d['vault-record']),active),'all active bytes retained');
   record(JSON.parse(row(r,'completion-progress',id))[6]==='retired','durable retired progress');
   record((await createRetiredHistoryReader({...x.args(),authorizeFixture:approval}).inspect(id,done.witnessDigest)).status==='historical-retirement-verified','actual native historical proof');
   await immutable(prior);
   await denied(async()=>retire(args()).run(final.progress),'retired action cannot be repeated');
   record(same(await current(),r)&&same(await physical(x),v),'duplicate retirement changes nothing');
  }
  await complete({preparedJournal:f.preparedJournal,baselineRaw:f.baselineRaw},seed.terminalJournal,empty(registryStores),false);
  for(const offset of mode==='complete'?[5100,5200]:[5100]){
   const prior=await current(),priorPhysical=await physical(x),plan=await nextPlan(f,x,prior,offset),id=JSON.parse(plan.preparedJournal)[3];
   let retiredSnapshotRaw,steps=[],stopped=false;
   const authorizeFixture=async q=>{
    if(q.action==='subsequent-group-admission'){retiredSnapshotRaw=q.registry;steps.push('admit');}
    else steps.push(q.step);
    if(mode==='partial-ack'&&q.step==='commit-ack'){stopped=true;return null;}
    return q;
   };
   const fault=mode==='second-abort'?nativeFault(x.vaultDbs[1],{store:'receipt',method:'add'}):null;
   const args=()=>({...x.args(),...plan,retiredSnapshotRaw,authorizeFixture});
   const writer=createSubsequentGroupWrite({...args(),...(fault?{vaultDbs:[x.vaultDbs[0],fault.db]}:{})});
   if(mode==='complete'){
    const terminal=await writer.run();
    record(terminal.status==='requires-finalization','subsequent native group complete');
    record(retiredSnapshotRaw===raw(prior),'exact prior group history captured');
    record(same(steps,['admit',...Array.from({length:n},()=>['stage','stage-ack']).flat(),'enter-committing',
     ...Array.from({length:n},()=>['promote','commit-ack','domain-ack']).flat(),'complete']),'ordered subsequent approvals');
    await complete({...plan,retiredSnapshotRaw},terminal.journal,prior,true);
    continue;
   }
   await denied(()=>writer.run(),'interrupted group operation cannot report success');
   record(retiredSnapshotRaw===raw(prior)&&(mode==='partial-ack'?stopped:fault.hits===1),'actual selected interruption observed');
   await x.reopen();
   let journal=row(await current(),'journal',id),j=JSON.parse(journal),v=await physical(x);
   record(same(state(journal),['committing',mode==='partial-ack'?[1,1]:[3,1]]),'durable partial group state');
   record(row(v[0],'vault-record','current').revision===j[10][0][7]&&v[0].receipt.length===1,'first vault exact committed result retained');
   record(same(v[1]['vault-record'],priorPhysical[1]['vault-record'])&&!v[1].receipt.length&&v[1]['staged-candidate'].length===1,'second vault unchanged active and no receipt');
   record((await current())['unresolved-index'].length===2,'both physical reservations remain');
   const recovery=createSubsequentRecoveryPreview({...x.args(),...plan,retiredSnapshotRaw,authorizeFixture:approval});
   if(mode==='partial-ack'){
    for(const desired of [[2,1],[3,1]]){
     const before=await current(),preview=await recovery.preview(journal);
     record(preview.status==='journal-only-preview','only journal acknowledgement offered');
     record(same(await current(),before)&&same(await physical(x),v),'preview makes no writes');
     const ack=await recovery.confirm(preview.token);journal=ack.journal;
     record(same(state(journal),['committing',desired]),'only observed first-vault progress acknowledged');
     const expected={...before,journal:[[id,journal]]};
     record(same(await current(),expected)&&same(await physical(x),v),'only journal bytes changed');
     await denied(()=>recovery.confirm(preview.token),'one-use acknowledgement token');
    }
   }
   const before=await current(),blocked=await recovery.preview(journal);
   record(blocked.status==='blocked-storage-step'&&!Object.hasOwn(blocked,'token'),'second vault cannot be automatically promoted');
   await denied(()=>recovery.confirm({}),'unapproved confirmation denied');
   await denied(()=>writer.run(),'consumed writer cannot resume');
   await denied(()=>createSubsequentGroupWrite(args()).run(),'fresh writer refuses unresolved intent');
   record(same(await current(),before)&&same(await physical(x),v),'blocked recovery preserves all exact bytes');
   await immutable(prior);
  }
  if(mode==='complete'){
   const r=await current();
   record(r['completion-witness'].length===3&&r['completion-progress'].length===3,'three actual group cycles retained');
   for(const [id,w] of r['completion-witness']){
    record((await createRetiredHistoryReader({...x.args(),authorizeFixture:approval}).inspect(id,await hash(w))).intentId===id,'old historical group witness still verifiable');
   }
  }
 }finally{await x.close();}
});
