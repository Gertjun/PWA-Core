// Real native IDB source cycles, isolated synthetic original evidence.
import {createFreshSourceWrite,createSubsequentSourceWrite} from '../../js/core/h1/source-write.js';
import {createFirstSourceFinalization,createSubsequentSourceFinalization} from '../../js/core/h1/source-finalization.js';
import {createFirstSourceRetirement,createSubsequentSourceRetirement} from '../../js/core/h1/source-retirement.js';
import {createCompletedSourceAllocationReader} from '../../js/core/h1/source-completed-allocations.js';
import {registryStores,vaultStores,makeProfile,genesis,makePlan,nativeSession,inventory,empty,row,raw,same,denied,report} from './native-fixtures.js';

await report(async record=>{
 const outcomes=new URL(location.href).searchParams.get('outcomes');
 record(['cc','cn','nc','nn'].includes(outcomes),'explicit synthetic source outcomes');
 const p=makeProfile(),initial=genesis(),physicalRows=empty(vaultStores);
 physicalRows['vault-record']=[['current',initial]];
 const x=await nativeSession(p,registryStores,empty(registryStores),physicalRows);
 const captures=[];
 try{
  for(const [index,symbol] of [...outcomes].entries()){
   const changed=symbol==='c',before=await inventory(x.db),physicalBefore=await inventory(x.vaultDb);
   const baseline=row(physicalBefore,'vault-record','current'),priorCursorRaw=physicalBefore['source-cursor'][0]?.[1]??null;
   const plan=await makePlan(p,baseline,priorCursorRaw,1000+index*100,changed),j=JSON.parse(plan.preparedIntent);
   const acknowledgements=[],progressTrail=[];let prior;
   const permission=async q=>{
    if(q.action==='subsequent-source-admission')prior={priorRegistryRaw:q.registry,priorPhysicalRaw:q.observations};
    if(q.action==='source-intent-ack')acknowledgements.push([q.nextIntent,q.observations]);
    return q;
   };
   const anchors=index?{expectedScopeAnchor:before['scope-anchor'][0][1],expectedVaultAnchor:before['vault-anchor'][0][1]}:{};
   const args=()=>({...x.args(),...plan,...anchors,...prior,mode:'fresh',authorizeFixture:permission});
   const writer=index?createSubsequentSourceWrite:createFreshSourceWrite;
   const finalize=index?createSubsequentSourceFinalization:createFirstSourceFinalization;
   const retire=index?createSubsequentSourceRetirement:createFirstSourceRetirement;
   const terminal=await writer(args()).run();
   record(terminal.status==='requires-finalization'&&JSON.parse(terminal.intent)[26]==='acknowledged','source acknowledged '+index);
   if(index)record(prior?.priorRegistryRaw===raw(before),'exact prior registry capture');
   await x.reopen();
   const finalArgs=()=>({...args(),terminalIntent:terminal.intent});
   const finished=await (await finalize(finalArgs())).run();
   record(finished.status==='finalized-retained','source finalized '+index);
   const registry=await inventory(x.db),physical=await inventory(x.vaultDb);
   progressTrail.push(row(registry,'completion-progress',j[3]));
   record(registry['source-intent'].length===1&&registry['unresolved-index'].length===1,'reservation retained '+index);
   await x.reopen();
   const reread=await (await finalize({...finalArgs(),mode:'readback'})).run();
   record(reread.witnessDigest===finished.witnessDigest,'finalization reopen readback '+index);
   const actions=changed?['record-delete-intent','remove-artifact','acknowledge-deletion','record-delete-intent','remove-artifact','acknowledge-deletion','retired']:['retired'];
   for(const action of actions){
    const step=await (await retire({...finalArgs(),expectedWitnessDigest:finished.witnessDigest})).run(progressTrail.at(-1));
    record(step.status===action,'source retirement '+index+' '+action);
    if(action!=='remove-artifact')progressTrail.push(step.progress);
    await x.reopen();
    const r=await inventory(x.db),v=await inventory(x.vaultDb);
    record(r['unresolved-index'].length===(action==='retired'?0:1),'reservation at boundary '+index+' '+action);
    for(const n of ['vault-record','source-cursor','source-receipt'])record(same(v[n],physical[n]),'permanent physical '+index+' '+n);
    for(const n of ['completion-witness','scope-anchor','vault-anchor'])record(same(r[n],registry[n]),'permanent registry '+index+' '+n);
   }
   const retired=await inventory(x.db),retiredPhysical=await inventory(x.vaultDb);
   record(!retired['source-intent'].length&&!retired['unresolved-index'].length&&!retiredPhysical.receipt.length&&!retiredPhysical['staged-candidate'].length,'positive retirement absence '+index);
   record(retiredPhysical['source-receipt'].length===index+1,'all source receipts retained '+index);
   if(!changed)record(same(retiredPhysical['vault-record'],physicalBefore['vault-record']),'no-change active bytes unchanged '+index);
   for(const n of ['completion-witness','completion-progress'])for(const [k,v] of before[n])record(row(retired,n,k)===v,'historical record retained '+n);
   captures.push({preparedIntent:plan.preparedIntent,baseline,candidate:plan.candidate,acknowledgements,progressTrail,
    priorRegistryRaw:prior?.priorRegistryRaw??null,priorPhysicalRaw:prior?.priorPhysicalRaw??null});
   await denied(async()=>(await retire({...finalArgs(),expectedWitnessDigest:finished.witnessDigest})).run(progressTrail.at(-1)),'duplicate retirement refused');
  }
  const registry=await inventory(x.db),physical=await inventory(x.vaultDb);
  const proof=await createCompletedSourceAllocationReader({...x.args(),completionAllocationFixture:true,
   approvedRegistryRaw:raw(registry),approvedCapturesRaw:raw(captures),authorizeFixture:async q=>q}).inspect();
  record(proof.status==='completed-source-allocations-verified'&&proof.entries.length===2,'two native completions original allocation proof');
  // Browser-test-only transfer to another disposable context; no disk/log
  // serialization of the synthetic seed or pretense of continuous DB history.
  globalThis.__h1NativeSeed={initial,registry,physical,captures};
 }finally{await x.close();}
});
