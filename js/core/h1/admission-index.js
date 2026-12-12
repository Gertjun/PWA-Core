// Isolated H1 prototype: prepared metadata admission, not authentication.
import { createProfileCatalog, requireVerifiedProfile, registryName } from './profile.js';
const stores = ['abandon-progress','journal','source-intent','unresolved-index'];
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const hex64 = /^[0-9a-f]{64}$/;
const hex40 = /^[0-9a-f]{40}$/;
const fail = () => { throw new Error('H1-opname geweigerd: onbekende of conflicterende registratie.'); };
function match(v,p) { if(typeof v!=='string'||/[\r\n\u2028\u2029]/.test(v)||!p.test(v))fail(); }
function id(v) { match(v,uuid); }
function digest(v) { match(v,hex64); }
function canonical(raw,tag,n) {
  if(typeof raw!=='string')fail();
  let a;try{a=JSON.parse(raw);}catch{fail();}
  if(!Array.isArray(a)||a.length!==n||a[0]!=='pwa-core'||a[1]!==tag||a[2]!==1||JSON.stringify(a)!==raw)fail();
  return a.slice(3);
}
const tuple=(tag,...tail)=>JSON.stringify(['pwa-core',tag,1,...tail]);
const scopeKey=(s,p,r)=>JSON.stringify([s,p,r]);
function unique(a){if(new Set(a).size!==a.length)fail();}

// The caller supplies the complete trusted synthetic mapping. No automatic
// discovery, genesis, authority or authorization from missing metadata.
export function createAdmissionValidator(profiles) {
  if(!Array.isArray(profiles))fail();
  const trusted=profiles.map(requireVerifiedProfile);
  const catalog=createProfileCatalog(trusted);
  const byScope=new Map(trusted.map(p=>[scopeKey(p.scopeId,p.profileId,p.roleId),catalog.resolve(p)]));
  function getProfile(s,p,r){const v=byScope.get(scopeKey(s,p,r));if(!v)fail();return v;}
  function row(p,domainRef,intentId,type) {
    const d=p.domains.find(x=>x.domainRef===domainRef);
    if(!d||!p.required.includes(domainRef))fail();
    return [d.vaultId,tuple('h1-unresolved-owner',d.vaultId,intentId,type,p.scopeId,p.profileId,p.roleId,domainRef)];
  }
  function prepared(store,raw) {
    let p,intentId,operations,rows;
    if(store==='journal'){
      const [i,rev,kind,s,pr,r,state,domains]=canonical(raw,'h1-journal',11);
      id(i);id(rev);intentId=i;p=getProfile(s,pr,r);
      if(kind!=='group-write'||state!=='prepared'||!Array.isArray(domains)||domains.length!==p.required.length)fail();
      operations=[];
      rows=domains.map((d,k)=>{
        if(!Array.isArray(d)||d.length!==15)fail();
        const [ref,op,source,lifecycle,expected,migration,stage,commit,reset,target,remote,snapshot,reservation,status,confirmed]=d;
        if(ref!==p.required[k]||source!=='local'||lifecycle!=='active'||reset!==null||target!==null||remote!==null||reservation!==null||status!==0||confirmed!==null)fail();
        for(const v of [op,expected,migration,stage,commit])id(v);
        if(commit===expected||stage===expected||stage===commit)fail();
        digest(snapshot);operations.push(op);return row(p,ref,i,'group');
      });
    }else if(store==='source-intent'){
      const [i,rev,op,s,pr,r,ref,vault,source,generation,target,lineage,blob,descriptor,prior,cursor,expected,migration,previous,stage,commit,snapshot,outcome,state]=canonical(raw,'h1-source-intent',27);
      intentId=i;p=getProfile(s,pr,r);
      for(const v of [i,rev,op,ref,vault,source,generation,target,lineage,descriptor,cursor,expected,migration,commit])id(v);
      if(p.required.length!==1||p.required[0]!==ref||state!=='prepared')fail();
      match(blob,hex40);if(prior!==null)digest(prior);digest(previous);digest(snapshot);
      if(outcome==='changed'){id(stage);if(stage===expected||stage===commit||commit===expected)fail();}
      else if(outcome==='no-change'){if(stage!==null||commit!==expected||snapshot!==previous)fail();}
      else fail();
      operations=[op];rows=[row(p,ref,i,'source')];if(rows[0][0]!==vault)fail();
    }else fail();
    unique(operations);unique(rows.map(r=>r[0]));
    return {p,intentId,operations,rows};
  }
  function check(snapshot,store,raw,ownerProfile) {
    // Any unsupported state (including abandon/recovery) blocks this slice.
    if(snapshot['abandon-progress'].length)fail();
    const entries=[],expected=new Map();
    for(const name of ['journal','source-intent']){
      for(const [key,value] of snapshot[name]){
        const q=prepared(name,value);if(key!==q.intentId)fail();entries.push(q);
        for(const [vault,record] of q.rows){if(expected.has(vault))fail();expected.set(vault,record);}
      }
    }
    unique(entries.map(e=>e.intentId));unique(entries.map(e=>e.p.scopeId));unique(entries.flatMap(e=>e.operations));
    const actual=snapshot['unresolved-index'];
    unique(actual.map(r=>r[0]));
    if(actual.length!==expected.size||actual.some(([key,value])=>expected.get(key)!==value))fail();
    const q=prepared(store,raw);
    if(JSON.stringify(requireVerifiedProfile(ownerProfile))!==JSON.stringify(q.p))fail();
    if(entries.some(e=>e.intentId===q.intentId||e.p.scopeId===q.p.scopeId||e.operations.some(op=>q.operations.includes(op)))||q.rows.some(([v])=>expected.has(v)))fail();
    return Object.freeze({intentId:q.intentId,rows:Object.freeze(q.rows.map(Object.freeze))});
  }
  return Object.freeze({check});
}
function request(req){return new Promise((resolve,reject)=>{req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});}
async function read(store){
  const [keys,values]=await Promise.all([request(store.getAllKeys()),request(store.getAll())]);
  if(keys.length!==values.length)fail();return keys.map((k,i)=>[k,values[i]]);
}

