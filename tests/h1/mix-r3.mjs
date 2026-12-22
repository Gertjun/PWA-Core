// D1: synthetic accounting only, not a verified history, gate or write grant.
// A trusted controller must supply every simultaneous retained image and route.
const raw=JSON.stringify,encoder=new TextEncoder();
const fail=()=>{throw new Error('MIX capacity: unknown or exceeded');};
export const dimensions=Object.freeze(['intents','events','objects','bytes']);
export const capacityLimits=Object.freeze([256,32768,32768,134217728]);
function vector(v){
 if(!Array.isArray(v)||v.length!==4||!Array.from(v).every(x=>Number.isSafeInteger(x)&&x>=0))fail();
 return v;
}
function parse(s){
 if(typeof s!=='string')fail();
 let v;try{v=JSON.parse(s);}catch{fail();}
 if(raw(v)!==s)fail();return v;
}
function maximum(a,b){return a.map((v,i)=>Math.max(v,b[i]));}
function remaining(peak,current){return peak.map((v,i)=>Math.max(0,v-current[i]));}
export function requireCapacity(v,limits=capacityLimits){
 vector(v);vector(limits);
 if(limits.some((x,i)=>x>capacityLimits[i]||v[i]>x))fail();
 return Object.freeze([...v]);
}
export function measureEvidence(frame){
 if(!frame||Object.keys(frame).sort().join(',')!=='capture,log,privateRecords')fail();
 const {capture,log,privateRecords}=frame,c=parse(capture),l=parse(log);
 if(!c||!Array.isArray(c.events)||!c.events.length||!Array.isArray(c.objects)||!Array.isArray(l)||
  !Array.isArray(privateRecords)||!Array.from(privateRecords).every(s=>typeof s==='string'))fail();
 const intents=new Set(),objects=new Set();
 for(const [i,s] of c.events.entries()){
  const e=parse(s);
  if(!Array.isArray(e)||e.length!==14||e[4]!==i||(i===0)!==(e[6]==='genesis'))fail();
  if(e[6]==='allocate'){
   if(!Array.isArray(e[13])||!Array.isArray(e[13][0]))fail();
   for(const a of e[13][0]){
    if(!Array.isArray(a)||a.length!==3||typeof a[0]!=='string'||typeof a[1]!=='string')fail();
    if(a[1]==='intent'){
     if(a[0]!==e[9]||intents.has(a[0]))fail();intents.add(a[0]);
    }
   }
  }
 }
 for(const row of c.objects){
  if(!Array.isArray(row)||row.length!==2||typeof row[0]!=='string'||objects.has(row[0]))fail();
  parse(row[1]);objects.add(row[0]);
 }
 const bytes=[capture,log,raw(privateRecords)].reduce((n,s)=>n+encoder.encode(s).length,0);
 return Object.freeze([...vector([intents.size,c.events.length,objects.size,bytes])]);
}
// Exact maximum over concrete simultaneous frames, not a claim that the
// supplied routes exhaust the native possibilities. A branch rest estimate
// may only replace the prior booking after a verified durable choice.
// No omitted/unknown frame
// is treated as zero. Each frame contains all retained copies at that point.
export function capacityPlan(initial,routes,limits=capacityLimits){
 const base=measureEvidence(initial);requireCapacity(base,limits);
 if(!Array.isArray(routes)||!routes.length)fail();
 const seen=new Set(),branches=[];let peak=[...base];
 for(const route of routes){
  if(!route||typeof route.id!=='string'||!route.id||seen.has(route.id)||
   !Array.isArray(route.frames)||!route.frames.length)fail();
  seen.add(route.id);
  const points=[base,...Array.from(route.frames,frame=>measureEvidence(frame))];
  let future=[0,0,0,0];const steps=[];
  for(let i=points.length-1;i>=0;i--){
   const current=points[i];requireCapacity(current,limits);
   future=maximum(future,current);
   steps.unshift(Object.freeze({current,remaining:Object.freeze(remaining(future,current))}));
  }
  peak=maximum(peak,future);
  branches.push(Object.freeze({id:route.id,steps:Object.freeze(steps)}));
 }
 requireCapacity(peak,limits);
 return Object.freeze({base,peak:Object.freeze(peak),booking:Object.freeze(remaining(peak,base)),branches:Object.freeze(branches)});
}

