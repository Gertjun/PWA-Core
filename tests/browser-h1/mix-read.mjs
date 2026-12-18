// Private Node evidence for one terminal §86.2 investigation per fixture.
// The caller supplies the original, already replayed dispatch, never a writer claim.
import assert from 'node:assert/strict';
import {createHash,randomUUID} from 'node:crypto';
import {createProfileCatalog,physicalVaultName,sessionLockNames} from '../../js/core/h1/profile.js';
const raw=JSON.stringify,hash=x=>createHash('sha256').update(raw(x)).digest('hex');
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

export function readIds(capture,proof,session=randomUUID(),read=randomUUID()){
 const ids=new Set([capture.frontier[0],...proof.allocationProof.excludedIds,
  ...capture.sessions.map(row=>row[0]),...capture.events.slice(1).map(s=>JSON.parse(s)[12])]);
 for(const id of [session,read]){
  assert.match(id,uuid);
  assert(!ids.has(id),'identity collision');ids.add(id);
 }
 return [session,read];
}

// Distinct page/frame/realm and a non-serializable witness to the live
// owner closure. Keep these references independently of the event bytes.
export async function bindReader(observer,profiles,index,identity){
 const {page,handle}=observer,frame=page.mainFrame();
 const profile=createProfileCatalog(profiles).resolve(profiles[index]);
 const locks=sessionLockNames(profile);
 assert.equal(observer.i,index);
 const witness=await handle.evaluateHandle(api=>api.witness());
 async function check(candidate,gate){
  assert(candidate===observer&&candidate.page===page&&candidate.handle===handle&&
   page.mainFrame()===frame&&!page.isClosed()&&!frame.isDetached(),'foreign reader');
  const facts=await frame.evaluate(([api,key])=>api.attest(key),[handle,witness]);
  assert.deepEqual(facts,[profile,locks,gate,...(identity?[identity]:[])]);
  assert(!page.isClosed()&&page.mainFrame()===frame);
 }
 await check(observer,false);
 return Object.freeze({check,profile,locks});
}

// One synthetic authority, independent of the extension recorder. Only the
// exact issued object can advance the lifecycle, including across gate loss.
export function readAuthority(binding,subject,current){
 const frozen=raw(subject);
 let state='prepared',issued;
 async function live(reader,gate){
  const approved=['received','locking','scanning'].includes(state);
  assert.equal(current(approved),frozen,'stale read');
  await binding.check(reader,gate);
  assert.equal(current(approved),frozen,'stale read');
 }
 async function advance(reader,ticket,from,to,gate){
  assert(issued&&ticket===issued&&state===from,'invalid approval');
  await live(reader,gate);
  assert.equal(state,from);
  state=to;
 }
 return Object.freeze({
  async issue(reader){
   await live(reader,false);
   assert.equal(state,'prepared');
   state='issued';
   issued=Object.freeze({subject:frozen,mode:'read-only',decision:'allow'});
   return issued;
  },
  receive:(r,t)=>advance(r,t,'issued','received',false),
  beforeLock:(r,t)=>advance(r,t,'received','locking',false),
  consume:(r,t)=>advance(r,t,'locking','scanning',true),
  finish:(r,t)=>advance(r,t,'scanning','consumed',true),
  verify(ticket,description){
   assert(state==='consumed'&&ticket===issued);
   assert.equal(raw(description),frozen);
  }
 });
}

