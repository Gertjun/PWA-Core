import {createHash} from 'node:crypto';
import {snapshotDigest} from '../../js/core/h1/snapshot-codec.js';
import {U,profile,verifiedProfiles} from './fixtures.js';
const tuple=(tag,...tail)=>JSON.stringify(['pwa-core',tag,1,...tail]);
const hash=raw=>createHash('sha256').update(raw,'utf8').digest('hex');
const edit=(raw,fn)=>{const a=JSON.parse(raw);fn(a);return JSON.stringify(a);};
export async function setup(changed=true,initial=false){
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
