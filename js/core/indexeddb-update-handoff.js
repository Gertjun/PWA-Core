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
