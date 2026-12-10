// Isolated single-domain synthetic transaction primitive. No production entry,
// authentication, durable registry authorization, or automatic database setup.
import {requireVerifiedProfile,physicalVaultName} from './profile.js';
import {snapshotDigest} from './snapshot-codec.js';
import {createGroupWriteInspector} from './journal-recovery.js';
const stores=['receipt','staged-candidate','vault-record'];
const fail=()=>{throw new Error('H1-opslag geweigerd: bewijs of revisie komt niet overeen.');};
const tuple=(tag,...tail)=>JSON.stringify(['pwa-core',tag,1,...tail]);
// Exact recursive comparison, including undefined versus null and extra keys.
function equal(a,b){
 if(Object.is(a,b))return true;
 if(!a||!b||typeof a!=='object'||typeof b!=='object'||Object.getPrototypeOf(a)!==Object.getPrototypeOf(b))return false;
 if(![Object.prototype,Array.prototype].includes(Object.getPrototypeOf(a)))return false;
 const ak=Reflect.ownKeys(a),bk=Reflect.ownKeys(b);
 if(ak.length!==bk.length)return false;
 return ak.every(k=>{
  const x=Object.getOwnPropertyDescriptor(a,k),y=Object.getOwnPropertyDescriptor(b,k);
  return !!y&&Object.hasOwn(x,'value')&&Object.hasOwn(y,'value')&&x.enumerable===y.enumerable&&equal(x.value,y.value);
 });
}
function exact(v,keys){
 if(!v||Object.getPrototypeOf(v)!==Object.prototype||Reflect.ownKeys(v).length!==keys.length)fail();
 for(const k of keys){const d=Object.getOwnPropertyDescriptor(v,k);if(!d||!d.enumerable||!Object.hasOwn(d,'value'))fail();}
}
function request(req){return new Promise((resolve,reject)=>{req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});}
function read(handles,op){
 return Promise.all([request(handles['vault-record'].get('current')),
 request(handles['staged-candidate'].get(op)),request(handles.receipt.get(op)),
 ...stores.map(name=>request(handles[name].getAllKeys()))]);
}
async function transaction(db,coordinator,handle,epoch,mode,body){
 const owner=coordinator.inspect(handle);coordinator.assertCurrent(handle,epoch);
 const tx=db.transaction(stores,mode,mode==='readwrite'?{durability:'strict'}:undefined);
 const done=new Promise((resolve,reject)=>{tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error||new Error('H1-transactie afgebroken.'));});
 done.catch(()=>{});
 const abort=()=>{try{tx.abort();}catch{}};
 owner.signal.addEventListener('abort',abort,{once:true});
 try{
  coordinator.assertCurrent(handle,epoch);
  const handles=Object.fromEntries(stores.map(name=>[name,tx.objectStore(name)]));
  if(Object.values(handles).some(s=>s.keyPath!==null||s.autoIncrement))fail();
  const result=await body(handles);
  await done;coordinator.assertCurrent(handle,epoch);
  return result;
 }catch(error){abort();await done.catch(()=>{});throw error;}
 finally{owner.signal.removeEventListener('abort',abort);}
}
// All inputs are supplied by an explicitly trusted synthetic fixture coordinator.
// No live APP may construct this capability. Journal evidence is not yet read
// from the durable registry; this is a component proof, not integrated admission.
export async function createVaultTransaction({db,profile,coordinator,handle,epoch,preparedJournal,baseline,candidate}){
 const p=requireVerifiedProfile(profile);
 const owner=coordinator.inspect(handle);
 coordinator.assertCurrent(handle,epoch);
 if(owner.profile!==p||p.required.length!==1)fail();
 const domain=p.domains.find(d=>d.domainRef===p.required[0]);
 if(!db||db.name!==physicalVaultName(domain.vaultId)||db.version!==1||!equal(Array.from(db.objectStoreNames),stores))fail();
 // Capture caller data before any asynchronous digest. The codec rejects
 // unexpected fields and surrogates, but envelope/decryption proof is external.
 exact(baseline,['version','revision','state','snapshot','migrationId','sourceKind']);
 for(const s of [baseline.snapshot,candidate]){
  exact(s,['envelope','sync','device','deviceId']);
  if(typeof s.envelope!=='string'||['sync','device','deviceId'].some(k=>s[k]!==null&&typeof s[k]!=='string'))fail();
 }
 const old=structuredClone(baseline),next=structuredClone(candidate);
 const oldDigest=await snapshotDigest(old.snapshot),nextDigest=await snapshotDigest(next);
 coordinator.assertCurrent(handle,epoch);
 let a;try{a=JSON.parse(preparedJournal);}catch{fail();}
 if(!Array.isArray(a)||!Array.isArray(a[10])||a[10].length!==1||!Array.isArray(a[10][0]))fail();
 const d=a[10][0],op=d[1],intent=a[3];
 if(old.version!==1||old.state!=='active'||!['legacy','fresh'].includes(old.sourceKind)||
 old.revision!==d[4]||old.migrationId!==d[5]||nextDigest!==d[11])fail();
 const inspector=createGroupWriteInspector(p,preparedJournal,JSON.stringify([[d[0],domain.vaultId,d[4],d[5],oldDigest]]));
 const stage={version:1,intentId:intent,domainRef:d[0],operationId:op,stageRevision:d[6],expectedRevision:d[4],
 plannedCommitRevision:d[7],migrationId:d[5],snapshotDigest:d[11],snapshot:next};
 const stageTuple=tuple('h1-stage',intent,d[0],op,d[6],d[4],d[7],d[5],d[11]);
 const receipt=tuple('h1-receipt',intent,d[0],op,'group-write',d[4],d[6],d[5],d[7],null,d[11]);
 const promoted={...old,revision:d[7],snapshot:next};
 // Exact store inventory for this narrow fixture; do not silently ignore
 // foreign artifacts. Current record and stage are exact structured records.
 function expected(fact){
  return [fact===2?promoted:old,fact===0?undefined:stage,fact===2?receipt:undefined,
   fact===2?[op]:[],fact===0?[]:[op],['current']];
 }
 const assertFact=(rows,fact)=>{if(!equal(rows,expected(fact)))fail();};
 const observe=async fact=>{
  const rows=await transaction(db,coordinator,handle,epoch,'readonly',s=>read(s,op));
  assertFact(rows,fact);
  return JSON.stringify([[d[0],domain.vaultId,rows[0].revision,rows[0].migrationId,rows[0].snapshot,
   fact===0?null:stageTuple,fact===0?null:rows[1].snapshot,fact===2?rows[2]:null]]);
 };
 let attemptedStage=false,attemptedCommit=false;
 return Object.freeze({
  async stage(currentJournal){
   if(attemptedStage||currentJournal!==preparedJournal)fail();
   attemptedStage=true;
   // No hash/network awaits inside the write transaction.
   await transaction(db,coordinator,handle,epoch,'readwrite',async s=>{
    assertFact(await read(s,op),0);coordinator.assertCurrent(handle,epoch);
    await request(s['staged-candidate'].add(stage,op));
   });
   await observe(1);
   return Object.freeze({status:'stage-observed'});
  },
  async commit(currentJournal,nextJournalRevision){
   if(attemptedCommit)fail();
   attemptedCommit=true;
   // Requires exact committing state, staged fact, and unchanged original plan.
   const observed=await observe(1);
   const result=await inspector.inspect(currentJournal,observed,nextJournalRevision);
   if(JSON.parse(currentJournal)[9]!=='committing'||result.status!=='requires-verified-storage-step')fail();
   coordinator.assertCurrent(handle,epoch);
   await transaction(db,coordinator,handle,epoch,'readwrite',async s=>{
    assertFact(await read(s,op),1);coordinator.assertCurrent(handle,epoch);
    // Both requests share one transaction. Failure of either must abort all.
    await Promise.all([request(s['vault-record'].put(promoted,'current')),request(s.receipt.add(receipt,op))]);
   });
   await observe(2);
   return Object.freeze({status:'commit-observed',revision:d[7]});
  },
  // Read only; caller specifies which exact physical fact to confirm.
  // Never infer success from absence, nor retry a dispatched write.
  async observe(fact){if(![0,1,2].includes(fact))fail();return observe(fact);}
 });
}
