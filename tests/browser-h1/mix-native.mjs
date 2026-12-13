import assert from 'node:assert/strict';
import {createHash,randomUUID} from 'node:crypto';
import {fixture} from '../h1/mix-source-fixture.js';
import {realm} from './mix-realm.mjs';
import {MIX_PREFIX_BOUNDS as limits} from '../../js/core/h1/mix-evidence-prefix.js';
const raw=JSON.stringify,hash=x=>createHash('sha256').update(raw(x)).digest('hex');
const physical=v=>'pwa-core-h1-v1-vault:'+v;
const call=(handle,key,arg)=>handle.evaluate((api,[k,x])=>api[k](x),[key,arg]);
const digestSet=(state,vs)=>vs.map(v=>[v,hash(state[physical(v)])]);

async function controller(ctx,origin){
 const sessions=new Map(),used=new Set(),log=[];
 let busy=false,pending,active,fault,halted=false;
 const f=await fixture(undefined,{step,commit}),h=f.h;
 const snapshot=()=>JSON.parse(h.snapshot());
 const frontier=()=>snapshot().frontier;
 const verify=()=>h.verify(h.snapshot());
 const vaults=i=>f.profiles[i].domains.map(d=>d.vaultId);
 function expected(i){
  return {registry:f.reg(),...Object.fromEntries(vaults(i).map(v=>[physical(v),f.db.get(v)]))};
 }
 async function acquire(i,seed=null,reader=false){
  const page=await ctx.newPage();
  await page.goto(origin);
  const handle=await page.evaluateHandle(realm,{profiles:f.profiles,index:i,seed,reader});
  return {page,handle,i};
 }
 async function lock(s){
  await call(s.handle,'enter');s.locked=true;
 }
 async function unlock(s){
  if(s.locked&&!s.page.isClosed())await call(s.handle,'leave');
  s.locked=false;
 }
 async function bind(i,seed){
  assert(!used.has(i)&&!pending&&!busy);
  const s=await acquire(i,seed);
  await lock(s);
  try{
   await call(s.handle,'open');
   assert.deepEqual(await call(s.handle,'scan'),expected(i));
   [s.session,,s.epoch]=snapshot().sessions[i];
   sessions.set(i,s);used.add(i);
  }finally{await unlock(s);}
 }
 async function drop(i){
  const s=sessions.get(i);
  await call(s.handle,'close');await s.page.close();sessions.delete(i);
 }
 // Initial full catalog under disjoint owners, once in a fresh context.
 await bind(1,expected(1));await bind(2,{[physical(vaults(2)[0])]:f.db.get(vaults(2)[0])});
 async function foreign(i){
  const evidence=[];
  for(const [j,s] of sessions)if(j!==i){
   const image=await call(s.handle,'scan');
   for(const v of vaults(j)){
    assert.deepEqual(image[physical(v)],f.db.get(v));
    evidence.push([v,image[physical(v)]]);
   }
  }
  return evidence;
 }
 async function preflight(s){
  const state=await call(s.handle,'scan');
  assert.deepEqual(state,expected(s.i));
  await foreign(s.i);
  await verify();
  await call(s.handle,'check');
  return state;
 }
 async function step(i,prepare){
  assert(!halted&&!pending&&!busy&&sessions.has(i),'blocked');
  busy=true;
  const s=sessions.get(i);
  try{
   await lock(s);
   active={s,before:await preflight(s)};
   return await prepare();
  }catch(error){halted=true;throw error;}finally{active=null;await unlock(s);busy=false;}
 }
 async function commit({which,step,epoch,prep,append,delta,local,target,image,registry,id,source}){
  const {s,before}=active;
  assert.equal(s.i,which);
  const name=local?physical(target):'registry',after={...before,[name]:image};
  assert.deepEqual(after.registry,registry);
  assert.notDeepEqual(before,after);
  const event=JSON.parse(snapshot().events.at(-1));
  assert.equal(event[6],'prepare');
  assert.equal(event[9],id);
  assert.deepEqual(event[10],vaults(which));
  assert.equal(event[8],s.session);
  assert.equal(epoch,s.epoch);
  assert.equal(event[11],step);
  assert.equal(frontier()[2],prep);
  const proposal=event[13];
  assert.equal(proposal[3],hash(before.registry));
  assert.deepEqual(proposal[4],digestSet(before,event[10]));
  assert.deepEqual(proposal[proposal.length===12?9:15],local?digestSet(after,event[10]):hash(registry));
  await unlock(s);
  await append('approve',[prep,epoch,'allow']);
  const approval=frontier()[2];
  await lock(s);
  assert.deepEqual(await preflight(s),before);
  assert.equal(frontier()[2],approval);
  // Reserve for both hypotheses, native observation and resolver before dispatch.
  const ceiling=Buffer.byteLength(h.snapshot())+Buffer.byteLength(raw(log))+
   4*Buffer.byteLength(raw([before,after,...f.db]))+65536;
  assert(ceiling<limits.bytes&&frontier()[3]+6<=limits.events);
  await append('dispatch',[approval,name,delta,true]);
  const link=frontier()[2];
  pending={s,original:h.snapshot(),event,link,prior:raw(before),successor:raw(after)};
  if(fault==='contend')await assert.rejects(call(sessions.get(2).handle,'enter'),/busy/);
  const tx=await call(s.handle,'write',{name,delta,before:before[name],fault});
  assert.deepEqual(tx.image,before[name]);
  assert.equal(tx.revoked,fault==='revoke');
  assert.equal(tx.requests,delta.length);
  log.push(raw([link,name,tx]));
  if(fault==='loss'||fault==='withhold'||tx.revoked){
   assert.equal(tx.outcome,tx.revoked?'abort':'complete');
   await s.page.close();sessions.delete(which);
   throw Error('owner lost');
  }
  const committed=tx.outcome==='complete';
  const actual=await call(s.handle,'scan');
  assert.deepEqual(actual,committed?after:before);
  await foreign(which);
  const journal=actual.registry[source?'source-intent':'journal'].find(([k])=>k===id)?.[1];
  await call(s.handle,'check');
  const proof=await append('observe',[link,tx.outcome,hash(actual.registry),digestSet(actual,event[10]),journal?hash(journal):null]);
  await call(s.handle,'check');
  log.push(raw([link,actual]));
  pending=null;
  if(!committed)halted=true;
  assert.equal(committed,fault!=='abort');
  fault=null;
  return {committed,proof};
 }
 // Terminal read-only evidence extension. Never feed an inferred mutation
 // observation back into the ordinary verifier or resume this fixture.
 async function resolve(){
  assert(pending&&!pending.read&&!busy);
  const {s,original,event,link,prior,successor}=pending;
  const dispatch=JSON.parse(snapshot().events.at(-1));
  assert.equal(dispatch[6],'dispatch');
  assert.equal(hash(dispatch),link);
  assert.deepEqual(dispatch.slice(7,13),event.slice(7,13));
  const [,,version,run,,,,scope,,intent,vs,,attempt]=event;
  const i=s.i;
  assert(s.page.isClosed());
  assert.equal(h.snapshot(),original);
  assert.equal((await verify()).outstanding,attempt);
  assert.equal(frontier()[2],link);
  const observer=await acquire(i,null,true);
  assert(await observer.handle.evaluate(api=>!('write' in api)));
  const session=randomUUID(),read=randomUUID();
  for(const id of [session,read])assert(!original.includes(id));
  assert.notEqual(session,read);
  let [,,previous,count]=frontier();
  const events=[],objects=new Map();
  function retain(value){
   const key=hash(value);objects.set(key,raw(value));return key;
  }
  function record(kind,payload){
   const e=['pwa-core','h1-mix-fixture-event',version,run,count++,previous,kind,scope,session,intent,vs,'resolve-readback',read,payload];
   events.push(raw(e));previous=hash(e);return previous;
  }
  const a=retain(JSON.parse(prior)),b=retain(JSON.parse(successor));
  assert.notEqual(a,b);
  await lock(observer);
  try{
   await call(observer.handle,'open');
   const prep=record('prepare',[attempt,link,frontier(),a,b]);
   await unlock(observer);
   const approval=record('approve',[prep,attempt,link,session,'read-only','allow']);
   await lock(observer);
   assert.equal(h.snapshot(),original);
   assert.equal((await verify()).outstanding,attempt);
   // All-store readonly completions on the new connection are the barrier.
   if(fault==='withhold'){
    // Fault injector withholds the settlement barrier and the inventory.
    const obs=record('observe',[approval,attempt,link,session,'unproved',null,null,null]);
    record('resolve',[obs,attempt,link,session,a,b,'blocked']);
    pending.read=raw({events,objects:[...objects],frontier:[run,count-1,previous,count]});
    log.push(pending.read);
    return 'blocked';
   }
   const image=await call(observer.handle,'scan');
   const other=await foreign(i);
   assert.deepEqual(await call(observer.handle,'scan'),image);
   await call(observer.handle,'check');
   const result=raw(image)===prior?'prior':raw(image)===successor?'successor':'blocked';
   const observed=record('observe',[approval,attempt,link,session,'settled',retain(image.registry),
    vs.map(v=>[v,retain(image[physical(v)])]),retain(other)]);
   record('resolve',[observed,attempt,link,session,a,b,result]);
   assert.equal(original,h.snapshot());
   pending.read=raw({events,objects:[...objects],frontier:[run,count-1,previous,count]});
   log.push(pending.read);
   return result;
  }finally{await unlock(observer);}
 }
 function report(label){
  const events=snapshot().events.map(JSON.parse);
  const bytes=Buffer.byteLength(h.snapshot())+Buffer.byteLength(raw(log));
  assert(bytes<=limits.bytes);
  console.log('H1_MIX_NATIVE '+raw({label,bytes,events:events.length+(pending?.read?4:0),
   dispatches:events.filter(e=>e[6]==='dispatch').length,frontier:frontier()[2],
   phases:events.filter(e=>e[6]==='dispatch').map(e=>e[11]),resolution:pending?.read&&JSON.parse(pending.read).frontier}));
 }
 return {operation:f.operation,bind,drop,resolve,report,inject:value=>{fault=value;},
  async rejectReuse(op,id){
   await step(2,async()=>{
    const original=h.snapshot();
    await assert.rejects(op.reserveId(id));
    assert.equal(h.snapshot(),original);
    await preflight(active.s);
   });
  },
  async tamper(){
   const c=snapshot(),idx=c.events.findIndex(x=>JSON.parse(x)[11]==='stage-ack');
   assert(idx>0);
   c.events.splice(idx,1);
   for(let n=idx;n<c.events.length;n++){
    const e=JSON.parse(c.events[n]);e[4]=n;e[5]=hash(JSON.parse(c.events[n-1]));c.events[n]=raw(e);
   }
   c.frontier=[c.frontier[0],c.events.length-1,hash(JSON.parse(c.events.at(-1))),c.events.length];
   await assert.rejects(h.verify(raw(c)));
   await step(1,verify);
  }};
}

