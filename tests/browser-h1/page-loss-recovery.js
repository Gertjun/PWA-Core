// A new browser realm with an independently held synthetic test-host capture.
// Open existing DBs only. No seeds, migration, production authority or retries.
import {createVerifiedArchiveSourceRetirement,createVerifiedArchiveSourceRetirementReadback} from '../../js/core/h1/source-admission-after-initial-abandon.js';
import {archiveStores,makeProfile,nativeSession,inventory,raw,same,row,denied,report} from './native-fixtures.js';

await report(async record=>{
 const capture=globalThis.__h1PageLossCapture;
 delete globalThis.__h1PageLossCapture;
 record(!!capture&&['stage','receipt','retire'].includes(capture.selected),'explicit host capture');
 const {shared,previewRaw,previous,beforeRegistry,beforePhysical,nextTrailRaw,nextRemovedRaw,action,selected,store}=capture;
 const j=JSON.parse(shared.preparedIntent);
 record((selected==='retire'?action==='retire':action==='remove-artifact')&&
  store===(selected==='retire'?'unresolved-index':selected==='stage'?'staged-candidate':'receipt'),'exact captured action');
 const p=makeProfile(),x=await nativeSession(p,archiveStores,undefined,undefined,false);
 try{
  const args=patch=>({...x.args(),...shared,readGenerationFixture:async()=>shared.generationAnchorRaw,
   readMarkerFixture:async()=>shared.baselineMarkerObservation,readPreviewFixture:async()=>previewRaw,
   verifySourceFixture:async q=>q.previewRaw===previewRaw&&q.candidateDigest===j[24]&&q.outcome===j[25]?q:null,
   authorizeFixture:async q=>q,...patch});
  const next={retirementFixture:true,retirementTrailRaw:nextTrailRaw,retirementRemovedRaw:nextRemovedRaw};
  const expectedRegistry=structuredClone(beforeRegistry),expectedPhysical=structuredClone(beforePhysical);
  if(selected==='retire'){
   const progress=JSON.parse(nextTrailRaw).at(-1);
   record(JSON.parse(progress)[6]==='retired','host-approved retirement progress');
   expectedRegistry['completion-progress']=expectedRegistry['completion-progress'].map(([k,v])=>[k,k===j[3]?progress:v]);
   expectedRegistry['source-intent']=expectedRegistry['source-intent'].filter(([k])=>k!==j[3]);
   expectedRegistry['unresolved-index']=expectedRegistry['unresolved-index'].filter(([k])=>k!==j[10]);
  }else{
   record(expectedPhysical[store].length===1&&expectedPhysical[store][0][0]===j[5],'only owned temporary artifact was present');
   expectedPhysical[store]=[];
  }
  const exact=async label=>record(same(await inventory(x.db),expectedRegistry)&&same(await inventory(x.vaultDb),expectedPhysical),label);
  await exact('actual existing native databases equal independently captured successor');
  const inspect=patch=>createVerifiedArchiveSourceRetirementReadback(args(patch)).inspect();
  await denied(()=>inspect(previous),'stale pre-commit evidence rejected');
  await exact('stale evidence leaves all bytes unchanged');
  const changed=JSON.parse(nextTrailRaw);
  changed[0]=changed[0].replace('prepared','retired');
  record(raw(changed)!==nextTrailRaw,'altered original approval differs');
  await denied(()=>inspect({...next,retirementTrailRaw:raw(changed)}),'altered original approval rejected');
  await exact('altered approval leaves all bytes unchanged');
  const checked=await inspect(next);
  record(checked.nextAction===(selected==='retire'?null:'acknowledge-deletion')&&checked.progress===JSON.parse(nextTrailRaw).at(-1)&&same(checked.removed,JSON.parse(nextRemovedRaw)),
   'new-realm readback confirms exact preapproved result');
  await exact('readback makes no changes');
  // The committed transition cannot be repeated from its stale evidence.
  await denied(()=>createVerifiedArchiveSourceRetirement(args({...previous,retirementAction:action,
   ...(selected==='retire'?{nextProgressRevision:JSON.parse(JSON.parse(nextTrailRaw).at(-1))[4]}:{})})).run(),'committed transition replay refused');
  await exact('replay refusal leaves all bytes unchanged');
  const r=await inventory(x.db),v=await inventory(x.vaultDb);
  record(r['source-intent'].length===(selected==='retire'?0:1)&&r['unresolved-index'].length===(selected==='retire'?0:1),'reservation only released at retirement');
  record(v['source-receipt'].length===3&&r['abandon-archive'].length===2&&r['completion-witness'].length===3,'permanent history intact');
 }finally{await x.close();}
});
