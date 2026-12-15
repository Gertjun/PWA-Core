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
