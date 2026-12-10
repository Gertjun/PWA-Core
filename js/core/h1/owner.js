// Isolated candidate: logical lock ownership only, never authentication.
import { requireVerifiedProfile, sessionLockNames } from './profile.js';
const claims = new Map(); // shared across coordinators in this module/realm
const owners = new WeakMap();
const unavailable = () => new Error('Veilige H1-sessievergrendeling niet beschikbaar.');
const busy = () => new Error('H1-sessie is bezet.');
const invalid = () => new Error('H1-sessie is niet meer geldig.');
function deferred() {
  let resolve,reject;
  const promise=new Promise((a,b)=>{resolve=a;reject=b;});
  return {promise,resolve,reject};
}
function revokeState(state) {
  if (state.phase==='released') return;
  state.phase='closing';
  state.epoch=null;
  state.abort.abort();
}
async function claimLock(locks,name,state) {
  if (claims.has(name)) throw busy();
  const claim={state};
  claims.set(name,claim); // before request or first await
  const started=deferred(),hold=deferred();
  let granted=false,settled=false,request;
  const clear=()=>{if(claims.get(name)===claim) claims.delete(name);};
  try {
    request=Promise.resolve(locks.request(name,{mode:'exclusive',ifAvailable:true},async lock=>{
      if(!lock){started.resolve(false);return;}
      if(lock.name!==name || lock.mode!=='exclusive'){started.reject(unavailable());return;}
      granted=true;started.resolve(true);
      await hold.promise;
    }));
  } catch(e) {clear();throw e;}
  // Observe both outcomes immediately, including failure before callback.
  const done=request.then(
    ()=>{settled=true;clear();if(!granted)started.resolve(false);else if(state.phase!=='closing')revokeState(state);},
    error=>{settled=true;clear();started.reject(error);revokeState(state);}
  );
  try {
    if(!await started.promise){await done;throw busy();}
    if(settled || state.phase!=='acquiring')throw invalid();
    return Object.freeze({
      name,
      held:()=>!settled&&claims.get(name)===claim,
      release:async()=>{hold.resolve();await done;}
    });
  } catch(e) {hold.resolve();await done;throw e;}
}
async function releaseAll(state) {
  revokeState(state);
  try {
    for(let i=state.leases.length-1;i>=0;i--)await state.leases[i].release();
  } finally {state.phase='released';state.leases=[];}
}
export function createOwnerCoordinator(locks) {
  if(!locks||typeof locks.request!=='function')throw unavailable();
  // Coordinator identity is private; a foreign manager cannot use an owner.
  const manager={};
  function own(handle) {
    const s=owners.get(handle);
    if(!s||s.manager!==manager)throw invalid();
    return s;
  }
  function live(handle,epoch) {
    const s=own(handle);
    if(s.phase!=='acquired'||s.abort.signal.aborted||s.epoch!==epoch||
       !s.leases.every(l=>l.held()))throw invalid();
    return s;
  }
  return Object.freeze({
    async acquire(profile) {
      requireVerifiedProfile(profile);
      const handle=Object.freeze({});
      const state={manager,profile,phase:'acquiring',epoch:Object.freeze({}),abort:new AbortController(),leases:[],closing:null};
      owners.set(handle,state);
      try {
        for(const name of sessionLockNames(profile))state.leases.push(await claimLock(locks,name,state));
        if(state.phase!=='acquiring'||!state.leases.every(l=>l.held()))throw invalid();
        state.phase='acquired';
        return handle;
      } catch(e) {await releaseAll(state);throw e;}
    },
    // Trusted coordinator only. Neither epoch nor signal is an auth ticket.
    inspect(handle) {
      const s=own(handle);
      live(handle,s.epoch);
      return Object.freeze({epoch:s.epoch,signal:s.abort.signal,profile:s.profile});
    },
    assertCurrent(handle,epoch) {live(handle,epoch);},
    revoke(handle) {revokeState(own(handle));},
    close(handle) {
      const s=own(handle);
      if(!s.closing){
        const completion=deferred();
        s.closing=completion.promise; // publish before synchronous abort listeners
        releaseAll(s).then(completion.resolve,completion.reject);
      }
      return s.closing;
    }
  });
}
