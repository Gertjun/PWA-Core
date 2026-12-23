import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createProfileCatalog,sessionLockNames} from '../../js/core/h1/profile.js';
import {compareCategories,evidenceFields} from './mix-transition-host.js';
import {requireCapacity} from './mix-r3.mjs';

export const sha=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
export const orders=Object.freeze(['AB','BA','stale']);
export const applicable=pos=>pos.phase==='admission'?['BA']:orders;
const digest=x=>assert.match(x,/^[a-f0-9]{64}$/);

// Missing observations can never promote a row. A malformed observation
// fails separately, even if another order has not yet been supplied.
export function classify(pos,row,records){
 const missing=new Set(applicable(pos));
 const key=row.key,baseline=pos.id+'/'+row.outcome+'/intact';
 const evidence=[];
 for(const {trial:r,control:c,controlHash} of records){
  assert(missing.delete(r.order),'duplicate or impossible order');
  assert.equal(r.key,key);
  assert.equal(c.key,baseline);
  assert.equal(sha(c),controlHash);
  assert.notEqual(c.context,r.context);
  assert.equal(c.refusal,false);
  assert.equal(c.originalDB,true);
  assert.equal(c.after,c.baseline);
  assert.equal(c.baseline,c.final);
  assert.equal(c.recoveryWrites,0);
  assert.equal(c.unauthorizedWrites,0);
  assert.equal(c.recoveryDispatches,0);
  if(r.unreachable){
   assert.equal(r.after,c.after);
   assert.equal(r.originalDB,true);
   assert.equal(r.order,c.order);
   assert.equal(r.dispatches,c.dispatches);
   assert.equal(r.recoveryWrites,0);
   const {rows,unreachable}=r.unreachable;
   const index=['own-index','foreign-index'].includes(row.challenge);
   assert(index||['missing-artifact','retained-artifact'].includes(row.challenge),'invalid N/A');
   const present=index?row.control==='unexpected':row.challenge==='retained-artifact';
   assert.equal(unreachable,present?'present':'absent');
   if(index){
    const absent=row.challenge==='own-index'&&(row.outcome==='abort'?pos.phase==='admission':
     ['retire','abandon-retire'].includes(pos.phase));
    assert.equal(present,!absent);
    assert(row.control);
   }
   const stores=index?['unresolved-index']:row.control?[row.control==='stage'?'staged-candidate':'receipt']:
    ['staged-candidate','receipt'];
   assert.equal(rows.length,stores.length*(index||pos.mode!=='group2'?1:2));
   for(const [db,k,count,key] of rows){
    assert(stores.includes(k)&&Number.isSafeInteger(count)&&count>=0);
    assert.equal(count>0,present);
    const image=c.inventory.find(([n,s])=>db===n&&s===k);
    assert.equal(index?Number(image[2].includes(key)):image[2],count);
   }
   evidence.push({order:r.order,na:unreachable,trial:sha(r),controlHash});
   continue;
  }
  for(const name of ['order','before','after','seed','lead','dispatches','targetEvent','delta','writes'])
   assert.deepEqual(r[name],c[name],name);
  for(const x of [c,r]){
   digest(x.context);
   for(const k of ['before','after','baseline','final'])digest(x[k]);
   assert.equal(x.originalDB,true);
   assert.equal(x.seed,3);
   assert.equal(x.dispatches,pos.at+pos.prefix.length+2);
   assert.equal(x.stale.length,Number(x.order==='stale'));
   assert.equal(x.before===x.after,row.outcome==='abort');
   assert.equal(x.delta.length===0,row.outcome==='abort');
   assert(x.targetEvent>0&&x.writes.length>0);
   assert.equal(x.measuredWrites,x.writes.length);
   assert.deepEqual(x.dbDiff,{target:x.delta,intervention:x.intervention,recovery:[]});
   assert.equal(x.final,x.baseline);
   assert.equal(x.recoveryDispatches,0);
   assert.equal(x.recoveryWrites,0);
   assert.equal(x.unauthorizedWrites,0);
   const blocked=row.outcome==='unproved'||(x===r&&row.challenge!=='intact');
   assert.equal(x.first,blocked?'blocked':row.outcome==='abort'?'prior':'successor');
   assert.equal(x.firstDeviation,blocked?x.resolveEvent:null);
   const refusal=x===r&&['original','attestation','owner','gate','frontier','target'].includes(row.challenge);
   assert.equal(x.refusal,refusal);
   if(x.contradiction){
    assert(blocked&&!refusal&&row.outcome!=='unproved');
    assert.deepEqual(JSON.parse(x.contradiction).slice(1),row.outcome==='abort'?['abort','successor']:['complete','prior']);
   }
   assert.equal(x.resolveEvent,x.targetEvent+(refusal||x.contradiction?0:4));
   assert(x.accounting.every(b=>['reserve','dispatch'].includes(b.point)));
   assert.equal(x.accounting.filter(b=>b.point==='dispatch').length,x.dispatches);
   // Genesis and binding are booked once, before every other obligation.
   assert.equal(x.accounting.filter(b=>b.point==='reserve').length,x.dispatches+x.stale.length+1);
   assert.deepEqual(x.accounting.map(b=>b.step==='genesis'),x.accounting.map((_,i)=>i===0));
   assert.deepEqual(x.accounting[0].points.map(p=>p[0]),['genesis','binding']);
   assert.deepEqual(x.accounting[0].points.at(-1)[2],[0,0,0,0]);
   const attempts=new Map(),dispatched=new Set();
   for(const b of x.accounting){
    digest(b.binding);
    assert.equal(b.masks,15);
    assert.equal(b.branches.length,b.step==='genesis'?1:exits.length);
    assert(b.points.length);
    requireCapacity(b.peak);
    if(b.point==='reserve'){
     assert(!attempts.has(b.binding));
     attempts.set(b.binding,b);
    }else{
     assert(!dispatched.has(b.binding));
     dispatched.add(b.binding);
     const reservation=attempts.get(b.binding);
     assert(reservation);
     assert.deepEqual(b.peak,reservation.peak);
     assert.deepEqual(b.points,reservation.points);
     assert.deepEqual(b.branches,reservation.branches);
     assert(b.points.some(p=>p[0]==='dispatch'));
    }
    for(const [kind,actual,remaining,delta,from,to,gate,oldBytes,newBytes,detail] of b.points){
     digest(from);digest(to);
     assert(Number.isSafeInteger(oldBytes)&&Number.isSafeInteger(newBytes)&&oldBytes>0&&newBytes>0);
     assert.equal(delta,newBytes-oldBytes);
     if(['reserve','prepare','dispatch','observe','integrate'].includes(kind))
      assert(Number.isSafeInteger(gate)&&gate>0);
     requireCapacity(actual,b.peak);
     if(detail){
      assert.equal(detail.delta,delta);
      assert(detail.measured<=detail.predicted&&detail.delta<=detail.predictedAppend&&detail.rows<=detail.predictedRows,'underestimate');
      assert.equal(detail.seal,b.seal);
      compareCategories(b.limits,detail.actual);
      assert.deepEqual(remaining,detail.rest.reduce((v,[,r])=>v.map((x,k)=>Math.max(x,r[k])),[0,0,0,0]));
      requireCapacity(actual.map((x,k)=>x+remaining[k]),b.peak);
     }else assert.deepEqual(remaining,b.peak.map((v,i)=>v-actual[i]));
    }
   }
   const terminal=x.accounting.at(-1).points.map(p=>p[0]);
   const suffix=x.contradiction?['dispatch','investigate','authority','settle','contradiction']:refusal?['dispatch','investigate','refusal']:
    ['dispatch','investigate','authority','settle','integrate','read'];
   assert.deepEqual(terminal.slice(-suffix.length),suffix);
  }
  assert.equal(c.baseline,c.after);
  assert.deepEqual(c.intervention,[]);
  if(row.challenge==='intact'&&!row.control)assert.equal(r.after,r.baseline);
  else assert.equal(r.probe,row.control??row.challenge);
  if(['own','foreign','mixed','own-index','foreign-index','retained-artifact','missing-artifact'].includes(row.challenge)){
   assert.equal(r.intervention.length,row.challenge==='mixed'?2:1);
   assert.notEqual(r.after,r.baseline);
  }
  evidence.push({order:r.order,trial:sha(r),controlHash,firstDeviation:r.firstDeviation,
   dbDiff:r.dbDiff,dispatches:r.dispatches,measuredWrites:r.measuredWrites});
 }
 return missing.size?{status:'NOT RUN',reason:'missing trial/control '+[...missing].join(','),evidence}:
  evidence.every(e=>e.na)?{status:'N/A',reason:evidence[0].na,evidence}:
  {status:'PASS',reason:null,evidence};
}

