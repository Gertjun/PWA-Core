// Playwright retains the only JSHandle. No global command or page binding.
export async function realm({profiles,index,seed,reader,identity}){
 const {createProfileCatalog,sessionLockNames}=await import('/js/core/h1/profile.js');
 const {createOwnerCoordinator}=await import('/js/core/h1/owner.js');
 const {MIX_PHYSICAL_STORES,MIX_REGISTRY_STORES}=await import('/js/core/h1/mix-evidence-prefix.js');
 const p=createProfileCatalog(profiles).resolve(profiles[index]);
 const manager=createOwnerCoordinator(navigator.locks),owner=await manager.acquire(p);
 const {epoch,signal}=manager.inspect(owner);
 const check=()=>manager.assertCurrent(owner,epoch);
 const names=['registry',...p.required.map(ref=>'pwa-core-h1-v1-vault:'+p.domains.find(d=>d.domainRef===ref).vaultId)];
 const connections=new Map();
 let writeCount=0;
 let gate,release,held=false,generation=0;
 const equal=(x,y)=>{if(JSON.stringify(x)!==JSON.stringify(y))throw Error('MIX CAS');};
 // Reject structured-clone values that could collapse to the same JSON.
 function validate(value){
  if(value===null||typeof value==='string')return;
  if(typeof value==='number'&&Number.isSafeInteger(value)&&!Object.is(value,-0))return;
  if(typeof value!=='object')throw Error('noncanonical value');
  if(Array.isArray(value)){
   if(Object.keys(value).length!==value.length)throw Error('array shape');
   for(const item of value)validate(item);
  }else{
   if(Object.getPrototypeOf(value)!==Object.prototype)throw Error('record shape');
   for(const item of Object.values(value))validate(item);
  }
 }
 async function enter(){
  check();
  if(gate)throw Error('reentrant');
  const ready=Promise.withResolvers(),hold=Promise.withResolvers();
  gate=navigator.locks.request('pwa-core:h1:mix-fixture-step',{ifAvailable:true},lock=>{
   held=!!lock;if(held)generation++;ready.resolve(held);
   if(lock)return hold.promise;
  });
  release=hold.resolve;
  if(!await ready.promise){await gate;gate=null;throw Error('busy');}
  check();
 }
 async function leave(){held=false;release();await gate;gate=null;}
 const stores=name=>name==='registry'?MIX_REGISTRY_STORES:MIX_PHYSICAL_STORES;
 async function open(){
  for(const name of names){
   check();
   const db=await new Promise((resolve,reject)=>{
    const req=indexedDB.open(name==='registry'?'pwa-core-h1-v1-registry':name,1);
    req.onupgradeneeded=()=>{
     if(!seed||!Object.hasOwn(seed,name)){req.transaction.abort();return;}
     for(const store of stores(name)){
      const table=req.result.createObjectStore(store);
      for(const [key,value] of seed[name][store])table.add(value,key);
     }
    };
    req.onerror=()=>reject(req.error);
    req.onsuccess=()=>resolve(req.result);
   });
   check();equal(db.version,1);equal([...db.objectStoreNames],stores(name));
   connections.set(name,db);
  }
 }
 // No promise gap between the last read callback and the first write.
 function transaction(name,command,interrupt){
  const db=connections.get(name),scope=stores(name);
  equal(db.version,1);equal([...db.objectStoreNames],scope);
  check();
  const tx=db.transaction(scope,command?'readwrite':'readonly');
  if(interrupt==='tx-open')manager.revoke(owner);
  const image=Object.fromEntries(scope.map(k=>[k,[]]));
  let left=scope.length,error,requests=0,channel,reply;
  // Keep the same native transaction live with bounded IDB requests until
  // the other owner's nonblocking Web Lock request has actually returned.
  function contend(){
   channel=new BroadcastChannel(command.channel);
   channel.onmessage=e=>{reply=e.data;};
   channel.postMessage('try');
   const deadline=performance.now()+5000;
   function poll(){
    if(reply==='busy')return;
    if(reply||performance.now()>deadline){error=Error('contention failed');tx.abort();return;}
    tx.objectStore(scope[0]).count().onsuccess=poll;
   }
   poll();
  }
  return new Promise((resolve,reject)=>{
   const abort=()=>{try{tx.abort();}catch{/* terminal event pending */}};
   if(command)signal.addEventListener('abort',abort,{once:true});
   tx.oncomplete=tx.onabort=event=>{
    if(interrupt==='tx-terminal')manager.revoke(owner);
    channel?.close();
    signal.removeEventListener('abort',abort);
    if(error)reject(error);
    else resolve({image,outcome:event.type,requests,reply,revoked:signal.aborted});
   };
   for(const k of scope){
    const req=tx.objectStore(k).openCursor();
    req.onsuccess=()=>{
     try{
      if(interrupt==='tx-cursor'&&!signal.aborted)manager.revoke(owner);
      const cursor=req.result;
      if(cursor){
       const value=cursor.value;
       if(typeof value!=='string'&&!['vault-record','staged-candidate'].includes(k))throw Error('record type');
       validate(cursor.key);validate(value);
       image[k].push([cursor.key,value]);cursor.continue();return;
      }
      if(--left||!command)return;
      equal(image,command.before);check();
      for(const [store,key,old,value] of command.delta){
       check();
       const table=tx.objectStore(store);
       const request=value===null?table.delete(key):old===null?table.add(value,key):table.put(value,key);
       writeCount++;
       request.onsuccess=()=>{
        if(++requests===command.delta.length){
         if(command.channel)contend();
         if(command.fault==='abort')abort();
         if(command.fault==='revoke')manager.revoke(owner);
        }
       };
      }
     }catch(e){error=e;abort();}
    };
   }
  });
 }
 async function scan(){
  const result={};
  for(const name of [...names].reverse()){
   check();
   const {image,outcome}=await transaction(name);
   check();equal(outcome,'complete');result[name]=image;
  }
  return result;
 }
 const api={gateId:()=>{check();return held?generation:null;},writeCount:()=>writeCount,enter,leave,open,scan,check,close:async()=>{
  for(const db of connections.values())db.close();
  await manager.close(owner);
 }};
 // A private JSHandle pins this realm's exact owner and epoch by closure.
 // Neither the owner nor the epoch is serialized across Playwright.
 if(reader||identity){
  const witness=Object.freeze({});
  api.witness=()=>witness;
  api.generation=()=>{check();return held?generation:null;};
  api.attest=credential=>{
   check();
   if(credential!==witness)throw Error('foreign witness');
   return [p,sessionLockNames(p),held,...(identity?[identity]:[])];
  };
  api.revoke=()=>manager.revoke(owner);
 }
 // This handle has no write method. Schedule the complete original store
 // set on the same origin after the writer is gone, never on a replica.
 let observed=null;
 if(reader)api.takeBarrier=()=>{
  check();
  if(!held||!observed)throw Error('missing barrier observation');
  const bytes=observed;
  observed=null;
  return bytes;
 };
 // Fault source only. Deliberately misattribute a distinct real readonly
 // transaction's terminal to D. Never use it to authorize settlement.
 if(reader)api.conflictingFact=async ({name,abort})=>{
  check();
  if(!held)throw Error('missing gate');
  const db=connections.get(name),scope=[...db.objectStoreNames];
  const tx=db.transaction(scope,'readonly');
  const terminal=await new Promise(resolve=>{
   tx.onabort=tx.oncomplete=e=>resolve(e.type);
   if(abort)tx.abort();
  });
  check();
  return [identity[2],db.name,db.version,scope,generation,terminal];
 };
 if(reader)api.barrier=async input=>{
  const {name,interrupt}=typeof input==='string'?{name:input}:input;
  if(observed)throw Error('unconsumed observation');
  check();
  if(!held||!connections.has(name))throw Error('missing barrier scope');
  const db=connections.get(name),lease=generation,id=crypto.randomUUID();
  const result=await transaction(name,null,interrupt);
  check();
  if(!held||lease!==generation||db!==connections.get(name)||result.outcome!=='complete'||
     result.revoked||result.requests!==0)throw Error('unproved settlement');
  const fact=[id,db.name,db.version,[...db.objectStoreNames],lease,result.outcome,result.image];
  observed=JSON.stringify(fact);
  return fact;
 };
 if(!reader)api.listen=name=>{
  check();
  const channel=new BroadcastChannel(name);
  channel.onmessage=async()=>{
   try{await enter();await leave();channel.postMessage('unexpected grant');}
   catch(error){check();channel.postMessage(error.message);}
   finally{channel.close();}
  };
 };
 if(!reader)api.write=cmd=>{
  if(!held||!connections.has(cmd.name))throw Error('outside gate');
  return transaction(cmd.name,cmd);
 };
 return Object.freeze(api);
}