// Reconstruct the four exact events from private facts, including the complete
// object set. No reported classification or candidate digest is trusted.
export function verifyRead(bytes,subject,scan){
 return verifyEvents(bytes,subject,scan,subject.frontier);
}
function verifyEvents(bytes,subject,scan,appendFrontier){
 const {frontier,scope,intent,vs,attempt,link,session,read,prior,successor}=subject;
 const [run,,previous,count]=appendFrontier;
 const c=JSON.parse(bytes),objects=new Map(),events=[];
 let last=previous;
 function object(value){
  const key=hash(value);objects.set(key,raw(value));return key;
 }
 function expect(kind,payload){
  const e=['pwa-core','h1-mix-fixture-event',1,run,count+events.length,last,kind,
   scope,session,intent,vs,'resolve-readback',read,payload];
  events.push(raw(e));last=hash(e);
 }
 const a=object(JSON.parse(prior)),b=object(JSON.parse(successor));
 assert.notEqual(a,b);
 expect('prepare',[attempt,link,frontier,a,b]);
 assert.equal(last,subject.prepare);
 expect('approve',[last,attempt,link,session,'read-only','allow']);
 let result='blocked';
 if(scan===null){
  expect('observe',[last,attempt,link,session,'unproved',null,null,null]);
 }else{
  const [image,other]=JSON.parse(scan);
  assert.deepEqual(other.map(([v])=>v),JSON.parse(subject.foreign).map(([v])=>v));
  const registry=object(image.registry),owned=vs.map(v=>[v,object(image[physicalVaultName(v)])]);
  expect('observe',[last,attempt,link,session,'settled',registry,owned,object(other)]);
  if(raw(other)===subject.foreign){
   if(raw(image)===prior)result='prior';
   if(raw(image)===successor)result='successor';
  }
 }
 expect('resolve',[last,attempt,link,session,a,b,result]);
 assert.equal(raw(c),bytes);
 assert.deepEqual(c,{events,objects:[...objects],frontier:[run,count+3,last,count+4]});
 return result;
}

// §95.2.6 A. The original dispatch frontier D remains in prepare, while
// sequence and predecessor are taken from the actual append frontier F.
export function continuation(subject,frontier,scan){
 const {scope,intent,vs,attempt,link,session,read,prior,successor,foreign}=subject;
 const [run,,previous,count]=frontier,events=[],objects=new Map();
 let last=previous;
 const retain=value=>{objects.set(hash(value),raw(value));return hash(value);};
 function append(kind,payload){
  const event=['pwa-core','h1-mix-fixture-event',1,run,count+events.length,last,kind,
   scope,session,intent,vs,'resolve-readback',read,payload];
  events.push(raw(event));last=hash(event);
 }
 const a=retain(JSON.parse(prior)),b=retain(JSON.parse(successor));
 append('prepare',[attempt,link,subject.frontier,a,b]);
 const prepare=last;
 append('approve',[last,attempt,link,session,'read-only','allow']);
 const [image,other]=JSON.parse(scan);
 append('observe',[last,attempt,link,session,'settled',retain(image.registry),
  vs.map(v=>[v,retain(image[physicalVaultName(v)])]),retain(other)]);
 const result=raw(other)!==foreign?'blocked':raw(image)===prior?'prior':raw(image)===successor?'successor':'blocked';
 append('resolve',[last,attempt,link,session,a,b,result]);
 return {prepare,bytes:raw({events,objects:[...objects],frontier:[run,count+3,last,count+4]})};
}

// Independent reconstruction against the actual retained first quartet.
// No continuation may be interpreted as a replacement for the first read.
export function replayContinuation(first,subject,scan,bytes,candidate){
 const original=JSON.parse(first),full=JSON.parse(candidate);
 const [prepare,approve,observe,resolve]=original.events.slice(-4).map(JSON.parse);
 const dispatch=JSON.parse(original.events.at(-5));
 assert.equal(dispatch[6],'dispatch');
 assert.equal(hash(dispatch),subject.link);
 assert.deepEqual(subject.frontier,[dispatch[3],dispatch[4],subject.link,dispatch[4]+1]);
 assert.equal(prepare[11],'resolve-readback');
 assert.equal(approve[13][5],'allow');
 assert.equal(observe[13][4],'unproved');
 assert.equal(resolve[13][6],'blocked');
 assert.deepEqual(dispatch.slice(7,11),[subject.scope,dispatch[8],subject.intent,subject.vs]);
 assert.equal(dispatch[12],subject.attempt);
 assert.deepEqual(prepare[13].slice(3),[hash(JSON.parse(subject.prior)),hash(JSON.parse(subject.successor))]);
 const extension=JSON.parse(bytes);
 assert.equal(extension.events.length,4);
 const result=verifyEvents(bytes,subject,scan,original.frontier);
 const objects=new Map(original.objects);
 for(const [key,value] of extension.objects){
  if(objects.has(key))assert.equal(objects.get(key),value);
  objects.set(key,value);
 }
 assert.equal(raw(full),candidate);
 assert.deepEqual(full,{...original,events:[...original.events,...extension.events],
  objects:[...objects].sort(([a],[b])=>a<b?-1:1),frontier:extension.frontier});
 return result;
}