// D-03. Independent reconstruction of all retained evidence. The inputs are
// the published events, the observed IndexedDB requests with their native
// terminal, and the ticket transitions as they happened. The measurement is
// only the subject of the comparison. inventory(), privateState() and the
// forecast are never read here.
const raw=JSON.stringify,digestOf=x=>createHash('sha256').update(raw(x)).digest('hex');
const database=v=>'pwa-core-h1-v1-vault:'+v;
const recoveryKinds=new Set(['investigate','refusal','authority','settle','contradiction','integrate','read']);
const published=new Set(['reserve','prepare','approve','dispatch','observe','integrate']);
// Categories which no measuring point on the booked route can fill.
export const alwaysEmpty=Object.freeze(['samples','investigation']);
const bareValues=new Set(['null','[]']);
function compareKeys(a,b){
 if(!Array.isArray(a)||!Array.isArray(b)){
  assert(typeof a==='string'&&typeof b==='string','unsupported key');
  return a<b?-1:a>b?1:0;
 }
 for(let i=0;i<Math.min(a.length,b.length);i++){
  const n=compareKeys(a[i],b[i]);
  if(n)return n;
 }
 return a.length-b.length;
}
function applyRequest(image,[store,method,key,value]){
 const rows=image[store];
 assert(Array.isArray(rows),'unknown store '+store);
 const i=rows.findIndex(([k])=>compareKeys(k,key)===0);
 if(method==='add')assert(i<0,'add on present key');
 if(i>=0)rows.splice(i,1);
 if(method!=='delete')rows.push([key,value]);
 rows.sort(([a],[b])=>compareKeys(a,b));
}
// Labels of the controller's read mismatch probe, from the scan alone.
function mismatchLabels(image,others){
 const labels=[];
 for(const [name,db] of [...Object.entries(image),...others.map(([v,x])=>[database(v),x])])
  for(const [store,rows] of Object.entries(db))for(const [i,row] of rows.entries()){
   const add=kind=>labels.push([name==='registry'?name:name.slice(-4),store,i,kind]);
   add('missing');add('wrong key');
   if(rows.some(r=>r[1]!==row[1]))add('swapped value');
  }
 return labels;
}
// The order in which evidence must be measured, written down apart from the
// host. Skipping, repeating or reordering one of these points is a failure.
const appends=['prepare','approve','dispatch'],sent=['prepared','issued','rejected-issued','rejected-issued','received',
 'rejected-issued','locking','scanning'].map(s=>'ticket '+s);
