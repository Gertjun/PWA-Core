import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {compareCategories} from './mix-transition-host.js';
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
   assert.equal(x.accounting.filter(b=>b.point==='reserve').length,x.dispatches+x.stale.length);
   const attempts=new Map(),dispatched=new Set();
   for(const b of x.accounting){
    digest(b.binding);
    assert.equal(b.masks,15);
    assert(b.branches.length>=8&&b.points.length);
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
export function reconstruct(timeline,final,check=()=>{}){
 const end=JSON.parse(final),finalEvents=end.events.map(s=>JSON.parse(s));
 const genesis=finalEvents[0],[profiles,,,genesisVaults,staticIds]=genesis[13];
 const table=new Map(end.objects),object=h=>JSON.parse(table.get(h));
 for(const [h,s] of end.objects)assert.equal(createHash('sha256').update(s).digest('hex'),h);
 const find=(attempt,kind)=>finalEvents.find(e=>e[12]===attempt&&e[6]===kind);
 const live={},before=new Map(),written=new Map(),starts=new Map(),dispatched=new Map(),ledgers=new Map(),forecasts=new Map();
 const log=[],checks=[],tickets=[],copies=[],observations=[],points=[];
 let initial=null,installed=null,first=null,current=null,altering=null,lost=null,last=null,lastCapture=null,inspected=false,settled=null,consumed=false,frozen=null,conflict=null;
 const copy=x=>structuredClone(x);
 const vaultsOf=e=>e[10];
 const imageOf=(vs,db=live)=>Object.fromEntries([...[...vs].reverse().map(v=>[database(v),db[database(v)]]),['registry',db['pwa-core-h1-v1-registry']]]);
 const others=(vs,db=live)=>genesisVaults.map(([v])=>v).filter(v=>!vs.includes(v)).map(v=>[v,db[database(v)]]);
 const nameOf=n=>n==='registry'?'pwa-core-h1-v1-registry':n;
 function advanceImage(image,name,delta){
  const next=copy(image);
  for(const [store,key,,value] of delta)applyRequest(next[name],[store,value===null?'delete':'put',key,value]);
  return next;
 }
 function sources(events){
  for(const e of events){
   if(e[6]!=='allocate'||observations.some(([id])=>id===e[9]))continue;
   const p=finalEvents.find(x=>x[9]===e[9]&&x[6]==='prepare'&&x[11]==='admission')?.[13];
   if(p?.length!==19)continue;
   const preview=object(p[9]),snapshot=object(p[5]),[,id,op,revision]=preview;
   const row=live[database(e[10][0])]['vault-record'][0][1];
   assert.equal(row.revision,revision);
   observations.push([id,{marker:object(p[7]),preview,session:e[8],epoch:p[16]}]);
   copies.push([id,raw([object(p[8]),id,op,revision,row.migrationId,[...staticIds].sort()[5+copies.length],'preserved-independent-copy',snapshot])]);
  }
 }
 function read(capture){
  const c=JSON.parse(capture);
  assert.equal(raw(c),capture);
  const events=c.events.map(s=>JSON.parse(s));
  // Every presented history is a prefix of the final original and its
  // chain is recomputed from the events alone.
  assert.deepEqual(c.events,end.events.slice(0,c.events.length),'foreign event');
  let previous=null;
  for(const [i,e] of events.entries()){
   assert.equal(e[4],i);assert.equal(e[5],previous);
   previous=digestOf(e);
  }
  assert.deepEqual(c.frontier,[genesis[3],events.length-1,previous,events.length]);
  for(const [h,s] of c.objects)assert.equal(table.get(h),s);
  return {c,events};
 }
 function prefixOf(c){
  if(first)return first;
  const keep=new Set([genesis[13][2],...genesisVaults.map(([,h])=>h)]);
  return first=raw(Object.fromEntries(Object.entries(c).map(([k,v])=>[k,k==='events'?c.events.slice(0,1):
   k==='frontier'?[genesis[3],0,digestOf(genesis),1]:k==='checks'?[]:k==='objects'?c.objects.filter(([h])=>keep.has(h)):v])));
 }
 function quartet(){
  const i=finalEvents.findIndex(e=>e[11]==='resolve-readback');
  return i<0?null:finalEvents.slice(i,i+4);
 }
 function extension(rows,h0,h1,scan){
  const objects=new Map(),keep=x=>objects.set(digestOf(x),raw(x));
  keep(JSON.parse(h0));keep(JSON.parse(h1));
  if(scan){
   const [image,other]=JSON.parse(scan);
   keep(image.registry);
   for(const v of rows[0][10])keep(image[database(v)]);
   keep(other);
  }
  const e=rows.at(-1);
  return raw({events:rows.map(x=>raw(x)),objects:[...objects],frontier:[e[3],e[4],digestOf(e),e[4]+1]});
 }
 for(const entry of timeline){
  if(entry.db){
   const {name,requests,outcome,version}=entry.db;
   if(version){
    live[name]=Object.fromEntries(entry.db.stores.map(k=>[k,[]]));
    for(const r of requests)applyRequest(live[name],r);
    if(!initial&&Object.keys(live).length===3){
     initial=true;
     log.push(raw(copy(imageOf(profiles[1].domains.map(d=>d.vaultId)))));
    }
    continue;
   }
   const attempt=lastDispatch();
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
  if(entry.alter){
   if(entry.alter.done){
    const [kind,baseline]=altering;
    if(kind!=='both'&&!entry.alter.unreachable){
     const vs=find(lost,'dispatch')[10];
     checks.push(['synthetic setup',kind,written.get(lost),1,digestOf(baseline),digestOf([imageOf(vs),others(vs)])]);
    }
    altering=null;
   }else{
    const vs=find(lost,'dispatch')[10];
    altering=[entry.alter.kind,copy([imageOf(vs),others(vs)])];
   }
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
   const q=quartet(),{session,read}=JSON.parse(frozen);
   checks.push(['F3 bound read / copy, foreign, reuse and rehashed owner rejected',session,read]);
   checks.push(['fresh full P',...recoveryOwner(),q.at(-1)[13][6]]);
   inspected=true;
   continue;
  }
  if(entry.forecast){
   const {row,binding,seal,point,at}=entry.forecast;
   assert.equal(row.seal,seal);
   if(point==='reserve'){assert(!forecasts.has(binding));forecasts.set(binding,{seal,at:raw(at)});ledgers.set(binding,zeroes());}
   else assert.equal(forecasts.get(binding).seal,seal);
   continue;
  }
  if(entry.booked){
   const {binding,current:now,remaining,seal}=entry.booked;
   assert.equal(forecasts.get(binding)?.seal,seal,'append before its forecast');
   assert.deepEqual(now.slice(3),[points.at(-1).bytes],'booked total differs from reconstructed evidence');
   ledgers.set(binding,[digits(now),digits(remaining)]);
   const p=points.at(-1);
   if(p.kind==='observe'&&p.stale)checks.push(['stale approval burned',p.attempt,p.approval,digestOf(live['pwa-core-h1-v1-registry'])]);
   if(published.has(p.kind))lastCapture=p.capture;
   continue;
  }
  if(!entry.point)continue;
  const point=expectPoint(entry.point);
  check(point);
  points.push(point);
 }
 function lastDispatch(){return last?.dispatch??null;}
 function digits(v){return v.map(n=>String(n).padStart(9,'0'));}
 function zeroes(){return [digits([0,0,0,0]),digits([0,0,0,0])];}
 // The recovery owner has the scope of the lost writer, another session
 // and no event before the loss.
 function recoveryOwner(){
  const d=find(lost,'dispatch'),used=new Set(finalEvents.slice(1,d[4]+1).map(e=>e[8]));
  const rows=end.sessions.filter(([id,scope])=>raw(scope)===raw(d[7])&&!used.has(id));
  assert.equal(rows.length,1);
  return [rows[0][0],rows[0][2]];
 }
 function expectPoint(p){
  const {label:kind,mid,capture}=p,{c,events}=read(capture),e=events.at(-1);
  prefixOf(c);
  // The host measures an append before and after its await. Controller
  // records between two points exist once.
  const latest=points.at(-1),repeated=latest&&!mid&&!latest.mid&&latest.kind===kind&&latest.capture===capture;
  if(!installed)installed=raw([live['pwa-core-h1-v1-registry'],...genesisVaults.map(([v])=>[v,live[database(v)]])]);
  const recovering=mid||recoveryKinds.has(kind),attempt=recovering?lost:e[12];
  if(recovering)assert(lost,'recovery without a lost answer');
  sources(events);
  if(!starts.has(attempt))starts.set(attempt,copy(live));
  const vs=vaultsOf(find(attempt,'prepare')??e),dispatch=find(attempt,'dispatch');
  const stale=kind==='observe'&&e[13][1]==='not-dispatched'&&!!find(attempt,'approve')&&find(attempt,'approve')[13][2]==='allow';
  if(kind==='dispatch'){dispatched.set(attempt,capture);last={dispatch:attempt};}
  // Suspended stage of the other owner, from its allow without an exit.
  const open=events.filter(x=>x[6]==='approve'&&x[13][2]==='allow'&&x[11]==='stage').find(x=>
   !events.some(y=>y[12]===x[12]&&(y[6]==='dispatch'||y[6]==='observe'&&!(stale&&x[12]===attempt)))&&
   events.some(y=>y[4]>x[4]&&y[12]!==x[12]&&y[6]==='allocate'));
  const wrote=written.has(attempt),pre=wrote?before.get(attempt):live;
  let pending='null',h0=null,h1=null;
  if(dispatch){
   const [,target,delta]=dispatch[13],prior=imageOf(vs,wrote?pre:live);
   h0=raw(prior);h1=raw(advanceImage(prior,target,delta));
   if(wrote)pending=raw([dispatched.get(attempt),find(attempt,'prepare'),h0,h1]);
  }
  if(kind==='readback'&&!mid)log.push(raw([digestOf(dispatch),imageOf(vs)]));
  const q=quartet(),withheld=q?.[2][13][4]==='unproved';
  const scan=lost&&!withheld?raw([imageOf(find(lost,'dispatch')[10],scanned()),others(find(lost,'dispatch')[10],scanned())]):null;
  function scanned(){return settled&&!recovering?settled:live;}
  if(kind==='contradiction')conflict=raw([digestOf(dispatch),written.get(attempt),written.get(attempt)==='complete'?'prior':'successor']);
  if(kind==='integrate'&&!repeated){
   if(scan)checks.push(['M12 read proof mismatches',mismatchLabels(...JSON.parse(scan))]);
   checks.push(['integration denied: missing, copied, substituted, forged, foreign, stale frontier',q[3][13][6]]);
  }
  const bytes=q&&recovering&&['integrate','read','quartet'].includes(kind)?extension(q,h0,h1,scan):null;
  if(kind==='read'){
   checks.push(['integrated '+dispatch[11],q[3][13][6],digestOf(dispatch),digestOf(q[3])]);
   log.push(frozen,scan,bytes);
  }
  if(inspected&&kind==='prepare'&&!repeated)checks.push(['ACK denied: wrong journal, epoch, session, lost gate',attempt]);
  // The private host state survives a finished recovery.
  const held=lost?find(lost,'dispatch'):null,known=!!frozen;
  const authorised=known&&!(mid&&kind==='ticket prepared');
  if(kind==='settle')consumed=true;
  const integrated=lost&&q&&(!recovering||kind==='integrate'||kind==='read');
  let identity=null;
  if(lost&&kind!=='investigate'){
   if(known){const {session,read:id}=JSON.parse(frozen);identity=[...recoveryOwner(),digestOf(held),session,id];}
   else{
    // A refused request never obtains a ticket. Only its form is known.
    identity=JSON.parse(p.slots.identity);
    assert.deepEqual(identity.slice(0,3),[...recoveryOwner(),digestOf(held)]);
    assert.equal(new Set(identity).size,5);
    for(const id of identity.slice(3))assert.match(id,/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
   }
  }
  if(authorised&&recovering){
   const s=JSON.parse(frozen);
   assert.deepEqual([s.scope,s.intent,s.vs,s.attempt,s.link,s.prior,s.successor],
    [held[7],held[9],held[10],held[12],digestOf(held),h0,h1],'ticket subject differs from the database');
   assert.equal(s.foreign,raw(others(vs,before.get(lost))));
  }
  const rows=integrated?q.map(x=>raw(x)):null;
  const proof=integrated?raw([digestOf(held),rows,...recoveryOwner(),scan,
   recovering?null:[...recoveryOwner(),digestOf(held),JSON.parse(frozen).session,held[7],held[10]]]):null;
  let debt=null,openLedger=null;
  if(open){
   const plan=find(open[12],'prepare'),start=starts.get(open[12]),payload=plan[13],delta=payload[13],image=imageOf(open[10],start);
   debt={event:plan,prep:digestOf(plan),before:image,after:advanceImage(image,database(open[10][payload[0]]),delta),
    approval:digestOf(open),delta};
   const {binding}=points.findLast(x=>x.attempt===open[12]&&!x.stale);
   openLedger=[binding,...ledgers.get(binding)];
  }
  const model=wrote?pre:recovering?before.get(lost):live;
  const slots={
   prefix:first,identity:raw(identity),dispatch:raw(lost&&kind!=='investigate'?held:null),
   subject:raw(authorised?JSON.parse(frozen):null),scan:raw(consumed?scan:null),
   ticket:raw(consumed?{subject:frozen,mode:'read-only',decision:'allow'}:null),events:raw(rows),proof:raw(proof),
   investigation:'null',conflict:raw(conflict),
   source:raw([installed,copies,observations]),model:raw([model['pwa-core-h1-v1-registry'],...genesisVaults.map(([v])=>[v,model[database(v)]])]),
   checks:raw(checks),samples:'[]',pending,debt:raw(debt),
   ledger:raw([p.binding,...ledgers.get(p.binding)]),open:raw(openLedger),
   candidate:kind==='integrate'?bytes:'null',replacement:mid?'null':raw([p.binding,...zeroes()]),
   previous:published.has(kind)&&!mid?lastCapture??first:'null',tickets:raw(tickets),
   temporary:raw(mid?{scan,repeat:[scan,scan],quartet:bytes&&[rowsOf(q),scan,bytes]}[kind]??current:kind==='integrate'?bytes:null),
   before:recovering?'null':raw(imageOf(vs,starts.get(attempt)))
  };
  const lines=log.slice();
  const expected={capture,log:raw(lines),...slots};
  if(kind==='integrate')settled=copy(live);
  const actual={capture:Buffer.byteLength(capture),log:Buffer.byteLength(expected.log)};
  for(const [k,v] of Object.entries(slots))actual[k]=Buffer.byteLength(raw(v));
  const total=Object.values(actual).reduce((a,b)=>a+b,Object.keys(actual).length-1);
  return {kind,mid,attempt,binding:p.binding,capture,stale,approval:stale?digestOf(find(attempt,'approve')):null,
   bytes:total,expected,actual,measured:{log:p.log,capture:p.capture,...p.slots},sizes:p.actual};
 }
 function rowsOf(q){return q.map(x=>raw(x));}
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
 const filled={};
 // A refused append was measured but never published. Only the last point
 // may show such a candidate, exactly one linked event past the original.
 const last=timeline.findLast(x=>x.point)?.point.capture,count=s=>JSON.parse(s).events.length;
 const refused=!!last&&count(last)>count(final);
 if(refused){
  assert.equal(count(last),count(final)+1);
  assert.deepEqual(JSON.parse(last).events.slice(0,-1),JSON.parse(final).events);
  assert(!timeline.slice(timeline.findLastIndex(x=>x.point)).some(x=>x.booked),'refused append was booked');
 }
 const points=reconstruct(timeline,refused?last:final,p=>{
  comparePoint(p,p.measured,p.sizes);
  for(const [k,v] of Object.entries(p.expected)){
   if(bareValues.has(v)){filled[k]??=0;continue;}
   filled[k]=(filled[k]??0)+1;
   // The same comparison must refuse the same point without this content.
   for(const empty of ['null','[]'])assert.throws(()=>comparePoint(p,{...p.measured,[k]:empty},p.sizes),/missing or changed/);
  }
 });
 assert(points.length,'no measuring points');
 for(const k of alwaysEmpty)assert.equal(filled[k],0,'unexpected content '+k);
 return {points:points.length,refused,intermediate:points.filter(p=>p.mid).length,filled};
}