// D2a: finite, concrete booking model. The trusted route provider and native
// gate/ledger transaction are still separate proof obligations. This model
// neither verifies hashes nor issues write permission.
function frontierOf(frame){
 const c=parse(frame.capture),f=c.frontier;
 if(!Array.isArray(f)||f.length!==4||typeof f[0]!=='string'||typeof f[2]!=='string'||
  f[1]!==c.events.length-1||f[3]!==c.events.length)fail();
 return f;
}
function prefixOf(a,b){return a.length<=b.length&&a.every((v,i)=>raw(v)===raw(b[i]));}
function checkAppend(before,step){
 const {binding,frame}=step??{},f=frontierOf(before);
 if(!Array.isArray(binding)||binding.length!==6||!binding.every(x=>typeof x==='string'&&x.length)||
  binding[0]!==f[0]||binding[3]!==f[2])fail();
 measureEvidence(frame);
 const a=parse(before.capture),b=parse(frame.capture),next=frontierOf(frame),event=parse(b.events.at(-1));
 if(next[0]!==f[0]||next[3]!==f[3]+1||!prefixOf(a.events,b.events)||
  event[3]!==f[0]||event[5]!==f[2]||event[9]!==binding[1]||event[12]!==binding[2]||
  !prefixOf(parse(before.log),parse(frame.log))||!prefixOf(before.privateRecords,frame.privateRecords))fail();
 for(const field of ['sessions','checks'])if(field in a&&
  (!Array.isArray(a[field])||!Array.isArray(b[field])||!prefixOf(a[field],b[field])))fail();
 const objects=new Map(b.objects);
 if(a.objects.some(([h,s])=>objects.get(h)!==s))fail();
}
export function createCapacityBook(initial,routes,limits=capacityLimits,archive=[],signal){
 if(!Array.isArray(archive)||!Array.from(archive).every(s=>typeof s==='string'))fail();
 const history=Object.freeze([...archive]);
 const original=raw(initial),plan=raw(routes),bound=Object.freeze([...vector(limits)]);
 measureEvidence(initial);frontierOf(initial);
 if(!Array.isArray(routes)||!routes.length)fail();
 const parsed=parse(plan),ids=new Set();
 for(const route of parsed){
  if(!route||typeof route.id!=='string'||!route.id||ids.has(route.id)||
   !Array.isArray(route.steps)||!route.steps.length||route.steps.length>capacityLimits[1])fail();
  ids.add(route.id);let previous=parse(original);
  for(const step of route.steps){checkAppend(previous,step);previous=step.frame;}
 }
 // Store the entire route description as a retained copy; do not make room
 // by deleting it. The model's bookkeeping fields have fixed widths.
 const record=(live,pos)=>raw([live.map(x=>x?'1':'0').join(''),String(pos).padStart(5,'0'),bound.map(v=>String(v).padStart(9,'0'))]);
 // Every retained string adds its outer JSON encoding and one comma
 // because the fixed-width record always remains in the array.
 const retained=[...history,plan].reduce((n,s)=>n+encoder.encode(raw(s)).length+1,0);
 const cost=(frame,live,pos,extra=[])=>{
  const v=[...measureEvidence({...frame,privateRecords:[...frame.privateRecords,record(live,pos),...extra]})];
  v[3]+=retained;
  return Object.freeze(vector(v));
 };
 let current=original,position=0,live=parsed.map(()=>true),tickets=new WeakMap(),issued=new Map();
 function evaluate(bytes,mask,pos){
  const frame=parse(bytes),base=cost(frame,mask,pos);let peak=[...base];
  requireCapacity(base,bound);
  for(const [i,route] of parsed.entries())if(mask[i]){
   let previous=frame;
   for(let j=pos;j<route.steps.length;j++){
    const candidate=route.steps[j].frame;
    // Old image, candidate copy and proposed bookkeeping coexist before
    // replacement; then the new committed image is charged separately.
    const transient=cost(previous,mask,j,[raw(candidate),record(mask,j+1)]);
    const durable=cost(candidate,mask,j+1);
    requireCapacity(transient,bound);requireCapacity(durable,bound);
    peak=maximum(maximum(peak,transient),durable);previous=candidate;
   }
  }
  return Object.freeze({current:base,peak:Object.freeze(peak),remaining:Object.freeze(remaining(peak,base))});
 }
 let accounting=evaluate(current,live,position);
 const snapshot=()=>Object.freeze({frame:current,position,live:Object.freeze(live.map((v,i)=>v?parsed[i].id:null).filter(Boolean)),...accounting});
 const evidence=()=>Object.freeze([...history,plan,record(live,position)]);
 return Object.freeze({snapshot,evidence,
  seal(){
   if(!parsed.every((route,i)=>!live[i]||route.steps.length===position)||accounting.remaining.some(Boolean))fail();
   return evidence();
  },
  prepare(binding,candidate){
   signal?.throwIfAborted();
   const frame=parse(raw(candidate)),key=raw(binding);
   // An exact shared prefix preserves every still possible continuation.
   // A terminal path is not a license to extend it without a new booking.
   if(parsed.some((route,i)=>live[i]&&route.steps.length===position))fail();
   checkAppend(parse(current),{binding,frame});
   const next=parsed.map((route,i)=>live[i]&&raw(route.steps[position])===raw({binding:parse(key),frame}));
   if(!next.some(Boolean))fail();
   const selected=next.indexOf(true);
   if(issued.has(selected))fail();
   const ticket=Object.freeze({});
   tickets.set(ticket,selected);issued.set(selected,ticket);
   return ticket;
  },
  commit(ticket,binding,observed){
   signal?.throwIfAborted();
   const selected=tickets.get(ticket);if(selected===undefined)fail();
   tickets.delete(ticket);issued.delete(selected);
   // Recheck the exact prestate and gate/delta binding after the caller's
   // await. A stale attempt cannot publish a new model state.
   const step=parsed[selected].steps[position];
   if(raw(step.binding)!==raw(binding)||current!==raw(observed))fail();
   const bytes=raw(step.frame),next=parsed.map((route,i)=>live[i]&&raw(route.steps[position])===raw(step));
   const nextAccounting=evaluate(bytes,next,position+1);
   current=bytes;live=next;position++;accounting=nextAccounting;
   tickets=new WeakMap();issued=new Map();
   return snapshot();
  }
 });
}

