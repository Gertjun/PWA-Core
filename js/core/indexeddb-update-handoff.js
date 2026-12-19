// D33: coordinate a document-local, explicitly requested worker handoff.
// This does not control activation initiated by another tab or the browser.
export function createIndexedVaultUpdateHandoff({prepareUpdate,readWaiting,readController,reload}={}){
  if([prepareUpdate,readWaiting,readController,reload].some(fn=>typeof fn!=='function'))
    throw new TypeError('Onvolledige update-interface.');
  let phase='idle',target=null,previous=null;
  function matches(worker,controller){
    return !!worker&&!!controller&&worker!==controller&&worker.state==='installed'&&
      typeof worker.postMessage==='function'&&readWaiting()===worker&&readController()===controller;
  }
  async function request(worker){
    if(phase!=='idle')return phase==='preparing'?'busy':'retired';
    const controller=readController();
    if(!matches(worker,controller))return 'unavailable';
    phase='preparing';
    let prepared;
    try{prepared=await prepareUpdate();}
    catch(error){if(phase!=='disposed')phase='retired';throw error;}
    if(phase==='disposed')return 'retired';
    if(prepared!==true){phase='idle';return 'not-ready';}
    // The host is now closed. Never reopen or switch to a different worker.
    phase='retired';
    if(!matches(worker,controller))return 'closed-stale';
    try{worker.postMessage({type:'SKIP_WAITING'});}
    catch{return 'closed-send-failed';}
    target=worker;previous=controller;phase='sent';
    return 'sent';
  }
  function controllerChanged(){
    if(phase!=='sent')return false;
    const current=readController();
    if(current===previous)return false;
    const matched=current===target;
    phase='retired';target=null;previous=null;
    if(!matched)return false;
    reload();return true;
  }
  function dispose(){phase='disposed';target=null;previous=null;}
  return Object.freeze({request,controllerChanged,dispose});
}

