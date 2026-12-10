// Isolated per-vault synthetic transaction primitive. No production entry,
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
async function prepareVaultStep({db,profile,coordinator,handle,epoch,preparedJournal,baseline,candidate,index}){
 const p=requireVerifiedProfile(profile);
 const owner=coordinator.inspect(handle);
 coordinator.assertCurrent(handle,epoch);
 if(owner.profile!==p||![1,2].includes(p.required.length)||!Number.isInteger(index)||index<0||index>=p.required.length)fail();
 const domain=p.domains.find(d=>d.domainRef===p.required[index]);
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
 if(!Array.isArray(a)||!Array.isArray(a[10])||a[10].length!==p.required.length||!Array.isArray(a[10][index]))fail();
 const d=a[10][index],op=d[1],intent=a[3];
 if(old.version!==1||old.state!=='active'||!['legacy','fresh'].includes(old.sourceKind)||
 old.revision!==d[4]||old.migrationId!==d[5]||nextDigest!==d[11])fail();
 const baselineRow=Object.freeze([d[0],domain.vaultId,d[4],d[5],oldDigest]);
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
  baselineRow,
  async stage(){
   if(attemptedStage)fail();
   attemptedStage=true;
   // No hash/network awaits inside the write transaction.
   await transaction(db,coordinator,handle,epoch,'readwrite',async s=>{
    assertFact(await read(s,op),0);coordinator.assertCurrent(handle,epoch);
    await request(s['staged-candidate'].add(stage,op));
   });
   await observe(1);
   return Object.freeze({status:'stage-observed'});
  },
  async commit(){
   if(attemptedCommit)fail();
   attemptedCommit=true;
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

// Preserve the original single-vault API and its exact group-inspector guard.
export async function createVaultTransaction(args){
 const p=requireVerifiedProfile(args.profile),preparedJournal=args.preparedJournal;
 if(p.required.length!==1)fail();
 const step=await prepareVaultStep({...args,preparedJournal,index:0});
 const inspector=createGroupWriteInspector(p,preparedJournal,JSON.stringify([step.baselineRow]));
 let attemptedCommit=false;
 return Object.freeze({
  async stage(currentJournal){
   if(currentJournal!==preparedJournal)fail();
   return step.stage();
  },
  async commit(currentJournal,nextJournalRevision){
   if(attemptedCommit)fail();
   attemptedCommit=true;
   const observed=await step.observe(1);
   const result=await inspector.inspect(currentJournal,observed,nextJournalRevision);
   if(JSON.parse(currentJournal)[9]!=='committing'||result.status!=='requires-verified-storage-step')fail();
   return step.commit();
  },
  observe:fact=>step.observe(fact)
 });
}

// Two-domain component for the trusted fresh-only synthetic coordinator.
// No caller observation callback; both exact physical facts are read here.
// The outer coordinator additionally verifies the durable registry and owner
// index; this component alone is NOT durable admission or authentication.
export async function createTwoVaultTransactionSet({vaultDbs,profile,coordinator,handle,epoch,preparedJournal,baselines,candidates}){
 const p=requireVerifiedProfile(profile);
 const owner=coordinator.inspect(handle);
 coordinator.assertCurrent(handle,epoch);
 if(owner.profile!==p||p.required.length!==2||
    ![vaultDbs,baselines,candidates].every(a=>Array.isArray(a)&&a.length===2)||
    new Set(vaultDbs).size!==2)fail();
 const steps=await Promise.all([0,1].map(index=>prepareVaultStep({
  db:vaultDbs[index],profile:p,coordinator,handle,epoch,preparedJournal,
  baseline:baselines[index],candidate:candidates[index],index
 })));
 const baselineRaw=JSON.stringify(steps.map(s=>s.baselineRow));
 const inspector=createGroupWriteInspector(p,preparedJournal,baselineRaw);
 let busy=false;
 const attempted=new Set();
 async function run(kind,index,raw){
  coordinator.assertCurrent(handle,epoch);
  if(busy||![0,1].includes(index))fail();
  const key=kind+':'+index;
  if(attempted.has(key))fail();
  busy=true;attempted.add(key);
  try{
   const expectedK=[0,1].map(i=>kind==='stage'?(i<index?1:0):(i<index?3:1));
   const facts=[0,1].map(i=>kind==='stage'?(i<index?1:0):(i<index?2:1));
   const a=JSON.parse(raw);
   if(a[9] !== (kind==='stage'?'prepared':'committing')||
      !equal(a[10].map(d=>d[13]),expectedK))fail();
   const observed=[];
   for(let i=0;i<2;i++)observed.push(JSON.parse(await steps[i].observe(facts[i]))[0]);
   const result=await inspector.inspect(raw,JSON.stringify(observed),globalThis.crypto.randomUUID());
   coordinator.assertCurrent(handle,epoch);
   if(result.status!=='requires-verified-storage-step'||result.expectedJournal!==raw)fail();
   return await steps[index][kind]();
  }finally{busy=false;}
 }
 return Object.freeze({baselineRaw,
  async observeInitial(){for(const step of steps)await step.observe(0);},
  stage:(index,raw)=>run('stage',index,raw),
  commit:(index,raw)=>run('commit',index,raw)
 });
}
