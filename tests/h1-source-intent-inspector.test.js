import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createSourceIntentInspector} from '../js/core/h1/source-intent-inspector.js';
import {snapshotDigest} from '../js/core/h1/snapshot-codec.js';
import {U,profile,verifiedProfiles} from './h1/fixtures.js';
const tuple=(tag,...tail)=>JSON.stringify(['pwa-core',tag,1,...tail]);
const hash=raw=>createHash('sha256').update(raw,'utf8').digest('hex');
const edit=(raw,fn)=>{const a=JSON.parse(raw);fn(a);return JSON.stringify(a);};
async function setup(changed=true,initial=false){
 const base=profile(),[p]=verifiedProfiles({...base,required:[base.required[0]]});
 const ref=p.required[0],vault=p.domains[0].vaultId,old={envelope:'old-encrypted-fixture',sync:null,device:null,deviceId:null},
  candidate=changed?{...old,envelope:'candidate-encrypted-fixture'}:old;
 const previous=await snapshotDigest(old),digest=await snapshotDigest(candidate);
 const intent=U(400),rev=U(401),op=U(402),source=U(403),generation=U(404),target=U(405),lineage=U(406),blob='b'.repeat(40),
  descriptor=U(407),cursorRev=U(408),expected=U(409),migration=U(410),stageRev=changed?U(411):null,commit=changed?U(412):expected,
  outcome=changed?'changed':'no-change';
 const priorCursorRaw=initial?null:tuple('h1-source-cursor',source,generation,target,lineage,'a'.repeat(40),U(420),U(421),U(422),'changed');
 const preparedIntent=tuple('h1-source-intent',intent,rev,op,p.scopeId,p.profileId,p.roleId,ref,vault,source,generation,target,lineage,blob,descriptor,
  initial?null:hash(priorCursorRaw),cursorRev,expected,migration,previous,stageRev,commit,digest,outcome,'prepared');
 const args={profile:p,profiles:[p],preparedIntent,priorCursorRaw,positiveInitialCursorAbsence:initial,
  expectedBinding:[p.scopeId,p.profileId,p.roleId,ref,vault,source,generation,target,lineage,blob,descriptor]};
 const pre={activeRevision:expected,migrationId:migration,activeSnapshot:old,stage:null,stagedSnapshot:null,receipt:null,sourceReceipt:null,cursor:priorCursorRaw};
 const staged=changed?{...pre,stage:tuple('h1-stage',intent,ref,op,stageRev,expected,commit,migration,digest),stagedSnapshot:candidate}:pre;
 const committed={...staged,activeRevision:commit,activeSnapshot:candidate,receipt:changed?tuple('h1-receipt',intent,ref,op,'group-write',expected,stageRev,migration,commit,null,digest):null,
  sourceReceipt:tuple('h1-source-receipt',intent,op,ref,source,generation,target,lineage,blob,descriptor,expected,commit,outcome,digest),
  cursor:tuple('h1-source-cursor',source,generation,target,lineage,blob,cursorRev,op,commit,outcome)};
 const state=(s,r=450)=>edit(preparedIntent,a=>{a[4]=U(r);a[26]=s;});
 return {args,pre,staged,committed,state,preparedIntent,changed};
}
const inspect=(c,raw,o,r=499)=>c.inspect(raw,JSON.stringify(o),U(r));
test('changed source legal state table allows only exact stage, commit acknowledgement and finalization',async()=>{
 const x=await setup(),c=createSourceIntentInspector(x.args);
 const cases=[
  [x.preparedIntent,x.pre,'blocked-storage-step'],[x.preparedIntent,x.staged,'source-intent-only-proposal','staged'],
  [x.state('staged'),x.staged,'source-intent-only-proposal','committing'],[x.state('committing'),x.staged,'blocked-storage-step'],
  [x.state('committing'),x.committed,'source-intent-only-proposal','acknowledged'],[x.state('acknowledged'),x.committed,'requires-finalization']];
 for(const [raw,o,status,next] of cases){
  const v=await inspect(c,raw,o);assert.equal(v.status,status);assert.equal(v.expectedIntent,raw);
  if(next){assert.equal(JSON.parse(v.nextIntent)[26],next);assert.equal(JSON.parse(v.nextIntent)[4],U(499));}
  else assert(!Object.hasOwn(v,'nextIntent'));
 }
 for(const [raw,o] of [[x.preparedIntent,x.committed],[x.state('staged'),x.pre],[x.state('staged'),x.committed],[x.state('committing'),x.pre],[x.state('acknowledged'),x.staged]])await assert.rejects(inspect(c,raw,o));
});
test('no-change never stages or replaces active revision; receipt and exact cursor distinguish committed observation',async()=>{
 const x=await setup(false),c=createSourceIntentInspector(x.args);
 assert.equal(JSON.parse((await inspect(c,x.preparedIntent,x.pre)).nextIntent)[26],'committing');
 assert.equal((await inspect(c,x.state('committing'),x.pre)).status,'blocked-storage-step');
 assert.equal(JSON.parse((await inspect(c,x.state('committing'),x.committed)).nextIntent)[26],'acknowledged');
 assert.equal((await inspect(c,x.state('acknowledged'),x.committed)).status,'requires-finalization');
 assert.equal(x.pre.activeRevision,x.committed.activeRevision);assert.deepEqual(x.pre.activeSnapshot,x.committed.activeSnapshot);
 for(const [raw,o] of [[x.state('staged'),x.pre],[x.preparedIntent,x.committed],[x.state('committing'),{...x.committed,receipt:'generic'}],
  [x.state('committing'),{...x.committed,stage:'invented'}],[x.state('committing'),{...x.committed,activeSnapshot:{...x.pre.activeSnapshot,envelope:'changed'}}]])await assert.rejects(inspect(c,raw,o));
});
test('missing or mixed source receipt, generic receipt, cursor and stage cannot prove commit',async()=>{
 for(const changed of [true,false]){
  const x=await setup(changed),c=createSourceIntentInspector(x.args),raw=x.state('committing');
  for(const patch of [{sourceReceipt:null},{cursor:x.pre.cursor},{sourceReceipt:edit(x.committed.sourceReceipt,a=>a[10]='c'.repeat(40))},
   {cursor:edit(x.committed.cursor,a=>a[8]=U(999))},{migrationId:U(999)},{activeRevision:U(999)}])await assert.rejects(inspect(c,raw,{...x.committed,...patch}));
  if(changed)for(const patch of [{receipt:null},{stage:null,stagedSnapshot:null},{stagedSnapshot:x.pre.activeSnapshot}])await assert.rejects(inspect(c,raw,{...x.committed,...patch}));
 }
});
test('prior cursor requires exact digest and same scope-source binding; initial absence must be explicit',async()=>{
 const x=await setup(),a=x.args;
 const c=createSourceIntentInspector({...a,priorCursorRaw:edit(a.priorCursorRaw,v=>v[7]='c'.repeat(40))});
 await assert.rejects(inspect(c,x.preparedIntent,x.pre));
 assert.throws(()=>createSourceIntentInspector({...a,priorCursorRaw:edit(a.priorCursorRaw,v=>v[5]=U(999))}));
 assert.throws(()=>createSourceIntentInspector({...a,priorCursorRaw:null,positiveInitialCursorAbsence:true}));
 const y=await setup(false,true),p=createSourceIntentInspector(y.args);
 assert.equal((await inspect(p,y.preparedIntent,y.pre)).status,'source-intent-only-proposal');
 assert.throws(()=>createSourceIntentInspector({...y.args,positiveInitialCursorAbsence:false}));
});
test('descriptor, stamp, lineage, target and original plan cannot be swapped during recovery',async()=>{
 const x=await setup(),c=createSourceIntentInspector(x.args);
 for(const i of [5,6,9,10,11,12,13,14,15,16,18,19,20,21,22,23,24,25]){
  await assert.rejects(inspect(c,edit(x.preparedIntent,a=>a[i]=U(999)),x.pre));
 }
 for(const i of [5,6,7,8,9,10]){
  const binding=[...x.args.expectedBinding];binding[i]=U(999);
  assert.throws(()=>createSourceIntentInspector({...x.args,expectedBinding:binding}));
 }
});
test('canonical observation and revision alias checks fail closed, no output mutation ticket',async()=>{
 const x=await setup(),c=createSourceIntentInspector(x.args);
 for(const raw of [' '+x.preparedIntent,edit(x.preparedIntent,a=>a[4]=a[3]),edit(x.preparedIntent,a=>a[26]='staged')])await assert.rejects(inspect(c,raw,x.pre));
 for(const rev of [400,401,402,408,409,410,411,412,420,421,422])await assert.rejects(inspect(c,x.preparedIntent,x.pre,rev));
 await assert.rejects(c.inspect(x.preparedIntent,' '+JSON.stringify(x.pre),U(499)));
 await assert.rejects(inspect(c,x.preparedIntent,{...x.pre,extra:true}));
 const v=await inspect(c,x.preparedIntent,x.staged);
 assert.deepEqual(Object.keys(v),['status','expectedIntent','nextIntent']);assert(Object.isFrozen(v));
});