// Register the app-owned worker, expose only an explicit update offer and
// keep the host as the sole authority for durable session closure.
export async function registerIndexedVaultUpdates({host,banner,button,status,versionWarning,version,
  serviceWorker=globalThis.navigator?.serviceWorker,scriptURL='./sw.js',reload=()=>location.reload()}={}){
  if(typeof host?.prepareUpdate!=='function'||typeof host?.retireForExternalUpdate!=='function'||!banner||!button||!status||!versionWarning||
    typeof version!=='string'||!version.trim()||typeof reload!=='function')
    throw new TypeError('Onvolledige IndexedDB-update-interface.');
  banner.hidden=true;button.disabled=true;status.textContent='';versionWarning.hidden=true;
  if(!serviceWorker){
    versionWarning.hidden=false;versionWarning.textContent='Service worker niet beschikbaar; opstart niet bevestigd.';
    return Object.freeze({registration:null,startVerified:async()=>false,checkForUpdate:async()=> 'unavailable',dispose(){}});
  }
  let registration=null,offered=null,disposed=false,requesting=false,terminal=false,external=false;
  let observedController=serviceWorker.controller,versionObservation=null,versionWaiter=null,starting=null,started=false,checking=null;
  const watched=new Map();
  const handoff=createIndexedVaultUpdateHandoff({prepareUpdate:()=>host.prepareUpdate(),
    readWaiting:()=>registration?.waiting,readController:()=>serviceWorker.controller,reload});
  function refresh(){
    if(disposed||requesting||terminal)return;
    const worker=registration?.waiting;
    offered=worker?.state==='installed'&&serviceWorker.controller&&worker!==serviceWorker.controller?worker:null;
    banner.hidden=!offered;button.disabled=!offered;
  }
  function watch(worker){
    if(!worker||watched.has(worker))return;
    const changed=()=>{
      refresh();
      if(worker.state==='redundant'||worker.state==='activated'){
        worker.removeEventListener('statechange',changed);watched.delete(worker);
      }
    };
    watched.set(worker,changed);worker.addEventListener('statechange',changed);
  }
  function updateFound(){watch(registration?.installing);refresh();}
  function requestVersion(){
    try{serviceWorker.controller?.postMessage({type:'GET_VERSION'});}catch{/* No version acknowledgement. */}
  }
  function verified(controller){
    return !!controller&&controller===serviceWorker.controller&&controller===observedController&&
      versionObservation?.controller===controller&&versionObservation.matches===true&&
      !disposed&&!terminal&&!requesting;
  }
  function settleVersionWaiter(){
    if(!versionWaiter)return;
    const controller=serviceWorker.controller;
    if(disposed||terminal||requesting)return versionWaiter.finish(null);
    if(controller&&controller===observedController&&versionObservation?.controller===controller)
      versionWaiter.finish(verified(controller)?controller:null);
  }
  function waitForVersion(timeoutMs){
    return new Promise(resolve=>{
      let timer;
      const finish=controller=>{
        clearTimeout(timer);versionWaiter=null;resolve(controller);
      };
      versionWaiter={finish};
      timer=setTimeout(()=>{
        if(!disposed&&!terminal){
          versionWarning.hidden=false;versionWarning.textContent='Versiebevestiging ontbreekt. Controleer de appversie en probeer opnieuw.';
        }
        finish(null);
      },timeoutMs);
      requestVersion();settleVersionWaiter();
    });
  }
  // Entry integration must use this route, not call host.start directly.
  // Timeout or a mismatched controller never initiates an auth offer.
  // Only an explicit subsequent request may retry a failed verification.
  function startVerified({timeoutMs=5000}={}){
    if(!Number.isSafeInteger(timeoutMs)||timeoutMs<1||timeoutMs>60000||
      typeof host.start!=='function')return Promise.reject(new TypeError('Ongeldige geverifieerde opstartinterface.'));
    if(starting)return starting;
    if(disposed||terminal||requesting||!registration)return Promise.resolve(false);
    if(started)return Promise.resolve(verified(serviceWorker.controller));
    const operation=async()=>{
      const controller=await waitForVersion(timeoutMs);
      if(!verified(controller))return false;
      await host.start();
      started=true;
      return verified(controller);
    };
    starting=operation().finally(()=>{starting=null;});
    return starting;
  }
  // Read-only update discovery. Never request activation, lock, or reload.
  // Results from a retired or replaced controller are not acknowledged.
  function checkForUpdate(){
    const controller=serviceWorker.controller;
    if(!started||!registration||!verified(controller))return Promise.resolve('unavailable');
    if(globalThis.navigator?.onLine===false)return Promise.resolve('offline');
    if(checking)return checking;
    const run=async()=>{
      await registration.update();
      if(!verified(controller))return 'unavailable';
      refresh();
      return registration.installing||registration.waiting?'available':'none';
    };
    checking=run().finally(()=>{checking=null;});
    return checking;
  }
  function onMessage(event){
    if(disposed||!serviceWorker.controller||event.source!==serviceWorker.controller||event.data?.type!=='VERSION')return;
    const matches=event.data.version===version;
    versionObservation={controller:event.source,matches};
    versionWarning.hidden=matches;
    versionWarning.textContent=matches?'':'De actieve service worker heeft een andere appversie.';
    settleVersionWaiter();
  }
  function onControllerChange(){
    if(disposed)return;
    const previous=observedController,current=serviceWorker.controller;
    observedController=current;
    if(current!==previous)versionObservation=null;
    let own=false;
    try{own=handoff.controllerChanged();}catch{
      terminal=true;banner.hidden=false;button.disabled=true;
      status.textContent='De update is geactiveerd. Open de app opnieuw.';
    }
    if(previous&&current!==previous&&!own&&!external){
      external=true;terminal=true;offered=null;handoff.dispose();
      banner.hidden=false;button.disabled=true;
      status.textContent='Andere appversie actief. Volg de kluismelding; herlaad niet bij onbevestigde opslag.';
      try{host.retireForExternalUpdate();}catch{
        status.textContent='Kluisafscherming niet bevestigd. Laat dit tabblad open en controleer de kluisstatus.';
      }
    }
    requestVersion();settleVersionWaiter();refresh();
  }
  async function onClick(){
    if(disposed||requesting||terminal||!offered)return;
    const target=offered;requesting=true;button.disabled=true;settleVersionWaiter();
    status.textContent='Kluis veilig vergrendelen…';
    try{
      const result=await handoff.request(target);
      if(disposed||external)return;
      if(result==='sent'){
        terminal=true;status.textContent='Kluis vergrendeld. De update wordt geactiveerd.';
      }else if(result==='not-ready'||result==='unavailable'||result==='busy'){
        status.textContent=result==='not-ready'?'Bijwerken kan nog niet. Rond de kluishandeling af of herstel de opslag en probeer opnieuw.':'Controleer het updateaanbod en probeer opnieuw.';
      }else{
        terminal=true;status.textContent='Kluis vergrendeld, update niet bevestigd. Open de app opnieuw.';
      }
    }catch{
      if(!disposed&&!external){terminal=true;status.textContent='Update niet bevestigd. Controleer de kluisstatus voordat je de app opnieuw opent.';}
    }finally{
      requesting=false;
      if(!disposed){if(terminal){banner.hidden=false;button.disabled=true;}else refresh();}
    }
  }
  function dispose(){
    if(disposed)return;disposed=true;offered=null;handoff.dispose();settleVersionWaiter();
    button.removeEventListener('click',onClick);button.disabled=true;banner.hidden=true;
    serviceWorker.removeEventListener('controllerchange',onControllerChange);
    serviceWorker.removeEventListener('message',onMessage);
    registration?.removeEventListener('updatefound',updateFound);
    for(const [worker,handler] of watched)worker.removeEventListener('statechange',handler);
    watched.clear();
  }
  serviceWorker.addEventListener('controllerchange',onControllerChange);
  serviceWorker.addEventListener('message',onMessage);
  button.addEventListener('click',onClick);
  try{
    if(globalThis.navigator?.onLine===false){
      // A cold offline document may use only the already controlling
      // registration. register() can initiate a script update fetch even
      // when this document is offline. No registration/network fallback.
      const controller=serviceWorker.controller;
      const expected=new URL(scriptURL,globalThis.document?.baseURI??globalThis.location?.href).href;
      const existing=await serviceWorker.getRegistration();
      if(!controller||controller!==serviceWorker.controller||existing?.active!==controller||
        controller.state!=='activated'||controller.scriptURL!==expected)
        throw new Error('Geen passende bestaande service worker.');
      registration=existing;
    }else registration=await serviceWorker.register(scriptURL);
  }
  catch{dispose();status.textContent='Service worker registreren of offline bevestigen mislukt.';banner.hidden=false;
    return Object.freeze({registration:null,startVerified:async()=>false,checkForUpdate:async()=> 'unavailable',dispose});}
  registration.addEventListener('updatefound',updateFound);
  watch(registration.installing);watch(registration.waiting);requestVersion();refresh();
  return Object.freeze({registration,startVerified,checkForUpdate,dispose});
}
