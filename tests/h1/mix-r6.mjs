import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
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
// Profile and lock names, written down apart from the shared module. A lock
// that is added there must not be able to add itself here as well.
const profileFields=['version','appId','workspaceId','profileId','roleId','scopeId','required','resetDomains','domains'];
const domainFields=['domainRef','vaultId','legacyPrefix','policyRef','authorityRef'];
const pick=(x,keys)=>{assert.deepEqual(Object.keys(x).sort(),[...keys].sort(),'unknown profile field');return Object.fromEntries(keys.map(k=>[k,x[k]]));};
const profileOf=p=>({...pick(p,profileFields),domains:p.domains.map(d=>pick(d,domainFields))});
const locksOf=p=>['pwa-core:h1:group:'+p.scopeId,
 ...p.required.map(ref=>'pwa-core:'+p.domains.find(d=>d.domainRef===ref).legacyPrefix+':unlocked-session')];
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
const denial='integration denied: missing, copied, substituted, forged, foreign, stale frontier';
const refusedAck='ACK denied: wrong journal, epoch, session, lost gate';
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
 let first=null,altering=null,lost=null,lastWriter=null,lastCapture=null,inspected=false,settled=null;
 let consumed=false,frozen=null,conflict=null,book=null,serial=0,gate=null,generation=null,lease=null,investigated=false;
 const copy=x=>structuredClone(x);
 // The controller as the script below knows it: the scans in hand, the
 // operation that runs, the open debt and the last adopted model.
 const hand=[],quiet=new Set(['gateId','generation','open','close','acquire','bind','consume','finish','revoke','leave']);
 let reads=[],owed=null,ahead=null,running=true,finished=false,unbooked=false,bound=false,fresh=false,linked=false,attested=false;
 let step_={before:null,current:null,readback:null,target:null},debt=null,pending='null',held=null,scanned=false,line=null,gone=null,adopted=copy(live);
 // W-5. What the driver of the operations keeps: one row per started
 // operation and the proposal of each running step.
 const started=[],offers=[];
 let omitted=false,closing=false;
 const proposals=()=>raw([started.map(x=>x.row),offers]);
 const ending=Symbol('end'),stopped=Symbol('over');
 const script=controllerScript();
 script.next();
 const imageOf=(vs,db=live)=>Object.fromEntries([...[...vs].reverse().map(v=>[database(v),db[database(v)]]),['registry',db[registryName]]]);
 const others=(vs,db=live)=>genesisVaults.map(([v])=>v).filter(v=>!vs.includes(v)).map(v=>[v,db[database(v)]]);
 const modelOf=db=>raw([db[registryName],...genesisVaults.map(([v])=>[v,db[database(v)]])]);
 const nameOf=n=>n==='registry'?registryName:n;
 const digits=v=>v.map(n=>String(n).padStart(9,'0')),zeroes=()=>[digits([0,0,0,0]),digits([0,0,0,0])];
 const numbers=s=>s.match(/.{9}/g).map(Number),blank=digits(evidenceFields.map(()=>0)).join('');
 const bytesOf=s=>Buffer.byteLength(raw(s)),flightField=evidenceFields.indexOf('flight');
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
  b.branches.map(({id})=>b.live.has(id)?String(b.live.get(id)+1).padStart(2,'0'):'--').join(''),b.attempt,b.step,b.route,b.window,b.digest,b.scanning,b.fixed,b.staged];
 const closedText=b=>raw([bookRow(b),b.stale?bookRow(b.stale):null,b.ledger,b.open]);
 const bookText=b=>raw([bookRow(b),b.stale?bookRow(b.stale):null]);
 const planText=b=>raw([b.plan,b.stale?.plan??null]);
 function place(b,list){
  b.live=new Map(list);
  const near=list.flatMap(([id,at])=>b.branches.find(x=>x.id===id).points.slice(Math.max(0,at),at+2));
  if(!near.length)return;
  const limits=near[0].cost.map((_,k)=>Math.max(...near.map(p=>p.cost[k])));
  // A branch that stays open after its last point keeps that point's price.
  const gaps=list.map(([id,at])=>b.gaps.get(id)[at+1]??(p=>[p.cost[flightField],p.vector[3]])(b.branches.find(x=>x.id===id).points[at]));
  limits[flightField]=Math.max(limits[flightField],...gaps.map(([n])=>n));
  b.room=Math.max(0,...gaps.map(([,n])=>n));b.limits=limits;
  b.near=digits([...limits,b.room]).join('');
 }
 function openBook({binding,seal,sealed,plan,row}){
  assert.equal(digestOf(sealed),seal,'changed forecast');
  const [branches,windows,gaps]=JSON.parse(sealed),next={binding,seal,sealed,plan,window:null,stale:null,open:null,route:null,digest:null,scanning:0,staged:blank,former:book,
   attempt:null,step:'genesis',ledger:[binding,...zeroes()],windows:new Map(windows),gaps:new Map(gaps.map(([id,list])=>[id,list.map(numbers)])),
   branches:branches.map(([id,list])=>({id,points:list.map(([label,mid,digest,cost,vector])=>
    ({label,mid:!!mid,digest,cost:numbers(cost),vector:numbers(vector)}))}))};
  let payload=genesis[13],intent=null,frontier=JSON.parse(first).frontier,granted=0;
  if(book){
   const paths=checkPlan(plan),{c,events}=paths.dispatch,event=next.event=events.at(-1);
   next.digest=digestOf(raw(c));
   next.attempt=event[12];next.step=event[11];next.prepare=events.at(-3);next.allocation=events.at(-4);next.objects=new Map(c.objects);
   payload=event[13];intent=event[9];frontier=JSON.parse(lastCapture).frontier;granted=gate;
   // A suspended stage of the other owner stays open below this book.
   const waiting=book.step==='stage'&&JSON.parse(JSON.parse(lastCapture).events.at(-1));
   if(waiting&&waiting[6]==='approve'&&waiting[12]===book.attempt&&waiting[13][2]==='allow'){
    next.stale=book;next.open=book.ledger;next.route='stage/registry/'+next.step+'/stale';
   }
   assert.deepEqual(next.branches.map(b=>b.id).sort(),exits,'incomplete branches');
   next.allocated=paths.allocated;
   source(next);propose(next);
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
  assert.deepEqual([...next.gaps].map(([id,list])=>[id,list.length]),next.branches.map(b=>[b.id,b.points.length]),'unpriced gap');
  next.peak[3]=Math.max(next.peak[3],...[...next.gaps.values()].flat().map(([,n])=>n));
  next.ceiling=next.peak;
  assert.deepEqual([row.peak,row.step,row.attempt,row.route],[next.peak,next.step,next.attempt,next.route]);
  next.replaced=book&&!next.stale?closedText(book):null;
  // The start is the last original with everything else as it is before
  // the swap. It follows from the first priced point, without its book.
  next.fixed=digits([...(book?[bytesOf(raw(checks)),next.replaced?bytesOf(next.replaced):0]:[0,0]),...baseOf(next)]).join('');
  place(next,next.branches.map(b=>[b.id,-1]));
  book=next;
 }
 // Both kept totals differ from the swap only by the replaced book.
 function baseOf(b){
  const {vector,cost}=b.branches[0].points[0],k=evidenceFields.indexOf('replacement');
  return [...vector.slice(0,3),vector[3]-cost[k]+(b.replaced?bytesOf(raw([b.binding,...zeroes()])):cost[k])];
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
 // The proposal follows from the predicted originals and the database. It
 // exists before its own reservation and refers to that only afterwards.
 function propose(b){
  const e=b.event,p=b.prepare[13],id=e[9],step=b.step,object=h=>JSON.parse(b.objects.get(h));
  const single=p.length===19,local=e[13][1]!=='registry',vs=e[10],row=v=>live[database(v)]['vault-record'][0][1];
  if(step==='admission'){
   const text=object(p[12]),list=JSON.parse(text),batch=b.allocation[13][0];
   assert.equal(digestOf(text),p[1]);
   const candidates=single?[object(p[6])]:p[6].map(([,h])=>object(h)),records=vs.map(v=>copy(row(v)));
   const ids=kind=>batch.filter(r=>r[1]===kind).map(r=>r[0]),domains=profiles.find(x=>raw([x.scopeId,x.profileId,x.roleId])===raw(e[7])).domains;
   const lines=vs.map((v,i)=>[domains[i].domainRef,ids('operation')[i],'local','active',records[i].revision,records[i].migrationId,
    ids('stage-revision')[i]??null,ids('commit-revision')[i]??records[i].revision,null,null,null,single?list[24]:list.at(-1)[i][11],null,0,null]);
   if(!single)assert.deepEqual(lines,list.at(-1));
   started.push({id,copied:single?JSON.parse(copies.at(-1)[1]):null,row:[text,candidates,records,lines,batch,p[11],p[10],p[14],
    ...(single?[object(p[8]),object(p[7]),object(p[9]),JSON.parse(copies.at(-1)[1])]:[null,null,null,null])]});
  }
  const own=started.find(x=>x.id===id),next=advanceImage(live,nameOf(e[13][1]),e[13][2]);
  assert(own,'step of an operation that never started');
  const values=[local?next[e[13][1]]:next[registryName]];
  if(step==='admission')values.push(...own.row[2].map(x=>x.snapshot),...own.row[1],...(single?own.row.slice(8,11):[]));
  if(step==='abandon-register')values.push(own.copied);
  if(p.length!==12&&p[12]&&p[12]!==p[2])values.push(object(p[12]));
  const early=copy(p);
  if(single&&step==='admission')early[17]=null;
  if(single&&step==='abandon-register')early[18][0]=JSON.parse(lastCapture).frontier;
  offers.push([step,early,values,null,local?copy(live[registryName]):null,local?e[13][1].slice(database('').length):null]);
  b.settled=b.allocated?()=>{offers[offers.length-1][1]=copy(p);offers[offers.length-1][3]=e[12];}:null;
 }
 // Branches which the next point keeps possible.
 function options(label,mid,capture){
  const q=label==='integrate'&&quartet(),result=q&&q[3][13][6];
  return [...book.live].flatMap(([id,at])=>{
   const list=book.branches.find(b=>b.id===id).points,p=list[at+1];
   if(!p||p.label!==label||p.mid!==mid||p.digest!==null&&p.digest!==digestOf(capture))return [];
   if(q&&id!==(q[2][13][4]==='unproved'?id.split('/')[0]+'/unproved':result==='prior'?'abort/read':
    result==='successor'?'complete/read':id.split('/')[0]+'/drift'))return [];
   return [{id,at:at+1,point:p,tail:list.slice(at+2),gaps:book.gaps.get(id).slice(at+2)}];
  });
 }
 for(const entry of timeline){
  if(entry.read){reads.push(entry.read);continue;}
  if(entry.recheck){
   // From here on the second reading measures in its own ten points.
   assert(!owed&&points.at(-1).kind==='read'&&points.at(-1).expected.scan==='null');
   finished=true;continue;
  }
  if(finished){assert(!entry.point&&!entry.booked&&!entry.forecast,'measured after the last read');continue;}
  if(owed&&!entry.db)assert(entry.point?.window,'missing measurement after '+owed.key);
  if(entry.answer){
   const [key,who]=entry.answer;
   if(key==='scan'||key==='scanPage')consumeReads(who);
   owed={key,who,entry};
   turn({type:'answer',key,who});
   continue;
  }
  if(entry.db){
   const {name,requests,outcome,version}=entry.db;
   if(version){
    const image=Object.fromEntries(entry.db.stores.map(k=>[k,[]]));
    for(const r of requests)applyRequest(image,r);
    assert.deepEqual(image,Object.fromEntries(Object.entries(live[name])),'installed image differs from genesis');
    assert(!opened.has(name));opened.add(name);
    continue;
   }
   const attempt=lastWriter;
   if(attempt&&!written.has(attempt)){
    // The writer's own transaction. Its request list must be the delta.
    const d=find(attempt,'dispatch'),[,target,delta]=d[13];
    assert.equal(name,nameOf(target));
    assert.deepEqual(requests.map(([s,,k,v])=>[s,k,v??null]),delta.map(([s,k,,v])=>[s,k,v]));
    const observed=find(attempt,'observe');
    line=[digestOf(d),target,{image:copy(live[name]),outcome,requests:requests.length,revoked:outcome==='abort'&&!observed}];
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
   if(!state.startsWith('rejected-'))held=ticket??subject;
   if(ticket)assert.deepEqual(ticket,{subject:frozen,mode:'read-only',decision:'allow'});
   continue;
  }
  if(entry.over!==undefined){turn({type:'over',who:entry.over});continue;}
  if(entry.omitted){omitted=true;continue;}
  if(entry.inspected){assert(inspected||omitted,'inspection without its end');continue;}
  if(entry.refused){assert(unbooked);unbooked=false;continue;}
  if(entry.withdrawn){
   // The gate was lost during the swap. The former book stays as it was.
   assert.equal(entry.withdrawn,book.binding);
   const id=book.event[9];
   if(book.step==='admission'){
    started.splice(started.findIndex(x=>x.id===id),1);
    for(const list of [copies,observations]){const at=list.findIndex(([k])=>k===id);if(at>=0)list.splice(at,1);}
   }
   offers.pop();book=book.former;unbooked=false;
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
   const rest=possible.flatMap(o=>[...o.tail.map(x=>x.vector),...o.gaps.map(([,n])=>[0,0,0,n])])
    .reduce((v,x)=>v.map((n,k)=>Math.max(n,x[k])),now).map((n,k)=>n-now[k]);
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
   }
   if(kind==='read'){
    const {session,read:id}=JSON.parse(frozen);
    checks.push(['F3 bound read / copy, foreign, reuse and rehashed owner rejected',session,id]);
   }
   if(published.has(kind))lastCapture=p.capture;
   if(kind==='swap')book.former=null;
   if(kind==='reserve')book.settled?.();
   unbooked=false;
   turn({type:'booked',kind,stale:p.stale});
   continue;
  }
  if(!entry.point)continue;
  assert(book,'measured before any booking');
  assert.equal(entry.point.binding,book.binding);
  if(entry.point.window){
   assert(owed,'measurement without a native answer');
   const point=expectAnswer(entry.point,owed);
   check(point);
   within(point);
   owed=null;
   turn({type:'measure'});
   continue;
  }
  const point=expectPoint(entry.point);
  check(point);
  affordable(point);
  points.push(point);
  unbooked=!point.mid;
  if(point.mid){
   const next=options(point.kind,true,point.capture);
   place(book,next.map(o=>[o.id,o.at]));
   // The mismatch probe is noted at once, before anything else is asked.
   if(point.kind==='quartet'&&point.labels)checks.push(['M12 read proof mismatches',point.labels]);
  }
 }
 assert(!owed,'missing measurement after '+owed?.key);
 noUnmeasuredReads();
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
 // The fresh owner carries the identity of the read and one more ID.
 function nextOwner(r,ready,linked){
  const {identity}=readers.find(x=>!x.reader);
  assert.deepEqual(identity.slice(0,5),r.identity);
  assert.equal(new Set(identity).size,6);
  return raw([linked?r.profile:null,linked?r.subject.locks:null,ready,identity]);
 }
 // Subject and unpublished quartet of one read, from the lost dispatch,
 // the database before the write and the identity given to the reader.
 function reading(scan){
  const d=find(lost,'dispatch'),link=digestOf(d),pre=before.get(lost),vs=d[10];
  const {index,identity}=readers.find(r=>r.reader);
  assert.deepEqual(identity.slice(0,3),[...recoveryOwner(),link]);
  assert.equal(new Set(identity).size,5);
  const [,,,session,id]=identity,profile=profileOf(profiles[index]);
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
   locks:locksOf(profile),prepare,foreign:raw(others(vs,pre))};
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
   return finish(p,{capture,log:raw(log),...base(),before:'null',current:'null',readback:'null',target:'null',replacement:raw([b.binding,...zeroes()])},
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
  if(kind==='scan')scanned=true;
  if(kind==='settle'){consumed=true;lease=generation;settled=copy(live);}
  const db=settled??live;
  const scan=lost&&!(q?.[2][13][4]==='unproved')?raw([imageOf(find(lost,'dispatch')[10],db),others(find(lost,'dispatch')[10],db)]):null;
  assert(!(withheld&&['scan','repeat'].includes(kind)));
  const r=lost&&kind!=='investigate'?reading(scan):null;
  const known=!!r&&!(recovering&&kind==='refusal');
  const integrated=!!r&&!!q&&(!recovering||['integrate','read'].includes(kind)),done=!!r&&(!recovering||kind==='read');
  if(r&&frozen)assert.equal(frozen,raw(r.subject),'ticket subject differs from the database');
  if(integrated)assert.deepEqual(q.map(x=>raw(x)),r.events,'published quartet');
  if(kind==='contradiction'&&!repeated){
   const terminal=written.get(attempt),side=terminal==='complete'?'prior':'successor';
   assert.equal(raw(JSON.parse(scan)[0]),r.subject[side]);
   conflict=raw([r.link,terminal,side]);
  }
  if(kind==='integrate'&&!repeated){
   assert.equal(checks.at(-1)[0],denial,'integration without its refused offers');
  }
  if(kind==='read'){
   checks.push(['integrated '+dispatch[11],r.result,r.link,r.closed]);
   log.push(frozen,scan,r.bytes);
  }
  if(inspected&&kind==='prepare')assert.deepEqual(checks.at(-1),[refusedAck,attempt]);
  const source=r&&!(recovering&&kind==='refusal')?find(lost,'prepare')[13].length===19:null;
  const proof=integrated?raw([r.link,r.events,...recoveryOwner(),scan,
   recovering?null:[...recoveryOwner(),r.link,r.subject.session,r.subject.scope,r.subject.vs]]):null;
  let shown='null';
  if(over&&wrote){
   const prior=imageOf(vs,pre),h0=raw(prior),h1=raw(advanceImage(prior,dispatch[13][1],dispatch[13][2]));
   shown=raw([dispatched.get(attempt),find(attempt,'prepare'),h0,h1,digestOf(dispatch),recovering?written.get(attempt):null,
    ...(kind==='read'?[r.result,scan===null?frozen:null,r.subject]:[null,null,null])]);
  }
  const own=recovering&&r&&kind!=='read'?[r.subject,
   ['integrate','quartet'].includes(kind)?r.events:r.events.slice(0,['refusal',...sent.slice(0,6),'authority'].includes(kind)?1:2),
   ['integrate','quartet'].includes(kind)?r.objects:r.objects.slice(0,2)]:null;
  const step=starts.get(attempt),writing=!recovering&&(stale||over);
  const slots={...base(),
   identity:raw(r?.identity??null),dispatch:raw(r?.d??null),
   reader:raw(r?[r.index,r.physical,source,consumed?lease:null,integrated?r.result:null,r.profile,r.subject.locks]:null),
   successor:inspected?nextOwner(r,true,true):'null',
   subject:raw(known?r.subject:null),scan:raw(scanned?scan:null),
   ticket:raw(held),events:raw(integrated?r.events:null),proof:raw(proof),
   conflict:raw(conflict),model:modelOf(recovering?before.get(lost):over&&wrote?pre:live),checks:raw(checks),pending:shown,draft:raw(own),
   debt:raw(b.stale?suspended(b.stale):null),
   candidate:kind==='integrate'?r.bytes:'null',
   replacement:mid?'null':kind==='swap'&&b.replaced?b.replaced:raw([b.binding,...zeroes()]),
   previous:published.has(kind)&&!mid?lastCapture:'null',
   temporary:raw(mid?{repeat:scan,quartet:[r?.events,scan,r?.bytes]}[kind]??null:kind==='integrate'?r.bytes:null),
   target:raw(step_.target),
   before:recovering?'null':raw(imageOf(vs,step)),
   current:raw(writing?imageOf(vs,stale?live:step):null),
   readback:raw(writing&&!stale&&kind!=='dispatch'?imageOf(vs):null)};
  const approve=find(attempt,'approve');
  return finish(p,{capture,log:raw(log),...slots},{kind,mid,attempt,binding:b.binding,capture,stale,approval:stale?digestOf(approve):null,done,
    bytes:['quartet','integrate'].includes(kind)?raw(r.bytes):null,result:r?.result,labels:kind==='quartet'&&scan?mismatchLabels(...JSON.parse(scan)):null});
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
   replacement:'null',previous:'null',tickets:raw(tickets),temporary:'null',target:'null',flight:raw(hand),proposal:proposals()};
 }
 // An answer of a page is measured before anything else happens. What must
 // be retained at that moment follows from the script below, which was
 // written down apart from the controller. Nothing is read from the
 // measurement itself, so a missing or an extra scan is a failure.
 function expectAnswer(p,{key,entry}){
  const last=points.at(-1),kind='answer '+key;
  if(unbooked){
   // The unpublished append is still exactly what its point showed.
   assert.equal(p.label,'answer');
   // Meanwhile the book itself keeps the lengths of that measurement.
   book.staged=digits(evidenceFields.map(k=>last.actual[k])).join('');
   const expected={...last.expected,book:bookText(book)};
   book.staged=blank;
   return finish(p,expected,{kind,window:true,staged:true,capture:p.capture});
  }
  const waiting=!!debt&&!book.stale,outside=waiting||!book.live.size;
  assert.equal(p.label,waiting?'suspended':outside?book.window:'answer','measured against another price');
  assert.equal(p.capture,lastCapture,'outdated original at '+kind);
  const kept=Object.fromEntries(['identity','reader','dispatch','subject','scan','ticket','events','proof','successor','conflict','draft']
   .map(k=>[k,last.expected[k]]));
  const reading_=last.kind==='investigate',r=lost&&(reading_||readClosed())?reading(last.expected.scan==='null'?null:JSON.parse(last.expected.scan)):null;
  if(reading_){
   // The identity and the lost dispatch exist before the reader does.
   if(key==='bind')bound=true;
   Object.assign(kept,{identity:raw(r.identity),dispatch:raw(r.d),
    reader:raw([r.index,r.physical,null,null,null,...(bound?[r.profile,r.subject.locks]:[null,null])])});
  }
  if(fresh)kept.successor=nextOwner(r,inspected,linked);
  // The unpublished part of a read ends with the read, before its unlock.
  if(closing&&readers.length)kept.draft='null';
  if(attested)kept.proof=raw(raw([r.link,r.events,...recoveryOwner(),JSON.parse(last.expected.scan),
   [...recoveryOwner(),r.link,r.subject.session,r.subject.scope,r.subject.vs]]));
  const expected={capture:p.capture,log:raw(log),...base(),...kept,model:modelOf(adopted),checks:raw(checks),pending,
   debt:raw(debt),before:raw(step_.before),current:raw(step_.current),readback:raw(step_.readback),target:raw(step_.target),
   temporary:last.bytes??'null'};
  return finish(p,expected,{kind:outside?'window '+p.label+' at '+key:kind,window:true,outside,capture:p.capture});
 }
 function readClosed(){return points.some(p=>p.kind==='read');}
 // N-7. The witness compares its own totals with the sealed prices.
 function affordable(p){
  const possible=options(p.stale?'stale-observe':p.kind,p.mid,p.capture);
  const fits=possible.some(({point})=>evidenceFields.every((k,i)=>p.actual[k]<=point.cost[i])&&
   p.vector.slice(0,3).every((n,k)=>n<=point.vector[k]));
  const {cost}=possible[0].point,short=evidenceFields.filter((k,i)=>p.actual[k]>cost[i]).map(k=>k+' '+p.actual[k]+' / '+cost[evidenceFields.indexOf(k)]);
  assert(fits,'above its sealed price at '+p.kind+': '+short.join(', '));
  assert(p.vector.every((n,k)=>n<=book.ceiling[k]),'above the remaining ceiling at '+p.kind);
 }
 function within(p){
  if(p.staged)return;
  const cost=p.outside?numbers(book.windows.get(debt&&!book.stale?'suspended':book.window)):book.limits;
  for(const [i,k] of evidenceFields.entries())
   assert(p.actual[k]<=cost[i],'above its sealed price at '+p.kind+': '+k+' '+p.actual[k]+' / '+cost[i]);
  if(!p.outside)assert(p.vector[3]<=Math.min(book.room,book.ceiling[3]),'above its sealed total at '+p.kind+': '+p.vector[3]+' / '+book.room);
 }
 // Every scan is also seen by the browser itself, as read transactions on
 // one page. Those of the proof read all databases at once.
 function namesOf(who){return [...profiles[who].domains.map(d=>database(d.vaultId)).reverse(),registryName];}
 function onlyProofImages(list){
  const all=[registryName,...genesisVaults.map(([v])=>database(v))].sort();
  assert.equal(list.length%all.length,0,'scan without a measurement');
  for(let i=0;i<list.length;i+=all.length)assert.deepEqual(list.slice(i,i+all.length).sort(),all,'scan without a measurement');
 }
 function consumeReads(who){
  const names=namesOf(who),pages=Map.groupBy(reads,r=>r.page);
  const found=[...pages].filter(([,list])=>raw(list.slice(-names.length).map(r=>r.name))===raw(names));
  assert.equal(found.length,1,'answer without a native scan of its owner');
  const [page,list]=found[0];
  onlyProofImages(list.slice(0,-names.length).map(r=>r.name));
  reads=reads.filter(r=>r.page!==page);
 }
 function noUnmeasuredReads(){
  if(!finished)for(const list of Map.groupBy(reads,r=>r.page).values())onlyProofImages(list.map(r=>r.name));
 }
 // Answers that bring no evidence and change nothing in the script.
 function turn(event){
  if(!running)return;
  const {done}=script.next(event);
  if(done)running=false;
 }
 function* happened(fillers=quiet,last=false){
  if(ahead){const e=ahead;ahead=null;return e;}
  for(;;){
   const e=yield;
   // The end of a step may come anywhere when the step fails.
   if(e.type==='answer'&&e.key==='end'&&!last)throw ending;
   // Or without any answer, when its owner no longer has the gate.
   if(e.type==='over'&&!last)throw stopped;
   if(e.type!=='answer'||!fillers.has(e.key))return e;
   yield;
  }
 }
 // The measurement that belongs to the answer just taken.
 function* measured(value){
  if(value)hand.push(value);
  const e=yield;
  assert.equal(e.type,'measure');
 }
 function is(e,key,who){return e.type==='answer'&&e.key===key&&(who===undefined||e.who===who);}
 function* answered(key,who,value){
  const e=yield* happened();
  assert(is(e,key,who),'unexpected '+(e.key??e.type+' '+e.kind)+' '+(e.who??'')+', expected '+key+' '+who);
  yield* measured(value?.());
 }
 function* booked(kind){
  const e=yield* happened();
  assert(e.type==='booked'&&e.kind===kind,'unexpected '+(e.kind??e.key)+', expected '+kind);
  return e;
 }
 function vaultsOf(i){return profiles[i].domains.map(d=>d.vaultId);}
 function scanOf(i){return ()=>copy(imageOf(vaultsOf(i)));}
 // The other live owner, compared and released. An owner whose page was
 // lost with its answer cannot scan any more.
 function* other(i){if(gone!==3-i)yield* answeredBy(i);}
 function* answeredBy(i){yield* answered('scan',3-i,scanOf(3-i));hand.pop();}
 // Own scan, held until the other owner and the own lock are checked.
 function* preflight(i){
  yield* answered('scan',i,scanOf(i));
  const seen=hand.at(-1);
  if(raw(seen)!==raw(imageOf(vaultsOf(i),adopted))){hand.pop();return null;}
  yield* other(i);
  yield* answered('check',i);
  return hand.pop();
 }
 // One comparison of both owners by the host or the controller.
 function* compared(key,i,after=()=>[]){
  yield* answered(key,i,scanOf(i));
  yield* other(i);
  yield* after();
  hand.pop();
 }
 function nobody(){return {before:null,current:null,readback:null,target:null};}
 // One operation of one owner, from its first scan to its last answer. An
 // operation that stops early simply leaves nothing behind.
 function* operation(i){
  const depth=offers.length,held=hand.length;
  let open;
  function clear(){step_=nobody();offers.length=depth;hand.length=held;}
  try{open=yield* operate(i);}
  catch(reason){
   if(reason!==ending&&reason!==stopped)throw reason;
   clear();if(reason===ending)yield* measured();return;
  }
  clear();
  if(open)yield* ended();
  else{
   const e=yield* happened(quiet,true);
   assert(e.type==='over'&&e.who===i,'unexpected '+(e.key??e.type)+', expected a lost step');
  }
 }
 function* ended(){
  const e=yield* happened(quiet,true);
  assert(is(e,'end'),'unexpected '+(e.key??e.kind)+', expected the end of a step');
  yield* measured();
 }
 // Returns whether the page of this owner is still there to end the step.
 function* operate(i){
  // A suspended owner stays the current one until this scan is adopted.
  const first=yield* preflight(i);
  step_=nobody();step_.before=first;
  let e,relocked=false;
  for(;step_.before;){
   e=yield* happened();
   if(is(e,'scanPage',i)){
    ahead=e;
    yield* compared('scanPage',i,function*(){yield* answered('scanPage',i,scanOf(i));hand.pop();});
    attested=true;
   }else if(is(e,'scan',i)){
    ahead=e;yield* preflight(i);
    if(relocked)checks.push([refusedAck,book.attempt]);
    relocked=false;
   }else if(is(e,'enter',i)){relocked=true;yield* measured();}
   else if(e.type!=='booked'||!['swap','reserve'].includes(e.kind))break;
  }
  if(!step_.before)return true;
  assert(e.type==='booked'&&e.kind==='prepare','operation without a prepare');
  const a=book,{attempt,event}=a;
  step_.target=advanceImage(step_.before,event[13][1],event[13][2]);
  if(find(attempt,'approve')?.[13][2]==='deny'){
   step_.target=null;
   yield* booked('approve');yield* booked('observe');
   yield* preflight(i);
   return true;
  }
  yield* booked('approve');
  e=yield* happened();
  let overtaken=false;
  if(is(e,'enter')&&e.who!==i){
   // The other owner overtakes. The open debt now holds the first scan,
   // the target and the approval of this owner.
   const outer=step_;
   overtaken=true;debt=suspended(a);outer.target=null;
   yield* measured();
   yield* operation(e.who);
   step_=outer;
   e=yield* happened();
  }
  if(!is(e,'enter',i)){ahead=e;return false;}
  yield* measured();
  step_.current=yield* preflight(i);
  if(!step_.current)return true;
  if(overtaken){
   if(raw(step_.current.registry)===raw(step_.before.registry))return true;
   const end=yield* booked('observe');
   assert(end.stale);
   yield* preflight(i);
   debt=null;
   checks.push(['stale approval burned',attempt,digestOf(find(attempt,'approve')),digestOf(live[registryName])]);
   return true;
  }
  e=yield* happened();
  if(is(e,'scanPage',i)){
   ahead=e;
   yield* compared('scanPage',i,function*(){yield* answered('scanPage',i,scanOf(i));hand.pop();});
  }else ahead=e;
  yield* booked('dispatch');
  step_.target=null;
  const h0=raw(imageOf(event[10])),after=raw(advanceImage(imageOf(event[10]),event[13][1],event[13][2]));
  const waiting=terminal=>raw([dispatched.get(attempt),find(attempt,'prepare'),h0,after,digestOf(find(attempt,'dispatch')),terminal,null,null,null]);
  pending=waiting(null);
  yield* answered('write',i,()=>line[2]);
  hand.pop();log.push(raw(line));
  // Without an observation in the final original the page went with its
  // answer. The step ends there, before the recovery measures anything.
  if(lost===attempt){gone=i;pending=waiting(written.get(attempt));return false;}
  yield* answered('scan',i,scanOf(i));
  step_.readback=hand.pop();
  yield* other(i);
  yield* answered('check',i);
  yield* booked('observe');
  if(find(attempt,'observe')[13][1]!=='unknown'){
   yield* answered('check',i);
   yield* booked('readback');
   if(written.get(attempt)==='complete')adopted=copy(live);
  }
  pending='null';return true;
 }
 // The one read after a lost answer.
 function* recovery(){
  const loud=new Set([...quiet].filter(k=>k!=='generation'));
  let offers=0;
  for(;;){
   const e=yield* happened(loud),last=points.at(-1),i=readers.find(r=>r.reader)?.index;
   if(is(e,'generation')){
    yield* measured();
    // Three offers reach the gate before the refusals are noted, when
    // there is no scan to repeat in between.
    if(last.kind==='quartet'&&++offers===3&&!last.labels)checks.push([denial,last.result]);
   }else if(is(e,'enter',i))yield* measured();
   else if(is(e,'scanPage',i)){ahead=e;yield* compared('scanPage',i);}
   else if(is(e,'scan',i)){
    ahead=e;yield* compared('scan',i);
    if(last.kind==='quartet')checks.push([denial,last.result]);
   }else{
    assert.equal(e.type,'booked');
    if(e.kind==='read')pending=last.expected.pending;
    if(['read','refusal','contradiction'].includes(e.kind))return e.kind==='read'?last.result:null;
   }
  }
 }
 // The fresh owner and its full inspection. The first scan stays in hand
 // until the controller reports the inspection as finished.
 function* inspection(i){
  yield* answered('scan',i,scanOf(i));
  yield* other(i);
  yield* answered('scan',i,scanOf(i));hand.pop();
  yield* answered('check',i);
  yield* compared('scanPage',i);
 }
 function* controllerScript(){
  yield* booked('genesis');
  for(const i of [1,2]){
   yield* answered('enter',i);
   yield* answered('scan',i,scanOf(i));
   const seen=hand.pop();
   if(i===1)log.push(raw(seen));
   yield* ended();
  }
  yield* booked('binding');
  let result=null,seen=false;
  for(;;)try{
   const e=yield* happened();
   if(e.type==='booked'){
    assert.equal(e.kind,'investigate');
    result=yield* recovery();
   }else if(e.key==='renew'){
    // The fresh owner exists before its page answers.
    assert(['prior','successor'].includes(result)&&!fresh);
    fresh=true;yield* measured();
    yield* answeredLink(e.who);
    yield* answered('enter',e.who);
    yield* inspection(e.who);
    seen=true;
   }else{
    assert(is(e,'enter'),'unexpected '+e.key);
    if(fresh){assert(inspected);pending='null';}
    yield* measured();
    yield* operation(e.who);
   }
  }catch(reason){
   if(reason!==ending)throw reason;
   closing=true;hand.length=0;
   if(seen&&!inspected&&!omitted){
    // The controller adopts what the fresh owner has inspected.
    inspected=true;gone=null;checks.push(freshNote());
    if(result==='successor')for(const v of find(lost,'dispatch')[10])adopted[database(v)]=copy(live[database(v)]);
   }
   yield* measured();
  }
 }
 function* answeredLink(i){
  const e=yield* happened();
  assert(is(e,'rebind',i));
  linked=true;yield* measured();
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
 const count=s=>JSON.parse(s).events.length,over=timeline.findLastIndex(x=>x.point&&!x.point.window&&count(x.point.capture)>count(final));
 const last=timeline[over]?.point.capture,refused=over>=0;
 const tried=new Set();
 let windows=0;
 if(refused){
  assert.equal(count(last),count(final)+1);
  assert.deepEqual(JSON.parse(last).events.slice(0,-1),JSON.parse(final).events);
  assert(!timeline.slice(over+1).some(x=>x.booked||x.point&&!x.point.window),'refused append was booked');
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
