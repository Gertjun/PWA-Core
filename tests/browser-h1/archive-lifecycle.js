// Actual G2/G3 execution on native IDB seeded from isolated synthetic evidence.
// The two no-stage abandonment histories below are preprovisioned canonical
// fixtures, not proof that historical cancellations ran on this native DB.
import {physicalVaultName} from '../../js/core/h1/profile.js';
import {
 createSourceAdmissionAfterVerifiedArchive,createSourceAdmissionAfterVerifiedArchiveReadback,
 createVerifiedArchiveSourceStage,createVerifiedArchiveStageAcknowledgement,createVerifiedArchiveStageAcknowledgementReadback,
 createVerifiedArchiveSourceCommitting,createVerifiedArchiveSourceCommittingReadback,
 createVerifiedArchiveSourcePromotion,createVerifiedArchiveSourcePromotionReadback,
 createVerifiedArchiveSourceCommitAcknowledgement,createVerifiedArchiveSourceCommitAcknowledgementReadback,
 createVerifiedArchiveSourceFinalization,createVerifiedArchiveSourceFinalizationReadback,
 createVerifiedArchiveSourceRetirement,createVerifiedArchiveSourceRetirementReadback
} from '../../js/core/h1/source-admission-after-initial-abandon.js';
import {archiveStores,makeProfile,makePlan,nativeSession,nativeFault,inventory,fixtureEdit,row,raw,same,tuple,hash,U,denied,report,order} from './native-fixtures.js';