// Reproducible checkpoint inventory. No native outcome is inferred from
// Node, the plan, or earlier isolated challenges against another fixture.
export async function* pendingNativeCases(){
 const {acceptance}=await import('./mix-r2.mjs');
 const {sourcePaths}=await import('../browser-h1/mix-native.mjs');
 for(const row of acceptance(sourcePaths)){
  const key=[row.id,row.outcome,row.challenge].join('/');
  yield {...row,key,status:'NOT RUN',reachability:'unknown',firstFailure:null,
   intactControl:null,evidence:null,dbDiff:null,dispatches:null,measuredWrites:null,
   originalDB:null,replica:null,privateLoss:null,positiveAbsence:null,
   reason:'M14 native combined recovery and capacity proof outstanding'};
 }
}

// §95.2.6 B decision table only. A matching cell is never a capability.
// P, physical CAS and owner approval must be checked by the live host.
const sharedSteps=['admission','stage','stage-ack','enter-committing','promote',
 'finalize','record-delete-intent','remove-artifact','acknowledge-deletion','retire'];
const groupRows=new Set([...sharedSteps,'commit-ack','domain-ack','complete']);
const sourceRows=new Set([...sharedSteps,'source-ack','abandon-register','abandon-delete-intent',
 'abandon-remove-stage','abandon-ack','abandon-retire']);
export function continuationCell({kind,step,result,side,next,classified,current,inspected}){
 const rows=kind==='source'?sourceRows:kind==='group'?groupRows:null;
 if(!rows?.has(step)||!['prior','successor'].includes(result)||
    typeof classified!=='string'||!classified||typeof current!=='string'||!current||inspected!==current)return null;
 if(side==='B'){
  if(!next||next.step==='admission'||next.step==='source-ack'||next.step==='abandon-register')return null;
  const regular=next.kind==='source'?sourceRows:next.kind==='group'?groupRows:null;
  return regular?.has(next.step)?'L':null;
 }
 if(side!=='A'||kind!=='group'||result!=='successor'||classified!==current)return null;
 if(step==='stage'&&next?.kind==='group'&&next.step==='stage-ack')return 'S';
 if(step==='promote'&&next?.kind==='group'&&next.step==='commit-ack')return 'K';
 return null;
}

