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
export function readAuthority(binding,subject,current,report){
 const frozen=raw(subject);
 let state='prepared',issued;
 report?.(state,frozen);
 async function live(reader,gate){
  const approved=['received','locking','scanning'].includes(state);
  assert.equal(current(approved),frozen,'stale read');
  await binding.check(reader,gate);
  assert.equal(current(approved),frozen,'stale read');
 }
 async function advance(reader,ticket,from,to,gate){
  try{
   assert(issued&&ticket===issued&&state===from,'invalid approval');
   await live(reader,gate);
  }catch(error){
   report?.('rejected-'+from,frozen,ticket);
   throw error;
  }
  assert.equal(state,from);
  state=to;
  report?.(state,frozen,issued);
 }
 return Object.freeze({
  async issue(reader){
   await live(reader,false);
   assert.equal(state,'prepared');
   state='issued';
   issued=Object.freeze({subject:frozen,mode:'read-only',decision:'allow'});
   report?.(state,frozen,issued);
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
 if(scan===null){
  append('observe',[last,attempt,link,session,'unproved',null,null,null]);
  append('resolve',[last,attempt,link,session,a,b,'blocked']);
  return {prepare,bytes:raw({events,objects:[...objects],frontier:[run,count+3,last,count+4]})};
 }
 const [image,other]=JSON.parse(scan);
 append('observe',[last,attempt,link,session,'settled',retain(image.registry),
  vs.map(v=>[v,retain(image[physicalVaultName(v)])]),retain(other)]);
 const result=raw(other)!==foreign?'blocked':raw(image)===prior?'prior':raw(image)===successor?'successor':'blocked';
 append('resolve',[last,attempt,link,session,a,b,result]);
 return {prepare,bytes:raw({events,objects:[...objects],frontier:[run,count+3,last,count+4]})};
}

// Structural counterprobes only. The two extra attempts are hypothetical,
// never issued tickets or submitted for publication.
export function probeBlockedHistory(original,old,blocked){
 const records=[[old,blocked]];
 let frontier=JSON.parse(blocked).frontier;
 for(let i=0;i<2;i++){
  const subject={...old,session:randomUUID(),read:randomUUID()};
  const {prepare,bytes}=continuation(subject,frontier,null);
  records.push([{...subject,prepare},bytes]);
  frontier=JSON.parse(bytes).frontier;
 }
 const verify=rows=>{
  let f=JSON.parse(original).frontier;
  const ids=new Set();
  for(const [subject,bytes] of rows){
   const {session,read,prepare}=subject;
   assert.deepEqual(subject,{...old,session,read,prepare});
   for(const id of [session,read]){
    assert.match(id,uuid);
    assert(!ids.has(id));
    ids.add(id);
   }
   assert.equal(verifyEvents(bytes,subject,null,f),'blocked');
   f=JSON.parse(bytes).frontier;
  }
  assert.deepEqual(f,frontier);
 };
 verify(records);
 for(const i of records.keys()){
  const copy=records.slice();
  copy.splice(i,1);
  assert.throws(()=>verify(copy),assert.AssertionError);
  for(let j=0;j<4;j++){
   const changed=structuredClone(records),q=JSON.parse(changed[i][1]);
   q.events.splice(j,1);
   changed[i][1]=raw(q);
   assert.throws(()=>verify(changed),assert.AssertionError);
  }
 }
 assert.throws(()=>verify([records[0],records[2],records[1]]),assert.AssertionError);
 assert.throws(()=>verify([...records,records[2]]),assert.AssertionError);
 verify(records);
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

// Private evidence audit. The caller retains the original native observations
// outside the candidate, including the full barrier result and B identity.
// An approved read or a self-consistent extension alone is insufficient.
export function auditSettlement(first,proof,facts,witness,realmId){
 const {previous,barrier,foreignOwner,scan,receipt,terminal,original,prefix,log,unproved,blocked}=facts;
 const {description,record,bytes,candidate,ticket,authority}=proof;
 const base=JSON.parse(first),F=base.frontier,D=JSON.parse(original).frontier;
 const old=JSON.parse(unproved),dispatch=JSON.parse(base.events.at(-5));
 const link=hash(dispatch),identity=[description.session,description.read,link,F[2]];
 assert.equal(raw(base),first);
 assert.equal(raw(JSON.parse(original)),original);
 assert.equal(raw(JSON.parse(previous)),previous);
 assert.equal(previous,raw([D,F,blocked,unproved,original,prefix,log]));
 assert.deepEqual(base.events.slice(0,-4),JSON.parse(original).events);
 assert.deepEqual(base.events.slice(-4),JSON.parse(blocked).events);
 assert.equal(verifyRead(blocked,old,null),'blocked');
 assert.deepEqual(old.frontier,D);
 assert.equal(old.link,link);
 assert.equal(description.link,link);
 assert.deepEqual(description,{...old,session:identity[0],read:identity[1],prepare:description.prepare});
 const seen=new Set([F[0],...base.sessions.map(row=>row[0]),
  ...base.events.map(JSON.parse).flatMap(e=>[e[8],e[12]])]);
 for(const id of [identity[0],identity[1],barrier[0]]){
  assert.match(id,uuid);
  assert(!seen.has(id),'reused read identity');
  seen.add(id);
 }
 authority.verify(ticket,description);
 assert.equal(receipt,raw([F,identity,ticket]));
 assert.equal(proof.scan,scan);
 const [own,other]=JSON.parse(scan);
 assert.equal(raw(other),old.foreign);
 const name=dispatch[13][1];
 // The controller captured the native transaction before closing the
 // writer. Check its actual target, CAS prestate and completed requests.
 const nativeLog=JSON.parse(log);
 assert.deepEqual(nativeLog.slice(-3),[unproved,null,blocked]);
 const [nativeLink,target,tx]=JSON.parse(nativeLog.at(-4));
 assert.equal(nativeLink,link);
 assert.equal(target,name);
 assert.equal(tx.outcome,terminal);
 assert.equal(tx.requests,dispatch[13][2].length);
 assert.deepEqual(tx.image,JSON.parse(old.prior)[name]);
 assert(!tx.revoked||terminal==='abort');
 assert(typeof witness==='string','missing settlement witness');
 const [owner,scope,intent,vaults,transaction,reads,binding]=JSON.parse(witness);
 assert.deepEqual(binding,identity);
 assert.deepEqual(foreignOwner,owner,'unobserved B owner');
 assert.equal(raw(barrier),transaction,'unobserved transaction');
 assert.equal(barrier[0],realmId,'realm transaction mismatch');
 assert.deepEqual(reads,[raw(other),raw(other)]);
 assert.deepEqual(other.map(([v])=>v),vaults);
 const admissions=base.events.map(JSON.parse).filter(e=>e[6]==='dispatch'&&e[8]===owner[0]&&e[11]==='admission');
 assert.equal(admissions.length,1);
 assert.deepEqual(admissions[0].slice(7,11),[scope,owner[0],intent,vaults]);
 const otherSession=base.sessions.find(([id])=>id===foreignOwner[0]);
 assert.deepEqual(otherSession?.[1],scope);
 assert.equal(otherSession?.[2],foreignOwner[1]);
 assert.notDeepEqual(otherSession[1],dispatch[7]);
 assert.deepEqual(barrier,[barrier[0],name==='registry'?'pwa-core-h1-v1-registry':name,
  1,Object.keys(JSON.parse(old.prior)[name]),1,'complete',own[name]]);
 const result=replayContinuation(first,description,scan,bytes,candidate);
 assert(['abort','complete'].includes(terminal));
 if(result!=='blocked')assert.equal(result,terminal==='abort'?'prior':'successor','contradictory settlement');
 assert.equal(proof.result,result);
 assert.equal(record,raw([hash(previous),link,F,identity,description,barrier,scan,
  foreignOwner,bytes,JSON.parse(candidate).frontier,result,'consumed']),'settlement record mismatch');
 return result;
}
