import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createSourceCancelRecoveryEvidence as create} from '../js/core/h1/source-cancel-recovery-evidence.js';
import {createOwnerCoordinator} from '../js/core/h1/owner.js';
import {setup} from './h1/source-intent-fixture.js';
import {Locks} from './h1/vault-transaction-fixture.js';
import {U} from './h1/fixtures.js';
const enc=new TextEncoder();
const hash=s=>createHash('sha256').update(s,'utf8').digest('hex');
const edit=(s,f)=>{const a=JSON.parse(s);f(a);return JSON.stringify(a);};
async function fixture({marker='synthetic-marker',changed=true,initial=true,staged=false}={}){
 const x=await setup(changed,initial),j=JSON.parse(x.preparedIntent);
 const current=staged?x.state('staged'):x.preparedIntent,terminal=JSON.parse(current);
 const binding=x.args.expectedBinding,copyId=U(850);
 const markerRaw=JSON.stringify([...j.slice(6,11),marker===null?'verified-absent':'present',marker]);
 const dispatchRaw=JSON.stringify([binding,j[3],terminal[4],j[5],'positively-not-dispatched','positively-none']);
 // Independent in-process fixture signer/verifier, generated test-only
 // nonextractable key; no persisted credential or production scheme.
 const key=await crypto.subtle.generateKey({name:'HMAC',hash:'SHA-256'},false,['sign','verify']);
 const sign=async raw=>({raw,proof:Buffer.from(await crypto.subtle.sign('HMAC',key,enc.encode(raw))).toString('hex')});
 const recoveryRaw=JSON.stringify([binding,j[3],j[5],j[19],j[20],copyId,'preserved-independent-copy',structuredClone(x.pre.activeSnapshot)]);
 const recovery=await sign(recoveryRaw);
 const verify=async q=>/^[0-9a-f]{64}$/.test(q.proof)&&await crypto.subtle.verify('HMAC',key,Buffer.from(q.proof,'hex'),enc.encode(q.raw))?q:null;
 const coordinator=createOwnerCoordinator(new Locks()),handle=await coordinator.acquire(x.args.profile),epoch=coordinator.inspect(handle).epoch;
 const args={...x.args,coordinator,handle,epoch,baselineMarkerObservation:markerRaw,recoveryCopyId:copyId,
  readMarkerFixture:async()=>markerRaw,readDispatchFixture:async()=>dispatchRaw,readRecoveryFixture:async()=>({...recovery}),
  verifyRecoveryFixture:verify,authorizeFixture:async q=>q};
 return {args,current,j,markerRaw,dispatchRaw,recovery,sign,close:()=>coordinator.close(handle)};
}
async function deny(x,patch={},raw=x.current){await assert.rejects(async()=>create({...x.args,...patch}).inspect(raw));}
test('source cancel recovery evidence exact independently signed copy, marker and initial/subsequent paths',async()=>{
 for(const initial of [true,false])for(const changed of [true,false]){
  const x=await fixture({initial,changed});try{
   const r=create(x.args),q=await r.inspect(x.current),j=x.j;
   assert.deepEqual(q,{status:'source-cancel-recovery-evidence-only',intentId:j[3],terminalRevision:j[4],
    terminalDigest:hash(x.current),baselineMarkerDigest:hash('synthetic-marker'),
    baselineRecordDigest:hash(JSON.stringify(['pwa-core','h1-prestate',1,j[10],'active',j[19],j[20],null,j[21],hash('synthetic-marker')])),
    recoverySourceDigest:j[21]});
   assert.deepEqual(Object.keys(r),['inspect']);await assert.rejects(r.inspect(x.current));
  }finally{await x.close();}
 }
});
test('source cancel recovery evidence positive marker absence and exact staged intent',async()=>{
 const x=await fixture({marker:null,staged:true});try{
  const q=await create(x.args).inspect(x.current);assert.equal(q.baselineMarkerDigest,null);
  assert.equal(q.terminalRevision,JSON.parse(x.current)[4]);assert.equal(q.recoverySourceDigest,x.j[21]);
  for(const v of [null,edit(x.markerRaw,a=>a[5]='unknown'),edit(x.markerRaw,a=>a[5]='present')]){
   await deny(x,{readMarkerFixture:async()=>v});
  }
 }finally{await x.close();}
});
test('source cancel recovery evidence rejects missing, changed or foreign marker including invalid UTF8',async()=>{
 const x=await fixture();try{
  for(const v of [null,edit(x.markerRaw,a=>a[6]='altered'),edit(x.markerRaw,a=>a[4]=U(999)),edit(x.markerRaw,a=>a[2]='other')]){
   await deny(x,{readMarkerFixture:async()=>v});
  }
  const bad=edit(x.markerRaw,a=>a[6]=String.fromCharCode(0xd800));
  await deny(x,{baselineMarkerObservation:bad,readMarkerFixture:async()=>bad});
 }finally{await x.close();}
});
test('source cancel recovery evidence positively requires no dispatch and no publication',async()=>{
 const x=await fixture();try{
  for(const v of [null,edit(x.dispatchRaw,a=>a[4]='unknown'),edit(x.dispatchRaw,a=>a[5]='published'),edit(x.dispatchRaw,a=>a[2]=U(999))]){
   await deny(x,{readDispatchFixture:async()=>v});
  }
 }finally{await x.close();}
});
test('source cancel recovery evidence rejects tampered authentication and altered snapshot even when signed',async()=>{
 const x=await fixture();try{
  await deny(x,{readRecoveryFixture:async()=>({...x.recovery,proof:'0'.repeat(64)})});
  const altered=edit(x.recovery.raw,a=>a[7].envelope='altered');
  await deny(x,{readRecoveryFixture:async()=>({...x.recovery,raw:altered})});
  const signed=await x.sign(altered);
  await deny(x,{readRecoveryFixture:async()=>signed});
  await deny(x,{verifyRecoveryFixture:async q=>({...q})});
 }finally{await x.close();}
});
test('source cancel recovery evidence rejects signed wrong lineage, foreign domain and sole or unknown copy',async()=>{
 const x=await fixture();try{
  for(const raw of [edit(x.recovery.raw,a=>a[0][7]=U(999)),edit(x.recovery.raw,a=>a[0][3]=U(999)),
   edit(x.recovery.raw,a=>a[5]=U(999)),edit(x.recovery.raw,a=>a[6]='sole-stage-copy'),
   edit(x.recovery.raw,a=>a[6]='unknown'),edit(x.recovery.raw,a=>a[3]=U(999))]){
   const signed=await x.sign(raw);await deny(x,{readRecoveryFixture:async()=>signed});
  }
  await deny(x,{recoveryCopyId:x.j[22]});
  await deny(x,{readRecoveryFixture:async()=>null});
 }finally{await x.close();}
});
test('source cancel recovery evidence denies committing or changed intent, no-change staged',async()=>{
 const x=await fixture({changed:false});try{
  for(const raw of [edit(x.current,a=>a[26]='committing'),edit(x.current,a=>a[26]='acknowledged'),
   edit(x.current,a=>a[4]=U(999)),edit(x.current,a=>a[16]=U(999)),
   edit(x.current,a=>{a[4]=U(999);a[26]='staged';})])await deny(x,{},raw);
 }finally{await x.close();}
});
test('source cancel recovery evidence detects races and consumes one-use inspection',async()=>{
 for(const fault of ['marker','dispatch','recovery','permission','owner']){
  const x=await fixture();try{
   let changed=false,verified=0;
   const r=create({...x.args,readMarkerFixture:async()=>changed&&fault==='marker'?null:x.markerRaw,
    readDispatchFixture:async()=>changed&&fault==='dispatch'?null:x.dispatchRaw,
    readRecoveryFixture:async()=>changed&&fault==='recovery'?null:x.recovery,
    verifyRecoveryFixture:async q=>{verified++;return x.args.verifyRecoveryFixture(q);},
    authorizeFixture:async q=>{changed=true;if(fault==='owner')x.args.coordinator.revoke(x.args.handle);return fault==='permission'?null:q;}});
   await assert.rejects(r.inspect(x.current));await assert.rejects(r.inspect(x.current));assert.equal(verified,1);
  }finally{await x.close();}
 }
});
test('source cancel recovery evidence verifies copy again after explicit permission, no capability or raw data exposed',async()=>{
 const x=await fixture();try{
  let verified=0,markers=0,dispatch=0,copies=0;
  const r=create({...x.args,readMarkerFixture:async()=>{markers++;return x.markerRaw;},
   readDispatchFixture:async()=>{dispatch++;return x.dispatchRaw;},
   readRecoveryFixture:async()=>{copies++;return x.recovery;},
   verifyRecoveryFixture:async q=>{verified++;return x.args.verifyRecoveryFixture(q);}});
  const q=await r.inspect(x.current);assert.deepEqual([verified,markers,dispatch,copies],[2,2,2,2]);
  assert(Object.isFrozen(q));assert.equal(q.raw,undefined);assert.equal(q.proof,undefined);assert.equal(q.marker,undefined);assert.equal(r.cancel,undefined);
 }finally{await x.close();}
});
