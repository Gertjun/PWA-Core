import test from 'node:test';
import assert from 'node:assert/strict';
import {createOwnerCoordinator} from '../js/core/h1/owner.js';
import {profile,verifiedProfiles,makeDomain} from './h1/fixtures.js';
class Locks {
 held=new Set(); calls=[]; releases=[]; blocked=new Set(); fail=new Set(); gate=null;
 async request(name,opts,fn){
  this.calls.push(name);assert.deepEqual(opts,{mode:'exclusive',ifAvailable:true});
  if(this.gate)await this.gate;
  if(this.fail.has(name))throw Error('synthetic request error');
  if(this.held.has(name)||this.blocked.has(name))return fn(null);
  this.held.add(name);
  try{return await fn({name,mode:'exclusive'});}
  finally{this.held.delete(name);this.releases.push(name);}
 }
}
test('logical owner is unique even across coordinator instances and pending acquire',async()=>{
 const [p]=verifiedProfiles(profile());
 const locks=new Locks(),a=createOwnerCoordinator(locks),b=createOwnerCoordinator(locks);
 let resume;locks.gate=new Promise(r=>resume=r);
 const pending=a.acquire(p);
 await assert.rejects(b.acquire(p),/bezet/);
 resume();const owner=await pending;
 const {epoch,signal}=a.inspect(owner);
 a.assertCurrent(owner,epoch);
 assert.throws(()=>b.inspect(owner));
 await assert.rejects(a.acquire(p),/bezet/);
 a.revoke(owner);assert(signal.aborted);assert.throws(()=>a.assertCurrent(owner,epoch));
 await assert.rejects(b.acquire(p),/bezet/); // revoked but held until close
 await a.close(owner);assert.equal(locks.held.size,0);
 const next=await b.acquire(p);
 assert.notEqual(b.inspect(next).epoch,epoch);assert.throws(()=>b.assertCurrent(next,epoch));
 await b.close(next);
});
test('contested legacy prefix releases clean earlier locks in reverse, never opens third',async()=>{
 const [p]=verifiedProfiles(profile()),locks=new Locks(),a=createOwnerCoordinator(locks);
 locks.blocked.add('pwa-core:shared:unlocked-session');
 await assert.rejects(a.acquire(p),/bezet/);
 assert.equal(locks.held.size,0);
 assert.deepEqual(locks.releases,['pwa-core:Personal:unlocked-session','pwa-core:h1:group:'+p.scopeId]);
 assert(!locks.calls.some(n=>n.includes('third')));
 locks.blocked.clear();const o=await a.acquire(p);await a.close(o);
 assert.equal(locks.held.size,0);
});
test('request failure does not leak provisional claims',async()=>{
 const [p]=verifiedProfiles(profile()),locks=new Locks(),a=createOwnerCoordinator(locks);
 locks.fail.add('pwa-core:shared:unlocked-session');
 await assert.rejects(a.acquire(p),/synthetic request error/);
 assert.equal(locks.held.size,0);locks.fail.clear();
 const o=await a.acquire(p);await a.close(o);
});
test('distinct scope with same physical prefix is busy; independent domain can proceed',async()=>{
 const pa=profile(),pb=profile({scope:4,id:5,domains:[makeDomain(13,20,'Personal')]}),pc=profile({scope:6,id:7,domains:[makeDomain(15,25,'unrelated')]});
 const [a,b,c]=verifiedProfiles(pa,pb,pc),locks=new Locks(),mgr=createOwnerCoordinator(locks);
 const first=await mgr.acquire(a);
 await assert.rejects(mgr.acquire(b),/bezet/);
 const independent=await mgr.acquire(c);await mgr.close(independent);
 await mgr.close(first);const second=await mgr.acquire(b);await mgr.close(second);
 assert.equal(locks.held.size,0);
});
test('unverified profile and missing lock API denied',async()=>{
 assert.throws(()=>createOwnerCoordinator(null));
 const locks=new Locks(),mgr=createOwnerCoordinator(locks);
 await assert.rejects(mgr.acquire(profile()));assert.equal(locks.calls.length,0);
});

test('close is idempotent including reentrant abort listener',async()=>{
 const [p]=verifiedProfiles(profile()),locks=new Locks(),mgr=createOwnerCoordinator(locks);
 const o=await mgr.acquire(p);let nested;
 mgr.inspect(o).signal.addEventListener('abort',()=>{nested=mgr.close(o);});
 const first=mgr.close(o);assert.equal(nested,first);assert.equal(mgr.close(o),first);
 await first;assert.equal(locks.held.size,0);assert.equal(locks.releases.length,3);
});