const b64=n=>btoa(String.fromCharCode(...new Uint8Array(n).fill(1))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
async function generation(p){
 const d=p.domains.find(x=>x.domainRef===p.required[0]);
 const t=tuple('h1-transition',p.scopeId,p.profileId,p.roleId,U(60),U(61),'active',
  p.domains.map(d=>[d.domainRef,d.vaultId,d.legacyPrefix,physicalVaultName(d.vaultId)]),null,null);
 const a=[tuple('h1-authority',d.authorityRef,p.scopeId,U(62),U(63),'local',null,null,
  p.domains.map(d=>[d.domainRef,d.vaultId,null]),d.policyRef,null,'active')];
 const rows=[[d.domainRef,d.vaultId,d.policyRef,d.authorityRef,U(62),U(63),null,null]];
 const b=tuple('h1-credential-binding','local',rows),u=tuple('h1-user-handle',p.scopeId,p.profileId,p.roleId,b64(32));
 const h=tuple('h1-credential-head',p.scopeId,p.profileId,p.roleId,U(70),null,U(71),'active','local',await hash(b));
 const g=tuple('h1-credential-generation',p.scopeId,p.profileId,p.roleId,U(71),null,null,'active','local',rows,
  [b64(3),'example.invalid','https://example.invalid',-7,b64(16),b64(32),b64(32)],[[d.domainRef,d.vaultId,b64(32),b64(12),b64(48)]]);
 return raw([t,a,h,g,b,u]);
}
async function archiveCapture(p,baseline,priorCursorRaw,offset,marker,priorRegistry,priorPhysical){
 const plan=await makePlan(p,baseline,priorCursorRaw,offset,true),j=JSON.parse(plan.preparedIntent);
 const markerDigest=marker===null?null:await hash(marker);
 const baselineMarkerObservation=raw([...j.slice(6,11),marker===null?'verified-absent':'present',marker]);
 const baselineDigest=await hash(tuple('h1-prestate',j[10],'active',j[19],j[20],null,j[21],markerDigest));
 const terminalIntent=plan.preparedIntent;
 const approvedWitnessRaw=tuple('h1-abandon-witness','source',j[6],j[7],j[8],j[3],j[4],await hash(terminalIntent),
  [[j[9],j[10],j[5],baselineDigest,markerDigest,null,null,null,null,null,null,j[17],j[21]]]);
 const witnessDigest=await hash(approvedWitnessRaw);
 const approvedProgressRaw=tuple('h1-abandon-progress',j[3],U(offset+6),witnessDigest,'prepared',[]);
 const approvedRetiredRaw=tuple('h1-abandon-progress',j[3],U(offset+7),witnessDigest,'retired',[]);
 const {completionRegistry,...capture}=plan;
 return {...capture,terminalIntent,baselineMarkerObservation,approvedWitnessRaw,approvedProgressRaw,approvedRetiredRaw,
  ...(priorRegistry?{priorRegistryRaw:raw(priorRegistry),priorPhysicalRaw:priorPhysical,
   expectedScopeAnchor:priorRegistry['scope-anchor'][0][1],expectedVaultAnchor:priorRegistry['vault-anchor'][0][1]}:{})};
}

await report(async record=>{
 const outcome=new URL(location.href).searchParams.get('outcome');
 record(['changed','no-change'].includes(outcome),'explicit archive successor outcome');
 const pageLoss=new URL(location.href).searchParams.get('pageLoss');
 const changed=outcome==='changed',seed=globalThis.__h1NativeSeed;
 if(pageLoss!==null)record(['stage','receipt','retire'].includes(pageLoss)&&(changed||pageLoss==='retire'),'explicit page loss boundary');
 delete globalThis.__h1NativeSeed;
 record(seed?.captures?.length===2,'isolated seed contains two original source completion captures');
 const p=makeProfile(),baseline=row(seed.physical,'vault-record','current'),priorCursorRaw=seed.physical['source-cursor'][0][1];
 const previous=JSON.parse(seed.captures.at(-1).acknowledgements.at(-1)[1]);
 const priorPhysicalRaw=raw({observedRaw:raw({...previous,stage:null,stagedSnapshot:null,receipt:null,sourceReceipt:null}),
  retainedSourceReceipts:seed.physical['source-receipt']});
 const marker='synthetic-current-marker';
 const captures=[await archiveCapture(p,seed.initial,null,2000,null),
  await archiveCapture(p,baseline,priorCursorRaw,2100,marker,seed.registry,priorPhysicalRaw)];
 const registryRows=Object.fromEntries(archiveStores.map(n=>[n,
  ['abandon-archive','abandon-witness','abandon-progress'].includes(n)?order(captures.map(c=>[
   JSON.parse(c.preparedIntent)[3],n==='abandon-archive'?c.terminalIntent:n==='abandon-witness'?c.approvedWitnessRaw:c.approvedRetiredRaw])):seed.registry[n]]));
 const x=await nativeSession(p,archiveStores,registryRows,seed.physical);
 try{
  const plan=await makePlan(p,baseline,priorCursorRaw,3000,changed),j=JSON.parse(plan.preparedIntent);
  const generationAnchorRaw=await generation(p),baselineMarkerObservation=captures[1].baselineMarkerObservation,previewId=U(3100);
  const previewRaw=raw([previewId,plan.preparedIntent,await hash(generationAnchorRaw),baselineMarkerObservation]);
  const approvals=new Map();
  let extraApproval;
  const authorizeFixture=async q=>{
   approvals.set(q.action,q);
   if(extraApproval&&await extraApproval(q)!==q)return null;
   return q;
  };
  const shared={...plan,archiveFixture:true,completionAllocationFixture:true,approvedRegistryRaw:raw(registryRows),
   approvedArchivesRaw:raw(captures),approvedCapturesRaw:raw(seed.captures),previewId,baselineMarkerObservation,generationAnchorRaw,
   priorHeadRaw:null,verifiedFirstEnrollment:true,expectedRpId:'example.invalid',expectedOrigin:'https://example.invalid',
   readGenerationFixture:async()=>generationAnchorRaw,readMarkerFixture:async()=>baselineMarkerObservation,
   readPreviewFixture:async()=>previewRaw,
   verifySourceFixture:async q=>q.previewRaw===previewRaw&&q.candidateDigest===j[24]&&q.outcome===j[25]?q:null,
   authorizeFixture};
  const args=patch=>({...x.args(),...shared,...patch});
  const run=async(factory,patch)=>factory(args(patch)).run();
  const read=async(factory,patch)=>factory(args(patch)).inspect();
  const approve=(action,field)=>{const v=approvals.get(action)?.[field];record(typeof v==='string','captured '+field);return v;};
  await run(createSourceAdmissionAfterVerifiedArchive);
  shared.approvedAdmissionRaw=approve('admit-source-after-verified-archive','admissionRaw');
  await x.reopen();
  record((await read(createSourceAdmissionAfterVerifiedArchiveReadback)).intentId===j[3],'native archive admission reopen');
  if(changed){
   shared.stageFixture=true;
   await run(createVerifiedArchiveSourceStage);
   await x.reopen();shared.stagedIntentRevision=U(3101);
   await run(createVerifiedArchiveStageAcknowledgement);
   shared.approvedStageAckRaw=approve('acknowledge-source-stage-after-verified-archive','stageAckRaw');
   await x.reopen();
   record((await read(createVerifiedArchiveStageAcknowledgementReadback)).intentId===j[3],'native archive stage reopen');
  }
  shared.commitFixture=true;shared.committingIntentRevision=U(3102);
  await run(createVerifiedArchiveSourceCommitting);
  shared.approvedCommittingRaw=approve('begin-source-commit-after-verified-archive','committingRaw');
  await x.reopen();
  record((await read(createVerifiedArchiveSourceCommittingReadback)).intentId===j[3],'native archive committing reopen');
  shared.promotionFixture=true;
  await run(createVerifiedArchiveSourcePromotion);
  shared.approvedPromotionRaw=approve('promote-source-after-verified-archive','promotionRaw');
  await x.reopen();
  record((await read(createVerifiedArchiveSourcePromotionReadback)).intentId===j[3],'native archive promotion reopen');
  shared.commitAcknowledgementFixture=true;shared.acknowledgedIntentRevision=U(3103);
  await run(createVerifiedArchiveSourceCommitAcknowledgement);
  shared.approvedCommitAckRaw=approve('acknowledge-source-commit-after-verified-archive','commitAckRaw');
  await x.reopen();
  record((await read(createVerifiedArchiveSourceCommitAcknowledgementReadback)).intentId===j[3],'native archive acknowledgement reopen');
  shared.finalizationFixture=true;shared.finalizationRevisions={newScopeRevision:U(3104),newVaultRevision:U(3105),progressRevision:U(3106)};
  await run(createVerifiedArchiveSourceFinalization);
  shared.approvedFinalizationRaw=approve('finalize-source-after-verified-archive','finalizationRaw');
  await x.reopen();
  const finalized=await read(createVerifiedArchiveSourceFinalizationReadback);
  record(finalized.intentId===j[3],'native archive finalization reopen');
  const stableRegistry=await inventory(x.db),stablePhysical=await inventory(x.vaultDb);
  let trail=[JSON.parse(shared.approvedFinalizationRaw).completion.progress],removed=[!changed,!changed],revision=3200;
  const state=()=>({retirementFixture:true,retirementTrailRaw:raw(trail),retirementRemovedRaw:raw(removed)});
  const inspect=patch=>read(createVerifiedArchiveSourceRetirementReadback,{...state(),...patch});
  const advance=async(action,patch)=>run(createVerifiedArchiveSourceRetirement,{...state(),retirementAction:action,
   ...(action==='remove-artifact'?{}:{nextProgressRevision:U(revision++)}),...patch});
  const accept=step=>{trail=JSON.parse(step.retirementTrailRaw);removed=[...step.removed];};
  const unchanged=async(r,v,label)=>record(same(await inventory(x.db),r)&&same(await inventory(x.vaultDb),v),label);
  const checkStable=async(action)=>{
   const r=await inventory(x.db),v=await inventory(x.vaultDb);
   for(const n of ['abandon-archive','abandon-progress','abandon-witness','completion-witness','scope-anchor','vault-anchor','journal'])
    record(same(r[n],stableRegistry[n]),'archive retained '+n+' '+action);
   for(const [k,value] of stableRegistry['completion-progress'].filter(([k])=>k!==j[3]))
    record(row(r,'completion-progress',k)===value,'earlier completion retained '+action);
   for(const n of ['vault-record','source-cursor','source-receipt'])record(same(v[n],stablePhysical[n]),'physical retained '+n+' '+action);
   record(r['unresolved-index'].length===(action==='retire'?0:1)&&r['source-intent'].length===(action==='retire'?0:1),'exact reservation '+action);
  };
  await denied(()=>inspect({retirementRemovedRaw:raw([true,false])}),'unproven artifact absence refused');
  const before=await inventory(x.db),beforePhysical=await inventory(x.vaultDb);
  extraApproval=async q=>q.action==='source-retirement-after-verified-archive'?null:q;
  await denied(()=>advance(changed?'record-delete-intent':'retire'),'explicit retirement permission required');
  extraApproval=undefined;
  await unchanged(before,beforePhysical,'denial preserves native inventory');
  // Deliberate fixture-only foreign row. No cleanup or repair by Core.
  await fixtureEdit(x.db,'abandon-archive','add',U(9900),'foreign-synthetic');
  const corrupt=await inventory(x.db);
  await denied(()=>inspect(),'foreign archive inventory refused');
  await unchanged(corrupt,beforePhysical,'foreign row not repaired');
  await fixtureEdit(x.db,'abandon-archive','delete',U(9900));
  await unchanged(before,beforePhysical,'fixture corruption removed by test harness only');
  const actions=changed?['record-delete-intent','remove-artifact','acknowledge-deletion','record-delete-intent','remove-artifact','acknowledge-deletion','retire']:['retire'];
  for(const action of actions){
   record((await inspect()).nextAction===action,'native approved next step '+action);
   if(action==='remove-artifact'||action==='retire'){
    const physical=action==='remove-artifact',store=physical?(removed[0]?'receipt':'staged-candidate'):'unresolved-index';
    const r=await inventory(x.db),v=await inventory(x.vaultDb);
    const fault=nativeFault(physical?x.vaultDb:x.db,{store,method:'delete'});
    await denied(()=>advance(action,physical?{vaultDb:fault.db}:{db:fault.db}),'native transaction abort '+store);
    record(fault.hits===1,'actual request success then transaction abort '+store);
    await x.reopen();await unchanged(r,v,'atomic rollback '+store);
    record((await inspect()).nextAction===action,'separate exact rollback readback '+store);
    const selected=action==='retire'?'retire':removed[0]?'receipt':'stage';
    if(pageLoss===selected){
     // The host receives the exact approved successor before the native write,
     // then closes this page after native transaction completion. The test
     // deliberately withholds the operation result and never closes the
     // database/owner normally at this boundary.
     const previous=state(),beforeRegistry=await inventory(x.db),beforePhysical=await inventory(x.vaultDb);
     const serializable=Object.fromEntries(Object.entries(shared).filter(([,v])=>typeof v!=='function'));
     extraApproval=async q=>{
      if(q.action==='source-retirement-after-verified-archive'){
       const capture={outcome,selected,action,store,shared:serializable,previewRaw,previous,
        beforeRegistry,beforePhysical,nextTrailRaw:q.expectedNextTrailRaw,nextRemovedRaw:q.expectedNextRemovedRaw};
       if(await globalThis.__h1CapturePageLoss(capture)!==true)return null;
      }
      return q;
     };
     const loss=nativeFault(physical?x.vaultDb:x.db,{afterCommit:()=>{
      x.revoke();globalThis.__h1PageLossCommitted=true;
     }});
     await denied(()=>advance(action,physical?{vaultDb:loss.db}:{db:loss.db}),'native page loss result withheld');
     record(loss.hits===1,'native commit observed before page loss');
     // Keep the original realm alive with no completion or normal close until
     // the external Playwright host actually destroys the page.
     await new Promise(()=>{});
     throw Error('unreachable page loss continuation');
    }
    // New explicit synthetic permission after proven rollback. Lose owner on
    // real transaction completion; only the preapproved successor is read.
    const loss=nativeFault(physical?x.vaultDb:x.db,{afterCommit:()=>x.revoke()});
    const oldState=state();
    await denied(()=>advance(action,physical?{vaultDb:loss.db}:{db:loss.db}),'owner lost at native completion '+store);
    record(loss.hits===1,'native transaction completed before owner loss '+store);
    const permission=approvals.get('source-retirement-after-verified-archive');
    const nextTrail=permission?.expectedNextTrailRaw,nextRemoved=permission?.expectedNextRemovedRaw;
    record(typeof nextTrail==='string'&&typeof nextRemoved==='string','preapproved successor capture '+store);
    await x.reopen();
    await denied(()=>inspect(oldState),'stale pre-commit readback refused '+store);
    trail=JSON.parse(nextTrail);removed=JSON.parse(nextRemoved);
    const checked=await inspect();
    record(checked.nextAction===(physical?'acknowledge-deletion':null),'native uncertain result readback '+store);
    const observedR=await inventory(x.db),observedV=await inventory(x.vaultDb);
    await denied(()=>advance(action),'repeat committed action refused '+store);
    await unchanged(observedR,observedV,'readback/repeat denial writes nothing '+store);
   }else{
    accept(await advance(action));await x.reopen();
   }
   await checkStable(action);
  }
  const r=await inventory(x.db),v=await inventory(x.vaultDb);
  record((await inspect()).nextAction===null&&!r['source-intent'].length&&!r['unresolved-index'].length&&!v.receipt.length&&!v['staged-candidate'].length,'G3.6 exact native terminal state');
  record(v['source-receipt'].length===3,'all three source receipts retained');
 }finally{await x.close();}
});
