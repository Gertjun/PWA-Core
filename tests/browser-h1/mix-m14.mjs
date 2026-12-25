import {compareCategories,evidenceFields,interleavings} from '../h1/mix-transition-host.js';
import {classify,applicable,sha,verifyEvidence} from '../h1/mix-r6.mjs';
import {randomUUID} from 'node:crypto';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {readFile,appendFile,mkdir,mkdtemp,cp,rm,writeFile} from 'node:fs/promises';
import {execFile} from 'node:child_process';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {existsSync} from 'node:fs';
import {createReadStream} from 'node:fs';
import {getHeapSnapshot,setFlagsFromString} from 'node:v8';
import {runInNewContext} from 'node:vm';
import {positions} from '../h1/mix-r2.mjs';
import {capacityLimits,requireCapacity,pendingNativeCases,pendingControls} from '../h1/mix-r3.mjs';
import {controller,sourcePaths,reexaminationCases} from './mix-native.mjs';

const emit=x=>console.log(JSON.stringify(x));
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const origin='http://localhost/';
const order=process.env.M14_ORDER;
if(order)assert(['AB','BA','stale'].includes(order));
// Frozen from a separate calibration of group2-1-stage. One reservation
// across both terminals and all four challenges. No release on abort.
const integral=process.argv.includes('--r6');
const proof=integral||process.argv.includes('--proof');
const diagnostics=process.argv.includes('--diagnose');
if(diagnostics)assert(!order&&!process.env.ID);
const boundary=process.argv.includes('--boundary');
const fixed={AB:[2,18,22,1012497],BA:[2,18,22,1010933],stale:[2,21,22,1023461]};
const realized=[0,0,0,0];
if(boundary){
 assert(order&&process.env.ID==='group2-1-stage');
 assert(!process.argv.includes('--plan')&&!process.argv.includes('--join'));
}
// Fixed test ceilings for the observed subset, before opening any DB.
// A stale stage adds prepare/approve/observe, never another dispatch.
function sampledRoute(steps){
 const ceiling=requireCapacity(boundary?fixed[order]:[2,1+5*steps+4+(order==='stale'?3:0),
  16+10*steps,(6+steps)*1024*1024]);
 const rows=[],peak=[0,0,0,0];
 let booked=null;
 return {
  reserve(held){
   assert(!booked);
   booked=requireCapacity(ceiling.map((v,k)=>v+held[k]),ceiling);
  },
  record(row){
   requireCapacity(row.used,booked);
   row.used.forEach((v,k)=>peak[k]=Math.max(v,peak[k]));
   rows.push(row);
  },
  finish(){
   for(const name of ['host reserve','host prepare','host integrate','ticket issued',
    'ticket rejected-issued','ticket consumed','resolve'])
    assert(rows.some(r=>r.point===name),name);
   const future=[0,0,0,0];
   for(const row of rows.slice().reverse()){
    row.used.forEach((v,k)=>future[k]=Math.max(v,future[k]));
    row.remaining=row.used.map((v,k)=>future[k]-v);
   }
   peak.forEach((v,k)=>realized[k]=Math.max(v,realized[k]));
   return {ceiling,peak,rows};
  }
 };
}
// Stream the complete traces. Keep only the per-key summary after hashing.
async function* canonical(path){
 let rest='';
 for await(const chunk of createReadStream(path,{encoding:'utf8'})){
  const lines=(rest+chunk).split('\n');
  rest=lines.pop();
  for(const line of lines){
   const row=JSON.parse(line);
   assert.equal(JSON.stringify(row),line);
   yield row;
  }
 }
 assert.equal(rest,'','missing final LF');
}
const sources=['mix-m14.mjs','mix-native.mjs','mix-r6.mjs','mix-read.mjs','mix-realm.mjs',
 '../h1/mix-transition-host.js','../h1/mix-source-fixture.js','../h1/mix-r6.mjs','../h1/mix-r3.mjs'];
const revision=sha(await Promise.all(sources.map(async file=>sha(await readFile(new URL(file,import.meta.url),'utf8')))));
const cases=[...positions(sourcePaths)];
assert.equal(cases.length,77);
// Exits of one dispatchable step in the coverage table.
const exits=['complete','deny','abort','unknown/abort','unknown/complete','abort/read','complete/read',
 'abort/unproved','complete/unproved','abort/drift','complete/drift','abort/contradiction','complete/contradiction'];
