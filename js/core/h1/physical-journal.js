// Isolated physical readback facade for ordinary local group-write.
// Preprovisioned synthetic DB handles and original baseline remain trusted.
// No DB creation, authentication, dispatch permission, or mutation.
import {requireVerifiedProfile,physicalVaultName} from './profile.js';
import {createJournalAcknowledgement} from './journal-acknowledgement.js';
const stores=['receipt','staged-candidate','vault-record'];
const fail=()=>{throw new Error('H1-fysieke controle geweigerd.');};
const tuple=(tag,...tail)=>JSON.stringify(['pwa-core',tag,1,...tail]);
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
function exact(v,keys){
 if(!v||Object.getPrototypeOf(v)!==Object.prototype||Reflect.ownKeys(v).length!==keys.length)fail();
 for(const k of keys){
  const d=Object.getOwnPropertyDescriptor(v,k);
  if(!d||!d.enumerable||!Object.hasOwn(d,'value'))fail();
 }
}
function snapshot(s){
 exact(s,['envelope','sync','device','deviceId']);
 if(typeof s.envelope!=='string'||['sync','device','deviceId'].some(k=>s[k]!==null&&typeof s[k]!=='string'))fail();
 return s;
}
function request(req){return new Promise((resolve,reject)=>{req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});}
function database(db,domain){
 if(!db||db.name!==physicalVaultName(domain.vaultId)||db.version!==1||!equal(Array.from(db.objectStoreNames),stores))fail();
}
async function physicalTransaction(db,domain,coordinator,handle,epoch,signal,mode,body){
 coordinator.assertCurrent(handle,epoch);database(db,domain);
 const tx=db.transaction(stores,mode,mode==='readwrite'?{durability:'strict'}:undefined);
 const done=new Promise((resolve,reject)=>{
  tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error||new Error('H1-leestransactie afgebroken.'));
 });
 done.catch(()=>{});
 const abort=()=>{try{tx.abort();}catch{}};
 signal.addEventListener('abort',abort,{once:true});
 try{
  coordinator.assertCurrent(handle,epoch);
  const result=await body(tx);
  await done;coordinator.assertCurrent(handle,epoch);database(db,domain);
  return result;
 }catch(e){abort();await done.catch(()=>{});throw e;}
 finally{signal.removeEventListener('abort',abort);}
}
async function scanRows(tx){
 const rows=await Promise.all(stores.map(async name=>{
  const s=tx.objectStore(name);
  if(s.keyPath!==null||s.autoIncrement)fail();
  const [keys,values]=await Promise.all([request(s.getAllKeys()),request(s.getAll())]);
  if(keys.length!==values.length||keys.length>1)fail();
  return [name,keys.map((k,i)=>[k,values[i]])];
 }));
 return Object.fromEntries(rows);
}
async function scan(db,domain,coordinator,handle,epoch,signal){
 return physicalTransaction(db,domain,coordinator,handle,epoch,signal,'readonly',scanRows);
}
function observation(data,domain,intent,d){
 const active=data['vault-record'],stages=data['staged-candidate'],receipts=data.receipt;
 if(active.length!==1||active[0][0]!=='current')fail();
 const a=active[0][1];
 exact(a,['version','revision','state','snapshot','migrationId','sourceKind']);
 if(a.version!==1||a.state!=='active'||!['fresh','legacy'].includes(a.sourceKind)||a.migrationId!==d[5]||![d[4],d[7]].includes(a.revision))fail();
 snapshot(a.snapshot);
 let stage=null,stagedSnapshot=null,receipt=null;
 if(stages.length){
  if(stages[0][0]!==d[1])fail();
  const s=stages[0][1];
  exact(s,['version','intentId','domainRef','operationId','stageRevision','expectedRevision','plannedCommitRevision','migrationId','snapshotDigest','snapshot']);
  if(s.version!==1||s.intentId!==intent||s.domainRef!==d[0]||s.operationId!==d[1]||s.stageRevision!==d[6]||
     s.expectedRevision!==d[4]||s.plannedCommitRevision!==d[7]||s.migrationId!==d[5]||s.snapshotDigest!==d[11])fail();
  stage=tuple('h1-stage',s.intentId,s.domainRef,s.operationId,s.stageRevision,s.expectedRevision,s.plannedCommitRevision,s.migrationId,s.snapshotDigest);
  stagedSnapshot=snapshot(s.snapshot);
 }
 if(receipts.length){
  if(receipts[0][0]!==d[1])fail();
  receipt=receipts[0][1];
  if(receipt!==tuple('h1-receipt',intent,d[0],d[1],'group-write',d[4],d[6],d[5],d[7],null,d[11]))fail();
 }
 // The existing group inspector rehashes the supplied active/staged bytes
 // and checks their physical fact against the original baseline and journal.
 return [d[0],domain.vaultId,a.revision,a.migrationId,a.snapshot,stage,stagedSnapshot,receipt];
}
export function createPhysicalObservationReader({vaultDbs,profile,coordinator,handle,epoch,preparedJournal}){
 const p=requireVerifiedProfile(profile),owner=coordinator.inspect(handle);
 coordinator.assertCurrent(handle,epoch);
 if(owner.profile!==p||!Array.isArray(vaultDbs)||vaultDbs.length!==p.required.length||
    new Set(vaultDbs).size!==vaultDbs.length)fail();
 const domains=p.required.map(ref=>p.domains.find(d=>d.domainRef===ref)),physical=[...vaultDbs];
 domains.forEach((domain,i)=>database(physical[i],domain));
 // The consuming inspector validates the exact original prepared plan.
 const a=JSON.parse(preparedJournal);
 return async function readObservations(){
   const out=[];
   for(let i=0;i<domains.length;i++){
    const data=await scan(physical[i],domains[i],coordinator,handle,epoch,owner.signal);
    out.push(observation(data,domains[i],a[3],a[10][i]));
   }
   coordinator.assertCurrent(handle,epoch);
   return JSON.stringify(out);
 };
}
export function createPhysicalJournal(args){
 // The acknowledgement constructor validates the exact original prepared plan.
 // No caller-supplied observation callback is accepted by this facade.
 const readObservations=createPhysicalObservationReader(args);
 return createJournalAcknowledgement({...args,readObservations});
}

