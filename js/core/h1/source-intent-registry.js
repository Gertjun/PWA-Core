// Isolated source-intent registry for one unresolved source operation.
// Exact four-store or explicitly selected empty eight-store fixture inventory;
// no history, finalization, dispatch
// recovery or independent authentication/provenance.
import {requireVerifiedProfile,registryName} from './profile.js';
import {createAdmissionValidator} from './admission-index.js';
import {createSourceIntentInspector} from './source-intent-inspector.js';
import {createSubsequentSourceAdmission} from './subsequent-source-admission.js';
import {createSourceObservationReader,createSubsequentSourceObservationReader} from './source-vault-transaction.js';
const baseStores=['abandon-progress','journal','source-intent','unresolved-index'];
const completionStores=['abandon-progress','completion-progress','completion-witness','journal','scope-anchor','source-intent','unresolved-index','vault-anchor'];
const fail=()=>{throw new Error('H1-bronregistratie geblokkeerd; expliciete controle vereist.');};
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const req=q=>new Promise((resolve,reject)=>{q.onsuccess=()=>resolve(q.result);q.onerror=()=>reject(q.error);});
const claims=new Set(),attempts=new WeakMap();
export async function createSourceIntentRegistry(args){return createRegistry(args,false);}
export async function createSubsequentSourceIntentRegistry(args){return createRegistry(args,true);}
async function createRegistry(args,subsequent){
 const {db,vaultDb,profiles,profile,coordinator,handle,epoch,preparedIntent,priorCursorRaw,authorizeFixture}=args;
 const extended=subsequent||args.completionRegistry===true;
 if(args.completionRegistry!==undefined&&typeof args.completionRegistry!=='boolean')fail();
 if(extended&&!subsequent&&(args.firstScope!==true||args.firstVault!==true||priorCursorRaw!==null||args.positiveInitialCursorAbsence!==true))fail();
 // The already-designed abandon store is supported only in the explicit
 // initial-source inspection fixture. No admission or acknowledgment there.
 const abandonInspection=args.abandonInspection===true;
 if(args.abandonInspection!==undefined&&typeof args.abandonInspection!=='boolean')fail();
 if(abandonInspection&&(!extended||subsequent))fail();
 const subsequentAbandonInspection=args.subsequentAbandonInspection===true;
 if(args.subsequentAbandonInspection!==undefined&&typeof args.subsequentAbandonInspection!=='boolean')fail();
 if(subsequentAbandonInspection&&(!subsequent||abandonInspection))fail();
 const stores=abandonInspection||subsequentAbandonInspection?['abandon-progress','abandon-witness',...completionStores.slice(1)]:extended?completionStores:baseStores,empty=()=>Object.fromEntries(stores.map(n=>[n,[]]));
 const p=requireVerifiedProfile(profile),owner=coordinator.inspect(handle);
 coordinator.assertCurrent(handle,epoch);
 if(owner.profile!==p||p.required.length!==1||typeof authorizeFixture!=='function')fail();
 const catalog=Object.freeze([...profiles]),inspector=createSourceIntentInspector({...args,profiles:catalog});
 const plan=createAdmissionValidator(catalog).check(empty(),'source-intent',preparedIntent,p),intentId=plan.intentId;
 const binding=Object.freeze([...args.expectedBinding]);
 const {priorRegistryRaw,priorPhysicalRaw}=args;
 let prior=empty(),retainedSourceReceiptsRaw;
 const historicalIds=new Set();
 if(subsequent){
  const validator=await createSubsequentSourceAdmission({...args,profiles:catalog,expectedBinding:binding});
  await validator.verifyPrior(priorRegistryRaw,priorPhysicalRaw);
  prior=JSON.parse(priorRegistryRaw);
  if(subsequentAbandonInspection)prior=Object.fromEntries(stores.map(n=>[n,n==='abandon-witness'?[]:prior[n]]));
  retainedSourceReceiptsRaw=JSON.stringify(JSON.parse(priorPhysicalRaw).retainedSourceReceipts);
  for(const [,raw] of prior['completion-witness']){
   const w=JSON.parse(raw);
   for(const k of [w[6],w[8],w[11],...w[12].flatMap(d=>[d[2],d[3],d[4],d[12]])])historicalIds.add(k);
  }
  for(const [,raw] of prior['completion-progress'])historicalIds.add(JSON.parse(raw)[4]);
 }
 const readPhysical=await (subsequent?createSubsequentSourceObservationReader:createSourceObservationReader)({...args,profiles:catalog,db:vaultDb,retainedSourceReceiptsRaw});
 function checkDb(){if(!db||db.name!==registryName||db.version!==1||!eq(Array.from(db.objectStoreNames),stores))fail();}
 checkDb();
 const expected=raw=>({...prior,'source-intent':[[intentId,raw]],'unresolved-index':plan.rows});
 async function transaction(mode,body){
  coordinator.assertCurrent(handle,epoch);checkDb();
  const tx=db.transaction(stores,mode,mode==='readwrite'?{durability:'strict'}:undefined);
  const done=new Promise((resolve,reject)=>{tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error||new Error('H1-bronregistratie afgebroken.'));});
  done.catch(()=>{});
  const abort=()=>{try{tx.abort();}catch{}};
  owner.signal.addEventListener('abort',abort,{once:true});
  try{
   coordinator.assertCurrent(handle,epoch);
   const handles=Object.fromEntries(stores.map(n=>[n,tx.objectStore(n)]));
   if(Object.values(handles).some(s=>s.keyPath!==null||s.autoIncrement))fail();
   const result=await body(handles);await done;coordinator.assertCurrent(handle,epoch);checkDb();return result;
  }catch(e){abort();await done.catch(()=>{});throw e;}
  finally{owner.signal.removeEventListener('abort',abort);}
 }
 async function scan(s){
  return Object.fromEntries(await Promise.all(stores.map(async n=>{
   const [keys,values]=await Promise.all([req(s[n].getAllKeys()),req(s[n].getAll())]);
   if(keys.length!==values.length||keys.some(k=>n==='scope-anchor'&&subsequent?
    (!Array.isArray(k)||k.length!==3||k.some(v=>typeof v!=='string')):typeof k!=='string')||
    values.some(v=>typeof v!=='string')||new Set(keys.map(k=>JSON.stringify(k))).size!==keys.length)fail();
   const rows=keys.map((k,i)=>[k,values[i]]);
   if(subsequent)rows.sort(([a],[b])=>JSON.stringify(a)<JSON.stringify(b)?-1:JSON.stringify(a)>JSON.stringify(b)?1:0);
   return [n,rows];
  })));
 }
 const read=()=>transaction('readonly',scan);
 async function serial(body){
  coordinator.assertCurrent(handle,epoch);
  if(claims.has(intentId))fail();claims.add(intentId);
  try{return await body();}finally{claims.delete(intentId);}
 }
 function consume(key){
  let used=attempts.get(db);if(!used){used=new Set();attempts.set(db,used);}
  const full=JSON.stringify([intentId,key]);if(used.has(full))fail();used.add(full);
 }
 async function proposal(raw){
  const before=await read();if(!eq(before,expected(raw)))fail();
  const next=globalThis.crypto.randomUUID(),current=JSON.parse(raw),prepared=JSON.parse(preparedIntent);
  if(subsequent&&(historicalIds.has(next)||(current[4]!==prepared[4]&&historicalIds.has(current[4]))))fail();
  const physical=await readPhysical(),result=await inspector.inspect(raw,physical.observedRaw,next);
  if(!eq(await read(),before))fail();
  coordinator.assertCurrent(handle,epoch);return {before,physical,result};
 }
 async function permit(action,raw,before,physical,next=null){
  const q=Object.freeze({action,intentId,epoch,preparedIntent,currentIntent:raw,
   binding,priorCursorRaw,...(subsequent?{priorRegistryRaw,priorPhysicalRaw}:extended?{firstScope:true,firstVault:true}:{}),registry:JSON.stringify(before),observations:physical.observedRaw,nextIntent:next});
  if(await authorizeFixture(q)!==q)fail();
  coordinator.assertCurrent(handle,epoch);
 }
 return Object.freeze({
  async admit(){return serial(async()=>{
   if(subsequent||abandonInspection)fail();
   consume('admit');
   const before=await read();if(!eq(before,empty()))fail();
   const physical=await readPhysical(),result=await inspector.inspect(preparedIntent,physical.observedRaw,globalThis.crypto.randomUUID());
   if(physical.fact!==0||!['blocked-storage-step','source-intent-only-proposal'].includes(result.status))fail();
   await permit('source-admission',preparedIntent,before,physical);
   if(!eq(await readPhysical(),physical))fail();
   await transaction('readwrite',async s=>{
    if(!eq(await scan(s),before))fail();coordinator.assertCurrent(handle,epoch);
    await Promise.all([req(s['source-intent'].add(preparedIntent,intentId)),
     ...plan.rows.map(([k,v])=>req(s['unresolved-index'].add(v,k)))]);
   });
   if(!eq(await read(),expected(preparedIntent))||!eq(await readPhysical(),physical))fail();
   coordinator.assertCurrent(handle,epoch);
   return Object.freeze({status:'source-prepared',intent:preparedIntent});
  });},
  async inspect(raw){return serial(async()=>{
   const {physical,result}=await proposal(raw);
   return Object.freeze({...result,observedRaw:physical.observedRaw,fact:physical.fact});
  });},
  async acknowledge(raw){return serial(async()=>{
   if(abandonInspection||subsequentAbandonInspection||typeof raw!=='string')fail();consume(['ack',raw]);
   const {before,physical,result}=await proposal(raw);
   if(result.status!=='source-intent-only-proposal')return Object.freeze({status:result.status});
   await permit('source-intent-ack',raw,before,physical,result.nextIntent);
   if(!eq(await readPhysical(),physical))fail();
   await transaction('readwrite',async s=>{
    if(!eq(await scan(s),before))fail();coordinator.assertCurrent(handle,epoch);
    await req(s['source-intent'].put(result.nextIntent,intentId));
   });
   if(!eq(await read(),expected(result.nextIntent))||!eq(await readPhysical(),physical))fail();
   coordinator.assertCurrent(handle,epoch);
   return Object.freeze({status:'source-intent-acknowledged',intent:result.nextIntent});
  });}
 });
}