const faults={complete:null,deny:'deny-plan',abort:'abort','unknown/abort':'unknown','unknown/complete':'unknown-complete'};
const summary=row=>row.reduce((v,x)=>v.map((n,k)=>Math.max(n,x[k])),[0,0,0,0]);
const overtakers=()=>interleavings().filter(x=>x.startsWith('stage/')).map(x=>x.split('/')[2]);
if(process.argv.includes('--accept')||process.argv.includes('--register')){
 await register(process.argv[2]==='--accept',process.argv[3]??'.');
}else if(process.argv.includes('--mutations')){
 await mutate();
}else if(process.argv.includes('--table')){
 await coverageTable(process.argv.slice(process.argv.indexOf('--table')+1));
}else if(process.argv.includes('--plan')||process.argv.includes('--join')){
 const index=new Map(),joined=process.argv.includes('--join');
 if(joined){
  const file=await readFile(process.argv[process.argv.indexOf('--join')+1],'utf8');
  const expected=[];
  for(const {id} of cases)for(const terminal of ['abort','complete']){
   const outcome=terminal==='abort'?'abort':'loss';
   for(const suffix of [outcome+'/intact',outcome+'/own',outcome+'/foreign-index/missing','unproved/intact'])
    expected.push([id+'/'+suffix,terminal]);
  }
  assert.equal(file.split('\n').length,617);
  assert(file.endsWith('\n'));
  let n=0;
  for(const line of file.trimEnd().split('\n')){
   const r=JSON.parse(line);
   assert.deepEqual([r.key,r.terminal],expected[n++]);
   assert.equal(JSON.stringify(r),line);
   assert(!('browser' in r)&&!('order' in r));
   assert.equal(r.partial,'PASS');
   assert.equal(r.final,r.baseline);
   assert.equal(r.recoveryWrites,0);
   assert.equal(r.recoveryDispatches,0);
   const rows=index.get(r.key)??[];
   assert(!rows.some(x=>x.terminal===r.terminal));
   rows.push(r);
   index.set(r.key,rows);
  }
  assert.equal(n,616);
  assert.equal(index.size,539);
  const paths=process.argv.slice(process.argv.indexOf('--join')+2);
  const full=process.argv.includes('--full');
  if(full)assert.equal(paths.length,3);
  for(const [i,path] of paths.entries()){
   const order=['AB','BA','stale'][i],counts=new Map();
   const sequence=full?cases.flatMap(({id,phase},j)=>
    phase==='admission'&&order!=='BA'?[[id,null]]:expected.slice(j*8,j*8+8)):[];
   let position=0,control;
   for await(const r of canonical(path)){
    if(full){
     assert.equal(r.order,order);
     const expected=sequence[position++];
     assert(expected);
     assert.equal(r.reachability==='N/A',expected[1]===null);
     assert.deepEqual([r.key??r.id,r.terminal??null],expected);
    }
    if(r.reachability==='N/A'){
     assert(cases.some(p=>p.id===r.id&&p.phase==='admission'));
     assert(['AB','stale'].includes(r.order));
     continue;
    }
    const rows=index.get(r.key);
    assert(rows&&['AB','BA','stale'].includes(r.order));
    assert(!rows.some(x=>x.order===r.order&&x.terminal===r.terminal));
    const base=rows.find(x=>!x.order&&x.terminal===r.terminal);
    for(const k of ['partial','first','settlement','recoveryWrites','recoveryDispatches'])
     assert.equal(r[k],base[k]);
    assert.equal(r.baseline,r.final);
    assert.equal(r.resolveEvent,r.targetEvent+4);
    assert.equal(r.firstDeviation,r.first==='blocked'?r.resolveEvent:null);
    assert.equal(r.stale.length,Number(r.order==='stale'));
    const group=r.key.split('/')[0]+'/'+r.order;
    counts.set(group,(counts.get(group)??0)+1);
    if(full){
     if(/\/(abort|loss)\/intact$/.test(r.key))control=r;
     for(const k of ['seed','lead','dispatches','writes','delta','before','after','targetEvent'])
      assert.deepEqual(r[k],control[k]);
     const peak=[0,0,0,0];
     for(const {used,remaining,parts} of r.capacity.rows.slice().reverse()){
      assert.equal(Object.values(parts).reduce((a,b)=>a+b,0),used[3]);
      requireCapacity(used,r.capacity.ceiling);
      used.forEach((v,k)=>peak[k]=Math.max(v,peak[k]));
      assert.deepEqual(remaining,used.map((v,k)=>peak[k]-v));
     }
     assert.deepEqual(peak,r.capacity.peak);
    }
    rows.push({...r,evidence:hash(r),capacity:{peak:r.capacity.peak}});
   }
   if(full)assert.equal(position,sequence.length);
   for(const count of counts.values())assert.equal(count,8);
  }
 }
 const keys=new Set();
 for(const generate of [pendingNativeCases,pendingControls]){
  for await(const row of generate()){
   assert(!keys.has(row.key));
   keys.add(row.key);
   if(joined){
    const source=!row.id.startsWith('group');
    const evidence=index.get(row.key)??[];
    index.delete(row.key);
    row.diagnosis=source?{
     basis:evidence.length?'writer loss in partial trials only':'planned writer loss, unmeasured',
     owner:'gap: A writer closed, B and reader have separate identities',
     gate:'gap: reader lease cannot attest the original writer generation'
    }:{owner:'N/A: no source intent',gate:'N/A: no source diagnosis'};
    row.partial=evidence.map(r=>({
     order:r.order??'base',terminal:r.terminal,reachability:'executed',originalDB:true,
     firstFailure:r.first==='blocked'?'resolve: blocked':null,eventNumber:r.firstDeviation??null,
     dispatchEvent:r.targetEvent??null,sampledPeak:r.capacity?.peak??null,
     intactControl:row.id+'/'+(r.terminal==='abort'?'abort':'loss')+'/intact',
     dbDiff:{target:r.delta,intervention:r.intervention,recovery:[]},
     dispatches:r.dispatches,measuredWrites:r.writes.length,recoveryWrites:r.recoveryWrites,
     evidence:r.order?r.evidence:hash(r)
    }));
   }
   emit(row);
  }
  assert.equal(keys.size,generate===pendingNativeCases?3234:12243);
 }
 assert.equal(index.size,0);
}else{
 await run();
}
// §95.2.6 D. Which row of the cost table a measured append belongs to.
function costRow(kind,step,stale){
 if(['genesis','binding'].includes(kind))return 'genesis en binding';
 if(kind==='swap')return 'wissel van kostenboek';
 if(kind==='reserve')return 'allocate';
 if(kind==='prepare')return step==='admission'?'prepare admission':
  ['stage','promote','remove-artifact','abandon-remove-stage'].includes(step)?'prepare physical':
  ['stage-ack','enter-committing','commit-ack','domain-ack','complete','source-ack'].includes(step)?'prepare acknowledgement':'prepare completion';
 if(kind==='approve'||kind==='dispatch')return kind;
 if(kind==='observe')return stale?'close denied or stale':'observe complete, abort or unknown';
 if(kind==='readback')return 'observe complete, abort or unknown';
 return ['investigate','authority','settle','contradiction','refusal'].includes(kind)?'lost answer without observe':'read quartet';
}
// One real position per step type and family. Later occurrences of the
// same step are covered by --proof and --r6 per position.
function stepTypes(){
 const rows=new Map();
 for(const p of cases){
  const family=p.mode==='group2'?'group':p.mode==='changed'||p.mode==='staged'?'source':null;
  if(family&&!rows.has(family+'/'+p.phase))rows.set(family+'/'+p.phase,{...p,family});
 }
 return [...rows.values()];
}
// Every key must exist in the results. A missing one is NOT RUN.
function coverageKeys(){
 const keys=[];
 for(const p of stepTypes())for(const branch of [...exits,'stale'])for(const order of ['AB','BA','stale'])
  keys.push(['step',p.family,p.phase,branch,order].join('|'));
 for(const step of overtakers())for(const branch of exits)keys.push(['overtaker','B',step,branch,'A-stage'].join('|'));
 return keys;
}
// Costs of the target attempt only. The complete run is compared with the
// independent reconstruction, including its lead.
function report(base,h,witness,accounting,from,branch){
 const evidence=verifyEvidence(witness,h.state()[0]);
 const bookings=accounting.slice(from).filter(x=>x.point==='reserve'),rows=[];
 assert(bookings.length&&accounting[0].step==='genesis'&&from>0);
 for(const booking of [accounting[0],...bookings])for(const [kind,measured,rest,delta,,,,,,detail] of booking.points)
  rows.push({row:costRow(kind,booking.step,!!detail.closes||kind==='observe'&&detail.branch==='not-dispatched'),kind,step:booking.step,branch:detail.branch,exact:detail.exact,
   measured,booked:detail.ceilingBefore,rest,append:[delta,detail.predictedAppend],objects:[detail.rows,detail.predictedRows],total:[detail.measured,detail.predicted]});
 const last=bookings.at(-1),end=last.points.at(-1),cost=last.costs.find(b=>b.id===end[9].branch);
 if(branch.endsWith('/contradiction')){
  // The dispatch stays open. Both terminals keep their one remaining
  // obligation, the refused reuse of the consumed ticket.
  for(const [id,rest] of end[9].rest){
   assert(id.endsWith('/contradiction'));
   assert.deepEqual(rest,last.costs.find(b=>b.id===id).points.at(-1)[1].map((v,k)=>Math.max(0,v-end[1][k])));
  }
 }else assert.deepEqual(end[2],[0,0,0,0],'open obligation');
 if(branch.endsWith('/drift'))assert(end[9].branch.endsWith('/drift'));
 else assert.equal(end[9].branch,branch);
 const used=summary(last.points.map(p=>p[1]));
 assert(used.every((v,k)=>v<=cost.peak[k]));
 // A known exit is priced exactly. Only a read may stay below its bound.
 if(!branch.includes('/'))assert(rows.every(r=>r.exact&&r.append[0]===r.append[1]&&r.total[0]===r.total[1]));
 return {...base,status:'PASS',branch:end[9].branch,booked:cost.peak,joint:last.peak,used,rest:end[2],exact:rows.filter(r=>r.exact).length,
  appends:rows.length,evidence:{points:evidence.points,filled:evidence.filled},dispatches:h.measure(),rows};
}
// Read result files and print a table. A key without a line is NOT RUN.
async function coverageTable(paths){
 const keys=coverageKeys(),index=new Map(),costs=new Map(),names=new Set(evidenceFields),counts={};
 for(const path of paths)for await(const row of canonical(path)){
  assert.equal(row.revision,revision,'incompatible host');
  assert(keys.includes(row.key)&&!index.has(row.key),'unknown or duplicate '+row.key);
  assert(['PASS','N/A','FAIL'].includes(row.status));
  if(row.status==='N/A')assert(row.reason&&row.checked);
  index.set(row.key,row);
  for(const [k,n] of Object.entries(row.evidence?.filled??{}))if(n)names.delete(k);
  for(const r of row.rows??[]){
   assert(r.total[0]<=r.total[1]&&r.append[0]<=r.append[1]&&r.objects[0]<=r.objects[1],'underestimate '+row.key);
   assert(r.measured.every((v,k)=>v+r.rest[k]<=r.booked[k]),'overbooked '+row.key);
   const best=costs.get(r.row);
   if(!best||r.measured[3]>best.measured[3])costs.set(r.row,{...r,key:row.key,n:(best?.n??0)+1,exact:(best?.exact??0)+Number(r.exact)});
   else{best.n++;best.exact+=Number(r.exact);}
  }
 }
 const status=key=>index.get(key)?.status??'NOT RUN',short={PASS:'uitgevoerd','N/A':'N/A','NOT RUN':'NOT RUN',FAIL:'FAIL'};
 for(const key of keys)counts[status(key)]=(counts[status(key)]??0)+1;
 const out=['Bronhash `'+revision+'`. '+Object.entries(counts).map(([k,n])=>short[k]+' '+n).join(', ')+' van '+keys.length+'.',''];
 const cell=list=>{const s=new Set(list.map(status));return s.size===1?short[[...s][0]]:list.map(k=>k.split('|')[4]+' '+short[status(k)]).join('<br>');};
 for(const [set,title] of [['step','Staptype'],['overtaker','Inhaalstap van B tijdens A groepsstage']]){
  const branches=set==='step'?[...exits,'stale']:exits;
  out.push('| '+title+' | '+branches.join(' | ')+' |','|---|'+branches.map(()=>'---|').join(''));
  for(const id of new Set(keys.filter(k=>k.startsWith(set)).map(k=>k.split('|').slice(1,3).join('|')))){
   out.push('| '+id.replace('|',' ')+' | '+branches.map(b=>cell(keys.filter(k=>k.startsWith(set+'|'+id+'|'+b+'|')))).join(' | ')+' |');
  }
  out.push('');
 }
 const reasons=new Map();
 for(const row of index.values())if(row.status!=='PASS')reasons.set(row.reason,(reasons.get(row.reason)??0)+1);
 out.push('| Reden N/A of FAIL | Aantal |','|---|---:|',...[...reasons].map(([r,n])=>'| '+r.replaceAll('|','/')+' | '+n+' |'),'');
 out.push('| Tabelrij §95.2.6 D | Appends | Exact voorspeld | Hoogste meting | Boeking vooraf | Rest erna | Append gemeten / voorspeld | Bij |','|---|---:|---:|---|---|---|---|---|');
 for(const [name,r] of costs)out.push('| '+[name,r.n,r.exact,r.measured.join(', '),r.booked.join(', '),r.rest.join(', '),r.append.join(' / '),r.key.replaceAll('|',' ')].join(' | ')+' |');
 out.push('','Zonder inhoud op ieder meetpunt: '+([...names].join(', ')||'geen')+'.');
 console.log(out.join('\n'));
 if(counts.FAIL||counts['NOT RUN'])process.exitCode=1;
}
// Each mutation runs the D7 set on a scratch copy outside the repository,
// until its first failing proof. The original sources and the working tree
// are never written. A change is [file, source text, replacement].
function mutations(){
 const N='browser-h1/mix-native.mjs',H='h1/mix-transition-host.js';
 const state={prefix:'prefix:prefix??capture(),',catalog:'catalog:raw([genesis,sessions,profiles]),',
  reader:'reader:raw(q?[q.index,q.physical,q.source??null,q.lease??null,q.result??null,q.binding?.profile??null,q.binding?.locks??null]:null),',
  successor:'successor:raw(successor?[successor.binding?.profile??null,successor.binding?.locks??null,!!successor.inspected,successor.credential]:null),',
  identity:'identity:raw(q?.identity??null),',dispatch:'dispatch:raw(q?.d??null),',subject:'subject:raw(q?.subject??null),',
  scan:'scan:raw(q?.scan??null),',ticket:'ticket:raw(q?.held??null),',events:'events:raw(q?.events??null),',
  proof:'proof:raw(readProof),',conflict:'conflict:raw(contradiction)};'};
 const stated=Object.entries(state).map(([k,s])=>[H,s,k+":'null'"+(k==='conflict'?'};':',')]);
 const inventory=[['source','source:f.retainedSource(),model',"source:'null',model"],
  ['model','model:raw([f.reg(),...f.db]),checks',"model:'[]',checks"],
  ['checks',"checks:raw(checks),samples:raw(samples),\n   // The","checks:'[]',samples:raw(samples),\n   // The"],
  ['pending','pending:retainedPending()}',"pending:'null'}"],
  ['pending.unproved','pending.unproved??null','null'],
  ['pending.subject','pending.subject??null','null'],
  ['draft',"draft:draft?raw(draft()):'null'","draft:'null'"],
  ['before',"before:active?raw(active.before):'null'","before:'null'"],
  ['tweede scan voor dispatch (W-1)','current:raw(active?.current??null)',"current:'null'"],
  ['readback','readback:raw(active?.readback??null)',"readback:'null'"],
  ['log','.includes(v)),log,debt','.includes(v)),log:[],debt'],
  ['tickets','tickets:raw(tickets),temporary',"tickets:'[]',temporary"],
  ['doelbeeld voor dispatch (W-4)','active.after??null:null)','null:null)'],
  ['scans in de hand (N-6)','flight:raw(flight),proposal',"flight:'[]',proposal"],
  ['voorstellen (W-5)','proposal:f.retainedProposals(),',"proposal:'[[],[]]',"],
  ['temporary (charge)','temporary:raw(temporary),profile',"temporary:'null',profile"]];
 const slots=[['temporary (tussenbeeld)',"previous:'null',temporary:raw(value)","previous:'null',temporary:'null'"],
  ['debt','draft,debt:raw(debt??null),\n   ledger',"draft,debt:'null',\n   ledger"],
  ['ledger','ledger:raw(book.ledger),open',"ledger:'null',open"],
  ['open','open:raw(book.open),book',"open:'null',book"],
  ['kostenboek (W-2)','book:bookSlot(book),plan',"book:'null',plan"],
  ['voorspelde beelden (W-2)','plan:planSlot(book),\n   tickets',"plan:'null',\n   tickets"],
  ['candidate',':{candidate,replacement',":{candidate:'null',replacement"],
  ['replacement','replacement:raw([book.binding,empty,empty]),previous',"replacement:'null',previous"],
  ['vervangen kostenboek (W-2)','replacement:closedBook(given.replacing)','replacement:raw([book.binding,empty,empty])'],
  ['previous',"previous:next===before?'null':before}","previous:'null'}"],
  ['capture','actual={capture:length(next),log','actual={capture:4,log']];
 const report='tell({label,mid,attempt:book.attempt,binding:book.binding,capture:next,';
 const older='mid?(c=>raw({...c,events:c.events.slice(0,-1)}))(JSON.parse(next)):next';
 const kept='  tickets.push(raw([state,frozen,ticket]));',told='  witness?.push({ticket:[state,frozen,ticket??null]});\n';
 const ticketPoint="h.intermediate('ticket '+state,null);";
 const scanPoint="meter?.intermediate('scan',null);",scanCost="mid('scan',2,{...seen,tickets:ticketRows(8)},comparing),";
 const published="branches.push({id:terminal+'/'+kind,points:[...until,...published]});";
 const bound='JSON.parse(before).frontier,++serial,lease,hash(e[13])',plan="   if(kind==='dispatch'||!open.length)book.plan=null;";
 const gate='if(!live(book).length||waiting){window(',report2='  tell({label,window:true';
 const measured='const log=inventory().log,slots=contents(given),',near="actual[key]>wanted[key]){",hold="if(holding&&['scan','write'].includes(key))flight.push(value);";
 const swap="  commit();\n  accounting.push(row);",memory=[H,'let book,frozen=false,serial=0,staged=null;','let book,frozen=false,serial=0,staged=null;const archive=[];'],dispatched="   if(kind==='dispatch'||!open.length)book.plan=null;";
 const unchecked=[[H,'const fits=coveringBranches(options,actual,current);','const fits=coveringBranches(options,actual,current);if(!fits.length)fits.push(options[0]);'],
  [H,'staged?actual[key]!==wanted[key]:'+near,'false){'],[H,'if(!staged&&own>room){','if(false){'],
  [H,"for(const key of fields)if(actual[key]>cost[key])failBudget('window '","for(const key of fields)if(false)failBudget('window '"],
  [H,"assert(measured<=predicted&&delta<=predictedAppend&&rows<=predictedRows,'MIX capacity: underestimated append');",'']];
 return [
  ...inventory.map(([k,a,b])=>['leeg: '+k,[N,a,b]]),
  ...stated.map((r,i)=>['leeg: '+Object.keys(state)[i],r]),
  ['leeg: hele private hoststaat',...stated],
  ...slots.map(([k,a,b])=>['leeg: '+k,[H,a,b]]),
  // Removed from the measurement and from its forecast alike, so that
  // only the witness can still notice.
  ['ongemeld en ongeprijsd: pending.unproved',[N,'pending.unproved??null','null'],[H,'classification,unproved,subject]));','classification,null,subject]));']],
  ['ongemeld en ongeprijsd: draft',[N,"draft:draft?raw(draft()):'null'","draft:'null'"],[H,'const draft=n=>size(','const draft=n=>6+0*size(']],
  ['ongemeld en ongeprijsd: kostenboek',[H,'book:bookSlot(book),plan',"book:'null',plan"],
   [H,'const open=text(null);','const open=6;'],[H,"cost.book=text(id==='suspended'?null:id);",'cost.book=6;']],
  ['getuige: tussenbeeld één gebeurtenis ouder',[H,report,report.replace('capture:next','capture:'+older)]],
  ['getuige: tussenbeelden niet gemeld',[H,report,'if(!mid)'+report]],
  ['getuige: geweigerde overgang niet gemeld',[N,told,"  if(!state.startsWith('rejected-'))"+told.trim()+'\n']],
  ['geweigerde overgang niet bewaard',[N,kept,"  if(!state.startsWith('rejected-'))"+kept.trim()]],
  ['geweigerde overgang niet bewaard en niet gemeld',[N,told+kept,"  if(state.startsWith('rejected-'))return;\n"+told+kept]],
  ['tussenbeeld weg: scan',[H,scanPoint,'']],
  ['tussenbeeld weg: repeat',[H,"meter?.intermediate('repeat',repeat);",'']],
  ['tussenbeeld weg: quartet',[N,"h.intermediate('quartet',[events,scan,bytes]);",'']],
  ['tussenbeeld weg: alle ticketbeelden',[N,ticketPoint,'']],
  ['tussenbeeld weg, ook uit de prognose: scan',[H,scanPoint,''],[H,scanCost,'']],
  ['tussenbeeld weg, ook uit de prognose: alle ticketbeelden',[N,ticketPoint,''],
   [H,published,published.replace(']}',"].filter(p=>!p.kind.startsWith('ticket '))}")]],
  ['binding zonder frontier',[H,bound,bound.replace('JSON.parse(before).frontier','null')]],
  ['binding zonder poort',[H,bound,bound.replace('lease','0')]],
  ['binding zonder delta',[H,bound,bound.replace('hash(e[13])','null')]],
  ['leesidentiteit bij een verzoek vervangen',[H,'identity:raw(q?.identity??null)',"identity:raw(q?.identity?[q.identity[0],q.identity[1],q.identity[2],q.identity[4],q.identity[3]]:null)"]],
  ['rest altijd nul',[H,'const remaining=rest.reduce((v,[,r])=>top(v,r),zero);','const remaining=zero;']],
  ['geboekte rest altijd nul',[H,'book.ledger=[book.binding,digits(current),digits(remaining)];','book.ledger=[book.binding,digits(current),empty];']],
  ['restgrens: book.ceiling=ceiling verwijderd',[H,'   book.ceiling=ceiling;\n','']],
  ['restgrens: controle op verlaagde grens verwijderd',[H,'try{requireCapacity(sum,book.ceiling);}','try{requireCapacity(sum,book.peak);}']],
  ['verzegelde prognose achteraf gewijzigd',[H,plan,"   if(kind==='dispatch')book.sealed=book.sealed.replace('000','001');\n"+plan]],
  ['zegelcontrole weg en prognose achteraf gewijzigd',[H,plan,"   if(kind==='dispatch')book.sealed=book.sealed.replace('000','001');\n"+plan],
   [H,"assert.equal(hash(b.sealed),b.seal,'MIX capacity: changed forecast');",'']],
  ['validate: geen grens binnen een verplichting',[H,near,'false){'],[H,'if(!staged&&own>room){','if(false){']],
  ['validate: som van de categorieën niet begrensd',[H,'if(sum>book.ceiling[3]){','if(false){']],
  ['validate: niet gemeten tussen twee boekingen',[H,gate,'if(!live(book).length&&!waiting)return;\n  if(waiting){window(']],
  ['validate: niet gemeten terwijl A wacht',[H,gate,'if(waiting)return;\n  if(!live(book).length){window(']],
  ['venster zonder grens',[H,"if(actual[key]>cost[key])failBudget('window '","if(false)failBudget('window '"]],
  ['scan: rijgrens weg',[H,"<=scanRows,'MIX capacity: scan rows'","<=1e9,'MIX capacity: scan rows'"]],
  ['scan: labels voor één extra rij geprijsd',[H,'labelBound(actual,foreign,scanRows)','labelBound(actual,foreign,1)']],
  ['prognose: stringlaag van proof ontbreekt',[H,'proof:size(raw(readProof))+three','proof:size(raw(readProof))+two']],
  ['prognose: stringlaag van scan ontbreekt',[H,'scan:size(raw(scan))+two};\n   const passed','scan:size(raw(scan))+one};\n   const passed']],
  ['prognose: één byte te laag per punt',[H,'n+cost[k],fields.length-1);','n+cost[k],fields.length-2);']],
  ['prognose: native regel ontbreekt',[H,'{...both,log:size(written),previous:size(D)}','{...both,log:size(log),previous:size(D)}']],
  ['prognose: objectrij ontbreekt',[H,'vector:[i,e,o+rows,0]','vector:[i,e,o+rows-1,0]']],
  ['prognose: restschuld van A ontbreekt',[H,'  if(debt&&complete){','  if(false){']],
  ['prognose: unknown zonder native complete',[H,"for(const terminal of ['abort','complete']){\n    const actual=","for(const terminal of ['abort']){\n    const actual="]],
  ['genesis: geen boeking vooraf (W-3)',[N,' if(accounting)h.genesis(raw(expected(1)));\n','']],
  ['genesis: binding niet gemeten (W-3)',[N,"\n if(accounting)h.meter('binding');",'']],
  ['V-1: tegenspraakpoort verwijderd',[H,"if(raw(image)===(tx.outcome==='complete'?s.prior:s.successor)){",'if(false){']],
  // R7-E. Every repaired point, each on its own.
  ['N-1: vervangen boek blijft aan het nieuwe hangen',[H,swap,'  book.trace.old=[closedBook(previous)];\n'+swap]],
  ['N-1: vorig boek blijft aan het nieuwe hangen',[H,swap,swap+'\n  book.trace.previous=previous;']],
  ['N-2: scan pas bewaard gemeld na het ticket, ook in de prognose',[H,'return {prefix:prefix??capture(),','const late=q&&!q.ticket&&q.scan&&String(ticketed).endsWith("consumed");\n  return {prefix:prefix??capture(),'],
   [H,'scan:raw(q?.scan??null)','scan:raw(late?null:q?.scan??null)'],[H,'  intermediate:(label,slot)=>meter?.intermediate(label,slot),','  intermediate:(label,slot)=>{ticketed=label;return meter?.intermediate(label,slot);},'],
   [H,'recheck=null,contradiction=null,recheckReader;','recheck=null,contradiction=null,recheckReader,ticketed=null;'],[H,'ticketAt(8,2,seen)','ticketAt(8,2,allowed)']],
  ['N-3/M1: vensters zonder scans',[H,measured,measured.replace('given)',"label==='answer'?given:{before:'null',current:'null',readback:'null',pending:'null',...given})")]],
  ['N-3/M11: vensters niet gemeld, behalve bound en de proefnotitie',[H,report2,report2.replace('  tell',"  if((['answer','bound'].includes(label)||raw(slots).includes('transient')))tell")]],
  ['N-3: antwoorden binnen een verplichting niet gemeld',[H,report2,report2.replace('  tell',"  if((label!=='answer'||raw(slots).includes('transient')))tell")]],
  ['N-3/M5: 4 kB extra in pending binnen de speling',[H,measured,measured.replace('given)',"label==='answer'&&!staged&&unpackCost(book.near).pending>10000&&inventory().pending==='null'?{pending:raw('x'.repeat(4096)),...given}:given)")]],
  ['N-4: bronstage mag wachten',[H,'!previous.open&&debt.event[13].length!==19&&','!previous.open&&']],
  ['N-5: genesis dubbel bewaard',[H,'options.mixedHistory?allocation.handover():','options.mixedHistory?clone(allocation.handover()):'],['h1/mix-evidence-host.js','return {genesis:freeze(original),','return {genesis:original,']],
  ['N-6: scan wordt niet vastgehouden bij aankomst',[N,hold,"if(holding&&key==='write')flight.push(value);"],[N,"  assert(at>=0,'released twice');\n  flight.splice(at,1);","  if(at>=0)flight.splice(at,1);"]],
  ['N-6: derde scan na een weigering buiten de meting om',[N,'   assert.deepEqual(await preflight(s),before);\n   fault=null;',"   assert.deepEqual(await invoke(s.handle,'scan'),before);\n   fault=null;"]],
  ['N-6: extra scan zonder meting, naast de gemeten',[N,'   assert.deepEqual(await preflight(s),before);\n   fault=null;',"   assert.deepEqual(await preflight(s),before);await invoke(s.handle,'scan');\n   fault=null;"]],
  ['N-6: scans in de hand niet geprijsd',[H,"kind==='dispatch'?again??{flight:inHand([prior,other(prior.registry)])}:undefined",'undefined']],
  ['N-7/R4: quartet te laag geprijsd, hostcontrole uit',[H,'temporary:size(raw([part.events,scan,bytes]))+two+three},{gap','temporary:4},{gap'],...unchecked],
  ['N-7: scans in de hand te laag geprijsd, hostcontrole uit',[H,"kind==='dispatch'?again??{flight:inHand([prior,other(prior.registry)])}:undefined",'undefined'],...unchecked],
  ['N-7: venster te laag geprijsd, hostcontrole uit',[H,'flight:Math.max(scans,resuming(prior.registry),resuming(successor.registry)),checks','flight:emptyHand,checks'],...unchecked],
  ['W-4: doelbeeld ongemeld en ongeprijsd',[N,'active.after??null:null)','null:null)'],[H,'const aimed={target:size(h1)}','const aimed={}']],
  ['W-4: doelbeeld niet geprijsd',[H,'const aimed={target:size(h1)}','const aimed={}']],
  ['N-8/R2: plan tijdelijk 1 MB groter',[H,measured,measured.replace('given)',"label==='answer'&&book.ceiling[3]>6e5?{plan:raw([book.plan,'x'.repeat(1000000)]),...given}:given)")]],
  ['N-8/R3: plan groeit ter plekke, tot approve',[H,swap,swap+"book.plan[1].push('x'.repeat(100000));"]],
  ['N-8/R3: idem zonder bevroren plan',[H,'plan[2],plan])Object.freeze(x);','plan[2],plan])void x;'],[H,swap,swap+"book.plan[1].push('x'.repeat(100000));"],
   [H,"  if(!['swap','genesis'].includes(kind))validate();","  if(!['swap','genesis'].includes(kind))validate();\n  if(kind==='approve'&&book.plan?.[1].at(-1)[0]==='x')book.plan[1].pop();"]],
  ['N-8: notitie over een verlopen goedkeuring één byte te krap',[H,"burned:['stale approval burned',uuid,digest,digest]","burned:['stale approval burne',uuid,digest,digest]"]],
  ['N-8: notities na een lezing niet geprijsd',[H,'added:[notes.bound,notes.fresh(wide,result)]','added:[]']],
  ['N-8: attest van de nieuwe eigenaar niet geprijsd',[H,'proof:size(raw(raw([link,part.events,dispatch[8],wide,scan,attest])))','proof:4']],
  ['nieuwe eigenaar zonder zijn eigen identiteit',[H,'!!successor.inspected,successor.credential]','!!successor.inspected]']],
  ['M6: extra slot in de gedeelde profielmodule',['../js/core/h1/profile.js',"':unlocked-session')]);","':unlocked-session'),'pwa-core:h1:group:'+p.scopeId+':extra']);"]],
  ['M7: bron leeg bij de tweede approve',[H,'  const given=replacing?{replacing}:{candidate,',"  const second=kind==='approve'&&(nativeMeter.n=(nativeMeter.n??0)+1)===2;\n  const given=replacing?{replacing}:{...(second?{source:'null'}:{}),candidate,"]],
  ['M12: binding zonder volgnummer',[H,bound,bound.replace('++serial','(++serial,1)')]],
  ['R6: boek leeg in het venster',[H,measured,measured.replace('given)',"label==='answer'?given:{book:'null',...given})")]],
  // R7-F.
  ['B-1: onderwerp op ticket prepared ongemeld en ongeprijsd',[H,'  q.subject=subject; // Listed','  // Listed'],[H,'q.authority=authority;','q.authority=authority;q.subject=subject;'],
   [H,'ticketAt(0,1,{...allowed,ticket:text}),','ticketAt(0,1,{reader:allowed.reader,ticket:text}),']],
  ['B-1: onderwerp op ticket prepared niet geprijsd',[H,'ticketAt(0,1,{...allowed,ticket:text}),','ticketAt(0,1,{reader:allowed.reader,ticket:text}),']],
  ['B-2: poort niet gecontroleerd voor de boeking telt',[H,'  try{await gate(lease);}\n  catch','  try{}\n  catch']],
  ['B-2: boeking blijft staan na een verloren poort',[H,'if(frozen)throw error;book=previous;witness',"if(frozen)throw error;witness"]],
  ['B-2: laatste poort weg voor een overgang',[H,'    if(lease)await meter.gate(lease);if(capture()','    if(capture()']],
  ['B-2: laatste poort weg voor een allocatie',[H,'    if(lease)await meter.gate(lease);\n','']],
  ['B-4: leesidentiteit pas gemeld na bind',[H,'identity:raw(q?.identity??null)','identity:raw(q?.binding?q.identity:null)']],
  ['B-4: nieuwe eigenaar niet gemeld bij zijn eerste antwoord',[H,"answered('renew',s);",'']],
  ['W-5: voorstel van de lopende stap niet geprijsd',[H,'const common={...commonCosts(now),...working,','const common={...commonCosts(now),proposal:left,']],
  ['W-5: voorstel blijft na de stap',[N,'active=null;f.release(i);','active=null;']],
  ['W-5: geweigerde operatie blijft bewaard',['h1/mix-source-fixture.js','if(first&&h.ledger()===known)forget();','']],
  ['B-6: iedere scan in een ongenoemde lijst',[N,hold,hold+'if(key===\'scan\')leak.push(value);'],[N,' const flight=[],seats',' const leak=[],flight=[],seats']],
  ['B-6: vervangen boek verpakt in een archief',memory,[H,swap,'  archive.push(raw([0,closedBook(previous)]));\n'+swap]],
  ['B-6: wachtend boek bewaard bij inhalen',memory,[H,swap,'  if(debt)archive.push(bookSlot(previous));\n'+swap]],
  ['B-7: geen prijs na het laatste punt',[H,'??(({cost,vector})=>[cost.flight,vector[3]])(forecast.branches.find(x=>x.id===id).points[at])','??[0,0]']],
  ['B-7: geweigerde eigenaar niet gemeld',[N,'if(begun&&!s.locked||s.page.isClosed())witness','if(s.page.isClosed())witness']],
  ['B-7: einde van een stap niet gemeten',[N,"key==='leave'&&h.frozen()","key==='leave'"]],
  ['R7: tweede scan weg uit meting en prognose (W-1)',[N,'current:raw(active?.current??null)',"current:'null'"],[H,'current={current:size(h0)}','current={}']]
 ];
}
// The other direction. These versions count a text wherever the review of
// R7-D found it missing. The host refused its own step then. It must accept
// now, because the text is already part of the inventory or is gone.
function fuller(){
 const N='browser-h1/mix-native.mjs',H='h1/mix-transition-host.js';
 return [
  ['E1: scan meetellen na repeat',[H,'recheck=null,contradiction=null,recheckReader;','recheck=null,contradiction=null,recheckReader,kept=null;'],
   [H,'if(repeat!==q.scan)fail();','if(repeat!==q.scan)fail();kept=q.scan;'],[H,'q.ticket=ticket;q.lease=lease;','q.ticket=ticket;q.lease=lease;kept=null;'],
   [H,'scan:raw(q?.scan??null)','scan:raw(q?.scan??kept)']],
  // Follows every property, also those that are not enumerable, to any
  // depth. On R7-D this finds the function that kept the replaced book.
  ['E2: alles meetellen wat aan het boek hangt en niet in de meting staat',[H,'replacement:raw([book.binding,empty,empty]),previous','replacement:raw([book.binding,empty,empty,...hung(book)]),previous'],
   [H,' const closedBook=b=>',` function hung(root){
  const counted=new Set([root,root.stale].filter(Boolean).flatMap(b=>[b.sealed,...(b.plan?[b.plan[0],...b.plan[1]]:[])])),seen=new Set(),found=[];
  (function walk(x){
   if(typeof x==='function'||typeof x==='string'&&x.length>1000&&!counted.has(x))found.push(String(x));
   if(x===null||!['object','function'].includes(typeof x)||seen.has(x))return;
   seen.add(x);
   if(x instanceof Map)for(const pair of x)walk(pair);
   for(const d of Object.values(Object.getOwnPropertyDescriptors(x)))walk(d.value);
  })(root);
  return found;
 }
 const closedBook=b=>`]],
  ['E3: scan tijdens preflight meetellen',[N,'let busy=false,pending,active','let early=null,busy=false,pending,active'],
   [N,"  const state=await call(s.handle,'scan');\n  try{","  const state=await call(s.handle,'scan');\n  early=state;\n  try{"],[N,'  }finally{release(state);}\n }\n async function step','  }finally{early=null;release(state);}\n }\n async function step'],
   [N,'flight:raw(flight),proposal','flight:raw(!early||flight.includes(early)?flight:[early,...flight]),proposal']],
  ['E4: berekend doelbeeld voor dispatch meetellen',[N,'target:raw(','target:counted=raw('],[N,'let busy=false,pending,active','let counted,busy=false,pending,active'],
   [N,'flight:raw(flight),proposal','flight:raw(active?.after&&active.after!==debt?.after&&counted!==raw(active.after)?[active.after,...flight]:flight),proposal']],
  ['R5: derde scan na een weigering meetellen',[N,'   assert.deepEqual(await preflight(s),before);\n   fault=null;',
   "   const third=await call(s.handle,'scan');if(!flight.includes(third))temporary=third;await foreign(s.i);await call(s.handle,'check');release(third);temporary=null;\n   assert.deepEqual(third,before);\n   fault=null;"]]
 ];
}
async function mutate(){
 // MUTATION selects names, PART splits them.
 const root=new URL('../..',import.meta.url).pathname,select=new RegExp(process.env.MUTATION??''),[part,parts]=(process.env.PART??'0/1').split('/').map(Number);
 const full=new Set(fuller().map(([name])=>name)),list=[['geen'],...mutations(),...fuller()].filter(([name])=>select.test(name)).filter((_,i)=>i%parts===part);
 assert(list.length,'empty selection');
 const base=await mkdtemp(join(tmpdir(),'m14-mutation-'));
 let bad=0,next=0;
 async function worker(){
  while(next<list.length){
   const n=next++,[name,...changes]=list[n],dir=join(base,String(n));
   for(const part of ['js','tests'])await cp(join(root,part),join(dir,part),{recursive:true,filter:p=>!p.includes('node_modules')});
   for(const [file,from,to] of changes){
    const path=join(dir,'tests',file),text=await readFile(path,'utf8');
    assert.equal(text.split(from).length,2,name+': source text not unique');
    await writeFile(path,text.replace(from,()=>to));
   }
   const {code,stdout}=await new Promise(done=>execFile(process.execPath,['--max-old-space-size=2000',join(dir,'tests/browser-h1/mix-m14.mjs'),'--d7'],
    {maxBuffer:2**31-1,env:{...process.env,D7:process.env.MUTATION_D7??'',D7_FIRST:changes.length&&!full.has(name)?'1':''}},(error,stdout)=>done({code:error?.code??0,stdout})));
   const results=stdout.split('\n').filter(Boolean).map(JSON.parse).filter(x=>x.name),failed=results.filter(x=>x.failure);
   const broken=changes.length>0&&!full.has(name);
   const ok=results.length>0&&(broken?code!==0&&failed.length>0:code===0&&!failed.length);
   if(!ok)bad++;
   emit({mutation:name,verdict:ok?broken?'ontdekt':'PASS':broken?'ONOPGEMERKT':'GEWEIGERD',proofs:results.length,
    by:failed.map(x=>x.name),first:failed[0]?.failure.replace(/\s+/g,' ').slice(0,400)});
   await rm(dir,{recursive:true});
  }
 }
 await Promise.all([worker(),worker()]);
 await rm(base,{recursive:true});
 if(bad)process.exitCode=1;
}
async function run(){
if(process.env.ID)assert(cases.some(p=>p.id===process.env.ID),'unknown position');
const {chromium}=process.env.PLAYWRIGHT_MODULE?await import(process.env.PLAYWRIGHT_MODULE):
 createRequire(import.meta.url)('playwright');
const browser=await chromium.launch({executablePath:process.env.CHROMIUM??process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE});
const cache=new Map();
// Every mutating request and native terminal on the original databases,
// from all pages, before the controller receives its own answer.
function observeDatabase(){
 const seen=new WeakMap(),page=crypto.randomUUID();
 function track(tx){
  if(!seen.has(tx)){
   const requests=[],version=tx.mode==='versionchange';
   seen.set(tx,requests);
   const done=event=>(requests.length||version)&&console.log('DB '+JSON.stringify({name:tx.db.name,version,outcome:event.type,
    stores:version?[...tx.db.objectStoreNames]:null,requests}));
   tx.addEventListener('complete',done);tx.addEventListener('abort',done);
  }
  return seen.get(tx);
 }
 // Every completed read as well, so that a scan cannot stay unmeasured.
 const open=IDBDatabase.prototype.transaction;
 IDBDatabase.prototype.transaction=function(...args){
  const tx=Reflect.apply(open,this,args);
  // Listen before the page itself does, so that the terminal is reported
  // before the answer that depends on it.
  if(tx.mode==='readwrite')track(tx);
  else tx.addEventListener('complete',()=>console.log('READ '+JSON.stringify({name:tx.db.name,page})));
  return tx;
 };
 const create=IDBDatabase.prototype.createObjectStore;
 IDBDatabase.prototype.createObjectStore=function(...args){
  const store=Reflect.apply(create,this,args);
  track(store.transaction);
  return store;
 };
 for(const method of ['put','add','delete','clear']){
  const fn=IDBObjectStore.prototype[method];
  IDBObjectStore.prototype[method]=function(...args){
   const requests=track(this.transaction),result=Reflect.apply(fn,this,args);
   requests.push(method==='delete'?[this.name,method,args[0]]:[this.name,method,args[1],args[0]]);
   return result;
  };
 }
}
async function context(witness){
 const ctx=await browser.newContext({serviceWorkers:'block'});
 if(witness){
  ctx.on('console',msg=>{if(msg.text().startsWith('DB '))witness.push({db:JSON.parse(msg.text().slice(3))});
   else if(msg.text().startsWith('READ '))witness.push({read:JSON.parse(msg.text().slice(5))});});
  await ctx.addInitScript(observeDatabase);
 }

  await ctx.route('**/*',async route=>{
   const url=route.request().url();
   if(url===origin)return route.fulfill({contentType:'text/html',body:'<!doctype html>'});
   if(new URL(url).origin!==new URL(origin).origin||route.request().method()!=='GET')return route.abort();
   const file=new URL(url).pathname;
   if(!/^\/js\/core\/h1\/[\w-]+\.js$/.test(file))return route.abort();
   if(!cache.has(file))cache.set(file,await readFile(new URL('../..'+file,import.meta.url)));
   await route.fulfill({contentType:'text/javascript',body:cache.get(file)});
  });
 return ctx;
}
// The proof announces its own intervention and inspection to the witness.
function watched(witness,h){
 return {...h,
  async alter(kind){
   witness.push({alter:{kind}});
   let result;
   try{result=await h.alter(kind);}
   finally{witness.push({alter:{done:true,unreachable:!result||!!result.unreachable}});}
   return result;
  },
  async inspect(omit){
   const result=await h.inspect(omit);
   witness.push({inspected:true});
   return result;
  }
 };
}
async function trial({id,mode,path,prefix,at},outcome,challenge,abort,row){
 const accounting=proof?[]:null;
 const samples=order&&!proof?sampledRoute(at+prefix.length+2):null;
 if(boundary){
  // Exercise the same admission before opening a context or creating a DB.
  for(const mask of [1,2,4,8,15])
   assert.throws(()=>samples.reserve(fixed[order].map((_,k)=>Number(!!(mask&(1<<k))))),/capacity/);
 }
 samples?.reserve([0,0,0,0]);
 const witness=proof?[]:null,ctx=await context(witness);
 try{
  const requests=[];
  ctx.on('console',msg=>{
   if(msg.text().startsWith('REQ '))requests.push(JSON.parse(msg.text().slice(4)));
  });
  await ctx.addInitScript(()=>{
   for(const method of ['put','add','delete','clear']){
    const fn=IDBObjectStore.prototype[method];
    IDBObjectStore.prototype[method]=function(...args){
     const result=Reflect.apply(fn,this,args);
     console.log('REQ '+JSON.stringify([this.transaction.db.name,this.name,method,args.at(-1)]));
     return result;
    };
   }
  });
  const owner=mode==='group2'?1:2;
  const windows=[];
  const native=await controller(ctx,origin,owner,false,line=>windows.push(JSON.parse(line.slice(line.indexOf(' ')))),samples?.record,accounting,null,witness);
  const h=witness?watched(witness,native):native;
  const seed=requests.length;
  assert.equal(seed,3);
  const a=h.operation(owner,!mode.startsWith('unchanged'),!mode.startsWith('group')),b=h.operation(3-owner);
  const lead=[...prefix.map(x=>[x]),...path.slice(0,at)];
  const admit=async op=>assert((await op.run('admission')).committed);
  if(order==='AB'||order==='stale'){
   assert.deepEqual(lead.shift(),['admission']);
   if(order==='AB'){
    await admit(a);await admit(b);
   }else{
    // Interleave the other admission with a group stage approval.
    const [group,other]=owner===1?[a,b]:[b,a];
    await admit(group);
    h.between(()=>admit(other));
    assert((await group.run('stage')).stale);
   }
  }else await admit(b);
  for(const args of lead)assert((await a.run(...args)).committed);
  const before=await h.image(),start=requests.length;
  const unproved=outcome==='unproved';
  h.inject(unproved?(abort?'withhold-abort':'withhold'):abort?'revoke':'loss');
  const target=()=>a.run(...path[at]);
  await assert.rejects(target(),/owner lost/);
  const after=await h.image(),end=requests.length,dispatches=h.measure();
  assert.equal(dispatches,at+prefix.length+2);
  const stores=Object.entries(before).flatMap(([db,tables])=>Object.keys(tables).map(k=>[db,k]));
  assert.equal(stores.length,25);
  const delta=stores.filter(([db,k])=>hash(before[db][k])!==hash(after[db][k]));
  const writes=requests.slice(start,end);
  assert(writes.length);
  const affected=new Set(writes.map(r=>JSON.stringify([r[0]==='pwa-core-h1-v1-registry'?'registry':r[0],r[1]])));
  assert.deepEqual(new Set(delta.map(d=>JSON.stringify(d))),abort?new Set():affected);
  if(abort)assert.deepEqual(before,after);
  const probe=row?.control??row?.challenge;
  const refusal=row&&['original','attestation','owner','gate','frontier','target'].includes(row.challenge);
  const intact=refusal||challenge==='intact';
  const altered=intact?null:await h.alter(challenge);
  const baseline=intact?after:await h.image();
  if(altered?.unreachable){
   assert.deepEqual(baseline,after);
   assert.equal(requests.length,end);
   assert.equal(h.measure(),dispatches);
   return {key:row.key,order,unreachable:altered,context:sha(randomUUID()),after:hash(after),
    originalDB:true,dispatches,recoveryWrites:0};
  }
  const recoveryStart=requests.length;
  assert.equal(recoveryStart-end,intact?0:challenge==='both'?2:1);
  const expected=abort?'prior':'successor';
  const first=await h.resolve(refusal?{reject:probe}:undefined);
  assert.equal(first,refusal||unproved||!intact?'blocked':expected);
  const contradiction=h.contradiction();
  if(contradiction){
   assert(!intact&&!unproved);
   assert.deepEqual(JSON.parse(contradiction).slice(1),abort?['abort','successor']:['complete','prior']);
   assert.equal(h.events().at(-1)[6],'dispatch');
   await assert.rejects(h.inspect());
   await assert.rejects(h.reexamine());
   await assert.rejects(h.resolve());
  }else if(refusal){
   assert.equal(h.events().at(-1)[6],'dispatch');
  }else if(!intact){
   if(!unproved)h.checkFault(altered);
   await assert.rejects(h.inspect());
   await assert.rejects(h.reexamine());
   await assert.rejects(h.resolve());
  }else if(unproved){
   const [one,two]=await Promise.allSettled([h.reexamine(undefined,0,probe?.startsWith('P-')?probe.slice(2):undefined),h.reexamine()]);
   if(one.status==='rejected')throw one.reason;
   assert.equal(one.value,expected);
   assert.equal(two.status,'rejected');
   assert.match(two.reason.message,/no new settlement/);
   assert.equal((await h.auditExtension()).result,expected);
   assert.equal(windows.length,1);
  }else await h.inspect(probe?.startsWith('P-')?probe.slice(2):undefined);
  if(probe==='B-before-A'){
   await assert.rejects(b.run('stage'),/blocked/);
   await assert.rejects(target(),/blocked/);
  }else{
   await assert.rejects(target(),/blocked/);
   await assert.rejects(b.run('stage'),/blocked/);
  }
  const final=await h.image();
  assert.deepEqual(final,baseline);
  assert.equal(requests.length,recoveryStart);
  assert.equal(h.measure(),dispatches);
  let extra=diagnostics?{diagnosis:await h.diagnoseClassification(false)}:{};
  if(diagnostics)assert.equal(requests.length,recoveryStart);
  if(witness){
   const {points,intermediate,filled}=verifyEvidence(witness,h.state()[0]);
   extra.evidence={points,intermediate,filled};
  }
  if(order){
   const events=h.events(),last=events.at(-1),dispatch=events.at(refusal||contradiction?-1:-5);
   assert.equal(last[6],refusal||contradiction?'dispatch':'resolve');
   assert.equal(dispatch[6],'dispatch');
   const stale=events.filter(e=>e[6]==='observe'&&e[13][1]==='not-dispatched');
   assert.equal(stale.length,Number(order==='stale'));
   extra={...extra,order,contradiction,stale:stale.map(e=>e[4]),targetEvent:dispatch[4],resolveEvent:last[4],
    firstDeviation:first==='blocked'?last[4]:null,...(proof?{accounting}: {capacity:samples.finish()})};
  }
  if(row){
   const intervention=requests.slice(end,recoveryStart);
   Object.assign(extra,{inventory:stores.map(([n,k])=>[n,k,k==='unresolved-index'?after[n][k].map(([key])=>key):after[n][k].length]),context:sha(randomUUID()),key:row.key,probe,originalDB:true,
    measuredWrites:writes.length,unauthorizedWrites:requests.length-recoveryStart,
    dbDiff:{target:delta,intervention,recovery:[]},refusal:!!refusal});
  }
  return {...extra,windows,settlement:!intact?'blocked':expected,seed,lead:start-seed,dispatches,writes,delta,before:hash(before),after:hash(after),
   intervention:requests.slice(end,recoveryStart),baseline:hash(baseline),final:hash(final),first,
   recoveryWrites:requests.length-recoveryStart,recoveryDispatches:h.measure()-dispatches};
 }finally{await ctx.close();}
}
// Every obligation of the closing branch, exactly as priced beforehand.
function consumed(booking,id){
 const cost=booking.costs.find(b=>b.id===id),rows=booking.points;
 assert.deepEqual(rows.map(r=>r[1]),cost.points.map(([,vector])=>vector));
 const peak=[0,0,0,0];
 for(const [i,row] of rows.entries()){
  const detail=row[9];
  assert(detail.exact&&detail.delta===detail.predictedAppend&&detail.rows===detail.predictedRows);
  row[1].forEach((v,k)=>peak[k]=Math.max(v,peak[k]));
  const rest=detail.rest.find(([x])=>x===id)[1];
  const future=cost.points.slice(i+1).reduce((v,[,x])=>v.map((n,k)=>Math.max(n,x[k])),row[1]);
  assert.deepEqual(rest,future.map((v,k)=>v-row[1][k]));
 }
 assert.equal(rows.at(-1)[9].branch,id);
 assert.deepEqual(peak,cost.peak);
 assert.deepEqual(rows.at(-1)[2],[0,0,0,0]);
 return {step:booking.step,booked:cost.peak,measured:peak,rest:rows.at(-1)[2],closes:rows.at(-1)[9].closes};
}
// Evidence that appears and disappears around a single native answer. In
// a live obligation, between two bookings and while A waits for B.
async function transient(h,a,b,name,pressure){
 const [at,length]=name.split('-'),note=['transient',length==='large'?'x'.repeat(4096):''];
 let seen=0;
 const arm=()=>{pressure.transient=()=>{
  if(seen++)return null;
  if(length!=='held')return note;
  // Another retained obligation. Every field fits, their total does not.
  pressure.held=[0,0,0,pressure.ceiling];
  return null;
 };};
 let step;
 if(at==='wait'){
  await b.run('stage');
  h.between(async()=>{arm();assert((await b.run('stage-ack')).committed);});
  step=()=>a.run('stage');
 }else if(at==='idle'){arm();step=()=>a.run('stage');}
 else{
  pressure.ceiling=capacityLimits[3];
  pressure.late=async point=>{if(point==='observe'){pressure.late=null;arm();}};
  h.inject('deny-plan');
  step=()=>a.run('stage');
 }
 const db=await h.image();
 // Every margin follows from named content since R7-E. No such note can
 // exist here, so the host itself refuses even the smallest one.
 await assert.rejects(step(),/MIX capacity: (retained|window)/);
 assert.equal(seen,1);
 delete pressure.transient;delete pressure.held;
 // Without the transient evidence the host still stays frozen.
 const state=h.state();
 await assert.rejects(a.run('stage'));await assert.rejects(b.run('stage'));
 assert.deepEqual([h.state(),await h.image()],[state,db]);
 return 'refused';
}
// N-1, N-5 and B-6. What this process still holds, whether or not it is in
// the inventory. Texts are found in the heap at any depth of encoding, scans
// by a weak reference from the moment they arrive. The host runs without a
// witness, which would keep every text on purpose.
async function retained(scans){
 setFlagsFromString('--expose-gc');
 const collect=runInNewContext('gc');
 for(let i=0;i<4;i++){collect();await new Promise(done=>setTimeout(done,0));}
 const found={book:0,forecast:0,genesis:0,scans:scans.filter(x=>x.deref()).length};
 let json='';
 for await(const part of getHeapSnapshot())json+=part;
 const {snapshot:{meta},nodes,strings}=JSON.parse(json),width=meta.node_fields.length;
 const type=meta.node_fields.indexOf('type'),name=meta.node_fields.indexOf('name');
 const kinds=['string','concatenated string','sliced string'].map(k=>meta.node_types[0].indexOf(k));
 for(let i=0;i<nodes.length;i+=width){
  if(!kinds.includes(nodes[i+type]))continue;
  const text=strings[nodes[i+name]];
  if(/\[\\*"[0-9a-f]{64}\\*",\\*"\[\[\[/.test(text))found.book++;
  if(/\[\[\[\\*"(not-dispatched|bound)\\*",\[\[/.test(text))found.forecast++;
  if(/^\["pwa-core","h1-mix-fixture-event",1,"[0-9a-f-]{36}",0,null,"genesis"/.test(text))found.genesis++;
 }
 return found;
}
async function released(h,a,b,scans){
 const rows=[],look=async(at,forecast)=>{
  const found=await retained(scans);
  rows.push([at,found]);
  // One live book, or two while a suspended one is still part of it.
  assert.deepEqual(found,{book:0,forecast,genesis:1,scans:at==='waiting'||at==='overtaken'?1:0},at);
 };
 assert((await b.run('stage')).committed);await look('step',1);
 h.between(async()=>{await look('waiting',1);assert((await b.run('stage-ack')).committed);await look('overtaken',2);});
 assert((await a.run('stage')).stale);await look('stale',2);
 h.inject('loss');await assert.rejects(a.run('stage'),/owner lost/);await look('lost',1);
 assert.equal(await h.resolve(),'successor');await look('read',1);
 await h.inspect();await look('inspected',1);
 await h.acknowledge(a);await look('acknowledged',1);
 return rows;
}
// B-2. The lease is lost right after one chosen answer of the gate. Before
// the booking counts, the former book stays. After it, only the append is
// refused and its obligation remains.
const leases={'gate-stage':[1,'stage'],'gate-admission':[1,'admission'],'gate-prepare':[2,'stage'],'gate-reserve':[2,'admission'],'gate-dispatch':[4,'stage']};
async function lostGate(h,a,b,name,accounting,pressure){
 const [answer,step]=leases[name],early=answer===1,op=step==='admission'?b:a;
 const [capture,book,,count,prefix]=h.state(),db=await h.image(),rows=accounting.length;
 pressure.lose=answer;
 await assert.rejects(op.run(step),/MIX capacity: stale gate/);
 assert.equal(pressure.lose,0);
 const after=h.state();
 assert.equal(after[3],count);assert.equal(after[4],prefix);
 assert.deepEqual(await h.image(),db);
 assert.equal(after[0]===capture,name!=='gate-dispatch');
 assert.equal(after[1]===book,early);
 assert.equal(accounting.length-rows,early?0:name==='gate-dispatch'?2:1);
 const last=h.events().at(-1);
 assert.equal(last[6],name==='gate-dispatch'?'approve':'observe');
 await assert.rejects(a.run('stage'),/blocked/);
 return early?'former book unchanged':'append refused, obligation kept';
}
// N-4. A waiting source stage may not be overtaken. The refusal comes
// before the booking, so the cost book is still the same.
async function sourceRefusal(h,a,b){
 assert((await a.run('stage')).committed);
 let state,db;
 h.between(async()=>{
  state=h.state();db=await h.image();
  await assert.rejects(a.run('stage-ack'),/missing stale debt/);
  assert.deepEqual(h.state(),state);
  throw Error('refused before the booking');
 });
 await assert.rejects(b.run('stage'),/refused before the booking/);
 assert.deepEqual([h.state(),await h.image()],[state,db]);
 return 'cost book unchanged';
}
// V-1. Consumed ticket, no append, open dispatch and a permanent stop.
async function contradicted(h,abort,db,state){
 assert.equal(await h.resolve(),'blocked');
 const conflict=JSON.parse(h.contradiction());
 assert.deepEqual(conflict.slice(1),abort?['abort','successor']:['complete','prior']);
 const after=h.state();
 for(const i of [0,2,3,4])assert.equal(after[i],state[i]);
 assert.equal(h.events().at(-1)[6],'dispatch');
 for(const next of [h.inspect,h.reexamine,h.resolve])await assert.rejects(next());
 assert.deepEqual(await h.image(),db);
 assert.deepEqual(h.state(),after);
 return conflict.slice(1);
}
// D-10. A later append fits the original peak, not the lowered ceiling.
async function lateRefusal(h,a,b,name,accounting,pressure){
 const at=name==='readback'?'readback':'observe';
 let held;
 pressure.late=async point=>{
  if(point!==at)return;
  pressure.late=null;
  const booking=accounting.findLast(x=>x.point==='reserve'),{ceilingAfter}=booking.points.at(-1)[9];
  const branch=booking.costs.find(x=>x.id===(at==='observe'?'not-dispatched':'complete'));
  const next=branch.points.find(([kind])=>kind===at)[1],free=ceilingAfter.map((v,k)=>v-next[k]);
  const over=free.map(v=>v+1);
  held={exact:free,events:[0,over[1],0,0],objects:[0,0,over[2],0],bytes:[0,0,0,over[3]],
   all:[0,over[1],over[2],over[3]],readback:[0,0,0,over[3]]}[name];
  if(name==='record'){
   // A really retained string instead of a number.
   pressure.record=JSON.stringify(['é😀','"\\\n','x'.repeat(free[3])]);
   held=[0,0,0,Buffer.byteLength(JSON.stringify(pressure.record))+1];
  }else pressure.held=held;
  assert(next.every((v,k)=>v+held[k]<=booking.peak[k]),'does not fit the original peak');
  assert.equal(next.every((v,k)=>v+held[k]<=ceilingAfter[k]),name==='exact');
  pressure.start=[h.state(),await h.image()];
 };
 if(at==='observe')h.inject('deny-plan');
 if(name==='exact'){
  assert((await a.run('stage')).denied);
  assert.deepEqual(accounting.at(-1).points.at(-1)[2],[0,0,0,0]);
  return {name,held};
 }
 await assert.rejects(a.run('stage'),new RegExp('MIX capacity: remaining ceiling '+at));
 const [state,db]=pressure.start,{total,ceiling,peak}=pressure.refused;
 assert(total.every((v,k)=>v<=peak[k])&&total.some((v,k)=>v>ceiling[k]));
 const unchanged=async()=>{
  assert.deepEqual(h.state(),state);
  assert.deepEqual(await h.image(),db);
 };
 await unchanged();
 // The host stays frozen, also without the additional evidence.
 delete pressure.held;delete pressure.record;
 assert.throws(h.measuring,/no live book/);
 await assert.rejects(a.run('stage'));
 await assert.rejects(b.run('stage'));
 await unchanged();
 return {name,held,total,ceiling,peak};
}
async function covered(key){
 const [set,family,phase,branch,order]=key.split('|'),witness=[],ctx=await context(witness),accounting=[],pressure={};
 try{
  // The overtaking operation is always the source or single vault owner.
  const groupOnly=['commit-ack','domain-ack','complete'].includes(phase);
  const pos=set==='step'?stepTypes().find(p=>p.family===family&&p.phase===phase):
   cases.find(p=>p.phase===phase&&p.mode===(groupOnly?'group1':phase.startsWith('abandon-')?'staged':'changed'));
  const owner=pos.mode==='group2'?1:2;
  const h=watched(witness,await controller(ctx,origin,owner,false,()=>{},null,accounting,pressure,witness));
  const a=h.operation(owner,true,!pos.mode.startsWith('group')),b=h.operation(3-owner);
  const lead=[...pos.prefix.map(x=>[x]),...pos.path.slice(0,pos.at)],target=()=>a.run(...pos.path[pos.at]);
  const run=async(op,...args)=>assert((await op.run(...args)).committed,args[0]);
  const base={key,position:pos.id,browser:browser.version()};
  // For an N/A also the cost book: the refusal must precede the booking.
  const unchanged=async([db,count,events,book])=>{
   assert.deepEqual(await h.image(),db);
   assert.equal(h.measure(),count);
   if(events!==undefined)assert.equal(h.events().length,events);
   if(book!==undefined)assert.equal(h.state()[1],book,'cost book changed by a refusal');
  };
  if(branch==='stale'){
   // The own approval is overtaken by a registry step of the other owner.
   let step='admission';
   if(order==='BA'||order==='AB'&&pos.phase!=='admission'){
    if(order==='AB'){await run(a,...lead.shift());await run(b,'admission');}
    else await run(b,'admission');
    await run(b,'stage');
    step='stage-ack';
   }
   for(const args of lead)await run(a,...args);
   const from=[await h.image(),h.measure()];let inner;
   h.between(async()=>{
    inner=[await h.image(),h.measure(),h.events().length,h.state()[1]];
    try{await run(b,step);}catch(error){inner.error=error;throw error;}
   });
   if(family==='group'&&phase==='stage'){
    assert((await target()).stale);
    const last=accounting.at(-1);
    assert.equal(last.route,'stage/registry/'+step+'/stale');
    assert.equal(h.events().at(-1)[13][1],'not-dispatched');
    return report(base,h,witness,accounting,accounting.findIndex(x=>x.attempt===h.events().at(-1)[12]),'complete');
   }
   // Not reachable: the host refuses before the other owner's allocation.
   await assert.rejects(target());
   assert(inner.error,'overtaking was admitted');
   assert.match(inner.error.message,/missing stale debt|overgangsbewijs/);
   await unchanged(inner);
   assert.deepEqual(from[0],inner[0]);
   return {...base,status:'N/A',reason:'only an approved group stage may be overtaken, refused before allocation: '+inner.error.message.split('\n')[0],checked:'executed refusal, database, events and cost book unchanged'};
  }
  let nested=set==='overtaker';
  if(nested)await run(b,'admission');
  else if(order==='AB'){
   if(phase!=='admission'){await run(a,...lead.shift());await run(b,'admission');}
  }else if(order==='BA')await run(b,'admission');
  else{
   const [group,other]=owner===1?[a,b]:[b,a];
   if(phase==='admission'&&owner===1){
    // The suspended group stage presupposes this very admission.
    await run(a,'admission');
    let inner;
    h.between(async()=>{
     inner=[await h.image(),h.measure(),h.events().length,h.state()[1]];
     try{await a.run('admission');}catch(error){inner.error=error;throw error;}
    });
    await assert.rejects(a.run('stage'));
    assert(inner.error);
    await unchanged(inner);
    return {...base,status:'N/A',reason:'the suspended stage already needs this admission, a second one is refused: '+inner.error.message.split('\n')[0],checked:'executed refusal, database, events and cost book unchanged'};
   }
   await run(group,'admission');
   if(phase==='admission'){nested=true;lead.length=0;}
   else{
    if(other===a)assert.deepEqual(lead.shift(),['admission']);
    else lead.shift();
    h.between(()=>run(other,'admission'));
    assert((await group.run('stage')).stale);
   }
  }
  for(const args of lead)await run(a,...args);
  const [terminal,way]=branch.split('/'),lost=!Object.hasOwn(faults,branch),abort=terminal==='abort';
  let start,events,from,outcome;
  const attempt=async()=>{
   start=[await h.image(),h.measure()];events=h.events().length;from=accounting.length;
   h.inject(lost?way==='unproved'?abort?'withhold-abort':'withhold':abort?'revoke':'loss':faults[branch]);
   if(lost)await assert.rejects(target(),/owner lost/);
   else outcome=await target();
  };
  if(nested){
   h.between(attempt);
   const stage=b.run('stage');
   if(branch==='complete')assert((await stage).stale);
   else await assert.rejects(stage);
  }else await attempt();
  const kinds=h.events().slice(events).map(e=>e[6]);
  const wrote=['complete','unknown/complete'].includes(branch)||lost&&!abort,denied=branch==='deny';
  assert.equal(h.measure(),start[1]+Number(!denied));
  assert.equal(sha(await h.image())!==sha(start[0]),wrote);
  if(!lost){
   assert.equal(!!outcome.committed,branch==='complete');
   assert.equal(!!outcome.denied,denied);
   const last=h.events().at(-1);
   assert.equal(last[6],'observe');
   assert.equal(last[13][1],branch==='complete'&&!nested?'complete':denied||nested&&branch==='complete'?'not-dispatched':terminal);
   if(terminal==='unknown'||abort||nested&&branch!=='complete'){
    const stop=[await h.image(),h.measure(),h.events().length];
    await assert.rejects(target(),/blocked/);
    await assert.rejects(b.run('stage'),/blocked/);
    await unchanged(stop);
   }
   return report(base,h,witness,accounting,from,denied?'not-dispatched':branch.replace('/','-'));
  }
  assert.equal(kinds.at(-1),'dispatch');
  if(way==='drift')await h.alter('B');
  if(way==='contradiction')await h.alter('opposite');
  const db=await h.image(),state=h.state();
  if(way==='contradiction')await contradicted(h,abort,db,state);
  else{
   const expected=abort?'prior':'successor',result=await h.resolve();
   assert.equal(result,way==='read'?expected:'blocked');
   // A suspended stage of the other owner keeps the history incomplete, so
   // the fresh inspection refuses even after an exact classification.
   if(way==='read')await (nested?assert.rejects(h.inspect(),/mix-transition-incomplete/):h.inspect());
   else{
    await assert.rejects(h.inspect());
    if(way==='unproved'){
     const measured=witness.filter(x=>x.point).length;
     if(h.events().some(e=>e[9]===b.id&&e[6]==='observe'&&e[11]==='admission'&&e[13][1]==='complete')){
      assert.equal(await h.reexamine(),expected);
      const again=await h.auditExtension();
      assert.equal(again.result,expected);
      base.reexamined={result:again.result,budget:again.budget,peak:again.peak};
     }else{
      // Without an admitted other owner there is no independent source.
      const held=h.state();
      await assert.rejects(h.reexamine());
      assert.deepEqual(h.state(),held);
      base.reexamined={status:'N/A',reason:'no admitted independent B, refused without append'};
     }
     assert.equal(witness.filter(x=>x.point).length,measured);
    }
   }
  }
  await unchanged([db,start[1]+1]);
  await assert.rejects(target(),/blocked/);
  await assert.rejects(b.run('stage'),/blocked/);
  await unchanged([db,start[1]+1]);
  return report(base,h,witness,accounting,from,branch);
 }finally{await ctx.close();}
}
const matrix=new Set(),controls=new Set(),pairs=new Set();
for await(const {key} of pendingNativeCases())matrix.add(key);
for await(const {key} of pendingControls())controls.add(key);
const seen=new Set();
console.error(JSON.stringify({browser:browser.version(),node:process.version}));
let failures=0;
try{
 if(process.argv.includes('--d7')){
  const coverage=interleavings();
  assert(coverage.includes('stage/registry/stage-ack/stale'));
  emit({coverage});
  for(const name of (process.env.D7?process.env.D7.split(','):['exact','released','refuse-source',...Object.keys(leases),'resume','resume-refused','unknown','conflict-complete','conflict-abort',
   ...['exact','events','objects','bytes','all','record','readback'].map(x=>'late-'+x),'no-allocate','deny','timeout','revoke','debt','overtake','abort','ack','loss','recheck',
   ...['foreign','index'].flatMap(field=>['growth','quotes','shrink','replace'].map(op=>'scan-'+field+'-'+op)),'rows-exact','rows-over','mix-max',
   ...['live','idle','wait'].flatMap(at=>[at+'-large',at+'-small']),'live-held'])){
   const passing=/^(live|idle|wait)-/.test(name),reported=passing&&name!=='live-held';
   const witness=name==='released'?null:[],ctx=await context(witness),accounting=[],scans=[],pressure=name==='released'?{arrived:x=>scans.push(new WeakRef(x))}:{};
   try{
    const native=await controller(ctx,origin,name==='resume-refused'?2:1,false,()=>{},null,accounting,pressure,witness),h=witness?watched(witness,native):native;
    const a=h.operation(1),b=h.operation(2);
    const snapshot=async()=>[...h.state().map(sha),sha(await h.image())];
    const start=await snapshot();
    let result,checks=[];
    if(['timeout','revoke'].includes(name)){
     pressure.interrupt=()=>{
      if(name==='timeout')pressure.signal=AbortSignal.timeout(10);
      else{const c=new AbortController();pressure.signal=c.signal;c.abort();}
      return pressure.signal;
     };
     await assert.rejects(a.run('admission'),/interrupted booking/);
     assert(pressure.result&&pressure.signal.aborted);
     result=pressure.result;
    }else if(name==='deny'){
     h.inject('deny-plan');
     assert((await a.run('admission')).denied);
     assert.equal(h.measure(),0);
     assert.equal((await snapshot()).at(-1),start.at(-1));
     assert.deepEqual(h.events().map(e=>e[6]),['genesis','allocate','prepare','approve','observe']);
     result='D-12(i)';
    }else{
     await a.run('admission');
     if(leases[name]?.[1]!=='admission')await b.run('admission');
     if(name==='released'){
      result=await released(h,a,b,scans);
      emit({name,result,start,end:await snapshot(),dispatches:h.measure()});
      continue;
     }
     if(leases[name])result=await lostGate(h,a,b,name,accounting,pressure);
     else if(name==='refuse-source'){
      result=await sourceRefusal(h,a,b);
     }else if(passing){
      result=await transient(h,a,b,name,pressure);
     }else if(name==='exact'){
      // D-12(m). Both a plain step and an overtaken one consume every
      // obligation that was priced before their first append.
      const from=accounting.length;
      assert((await b.run('stage')).committed);
      h.between(async()=>assert((await b.run('stage-ack')).committed));
      assert((await a.run('stage')).stale);
      const booked=accounting.slice(from).filter(x=>x.point==='reserve');
      assert.deepEqual(booked.map(x=>x.step),['stage','stage','stage-ack']);
      result=[consumed(booked[0],'complete'),consumed(booked[2],'complete')];
      assert(result[1].closes===booked[1].binding);
     }else if(name==='resume'){
      // The note about the burned approval stays, so the next operation
      // starts with exactly the bytes that were priced for it.
      await b.run('stage');
      h.between(async()=>assert((await b.run('stage-ack')).committed));
      assert((await a.run('stage')).stale);
      assert((await a.run('stage')).committed);
      const [window]=accounting.at(-3).windows.slice(-1),field=evidenceFields.indexOf('checks');
      result=['checks after a burned approval',window[0],Object.values(window[2])[field]];
     }else if(name==='resume-refused'){
      // The gate can still be busy when a waiting owner resumes after the
      // other one was lost. It then stops without any further answer.
      await b.run('stage');
      h.between(async()=>{h.inject('loss');await assert.rejects(b.run('stage-ack'),/owner lost/);pressure.busy=true;});
      // A closed page can hold its lock for a few milliseconds more. Then
      // the browser itself refuses with busy, before the proof has to.
      await assert.rejects(a.run('stage'),/Error: (reentrant|busy)/);
      assert.equal(pressure.busy,false);
      result=await h.resolve();
      assert.equal(result,'successor');
     }else if(name.startsWith('conflict-')){
      const abort=name==='conflict-abort',events=h.events().length;
      h.inject(abort?'revoke':'loss');
      await assert.rejects(a.run('stage'),/owner lost/);
      await h.alter('opposite');
      const state=h.state(),db=await h.image();
      result=await contradicted(h,abort,db,state);
      assert.deepEqual(h.events().slice(events).map(e=>e[6]),['prepare','approve','dispatch']);
     }else if(name==='unknown'){
      // The writer completed, the evidence only says unknown. No second
      // observation and no further step.
      const count=h.measure();
      h.inject('unknown-complete');
      assert.equal((await a.run('stage')).committed,false);
      const db=await h.image(),events=h.events().length;
      assert.equal(h.events().at(-1)[13][1],'unknown');
      assert.equal(h.measure(),count+1);
      await assert.rejects(a.run('stage-ack'),/blocked/);
      await assert.rejects(b.run('stage'),/blocked/);
      assert.deepEqual(await h.image(),db);
      assert.equal(h.events().length,events);
      assert.equal(accounting.at(-1).points.at(-1)[9].branch,'unknown-complete');
      result='unknown';
     }else if(name.startsWith('late-')){
      result=await lateRefusal(h,a,b,name.slice(5),accounting,pressure);
     }else if(name==='no-allocate'){
      const offset=h.events().length,index=accounting.length;
      assert((await a.run('stage')).committed);
      assert.deepEqual(h.events().slice(offset).map(e=>e[6]),['prepare','approve','dispatch','observe']);
      const booked=accounting.slice(index);
      assert.deepEqual(booked.map(b=>b.point),['reserve','dispatch']);
      const [plan,dispatch]=booked;
      assert.equal(plan.binding,dispatch.binding);
      assert.equal(plan.step,'stage');
      assert.deepEqual(plan.points.map(p=>p[0]),['swap','prepare','approve','dispatch','observe','readback']);
      assert.deepEqual(plan.points[0][9].ceilingBefore,plan.peak);
      assert.deepEqual(plan.points.at(-1)[2],[0,0,0,0]);
      result='D-12(h)';
     }else if(name==='debt'||name==='overtake'){
      await b.run('stage');
      h.between(async()=>{
       const original=await snapshot();
       if(name==='debt'){
        pressure.point='stale';
        await assert.rejects(b.run('stage-ack'),/capacity/);
        assert.deepEqual(await snapshot(),original);
        assert(pressure.test);
        throw Error('B refused before allocation');
       }
       assert((await b.run('stage-ack')).committed);
      });
      if(name==='debt'){
       await assert.rejects(a.run('stage'),/B refused/);
       result=pressure.test;
      }else{
       assert((await a.run('stage')).stale);
       assert.equal(accounting.at(-1).route,'stage/registry/stage-ack/stale');
       assert(accounting.at(-1).points.at(-1)[9].closes);
       result=accounting.at(-1).route;
      }
     }else{
      const before=await h.image(),event=h.events().length;
      h.inject(name==='abort'?'revoke':name==='recheck'?'withhold':'loss');
      await assert.rejects(a.run('stage'),/owner lost/);
      assert.deepEqual(h.events().slice(event).map(e=>e[6]),['prepare','approve','dispatch']);
      if(name==='abort')assert.deepEqual(before,await h.image());
      if(name==='rows-over'){
       // One row more than priced is refused before the first change.
       const state=h.state(),db=await h.image();
       await assert.rejects(h.alter(name),/scan rows/);
       assert.deepEqual([h.state(),await h.image()],[state,db]);
      }
      const changed=(name.startsWith('scan-')||['rows-exact','mix-max'].includes(name))&&await h.alter(name);
      const db=await h.image(),count=h.measure();
      result=await h.resolve();
      assert.equal(result,changed||name==='recheck'?'blocked':name==='abort'?'prior':'successor');
      if(changed)h.checkFault(changed);
      if(name==='recheck'){
       const points=witness.filter(x=>x.point).length;
       assert.equal(await h.reexamine(),'successor');
       result=await h.auditExtension();
       // The second reading has its own ten priced points. The first book
       // ended at its read, so it cannot measure investigation content.
       assert.equal(result.measurements.length,10);
       assert.equal(witness.filter(x=>x.point).length,points);
       assert.throws(h.measuring,/unplanned append read/);
      }
      assert.equal(count,h.measure());
      assert.deepEqual(await h.image(),db);
      if(name==='ack'){
       await h.inspect();
       await h.acknowledge(a);
       assert.equal(h.measure(),count+1);
      }
      if(name==='loss'){
       const {limits,points}=accounting.at(-1);
       const actual=points.at(-1)[9].actual;
       for(const key of Object.keys(limits)){
        for(const target of ['forecast','measurement']){
         const pair=structuredClone([limits,actual]);
         delete pair[Number(target==='measurement')][key];
         assert.throws(()=>compareCategories(...pair),/capacity/);
         checks.push([target,key,'detected']);
        }
       }
       assert.deepEqual(points.at(-1)[2],[0,0,0,0]);
      }
     }
    }
    if(reported){
     // The refused measurement itself reached the witness, which knows the
     // exact contents and refuses any other on its own.
     assert.throws(()=>verifyEvidence(witness,h.state()[0]),name.startsWith('live')?/evidence checks missing or changed at answer/:/evidence checks missing or changed at window/);
     const at=witness.findLastIndex(x=>x.point);
     assert(witness[at-1].answer);
     witness.splice(at-1,2);
    }
    const evidence=verifyEvidence(witness,h.state()[0]);
    emit({name,result,evidence,checks,start,end:await snapshot(),dispatches:h.measure(),accounting});
   }catch(error){failures++;console.error(name,error);emit({name,failure:error.message});}
   finally{await ctx.close();}
   if(failures&&process.env.D7_FIRST)break;
  }
  if(failures)process.exitCode=1;
  return;
 }
 if(process.argv.includes('--coverage')){
  // COVER selects a regular expression over the keys, PART splits them.
  const select=new RegExp(process.env.COVER??''),[part,parts]=(process.env.PART??'0/1').split('/').map(Number);
  const keys=coverageKeys().filter(k=>select.test(k)).filter((_,i)=>i%parts===part);
  assert(keys.length,'empty selection');
  for(const key of keys){
   try{emit({revision,...await covered(key)});}
   catch(error){failures++;console.error(key,error);emit({revision,key,status:'FAIL',reason:String(error.message).split('\n')[0]});}
  }
  if(failures)process.exitCode=1;
  return;
 }
 if(process.argv.includes('--pressure')){
  for(const point of ['reserve','dispatch'])for(let mask=1;mask<16;mask++){
   const ctx=await context();
   try{
    const host=await controller(ctx,origin,1,false,console.log,null,[],{point,mask});
    emit(await host.shortage());
   }finally{await ctx.close();}
  }
  return;
 }
 if(proof){
  assert(order&&!boundary&&!diagnostics);
  const selected=process.env.ID?[process.env.ID]:process.env.IDS?.split(',');
  if(selected)assert(selected.length&&new Set(selected).size===selected.length&&
   selected.every(id=>cases.some(p=>p.id===id)));
  const positions=selected?cases.filter(x=>selected.includes(x.id)):cases;
  if(integral){
   const dir=process.env.M14_SHARDS;
   if(dir)await mkdir(dir,{recursive:true});
   const scheduled=[];
   for(const generate of [pendingNativeCases,pendingControls])
    for await(const row of generate())scheduled.push(row);
   for(const pos of positions){
    if(!applicable(pos).includes(order))continue;
    const controls=new Map(),done=new Set();
    const file=dir&&dir+'/R7-'+order+'-'+pos.id+'.jsonl';
    const rows=scheduled.filter(x=>x.id===pos.id);
    if(file&&existsSync(file))for await(const pair of canonical(file)){
     const {key}=pair.trial;
     assert(pair.revision===revision&&pair.trial.order===order&&!done.has(key));
     const item=rows.find(x=>x.key===key);
     assert(item);
     if(pair.failure)failures++;
     else classify(pos,item,[pair]);
     done.add(key);
    }
    for(const row of rows){
     if(done.has(row.key))continue;
     if(process.env.KEY&&!process.env.KEY.split(',').includes(row.key))continue;
     const {key,outcome,challenge,control}=row,abort=outcome==='abort';
     const record=async pair=>{
      const line={revision,...pair};
      if(file)await appendFile(file,JSON.stringify(line)+'\n');
      else emit(line);
     };
     try{
     const base=pos.id+'/'+outcome+'/intact';
     if(!controls.has(base)){
      const intact=scheduled.find(x=>x.key===base);
      controls.set(base,await trial(pos,outcome,'intact',abort,intact));
     }
     const reference=controls.get(base);
     const variant=challenge==='foreign'?'B':challenge==='mixed'?'both':
      challenge==='intact'?'intact':control?challenge+'/'+control:challenge;
     const result=await trial(pos,outcome,process.env.R7_ORIGINAL&&challenge==='retained-artifact'?variant.replace(challenge,challenge+'-original'):variant,abort,row);
     const pair={control:reference,controlHash:sha(reference),trial:result};
     classify(pos,row,[pair]);
     await record(pair);
     }catch(error){
      failures++;
      console.error(key,error);
      await record({trial:{key,order},failure:String(error.stack??error)});
     }
    }
   }
   return;
  }
  for(const pos of positions){
   if(pos.phase==='admission'&&order!=='BA'){
    emit({id:pos.id,order,reachability:'N/A',reason:'A admission is the lost target, B must already be live'});
    continue;
   }
   for(const abort of [true,false]){
    const outcome=abort?'abort':'loss',intactControl=pos.id+'/'+outcome+'/intact';
    let control;
    for(const challenge of ['intact','foreign','own-index']){
     const key=pos.id+'/'+outcome+'/'+challenge+(challenge==='own-index'?
      (abort&&pos.phase==='admission'||!abort&&['retire','abandon-retire'].includes(pos.phase)?'/unexpected':'/missing'):'');
     assert(matrix.has(key)!==controls.has(key));
     const r=await trial(pos,outcome,challenge==='foreign'?(process.env.M14_GROW?'growth':'B'):challenge,abort);
     if(!control)control=r;
     for(const k of ['seed','lead','dispatches','writes','delta','before','after','targetEvent'])
      assert.deepEqual(r[k],control[k]);
     emit({key,intactControl,controlHash:hash(control),...r});
    }
   }
  }
  return;
 }
 if(process.argv.includes('--recheck')){
  await reexaminationCases(context,origin);
  return;
 }
 if(diagnostics){
  let count=0;
  for(const pos of cases.filter(p=>!p.mode.startsWith('group'))){
   for(const abort of [true,false]){
    const result=await trial(pos,'unproved','intact',abort);
    assert.equal(result.diagnosis.outcomes.length,8);
    emit({id:pos.id,terminal:abort?'abort':'complete',...result});
    count++;
   }
  }
  assert.equal(count,68);
  return;
 }
 for(const pos of cases){
  if(process.env.ID&&pos.id!==process.env.ID)continue;
  if(pos.phase==='admission'&&['AB','stale'].includes(order)){
   emit({id:pos.id,order,reachability:'N/A',reason:'A admission is the lost target, B must already be live'});
   continue;
  }
  const start=pairs.size;
  for(const abort of [true,false]){
   let control;
   for(const variant of ['intact','own','foreign-index','unproved']){
    const challenge=variant==='unproved'?'intact':variant;
    const outcome=variant==='unproved'?variant:abort?'abort':'loss';
    const key=[pos.id,outcome,challenge].join('/')+(challenge==='foreign-index'?'/missing':'');
    const meta={key,terminal:abort?'abort':'complete'};
    const pair=JSON.stringify(meta);
    assert(!pairs.has(pair)&&matrix.has(key)!==controls.has(key));
    pairs.add(pair);
    seen.add(key);
    try{
     const result=await trial(pos,outcome,challenge,abort);
     if(variant==='intact')control=result;
     else for(const field of ['seed','lead','dispatches','writes','delta','before','after'])
      assert.deepEqual(result[field],control[field]);
     emit({...meta,...result,partial:'PASS'});
    }catch(error){
     failures++;
     emit({...meta,partial:'FAIL',error:error.stack});
    }
   }
  }
  assert.equal(pairs.size-start,8);
 }
 const n=cases.filter(p=>(!process.env.ID||p.id===process.env.ID)&&
  !(p.phase==='admission'&&['AB','stale'].includes(order))).length;
 assert.equal(pairs.size,n*8);
 if(boundary)assert.deepEqual(realized,fixed[order]);
 assert.equal([...seen].filter(k=>matrix.has(k)).length,n*5);
 assert.equal([...seen].filter(k=>controls.has(k)).length,n*2);
}finally{await browser.close();}
if(failures)process.exitCode=1;
}

// A hash identifies an input, never a successful trial. Reconstruct the
// register from canonical rows, with no imported status or reachability.
async function register(accept,dir){
 const paired=new Map(),planned=new Map(),index=new Map(),seen=new Set(),files=new Map();
 for(const generate of [pendingNativeCases,pendingControls]){
  for await(const row of generate()){
   assert(!planned.has(row.key));
   planned.set(row.key,row);
  }
  assert.equal(planned.size,generate===pendingNativeCases?3234:12243);
 }
 const manifest=await readFile(dir+'/SHA256SUMS','utf8');
 assert(manifest.endsWith('\n'));
 for(const line of manifest.trimEnd().split('\n')){
  const [,digest,file]=line.match(/^([a-f0-9]{64})  ([a-zA-Z0-9_-]+\.(?:jsonl|log))$/)??[];
  assert(file&&!files.has(file),'invalid manifest');
  const sum=createHash('sha256');
  for await(const part of createReadStream(dir+'/'+file))sum.update(part);
  assert.equal(sum.digest('hex'),digest,file);
  files.set(file,digest);
  if(file.startsWith('R7-')||file.startsWith('R6-')){
   for await(const pair of canonical(dir+'/'+file)){
    const {key,order}=pair.trial;
    assert.equal(pair.revision,revision,'incompatible host');
    assert(planned.has(key)&&file.slice(3).startsWith(order+'-'));
    const row=planned.get(key),pos=cases.find(p=>p.id===row.id);
    const list=paired.get(key)??[];
    assert(applicable(pos).includes(order)&&!list.some(item=>item.order===order));
    if(pair.failure)list.push({order,failure:pair.failure});
    else list.push(classify(pos,row,[pair]).evidence[0]);
    paired.set(key,list);
   }
   continue;
  }
  if(file==='pressure.jsonl'||file==='a.log'||file==='native-C.jsonl')continue;
  assert(/^(AB|BA|stale)(-[\w-]+)?\.jsonl$/.test(file),file);
  const order=file.split(/[.-]/)[0];
  let control,n=0,previous=-1;
  for await(const row of canonical(dir+'/'+file)){
   assert.equal(row.order,order);
   const id=row.id??row.key.split('/')[0],position=cases.findIndex(p=>p.id===id);
   assert(position>=0);
   const pos=cases[position];
   if(n%6===0){
    assert(position>previous&&!seen.has(order+'/'+id));
    seen.add(order+'/'+id);
    previous=position;
   }else assert.equal(previous,position);
   if(pos.phase==='admission'&&order!=='BA'){
    assert.deepEqual(row,{id,order,reachability:'N/A',reason:'A admission is the lost target, B must already be live'});
    continue;
   }
   const abort=n%6<3,outcome=abort?'abort':'loss',variant=n%3;
   const absent=abort&&pos.phase==='admission'||!abort&&['retire','abandon-retire'].includes(pos.phase);
   const suffix=['intact','foreign','own-index/'+(absent?'unexpected':'missing')][variant];
   const key=id+'/'+outcome+'/'+suffix;
   assert(planned.has(key));
   assert.equal(row.key,key);
   assert.equal(row.intactControl,id+'/'+outcome+'/intact');
   const {key:k,intactControl,controlHash,...trial}=row;
   if(!variant)control=trial;
   assert.equal(controlHash,hash(control));
   for(const field of ['seed','lead','dispatches','writes','delta','before','after','targetEvent'])
    assert.deepEqual(trial[field],control[field]);
   assert.equal(row.dispatches,pos.at+pos.prefix.length+2);
   assert(row.writes.length>0&&row.targetEvent>0);
   assert.equal(row.resolveEvent,row.targetEvent+4);
   assert.equal(row.firstDeviation,variant?row.resolveEvent:null);
   assert.equal(row.first,variant?'blocked':abort?'prior':'successor');
   assert.equal(row.settlement,row.first);
   assert.equal(row.stale.length,Number(order==='stale'));
   assert.equal(row.intervention.length,Number(variant!==0));
   assert.equal(row.baseline===row.after,!variant);
   assert.equal(row.before===row.after,abort);
   assert.equal(row.final,row.baseline);
   assert.equal(row.recoveryWrites,0);
   assert.equal(row.recoveryDispatches,0);
   assert.equal(row.accounting.filter(x=>x.point==='dispatch').length,row.dispatches);
   assert.equal(row.accounting.filter(x=>x.point==='reserve').length,row.dispatches+row.stale.length);
   for(const {peak,points,masks,branches} of row.accounting){
    requireCapacity(peak);
    assert.equal(masks,15);
    assert(branches.length>=8&&points.length);
    for(const [,actual,remaining] of points){
     requireCapacity(actual,peak);
     requireCapacity(actual.map((n,i)=>n+remaining[i]),peak);
    }
   }
   assert.equal(row.accounting.at(-1).points.at(-1)[0],'read');
   const trials=index.get(key)??[];
   trials.push({order,originalDB:true,firstDeviation:row.firstDeviation,intactControl,controlHash,
    dbDiff:{target:row.delta,intervention:row.intervention,recovery:[]},
    dispatches:row.dispatches,measuredWrites:row.writes.length,recoveryWrites:row.recoveryWrites,
    evidence:hash(row),file});
   index.set(key,trials);
   n++;
  }
  assert.equal(n%6,0,'incomplete control set');
 }
 if(files.has('pressure.jsonl')){
  let i=0;
  for await(const r of canonical(dir+'/pressure.jsonl')){
   assert.equal(r.point,i<15?'reserve':'dispatch');
   assert.equal(r.mask,i%15+1);
   if(r.mask===8)assert.equal(r.padding+r.peak[3],capacityLimits[3]+1);
   assert.equal(r.last,i<15?'genesis':'approve');
   assert.equal(r.before,r.after);
   assert.equal(r.dispatches,0);
   requireCapacity(r.peak);
   i++;
  }
  assert.equal(i,30);
 }
 if(files.has('a.log')){
  const lines=(await readFile(dir+'/a.log','utf8')).trimEnd().split('\n');
  for(const [marker,count] of Object.entries({REEXAMINE:6,BUSY:6,STOP:19,REVOKED:10,CROSS:4,READ_WINDOW:7}))
   assert.equal(lines.filter(l=>l.startsWith('H1_M14_'+marker+' ')).length,count);
  for(const point of ['second-blocked','conflict','conflict-prior'])assert(lines.includes('H1_M14_STOP '+point+' PASS'));
  for(const line of lines.filter(l=>l.startsWith('H1_M14_REEXAMINE '))){
   const r=JSON.parse(line.slice(line.indexOf(' ')));
   assert.equal(r.result,r.fault==='withhold'?'successor':'prior');
   assert.equal(r.measurements.length,10);
   requireCapacity(r.peak,r.budget);
  }
 }
 if(files.has('native-C.jsonl')){
  const expected=cases.filter(x=>!x.mode.startsWith('group')).flatMap(p=>['abort','complete'].map(t=>[p.id,t]));
  let i=0;
  for await(const r of canonical(dir+'/native-C.jsonl')){
   assert.deepEqual([r.id,r.terminal],expected[i++]);
   assert.equal(r.diagnosis.outcomes.length,8);
   assert.equal(r.recoveryWrites,0);
   assert.equal(r.final,r.baseline);
  }
  assert.equal(i,68);
 }
 const totals={'PASS':0,'NOT RUN':0,'FAIL':0,'N/A':0};
 let gap;
 for(const row of planned.values()){
  row.partial=index.get(row.key)??[];
  const pos=cases.find(x=>x.id===row.id);
  const evidence=paired.get(row.key)??[],failure=evidence.find(e=>e.failure);
  const missing=applicable(pos).filter(o=>!evidence.some(e=>e.order===o));
  const status=failure?'FAIL':missing.length?'NOT RUN':evidence.every(e=>e.na)?'N/A':'PASS';
  const reason=failure?.failure??(missing.length?'missing trial/control '+missing.join(','):status==='N/A'?evidence[0].na:null);
  Object.assign(row,{status,reason,evidence});
  totals[row.status]++;
  if(!['PASS','N/A'].includes(row.status))gap??=row;
  else{
   row.originalDB=true;
   row.intactControl=row.id+'/'+row.outcome+'/intact';
   for(const k of ['dbDiff','dispatches','measuredWrites'])row[k]=row.evidence.map(e=>e[k]);
  }
  if(!accept)emit(row);
 }
 console.error(JSON.stringify({orders:seen.size,partial:index.size,paired:paired.size,totals,first:gap?.key,reason:gap?.reason}));
 if(accept){
  if(gap)throw Error(gap.status+' '+gap.key+': '+gap.reason);
  for(const file of ['pressure.jsonl','a.log','native-C.jsonl'])assert(files.has(file),'NOT RUN '+file);
 }
}