// Explicit isolated fixture database, already provisioned by trusted harness.
// This module cannot open/create/delete databases or retire unresolved entries.
export function createAdmissionRegistry({db,profiles,coordinator}) {
  if(!db||db.name!==registryName||db.version!==1||JSON.stringify(Array.from(db.objectStoreNames))!==JSON.stringify(stores))fail();
  const validator=createAdmissionValidator(profiles);
  return Object.freeze({async admit(handle,epoch,store,raw){
    const owner=coordinator.inspect(handle);coordinator.assertCurrent(handle,epoch);
    const tx=db.transaction(stores,'readwrite',{durability:'strict'});
    const done=new Promise((resolve,reject)=>{
      tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error||new Error('H1-transactie afgebroken.'));
    });
    done.catch(()=>{});
    const abort=()=>{try{tx.abort();}catch{/* outcome checked below */}};
    owner.signal.addEventListener('abort',abort,{once:true});
    try{
      coordinator.assertCurrent(handle,epoch);
      const handles=Object.fromEntries(stores.map(name=>[name,tx.objectStore(name)]));
      if(Object.values(handles).some(s=>s.keyPath!==null||s.autoIncrement))fail();
      const rows=await Promise.all(stores.map(name=>read(handles[name])));
      coordinator.assertCurrent(handle,epoch);
      const snapshot=Object.fromEntries(stores.map((name,i)=>[name,rows[i]]));
      const plan=validator.check(snapshot,store,raw,owner.profile);
      coordinator.assertCurrent(handle,epoch);
      const writes=[request(handles[store].add(raw,plan.intentId))];
      for(const [key,value] of plan.rows)writes.push(request(handles['unresolved-index'].add(value,key)));
      await Promise.all(writes);await done;
      // A late revoked owner must not receive success even if committed.
      coordinator.assertCurrent(handle,epoch);
      return plan.intentId;
    }catch(error){abort();await done.catch(()=>{});throw error;}
    finally{owner.signal.removeEventListener('abort',abort);}
  }});
}