function protocol(id,allocated,stale){
 if(id==='bound')return ['genesis','binding'];
 const [terminal,way]=id.split('/'),head=['swap',...(allocated?['reserve']:[])],lost=[...head,...appends,'investigate'];
 if(!way)return id==='not-dispatched'?[...head,'prepare','approve','observe']:
  [...head,...appends,'observe',...(id.startsWith('unknown')?[]:['readback']),...(stale&&id==='complete'?['stale-observe']:[])];
 if(way==='refusal')return [...lost,'refusal'];
 const read=[...lost,sent[0],'authority',...sent.slice(1),...(way==='unproved'?[]:['scan','repeat']),'ticket consumed','settle'];
 return way==='contradiction'?[...read,'contradiction','ticket rejected-locking']:
  [...read,'ticket rejected-locking','quartet','integrate','read'];
}
const exits=['not-dispatched','abort','complete','unknown-abort','unknown-complete',
 ...['abort','complete'].flatMap(t=>['refusal','unproved','read','drift','contradiction'].map(w=>t+'/'+w))].sort();
const intermediates=label=>label.startsWith('ticket ')||['scan','repeat','quartet'].includes(label);
export function reconstruct(timeline,final,check=()=>{}){
 const end=JSON.parse(final),finalEvents=end.events.map(s=>JSON.parse(s));
 const genesis=finalEvents[0],[profiles,,registryDigest,genesisVaults,staticIds]=genesis[13],run=genesis[3];
 const table=new Map(end.objects);
 for(const [h,s] of end.objects)assert.equal(createHash('sha256').update(s).digest('hex'),h);
 const registryName='pwa-core-h1-v1-registry';
 const find=(attempt,kind)=>finalEvents.find(e=>e[12]===attempt&&e[6]===kind);
 // Before the first session the database images exist only as genesis
 // objects. The observed creation must install exactly these.
 const live=Object.fromEntries([[registryName,JSON.parse(table.get(registryDigest))],
  ...genesisVaults.map(([v,h])=>[database(v),JSON.parse(table.get(h))])]);
 const installed=raw([live[registryName],...genesisVaults.map(([v])=>[v,live[database(v)]])]);
 const before=new Map(),written=new Map(),starts=new Map(),dispatched=new Map(),opened=new Set();
 const log=[],checks=[],tickets=[],copies=[],observations=[],points=[],readers=[];
 let first=null,current=null,altering=null,lost=null,lastWriter=null,lastCapture=null,inspected=false,settled=null;
 let consumed=false,frozen=null,conflict=null,book=null,serial=0,gate=null,generation=null,lease=null,investigated=false;
 const copy=x=>structuredClone(x);
 const imageOf=(vs,db=live)=>Object.fromEntries([...[...vs].reverse().map(v=>[database(v),db[database(v)]]),['registry',db[registryName]]]);
 const others=(vs,db=live)=>genesisVaults.map(([v])=>v).filter(v=>!vs.includes(v)).map(v=>[v,db[database(v)]]);
 const modelOf=db=>raw([db[registryName],...genesisVaults.map(([v])=>[v,db[database(v)]])]);
 const nameOf=n=>n==='registry'?registryName:n;
 const digits=v=>v.map(n=>String(n).padStart(9,'0')),zeroes=()=>[digits([0,0,0,0]),digits([0,0,0,0])];
 const numbers=s=>s.match(/.{9}/g).map(Number);
 function advanceImage(image,name,delta){
  const next=copy(image);
  for(const [store,key,,value] of delta)applyRequest(next[name],[store,value===null?'delete':'put',key,value]);
  return next;
 }
 function read(capture,published=true){
  const c=JSON.parse(capture);
  assert.equal(raw(c),capture);
  const events=c.events.map(s=>JSON.parse(s));
  // The chain is recomputed from the events alone. A measured history is
  // also a prefix of the final original.
  if(published)assert.deepEqual(c.events,end.events.slice(0,c.events.length),'foreign event');
  let previous=null;
  for(const [i,e] of events.entries()){
   assert.equal(e[4],i);assert.equal(e[5],previous);
   previous=digestOf(e);
  }
  assert.deepEqual(c.frontier,[run,events.length-1,previous,events.length]);
  for(const [h,s] of c.objects){
   if(published)assert.equal(table.get(h),s);
   else assert.equal(createHash('sha256').update(s).digest('hex'),h);
  }
  return {c,events};
 }
 const genesisPrefix=(c,keep)=>Object.fromEntries(Object.entries(c).map(([k,v])=>[k,k==='events'?c.events.slice(0,1):
  k==='frontier'?[run,0,digestOf(genesis),1]:k==='checks'?[]:k==='objects'?c.objects.filter(([h])=>keep.has(h)):v]));
 {
  const keep=new Set([registryDigest,...genesisVaults.map(([,h])=>h)]);
  first=lastCapture=raw(genesisPrefix(end,keep));
 }
 const allocationHost=()=>{const {sessions,checks:_,...rest}=JSON.parse(first);return rest;};
 function quartet(){
  const i=finalEvents.findIndex(e=>e[11]==='resolve-readback');
  return i<0?null:finalEvents.slice(i,i+4);
 }
 const vectorOf=(events,c,bytes)=>[events.reduce((n,e)=>n+(e[6]==='allocate'?e[13][0].filter(r=>r[1]==='intent').length:0),0),
  events.length,c.objects.length,bytes];
 // The cost book, rebuilt from its sealed text and the measured points.
 const bookRow=b=>[b.binding,b.sealed,b.seal,...digits(b.peak),...digits(b.ceiling),b.near,
  b.branches.map(({id})=>b.live.has(id)?String(b.live.get(id)+1).padStart(2,'0'):'--').join(''),b.attempt,b.step,b.route,b.window,b.digest,b.scanning];
 const bookText=b=>raw([bookRow(b),b.stale?bookRow(b.stale):null]);
 let planned=[];
 function planText(b){
  const plan=b.plan,stale=b.stale?.plan??null;
  if(planned[0]!==plan||planned[1]!==stale)planned=[plan,stale,raw([plan,stale])];
  return planned[2];
 }
 function place(b,list){
  b.live=new Map(list);
  const near=list.flatMap(([id,at])=>b.branches.find(x=>x.id===id).points.slice(Math.max(0,at),at+2));
  if(near.length)b.near=digits(near[0].cost.map((_,k)=>Math.max(...near.map(p=>p.cost[k])))).join('');
 }
 function openBook({binding,seal,sealed,plan,row}){
  assert.equal(digestOf(sealed),seal,'changed forecast');
  const [branches,windows]=JSON.parse(sealed),next={binding,seal,sealed,plan,window:null,stale:null,open:null,route:null,digest:null,scanning:0,
   attempt:null,step:'genesis',ledger:[binding,...zeroes()],windows:new Map(windows),
   branches:branches.map(([id,list])=>({id,points:list.map(([label,mid,digest,cost,vector])=>
    ({label,mid:!!mid,digest,cost:numbers(cost),vector:numbers(vector)}))}))};
  let payload=genesis[13],intent=null,frontier=JSON.parse(first).frontier,granted=0;
  if(book){
   const paths=checkPlan(plan),{c,events}=paths.dispatch,event=next.event=events.at(-1);
   next.digest=digestOf(raw(c));
   next.attempt=event[12];next.step=event[11];next.prepare=events.at(-3);next.objects=new Map(c.objects);
   payload=event[13];intent=event[9];frontier=JSON.parse(lastCapture).frontier;granted=gate;
   // A suspended stage of the other owner stays open below this book.
   const waiting=book.step==='stage'&&JSON.parse(JSON.parse(lastCapture).events.at(-1));
   if(waiting&&waiting[6]==='approve'&&waiting[12]===book.attempt&&waiting[13][2]==='allow'){
    next.stale=book;next.open=book.ledger;next.route='stage/registry/'+next.step+'/stale';
   }
   assert.deepEqual(next.branches.map(b=>b.id).sort(),exits,'incomplete branches');
   next.allocated=paths.allocated;
   source(next);
  }else assert.deepEqual([plan,next.branches.map(b=>b.id)],[null,['bound']]);
  assert.equal(binding,digestOf([run,intent,next.attempt,frontier,++serial,granted,digestOf(payload)]),'foreign booking');
  for(const {id,points:list} of next.branches){
   assert.deepEqual(list.map(p=>p.label),protocol(id,next.allocated,!!next.stale),'missing point in '+id);
   for(const p of list){
    assert.equal(p.mid,intermediates(p.label));
    assert.equal(p.vector[3],p.cost.reduce((a,b)=>a+b,p.cost.length-1));
   }
  }
  next.peak=next.branches.flatMap(b=>b.points).reduce((v,p)=>v.map((n,k)=>Math.max(n,p.vector[k])),[0,0,0,0]);
  next.ceiling=next.peak;
  assert.deepEqual([row.peak,row.step,row.attempt,row.route],[next.peak,next.step,next.attempt,next.route]);
  next.replaced=book&&!next.stale?bookText(book):null;
  place(next,next.branches.map(b=>[b.id,-1]));
  book=next;
 }
 // Predicted captures. Each is a linked extension of the last original
 // and each exit is present. Published ones are compared at their point.
 function checkPlan([start,captures,routes]){
  assert.equal(start,lastCapture,'forecast from another original');
  const byDigest=new Map(captures.map(s=>[digestOf(s),s])),found={};
  assert.equal(byDigest.size,captures.length);
  const used=new Set();
  for(const [id,list] of routes){
   let last=JSON.parse(start);
   const kinds=[];
   for(const h of list){
    used.add(h);
    const {c,events}=read(byDigest.get(h),false);
    assert.deepEqual(c.events.slice(0,-1),last.events);
    assert.deepEqual(c.sessions,last.sessions);
    assert(last.objects.every(([k])=>c.objects.some(([x])=>x===k)));
    kinds.push(events.at(-1)[6]);last=c;
    if(id==='complete'&&kinds.at(-1)==='dispatch')found.dispatch={c,events};
   }
   const [,...rest]=kinds,plain=kinds[0]==='allocate'?rest:kinds;
   found.allocated=kinds[0]==='allocate';
   assert.deepEqual(plain,id==='not-dispatched'?['prepare','approve','observe']:[...appends,'observe']);
   assert.equal(JSON.parse(last.events.at(-1))[13][1],id);
  }
  assert.deepEqual(routes.map(([id])=>id).sort(),['abort','complete','not-dispatched','unknown']);
  assert.equal(used.size,captures.length);
  return found;
 }
 function source(b){
  const p=b.prepare[13],e=b.event,object=h=>JSON.parse(b.objects.get(h));
  if(b.step!=='admission'||p.length!==19)return;
  assert(!observations.some(([id])=>id===e[9]));
  const preview=object(p[9]),snapshot=object(p[5]),[,id,op,revision]=preview;
  const row=live[database(e[10][0])]['vault-record'][0][1];
  assert.equal(row.revision,revision);
  observations.push([id,{marker:object(p[7]),preview,session:e[8],epoch:p[16]}]);
  copies.push([id,raw([object(p[8]),id,op,revision,row.migrationId,[...staticIds].sort()[5+copies.length],'preserved-independent-copy',snapshot])]);
 }
 // Branches which the next point keeps possible.
 function options(label,mid,capture){
  const q=label==='integrate'&&quartet(),result=q&&q[3][13][6];
  return [...book.live].flatMap(([id,at])=>{
   const list=book.branches.find(b=>b.id===id).points,p=list[at+1];
   if(!p||p.label!==label||p.mid!==mid||p.digest!==null&&p.digest!==digestOf(capture))return [];
   if(q&&id!==(q[2][13][4]==='unproved'?id.split('/')[0]+'/unproved':result==='prior'?'abort/read':
    result==='successor'?'complete/read':id.split('/')[0]+'/drift'))return [];
   return [{id,at:at+1,point:p,tail:list.slice(at+2)}];
  });
 }
 for(const entry of timeline){
  if(entry.db){
   const {name,requests,outcome,version}=entry.db;
   if(version){
    const image=Object.fromEntries(entry.db.stores.map(k=>[k,[]]));
    for(const r of requests)applyRequest(image,r);
    assert.deepEqual(image,Object.fromEntries(Object.entries(live[name])),'installed image differs from genesis');
    assert(!opened.has(name));opened.add(name);
    if(opened.size===3)log.push(raw(imageOf(profiles[1].domains.map(d=>d.vaultId))));
    continue;
   }
   const attempt=lastWriter;
   if(attempt&&!written.has(attempt)){
    // The writer's own transaction. Its request list must be the delta.
    const d=find(attempt,'dispatch'),[,target,delta]=d[13];
    assert.equal(name,nameOf(target));
    assert.deepEqual(requests.map(([s,,k,v])=>[s,k,v??null]),delta.map(([s,k,,v])=>[s,k,v]));
    const observed=find(attempt,'observe');
    log.push(raw([digestOf(d),target,{image:copy(live[name]),outcome,requests:requests.length,revoked:outcome==='abort'&&!observed}]));
    before.set(attempt,copy(live));
    written.set(attempt,outcome);
    if(!observed)lost=attempt;
   }else assert(altering,'unexplained database write '+name);
   if(outcome==='complete')for(const r of requests)applyRequest(live[name],r);
   continue;
  }
  if(entry.gate!==undefined){gate=entry.gate;continue;}
  if(entry.generation!==undefined){generation=entry.generation;continue;}
  if(entry.reader){readers.push(entry.reader);continue;}
  if(entry.alter){
   const vs=find(lost,'dispatch')[10];
   if(entry.alter.done){
    const [kind,baseline]=altering;
    if(kind!=='both'&&!entry.alter.unreachable){
     checks.push(['synthetic setup',kind,written.get(lost),1,digestOf(baseline),digestOf([imageOf(vs),others(vs)])]);
    }
    altering=null;
   }else altering=[entry.alter.kind,copy([imageOf(vs),others(vs)])];
   continue;
  }
  if(entry.ticket){
   const [state,subject,ticket]=entry.ticket;
   tickets.push(raw([state,subject,ticket??undefined]));
   if(state==='prepared'){assert.equal(frozen,null);frozen=subject;}
   current=ticket??subject;
   if(ticket)assert.deepEqual(ticket,{subject:frozen,mode:'read-only',decision:'allow'});
   continue;
  }
  if(entry.inspected){
   if(!inspected)checks.push(freshNote());
   inspected=true;
   continue;
  }
  if(entry.forecast){
   if(entry.forecast.point==='reserve')openBook(entry.forecast);
   else assert.deepEqual([entry.forecast.binding,entry.forecast.seal,entry.forecast.plan],[book.binding,book.seal,book.plan]);
   continue;
  }
  if(entry.booked){
   const p=points.at(-1),{binding,kind,current:now,remaining,ceiling,seal}=entry.booked;
   assert.deepEqual([binding,kind,seal],[book.binding,p.kind,book.seal],'append before its forecast');
   assert.deepEqual(now,p.vector,'booked total differs from reconstructed evidence');
   const possible=options(p.stale?'stale-observe':p.kind,false,p.capture);
   assert(possible.length);
   // The remaining obligation follows from the sealed text and the own
   // measurement, never from the reported numbers.
   const rest=possible.flatMap(o=>o.tail).reduce((v,x)=>v.map((n,k)=>Math.max(n,x.vector[k])),now).map((n,k)=>n-now[k]);
   assert.deepEqual(remaining,rest,'remaining obligation');
   book.ledger=[binding,digits(now),digits(rest)];
   book.ceiling=now.map((n,k)=>n+rest[k]);
   assert.deepEqual(ceiling,book.ceiling,'remaining ceiling');
   const next=possible.filter(o=>o.tail.length);
   place(book,next.map(o=>[o.id,o.at]));
   if(kind==='dispatch'||!next.length)book.plan=null;
   if(!next.length)book.window=possible.filter(o=>evidenceFields.every((k,i)=>p.actual[k]<=o.point.cost[i]))
    .reduce((a,b)=>b.point.vector[3]<a.point.vector[3]?b:a).id;
   if(p.stale){
    const a=book.stale;
    place(a,[]);a.plan=null;a.ledger=[a.binding,digits(now),digits([0,0,0,0])];
    checks.push(['stale approval burned',p.attempt,p.approval,digestOf(live[registryName])]);
   }
   if(kind==='read'){
    const {session,read:id}=JSON.parse(frozen);
    checks.push(['F3 bound read / copy, foreign, reuse and rehashed owner rejected',session,id]);
   }
   if(published.has(kind))lastCapture=p.capture;
   continue;
  }
  if(!entry.point)continue;
  assert(book,'measured before any booking');
  assert.equal(entry.point.binding,book.binding);
  if(entry.point.window){
   const point=expectWindow(entry.point);
   check(point);
   continue;
  }
  const point=expectPoint(entry.point);
  check(point);
  points.push(point);
  if(point.mid){
   const next=options(point.kind,true,point.capture);
   place(book,next.map(o=>[o.id,o.at]));
  }
 }
 // A started recovery must reach the end of its protocol.
 if(investigated&&!timeline.refused)assert([...book.live].every(([id,at])=>at===book.branches.find(b=>b.id===id).points.length-1),
  'missing point after '+points.at(-1).kind);
 function freshNote(){return ['fresh full P',...recoveryOwner(),quartet().at(-1)[13][6]];}
 // The recovery owner has the scope of the lost writer, another session
 // and no event before the loss.
 function recoveryOwner(){
  const d=find(lost,'dispatch'),used=new Set(finalEvents.slice(1,d[4]+1).map(e=>e[8]));
  const rows=end.sessions.filter(([id,scope])=>raw(scope)===raw(d[7])&&!used.has(id));
  assert.equal(rows.length,1);
  return [rows[0][0],rows[0][2]];
 }
 // Subject and unpublished quartet of one read, from the lost dispatch,
 // the database before the write and the identity given to the reader.
 function reading(scan){
  const d=find(lost,'dispatch'),link=digestOf(d),pre=before.get(lost),vs=d[10];
  const {index,identity}=readers.find(r=>r.reader);
  assert.deepEqual(identity.slice(0,3),[...recoveryOwner(),link]);
  assert.equal(new Set(identity).size,5);
  const [,,,session,id]=identity,profile=createProfileCatalog(profiles).resolve(profiles[index]);
  assert.deepEqual([profile.scopeId,profile.profileId,profile.roleId],d[7]);
  const prior=imageOf(vs,pre),h0=raw(prior),h1=raw(advanceImage(prior,d[13][1],d[13][2]));
  const frontier=[run,d[4],link,d[4]+1],a=digestOf(JSON.parse(h0)),b=digestOf(JSON.parse(h1)),events=[];
  let last=link;
  const add=(kind,payload)=>{
   const e=['pwa-core','h1-mix-fixture-event',1,run,d[4]+1+events.length,last,kind,d[7],session,d[9],vs,'resolve-readback',id,payload];
   events.push(raw(e));last=digestOf(e);return last;
  };
  const prepare=add('prepare',[d[12],link,frontier,a,b]);
  const approval=add('approve',[prepare,d[12],link,session,'read-only','allow']);
  const objects=new Map([[a,h0],[b,h1]]),keep=x=>{objects.set(digestOf(x),raw(x));return digestOf(x);};
  const subject={frontier,scope:d[7],intent:d[9],vs,attempt:d[12],link,session,read:id,prior:h0,successor:h1,profile,
   locks:sessionLockNames(profile),prepare,foreign:raw(others(vs,pre))};
  let result='blocked',seen=['unproved',null,null,null];
  if(scan){
   const [image,other]=JSON.parse(scan);
   seen=['settled',keep(image.registry),vs.map(v=>[v,keep(image[database(v)])]),keep(other)];
   if(raw(other)===subject.foreign)result=raw(image)===h0?'prior':raw(image)===h1?'successor':'blocked';
  }
  const observed=add('observe',[approval,d[12],link,session,...seen]);
  const closed=add('resolve',[observed,d[12],link,session,a,b,result]);
  return {d,link,index,identity,profile,subject,events,objects:[...objects],result,closed,
   physical:genesisVaults.map(([v])=>[v,digestOf(pre[database(v)])]),
   bytes:raw({events,objects:[...objects],frontier:[run,d[4]+4,closed,d[4]+5]})};
 }
 function finish(p,expected,more){
  const {c,events}=read(p.capture),actual={};
  for(const [k,v] of Object.entries(expected))actual[k]=k==='capture'?Buffer.byteLength(v):k==='log'?Buffer.byteLength(v):Buffer.byteLength(raw(v));
  const bytes=Object.values(actual).reduce((a,b)=>a+b,Object.keys(actual).length-1);
  return {expected,actual,vector:vectorOf(events,c,bytes),measured:{log:p.log,capture:p.capture,...p.slots},sizes:p.actual,...more};
 }
 function expectPoint(p){
  const {label:kind,mid,capture}=p,{c,events}=read(capture),e=events.at(-1),b=book;
  // An append extends the last original by exactly its own events. Every
  // other point must show that last original itself.
  if(published.has(kind)&&!mid){
   assert.deepEqual(c.events.slice(0,kind==='integrate'?-4:-1),JSON.parse(lastCapture).events,'skipped original');
  }else assert.equal(capture,lastCapture,'outdated original at '+kind);
  const latest=points.at(-1),repeated=latest&&!mid&&!latest.mid&&latest.kind===kind&&latest.capture===capture;
  if(['genesis','binding'].includes(kind)){
   return finish(p,{capture,log:raw(log),...base(),before:'null',current:'null',readback:'null',replacement:raw([b.binding,...zeroes()])},
    {kind,mid,attempt:null,binding:b.binding,capture});
  }
  const recovering=mid||recoveryKinds.has(kind);
  if(recovering){assert(lost,'recovery without a lost answer');investigated=true;}
  const stale=kind==='observe'&&!!b.stale&&e[12]===b.stale.attempt,owner=stale?b.stale:b,attempt=recovering?lost:owner.attempt;
  if(recovering)assert.equal(lost,b.attempt);
  else if(!['swap','readback'].includes(kind))assert.equal(e[12],attempt);
  assert(options(stale?'stale-observe':kind,mid,capture).length,'unexpected point '+kind);
  // What was predicted for this attempt is what is now presented.
  if(published.has(kind)&&!mid&&!stale&&kind!=='integrate'&&b.plan)assert(b.plan[1].includes(capture),'unpredicted original');
  if(!starts.has(attempt))starts.set(attempt,copy(live));
  const vs=owner.event[10],dispatch=find(attempt,'dispatch');
  if(kind==='investigate')b.scanning=1;
  if(kind==='dispatch'){dispatched.set(attempt,capture);lastWriter=attempt;assert.deepEqual(dispatch,b.event);}
  const wrote=written.has(attempt),pre=wrote?before.get(attempt):live,over=dispatch&&(recovering||['dispatch','observe','readback'].includes(kind));
  if(kind==='readback')log.push(raw([digestOf(dispatch),imageOf(vs)]));
  // A deviation or its absence is taken from the database itself.
  const q=quartet(),withheld=recovering&&q?.[2][13][4]==='unproved';
  if(kind==='settle'){consumed=true;lease=generation;settled=copy(live);}
  const db=settled??live;
  const scan=lost&&!(q?.[2][13][4]==='unproved')?raw([imageOf(find(lost,'dispatch')[10],db),others(find(lost,'dispatch')[10],db)]):null;
  assert(!(withheld&&['scan','repeat'].includes(kind)));
  const r=lost&&kind!=='investigate'?reading(scan):null;
  const known=!!r&&!(recovering&&['refusal','ticket prepared'].includes(kind));
  const integrated=!!r&&!!q&&(!recovering||['integrate','read'].includes(kind)),done=!!r&&(!recovering||kind==='read');
  if(r&&frozen)assert.equal(frozen,raw(r.subject),'ticket subject differs from the database');
  if(integrated)assert.deepEqual(q.map(x=>raw(x)),r.events,'published quartet');
  if(kind==='contradiction'&&!repeated){
   const terminal=written.get(attempt),side=terminal==='complete'?'prior':'successor';
   assert.equal(raw(JSON.parse(scan)[0]),r.subject[side]);
   conflict=raw([r.link,terminal,side]);
  }
  if(kind==='integrate'&&!repeated){
   if(scan)checks.push(['M12 read proof mismatches',mismatchLabels(...JSON.parse(scan))]);
   checks.push(['integration denied: missing, copied, substituted, forged, foreign, stale frontier',r.result]);
  }
  if(kind==='read'){
   checks.push(['integrated '+dispatch[11],r.result,r.link,r.closed]);
   log.push(frozen,scan,r.bytes);
  }
  if(inspected&&kind==='prepare'&&!repeated)checks.push(['ACK denied: wrong journal, epoch, session, lost gate',attempt]);
  const source=r&&!(recovering&&kind==='refusal')?find(lost,'prepare')[13].length===19:null;
  const proof=integrated?raw([r.link,r.events,...recoveryOwner(),scan,
   recovering?null:[...recoveryOwner(),r.link,r.subject.session,r.subject.scope,r.subject.vs]]):null;
  let pending='null';
  if(over&&wrote){
   const prior=imageOf(vs,pre),h0=raw(prior),h1=raw(advanceImage(prior,dispatch[13][1],dispatch[13][2]));
   pending=raw([dispatched.get(attempt),find(attempt,'prepare'),h0,h1,digestOf(dispatch),recovering?written.get(attempt):null,
    ...(kind==='read'?[r.result,scan===null?frozen:null,r.subject]:[null,null,null])]);
  }
  const own=recovering&&r&&kind!=='read'?[r.subject,
   ['integrate','quartet'].includes(kind)?r.events:r.events.slice(0,['refusal',...sent.slice(0,6),'authority'].includes(kind)?1:2),
   ['integrate','quartet'].includes(kind)?r.objects:r.objects.slice(0,2)]:null;
  const step=starts.get(attempt),writing=!recovering&&(stale||over);
  const slots={...base(),
   identity:raw(r?.identity??null),dispatch:raw(r?.d??null),
   reader:raw(r?[r.index,r.physical,source,consumed?lease:null,integrated?r.result:null,r.profile,r.subject.locks]:null),
   successor:raw(inspected?[r.profile,r.subject.locks,true]:null),
   subject:raw(known?r.subject:null),scan:raw(consumed?scan:null),
   ticket:raw(consumed?{subject:frozen,mode:'read-only',decision:'allow'}:null),events:raw(integrated?r.events:null),proof:raw(proof),
   conflict:raw(conflict),model:modelOf(recovering?before.get(lost):over&&wrote?pre:live),checks:raw(checks),pending,draft:raw(own),
   debt:raw(b.stale?suspended(b.stale):null),
   candidate:kind==='integrate'?r.bytes:'null',
   replacement:mid?'null':kind==='swap'&&b.replaced?b.replaced:raw([b.binding,...zeroes()]),
   previous:published.has(kind)&&!mid?lastCapture:'null',
   temporary:raw(mid?{scan,repeat:[scan,scan],quartet:[r?.events,scan,r?.bytes]}[kind]??current:kind==='integrate'?r.bytes:null),
   before:recovering?'null':raw(imageOf(vs,step)),
   current:raw(writing?imageOf(vs,stale?live:step):null),
   readback:raw(writing&&!stale&&kind!=='dispatch'?imageOf(vs):null)};
  const approve=find(attempt,'approve');
  return finish(p,{capture,log:raw(log),...slots},{kind,mid,attempt,binding:b.binding,capture,stale,approval:stale?digestOf(approve):null,done});
 }
 function suspended(a){
  const plan=a.prepare,delta=a.event[13][2],prior=imageOf(a.event[10],starts.get(a.attempt));
  return {event:plan,prep:digestOf(plan),before:prior,after:advanceImage(prior,a.event[13][1],delta),approval:a.event[13][0],delta};
 }
 // Contents which do not depend on the kind of point.
 function base(){
  return {prefix:first,catalog:raw([allocationHost(),end.sessions,profiles]),identity:'null',reader:'null',dispatch:'null',
   subject:'null',scan:'null',ticket:'null',events:'null',proof:'null',investigation:'null',successor:'null',conflict:'null',
   source:raw([installed,copies,observations]),model:modelOf(live),checks:raw(checks),samples:'[]',pending:'null',draft:'null',
   debt:'null',ledger:raw(book.ledger),open:raw(book.open),book:bookText(book),plan:planText(book),candidate:'null',
   replacement:'null',previous:'null',tickets:raw(tickets),temporary:'null'};
 }
 // Between two obligations a step is finished or another one begins. Only
 // these exact contents may exist, so transient evidence is refused.
 function expectWindow(p){
  const last=points.at(-1),waiting=book.step==='stage'&&book.live.size>0,known=k=>['null',last.expected[k]];
  assert(!book.live.size||waiting,'window inside an obligation');
  assert.equal(p.label,waiting?'suspended':book.window);
  assert.equal(p.capture,lastCapture,'outdated original in window');
  const fixed=base(),scans=profiles.map(x=>raw(imageOf(x.domains.map(d=>d.vaultId))));
  const same=['identity','reader','dispatch','subject','scan','ticket','events','conflict'];
  for(const k of same)fixed[k]=last.expected[k];
  const allowed=Object.fromEntries(Object.entries(fixed).map(([k,v])=>[k,[v]]));
  const attempt=waiting&&starts.get(book.attempt)?suspended(book):null;
  allowed.debt=waiting?[raw(attempt)]:known('debt');
  allowed.before=['null',last.expected.before,...scans];
  for(const k of ['current','readback','pending'])allowed[k]=known(k);
  // The suspended owner resumes with its own first scan and scans again.
  if(book.stale){
   const a=book.stale,own=a.event[10];
   allowed.before.push(raw(imageOf(own,starts.get(a.attempt))));
   allowed.current.push(raw(imageOf(own)));
  }
  allowed.model.push(last.expected.model);
  const notes=[checks];
  if(checks.at(-1)?.[0]==='stale approval burned')notes.push(checks.slice(0,-1));
  if(last.done){
   const r=reading(last.expected.scan==='null'?null:JSON.parse(last.expected.scan));
   if(!inspected&&r.result!=='blocked')notes.push([...checks,freshNote()]);
   if(r.result==='blocked'&&last.expected.scan!=='null')
    notes.push([...checks,['settled blocked / exact before and after',digestOf(JSON.parse(JSON.parse(last.expected.scan)))]]);
   const ready=raw(raw([r.link,r.events,...recoveryOwner(),JSON.parse(last.expected.scan),
    [...recoveryOwner(),r.link,r.subject.session,r.subject.scope,r.subject.vs]]));
   allowed.proof=[last.expected.proof,ready];
   allowed.successor=['null',...[false,true].map(x=>raw([r.profile,r.subject.locks,x]))];
  }else for(const k of ['proof','successor'])allowed[k]=[last.expected[k]];
  allowed.checks=notes.map(x=>raw(x));
  // The next source operation starts just before its own forecast.
  const next=timeline.slice(timeline.indexOf(p.entry)).find(x=>x.forecast?.point==='reserve')?.forecast;
  if(next&&copies.length+observations.length<4){
   const held=[copies.length,observations.length],events=next.plan&&next.plan[1].map(s=>JSON.parse(s));
   const D=events?.find(c=>JSON.parse(c.events.at(-1))[6]==='dispatch');
   if(D){
    const list=D.events.map(s=>JSON.parse(s));
    if(list.at(-1)[11]==='admission'&&!observations.some(([id])=>id===list.at(-1)[9])){
     source({event:list.at(-1),prepare:list.at(-3),step:'admission',objects:new Map(D.objects)});
     allowed.source.push(raw([installed,copies,observations]));
     copies.length=held[0];observations.length=held[1];
    }
   }
  }
  const expected={capture:p.capture,log:raw(log)},measured={log:p.log,capture:p.capture,...p.slots};
  for(const [k,list] of Object.entries(allowed))expected[k]=list.includes(measured[k])?measured[k]:list.at(-1);
  return finish(p,expected,{kind:'window '+p.label,window:true,mid:false,attempt:book.attempt,binding:book.binding,capture:p.capture});
 }
 return points;
}
export function comparePoint({kind,expected,actual},measured,sizes){
 assert.deepEqual(Object.keys(measured).sort(),Object.keys(expected).sort(),'unknown category at '+kind);
 for(const k of Object.keys(expected)){
  assert(measured[k]===expected[k],'evidence '+k+' missing or changed at '+kind+
   ' ('+Buffer.byteLength(String(measured[k]))+' / '+Buffer.byteLength(expected[k])+')');
  assert.equal(sizes[k],actual[k],'evidence size '+k+' at '+kind);
 }
}
// Compare every measuring point. The result lists how often each category
// carried content, so that an untested category stays visible.
export function verifyEvidence(timeline,final){
 const filled={},entries=timeline.map(x=>x.point?.window?{point:{...x.point}}:x);
 for(const x of entries)if(x.point?.window)x.point.entry=x;
 // A refused append was measured but never published. Only the last point
 // may show such a candidate, exactly one linked event past the original.
 const last=timeline.findLast(x=>x.point)?.point.capture,count=s=>JSON.parse(s).events.length;
 const refused=!!last&&count(last)>count(final);
 const tried=new Set();
 let windows=0;
 if(refused){
  assert.equal(count(last),count(final)+1);
  assert.deepEqual(JSON.parse(last).events.slice(0,-1),JSON.parse(final).events);
  assert(!timeline.slice(timeline.findLastIndex(x=>x.point)).some(x=>x.booked),'refused append was booked');
 }
 entries.refused=refused||timeline.refused;
 const points=reconstruct(entries,refused?last:final,p=>{
  comparePoint(p,p.measured,p.sizes);
  if(p.window){windows++;return;}
  for(const [k,v] of Object.entries(p.expected)){
   if(bareValues.has(v)){filled[k]??=0;continue;}
   filled[k]=(filled[k]??0)+1;
   // The same comparison must refuse the same kind of point without this
   // content.
   if(tried.has(p.kind+' '+k))continue;
   tried.add(p.kind+' '+k);
   for(const empty of ['null','[]'])assert.throws(()=>comparePoint(p,{...p.measured,[k]:empty},p.sizes),/missing or changed/);
  }
 });
 assert(points.length,'no measuring points');
 for(const k of alwaysEmpty)assert.equal(filled[k],0,'unexpected content '+k);
 return {points:points.length,refused,windows,intermediate:points.filter(p=>p.mid).length,filled};
}
