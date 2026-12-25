// D33 M3f: trusted shell-owned, session-bound subset of the application ctx.
// Never hand the owner controls or authenticated vault session to app code.
import {assertJsonValue} from './vault-factory.js';
import {IndexedVaultStorageError} from './indexeddb-vault-storage.js';

const APP_SETTINGS_KEY='__pwaAppSettingsV1';
const isRecord=value=>value!==null&&typeof value==='object'&&!Array.isArray(value);
const detached=value=>{assertJsonValue(value);return structuredClone(value);};

export function createIndexedVaultAppContext({session,canAccess,onStorageFault=()=>{},onMutation=()=>{},onSettingsCommitted=()=>{},onDataCommitted=()=>{},onSettingsStarted=()=>{},onSettingsFailed=()=>{},onUpdateRequired=()=>{},onSyncDataChanged=()=>{},onQueueChanged=()=>{},ui,sync}={}){
  if(typeof canAccess!=='function'||typeof onStorageFault!=='function'||typeof onMutation!=='function'||typeof onSettingsCommitted!=='function'||typeof onDataCommitted!=='function'||typeof onSettingsStarted!=='function'||typeof onSettingsFailed!=='function'||typeof onUpdateRequired!=='function'||typeof onSyncDataChanged!=='function'||typeof onQueueChanged!=='function'||typeof session?.beginDataUpdate!=='function'||typeof session?.getStorageStatus!=='function')
    throw new TypeError('Een geauthenticeerde sessie en shell-autorisatie zijn vereist.');
  let controller=null,external=null,settling=null,retired=false,chain=Promise.resolve(),queued=0;
  const denied=()=>new IndexedVaultStorageError('SESSION_REQUIRED');
  function scope(){
    if(retired||!controller||controller.signal.aborted||!canAccess())throw denied();
    return controller;
  }
  function check(owner){
    if(owner===settling&&!owner.signal.aborted&&!retired)return;
    if(scope()!==owner)throw denied();
  }
  function suspend(){
    const previous=[controller,settling,external];controller=null;settling=null;external=null;
    for(const item of previous)item?.abort();
  }
  // The shell covers this view but keeps it. No new operation is accepted and
  // external requests stop. A local change that the user already started may
  // finish; retire() still cancels it.
  function pause(){
    const previous=controller,requests=external;controller=null;external=null;
    if(queued)settling=previous;else previous?.abort();
    requests?.abort();
  }
  // Trusted shell only: call after its exposure gate has confirmed durable
  // revision and visible/current session. This is not a storage acknowledgement.
  function activate(){
    suspend();
    const status=session.getStorageStatus();
    if(retired||!canAccess()||status.closed||status.blocked||status.pending||status.busy)throw denied();
    controller=new AbortController();external=new AbortController();
  }
  function retire(){retired=true;suspend();}
  const drain=()=>chain.catch(()=>{});
  function enqueue(operation,{mutation=false}={}){
    let owner;
    try{owner=scope();if(mutation)onMutation();}catch(error){return Promise.reject(error);}
    queued++;
    const run=chain.catch(()=>{}).then(async()=>{
      try{
        if(owner===settling&&!mutation)throw denied();
        check(owner);return await operation(owner);
      }
      catch(error){
        const status=session.getStorageStatus();
        if(error?.name==='UpdateRequiredError'&&!status.closed)onUpdateRequired();
        if(!status.closed&&(status.pending||status.blocked)){
          try{onStorageFault(error);}finally{throw error;}
        }
        throw error;
      }
    });
    // The trusted shell may refresh metadata-only presentation at queue
    // boundaries; its presentation callback cannot acknowledge a write.
    const notify=()=>{try{onQueueChanged();}catch{/* No operation outcome change. */}};
    chain=run.finally(()=>{queued--;notify();});
    notify();
    return chain;
  }
  function update(mutator){
    if(typeof mutator!=='function')return Promise.reject(new TypeError('Gegevensmutator ontbreekt.'));
    return enqueue(async owner=>{
      let handle;
      try{
        handle=session.beginDataUpdate();
        const draft=handle.data;
        const result=(await mutator(draft))??draft;
        check(owner);
        await session.commitDataUpdate(handle,result,{signal:owner.signal});
        // A late suspension cannot acknowledge a result to a retired context.
        // Durable commit may already have succeeded; no automatic retry.
        check(owner);onDataCommitted();check(owner);
        return result;
      }finally{if(handle)session.cancelDataUpdate(handle);}
    },{mutation:true});
  }
  function readSettings(){
    return enqueue(async owner=>{
      const value=await session.getDeviceSettings({signal:owner.signal});
      check(owner);return value;
    });
  }
  function patchSettings(mutator){
    return enqueue(async owner=>{
      const revision=session.getStorageStatus().durableRevision;
      onSettingsStarted();
      try{
        const result=await session.updateDeviceSettings(previous=>{check(owner);return mutator(previous);},{signal:owner.signal});
        check(owner);onSettingsCommitted(result);return result;
      }catch(error){onSettingsFailed(revision,!owner.signal.aborted);throw error;}
    },{mutation:true});
  }
  function setDeviceSettings(value){
    let snapshot;try{snapshot=detached(value);}catch(error){return Promise.reject(error);}
    return patchSettings(previous=>{
      if(previous&&Object.hasOwn(previous,APP_SETTINGS_KEY)){
        if(!isRecord(snapshot))throw new Error('Ongeldige apparaatinstellingen.');
        return {...snapshot,[APP_SETTINGS_KEY]:previous[APP_SETTINGS_KEY]};
      }
      if(snapshot&&Object.hasOwn(snapshot,APP_SETTINGS_KEY))throw new Error('Gebruik de app-instellingenmutator.');
      return snapshot;
    }).then(()=>undefined);
  }
  async function getAppDeviceSettings(){
    const value=await readSettings(),own=value?.[APP_SETTINGS_KEY]??{};
    if(!isRecord(own))throw new Error('Ongeldige app-instellingen.');
    return detached(own);
  }
  function updateAppDeviceSettings(mutator){
    if(typeof mutator!=='function')return Promise.reject(new TypeError('App-instellingenmutator ontbreekt.'));
    return patchSettings(previous=>{
      const current=previous??{};
      if(!isRecord(current))throw new Error('Ongeldige apparaatinstellingen.');
      const own=current[APP_SETTINGS_KEY]??{};
      if(!isRecord(own))throw new Error('Ongeldige app-instellingen.');
      const next=mutator(detached(own));
      if(next&&typeof next.then==='function'){
        Promise.resolve(next).catch(()=>{});
        throw new Error('App-instellingenmutatie moet synchroon zijn.');
      }
      if(!isRecord(next))throw new Error('App-instellingen moeten een JSON-object zijn.');
      return {...current,[APP_SETTINGS_KEY]:detached(next)};
    }).then(next=>detached(next[APP_SETTINGS_KEY]));
  }
  const getExternalRequestSignal=()=>{
    try{scope();return external.signal;}catch{const unavailable=new AbortController();unavailable.abort();return unavailable.signal;}
  };
  const ctx=Object.freeze({
    get data(){scope();return session.getData();},
    update,
    flush:()=>enqueue(async owner=>{const result=await session.flush({signal:owner.signal});check(owner);return result;}),
    // Compatibility on the current healthy context only. Pending recovery
    // belongs to the revision-bound trusted shell, never a retired context.
    retryStorage:()=>enqueue(async owner=>{
      const status=session.getStorageStatus();
      if(status.closed)throw denied();
      if(status.blocked)throw new IndexedVaultStorageError('BLOCKED');
      if(status.pending)throw new IndexedVaultStorageError('PENDING');
      const result=await session.flush({signal:owner.signal});
      check(owner);return result;
    }),
    getStorageStatus:()=>{scope();return session.getStorageStatus();},
    get syncConfigured(){scope();return ui?.syncConfigured===true;},
    readSyncFile(path){return enqueue(async owner=>{
      if(!sync||ui?.syncConfigured!==true||!globalThis.navigator?.onLine)return null;
      const before=session.getDataRevision(),requests=external.signal;
      let result,failure;
      try{result=await session.readSyncFile(path,{...sync,signal:requests});}
      catch(error){failure=error;}
      const status=session.getStorageStatus();
      // A confirmed payload can change even if the subsequent GET fails.
      // Never rerender an obsolete scope or a blocked/pending session.
      if(controller===owner&&!requests.aborted&&canAccess()&&!status.closed&&!status.busy&&!status.pending&&!status.blocked&&failure?.name!=='UpdateRequiredError'&&session.getDataRevision()!==before){
        onSyncDataChanged();
      }
      if(failure)throw failure;
      if(requests.aborted)throw denied();
      check(owner);return result;
    });},
    getDeviceSettings:readSettings,setDeviceSettings,getAppDeviceSettings,updateAppDeviceSettings,getExternalRequestSignal,
    get screen(){scope();return ui?.screen??null;},
    go(id){scope();ui?.go(id);},
    setBadge(id,count){scope();ui?.setBadge(id,count);},
    openSettings(page){scope();ui?.openSettings(page);},
    showShellSettings(group){scope();ui?.showShellSettings(group);},
    toast(message,kind){scope();ui?.toast(message,kind);},
    confirm(message){
      const owner=scope();
      const accepted=ui?.confirm(message)===true;
      return accepted&&controller===owner&&!owner.signal.aborted&&canAccess();
    }
  });
  return Object.freeze({ctx,activate,suspend,pause,retire,drain,isIdle:()=>queued===0});
}