// Trusted isolated retirement coordinator only. No standalone admission,
// durable delete-intent or real authority is established by this primitive.
export function createPhysicalRetirementAccess(args){
 const {profile,coordinator,handle,epoch,preparedJournal}=args;
 const p=requireVerifiedProfile(profile),owner=coordinator.inspect(handle);
 const read=createPhysicalObservationReader(args),physical=[...args.vaultDbs],a=JSON.parse(preparedJournal);
 const domains=p.required.map(ref=>p.domains.find(d=>d.domainRef===ref));
 let used=false;
 return Object.freeze({read,async remove(index,kind,expectedRaw){
  if(used||!Number.isInteger(index)||index<0||index>=domains.length||!['stage','receipt'].includes(kind))fail();
  used=true;
  const expected=JSON.parse(expectedRaw);
  if(!Array.isArray(expected)||expected.length!==domains.length)fail();
  const d=a[10][index],domain=domains[index],store=kind==='stage'?'staged-candidate':'receipt';
  await physicalTransaction(physical[index],domain,coordinator,handle,epoch,owner.signal,'readwrite',async tx=>{
   const data=await scanRows(tx),actual=observation(data,domain,a[3],d);
   if(!equal(actual,expected[index])||data[store].length!==1||data[store][0][0]!==d[1]||actual[2]!==d[7])fail();
   coordinator.assertCurrent(handle,epoch);
   await request(tx.objectStore(store).delete(d[1]));
  });
 }});
}