// Additional negative controls, kept separate from the 14 baseline
// challenges. Reachability is an execution result, never inferred here.
export async function* pendingControls(){
 const controls={
  original:['private-missing','offered-copy','stale-prefix'],
  attestation:['owner','epoch','dispatch','observer','scope','vaults'].flatMap(field=>
   ['absent','substituted'].map(change=>field+'-'+change)),
  'own-index':['missing','wrong','unexpected'],
  'foreign-index':['missing','wrong','unexpected'],
  'missing-artifact':['stage','receipt'],
  'retained-artifact':['stage','receipt'],
  intact:['A-before-B','B-before-A','P-owner','P-gate','P-inventory','P-approval','P-epoch',
   'P-schema','P-locks','P-catalog','P-frontier','P-index','P-anchors','P-capacity']
 };
 for await(const row of pendingNativeCases()){
  for(const control of controls[row.challenge]??[])
   yield {...row,control,key:row.key+'/'+control};
 }
}

// Append-only measurements for one independent settlement investigation.
// Account for the entire fixed-width book, including still unused slots.
const readStages=['reserved','ticket','barrier','A1','B1','A2','B2','candidate','audit','published'];
const counters=v=>vector(v).map(x=>String(x).padStart(9,'0'));
export function investigationBook(limit=capacityLimits,observe){
 const bound=requireCapacity(limit);
 const empty=counters([0,0,0,0]);
 let index=0,peak=[0,0,0,0],failed=false;
 const rows=readStages.map(name=>[name,empty,empty]);
 const ledger=()=>raw([counters(bound),rows]);
 function charge(name,capture,log,records){
  if(failed||index===rows.length||name!==readStages[index])fail();
  try{
   const before=ledger();
   const current=measureEvidence({capture,log,privateRecords:[...records,before]});
   requireCapacity(current,bound);
   const debt=remaining(bound,current);
   rows[index]=[name,counters(current),counters(debt)];
   const after=ledger();
   if(after.length!==before.length)fail();
   // Verify the exact UTF-8 price again after inserting the real digits.
   const bytes=encoder.encode(capture).length+encoder.encode(log).length+
    encoder.encode(raw([...records,after])).length;
   if(current[3]!==bytes)fail();
   // Observe actual slots at the charge boundary, independent of the
   // caller's source list. This does not discover unsubmitted evidence.
   if(observe)observe(name,capture,log,[...records,after],current);
   peak=maximum(peak,current);
   index++;
   return current;
  }catch(error){failed=true;throw error;}
 }
 return Object.freeze({charge,ledger,snapshot:()=>Object.freeze({
  count:index,failed,peak:Object.freeze([...peak]),complete:!failed&&index===rows.length
 })});
}

// §95.2.6 C. A dispatch counts even on abort. Phase changes depend on
// the terminal observation, including a later read-only classification.
export function diagnosisOracle(own,settlement=null){
 const dispatch=own.find(e=>e[6]==='dispatch'&&e[11]==='enter-committing')?.[4]??null;
 const wrong=(step,complete)=>step==='admission'?!complete:
  complete&&['enter-committing','abandon-retire'].includes(step);
 const phase=own.find(e=>e[6]==='observe'&&['complete','abort'].includes(e[13][1])&&
  wrong(e[11],e[13][1]==='complete'))?.[4]??null;
 if(phase!==null||!settlement)return {dispatch,wrong:phase};
 const {result,end}=settlement;
 if(!['prior','successor'].includes(result)||own.at(-1)[6]!=='dispatch')throw Error('unknown settlement');
 return {dispatch,wrong:wrong(own.at(-1)[11],result==='successor')?end:null};
}

// Apply other outstanding obligations before issuing the reservation.
// The observation channel is deliberately separate from privateRecords.
export function admitNative(peak,held){
 vector(peak);vector(held);
 return requireCapacity(peak.map((n,k)=>n+held[k]));
}
export function boundaryVectors(peak){
 const free=capacityLimits.map((v,k)=>v-peak[k]);
 const cases=[];
 for(let mask=1;mask<16;mask++){
  const held=free.map((v,k)=>mask&(1<<k)?v:0);
  cases.push({mask,held,over:held.map((v,k)=>v+Number(!!(mask&(1<<k))))});
 }
 return cases;
}