export async function runMix(context,origin){
 async function scenario(label,test){
  const ctx=await context();
  try{
   const host=await controller(ctx,origin);
   await test(host);host.report(label);
  }finally{await ctx.close();}
 }
 await scenario('T01/02/04/05/07 group + live source, first source',async h=>{
  const group=h.operation(1),b=h.operation(2);
  await b.run('admission');
  await group.run('admission');
  h.inject('contend');await group.run('stage');
  await group.run('stage-ack');await group.run('stage',1);await group.run('stage-ack',1);
  await group.run('enter-committing');
  await b.run('stage');
  await group.finish();
  await h.tamper();
  await b.run('stage-ack');await b.run('enter-committing');await b.finish();
  await h.drop(1);await h.bind(0);
  await h.operation().complete();
 });
 await scenario('T01/07/09 staged abandon, one-vault group, no-change',async h=>{
  const cancelled=h.operation(2);
  for(const phase of ['admission','stage','stage-ack','abandon-register','abandon-delete-intent',
   'abandon-remove-stage','abandon-ack','abandon-retire'])await cancelled.run(phase);
  const group=h.operation(2,true,false);
  await group.complete();
  const next=h.operation(2,false);
  await h.rejectReuse(next,cancelled.id);
  await h.rejectReuse(next,group.id);
  await next.complete();
 });
 await scenario('T06 second promotion rollback',async h=>{
  const a=h.operation(1);
  await h.operation(2).run('admission');await a.begin();
  for(const step of ['promote','commit-ack','domain-ack'])await a.run(step);
  h.inject('abort');
  assert.equal((await a.run('promote',1)).committed,false);
  await assert.rejects(a.run('promote',1),/blocked/);
 });
 for(const fault of ['revoke','loss','withhold']){
  const result={loss:'successor',revoke:'prior',withhold:'blocked'}[fault];
  await scenario('T05/08 '+fault+' '+result,async h=>{
   const a=h.operation(1),b=h.operation(2);
   await b.run('admission');await a.run('admission');
   h.inject(fault);await assert.rejects(a.run('stage'),/owner lost/);
   await assert.rejects(b.run('stage'),/blocked/);
   assert.equal(await h.resolve(),result);
   await assert.rejects(h.resolve());
   await assert.rejects(b.run('stage'),/blocked/);
  });
 }
}
