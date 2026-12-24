// Eigen mutaties bij de R7-D-beoordeling. Pas de paden (root en uitvoermappen) aan. Gebruik: node <bestand> "^E1" 1
// M2, M3 en M4 zijn vervangen door R2, R3 en R4.
import {readFile,writeFile,cp,rm,mkdir} from 'node:fs/promises';
import {spawn} from 'node:child_process';
import {createWriteStream} from 'node:fs';
const root='/home/claude/w/run',N='tests/browser-h1/mix-native.mjs',H='tests/h1/mix-transition-host.js',M='tests/browser-h1/mix-m14.mjs',P='js/core/h1/profile.js';
const settleEnd="q.scan=scan;q.ticket=ticket;q.lease=lease;";
export const muts={
 // honest counting: only the measurement is made complete
 'E1-scan-na-repeat':{ch:[[H,'let investigation,retained,','let kept35=null,investigation,retained,'],
   [H,'if(repeat!==scan)fail();','if(repeat!==scan)fail();kept35=scan;'],[H,settleEnd,settleEnd+'kept35=null;'],
   [H,'scan:raw(q?.scan??null),ticket','scan:raw(q?.scan??kept35),ticket']],d7:'loss,abort,recheck,scan-foreign-growth'},
 'E2-vervangen-boek-in-again':{ch:[[H,'charge(\'swap\',before,before,\'null\',false,null,old.replaced);','book.trace.old=old.replaced;charge(\'swap\',before,before,\'null\',false,null,old.replaced);'],
   [H,'replacement:replaced??raw([book.binding,empty,empty])','replacement:replaced??book.trace.old??raw([book.binding,empty,empty])']],d7:'no-allocate,deny,overtake,loss'},
 'E3-scan-tijdens-preflight':{ch:[[N,"const state=await call(s.handle,'scan');\n  matchInventory(state,s.i);","const state=await call(s.handle,'scan');flight=state;\n  try{matchInventory(state,s.i);"],
   [N,"await call(s.handle,'check');\n  return state;\n }","await call(s.handle,'check');\n  return state;}finally{flight=null;}\n }"],
   [N,'let busy=false,pending,active','let flight=null,busy=false,pending,active'],
   [N,'temporary:raw(temporary),profile','temporary:raw(flight??temporary),profile']],d7:'no-allocate,deny,overtake'},
 'E4-successor-voor-dispatch':{ch:[[N,"assert.deepEqual(after.registry,registry);","if(accounting)active.after=after;\n  assert.deepEqual(after.registry,registry);"],
   [N,'temporary:raw(temporary),profile','temporary:raw(!pending&&active?.after||temporary),profile']],d7:'no-allocate,deny,overtake'},
 // faults that measurement and witness may both miss
 'M1-venster-zonder-scans':{ch:[[H,"next=capture(),slots=contents({candidate:'null'","next=capture(),slots=contents({before:'null',current:'null',readback:'null',pending:'null',candidate:'null'"]]},
 'M2-plan-groeit-1MB-binnen-verplichting':{ch:[[H,"const near=unpackCost(book.near),slots=contents({","const near=unpackCost(book.near),slots=contents({plan:raw([book.plan,'x'.repeat(1000000)]),"]]},
 'M3-plan-in-place-gegroeid-cache':{ch:[[H,"charge('swap',before,before,'null',false,null,old.replaced);","charge('swap',before,before,'null',false,null,old.replaced);book.plan[1].push('x'.repeat(100000));"],
   [H,"   if(kind==='dispatch'||!open.length)book.plan=null;","   if((kind==='dispatch'||!open.length)&&book.plan){book.plan[1].pop();book.plan=null;}"],
   [H,"witness?.push({forecast:{point,","if(point==='dispatch')book.plan[1].pop();witness?.push({forecast:{point,"],
   [H,"seal:book.seal,sealed:book.sealed,\n   plan:book.plan,row}});","seal:book.seal,sealed:book.sealed,\n   plan:book.plan&&[...book.plan],row}});if(point==='dispatch')book.plan[1].push('x'.repeat(100000));"]]},
 'M4-prognose-te-laag-hostcontrole-weg':{ch:[[H,'proof:size(raw(readProof))+three','proof:4'],[H,'return points.filter(({point})=>fields.every','return points.filter(()=>true)||points.filter(({point})=>fields.every'],
   [H,'actual[key]>near[key]){','false){'],[H,"assert(measured<=predicted&&delta<=predictedAppend&&rows<=predictedRows,'MIX capacity: underestimated append');",'']]},
 'M5-pending-4kB-binnen-speling':{ch:[[H,"const near=unpackCost(book.near),slots=contents({","const near=unpackCost(book.near),slots=contents({...(near.pending>10000&&inventory().pending==='null'?{pending:raw('x'.repeat(4096))}:{}),"]]},
 'M6-sloten-dubbel-in-gedeelde-profielmodule':{ch:[],special:'locks'},
 'M7-checks-leeg-bij-tweede-approve':{ch:[[H,"let options=advance(stale?'stale-observe':kind,next,false);","const second=kind==='approve'&&(nativeMeter.n=(nativeMeter.n??0)+1)===2;\n  let options=advance(stale?'stale-observe':kind,next,false);"],
   [H,"previous:next===before?'null':before};","previous:next===before?'null':before,...(second?{source:'null'}:{})};"]]},
 'M8-bronmarge-8192-naar-0':{ch:[[H,'const sourceStart=model=>8192+2*','const sourceStart=model=>0+2*']]},
 'M9-notitiemarge-512-naar-0':{ch:[[H,"checks:cost.checks+512,source","checks:cost.checks+0,source"]]},
 'M10-bewijsmarge-4096-naar-0':{ch:[[H,"4*size(raw(own.scope))+4096","4*size(raw(own.scope))+0"]]},
 'M11-vensters-behalve-bound-niet-gemeld':{ch:[[H,"witness?.push({point:{label:id,window:true","if(id==='bound'||raw(slots).includes('transient'))witness?.push({point:{label:id,window:true"]]},
 'M12-binding-zonder-volgnummer':{ch:[[H,'JSON.parse(before).frontier,++serial,lease','JSON.parse(before).frontier,(++serial,1),lease']]},
 'R2-plan-groeit-1MB-ruim-plafond':{ch:[[H,"const near=unpackCost(book.near),slots=contents({","const near=unpackCost(book.near),slots=contents({...(book.ceiling[3]>6e6?{plan:raw([book.plan,'x'.repeat(1000000)])}:{}),"]]},
 'R3-plan-in-place-gegroeid-cache':{ch:[[H,"charge('swap',before,before,'null',false,null,old.replaced);","charge('swap',before,before,'null',false,null,old.replaced);book.plan[1].push('x'.repeat(100000));"],
   [H,"  if(!['swap','genesis'].includes(kind))validate();","  if(!['swap','genesis'].includes(kind))validate();\n  if(kind==='approve'&&book.plan?.[1].at(-1)[0]==='x')book.plan[1].pop();"]]},
 'R4-quartet-te-laag-geprijsd-hostcontrole-weg':{ch:[[H,"temporary:size(raw([part.events,scan,bytes]))+two+three}","temporary:4}"],
   [H,"['ledger','book','plan'].includes(key)","['ledger','book','plan','temporary'].includes(key)"],
   [H,"const fits=coveringBranches(options,actual,current);","const fits=coveringBranches(options,actual,current);if(!fits.length)fits.push(options[0]);"]]},
 'R5-derde-scan-na-weigering':{ch:[[N,"assert.deepEqual(await preflight(s),before);\n   fault=null;","const derde=await preflight(s);temporary=derde;await call(s.handle,'check');temporary=null;assert.deepEqual(derde,before);\n   fault=null;"]],d7:'deny,exact'},
 'R6-venster-debt-plan-boek-leeg':{ch:[[H,"next=capture(),slots=contents({candidate:'null'","next=capture(),slots=contents({book:'null',candidate:'null'"]]},
 'R7-W1-current-weg-uit-meting-en-prognose':{ch:[[N,"current:raw(active?.current??null)","current:'null'"],[H,"{current:size(raw(prior))}:{})});","{}:{})});"],[H,"const known={current:size(raw(prior)),plan:spent","const known={plan:spent"]]},
};
const [,,names,par='2',full]=process.argv;
const list=Object.keys(muts).filter(k=>new RegExp(names).test(k));let next=0;
async function worker(){while(next<list.length){const k=list[next++],m=muts[k],dir='/home/claude/w/m/'+k;
 await rm(dir,{recursive:true,force:true});await mkdir(dir);
 for(const p of ['js','tests'])await cp(root+'/'+p,dir+'/'+p,{recursive:true,filter:p=>!p.includes('node_modules')});
 if(m.special==='locks'){const f=dir+'/'+P,t=await readFile(f,'utf8');console.log(t.slice(t.indexOf('function sessionLockNames')-20,t.indexOf('function sessionLockNames')+500));
  await writeFile(f,t.replace('function sessionLockNames','function sessionLockNames0').replace(/$/,"\nexport function sessionLockNames(p){const l=sessionLockNames0(p);return [...l,l[0]+':extra'];}\n"));}
 for(let [f,a,b] of m.ch){f=dir+'/'+f;const t=await readFile(f,'utf8');if(t.split(a).length!==2){console.log(k,'NOT UNIQUE',t.split(a).length-1,a.slice(0,80));}await writeFile(f,t.replace(a,()=>b));}
 const out=createWriteStream('/home/claude/w/out/'+k+'.jsonl'),err=createWriteStream('/home/claude/w/out/'+k+'.err');
 const c=spawn(process.execPath,['--max-old-space-size=2000',dir+'/tests/browser-h1/mix-m14.mjs','--d7'],{env:{...process.env,D7:m.d7??''}});
 c.stdout.pipe(out);c.stderr.pipe(err);const code=await new Promise(r=>c.on('close',r));
 const rows=(await readFile('/home/claude/w/out/'+k+'.jsonl','utf8')).split('\n').filter(Boolean).map(l=>{const x=JSON.parse(l);return {n:x.name,f:x.failure};}).filter(x=>x.n);
 const bad=rows.filter(x=>x.f);
 console.log(JSON.stringify({k,code,proeven:rows.length,gefaald:bad.map(x=>x.n),eerste:bad[0]?.f.split('\n')[0].slice(0,220)}));
}}
await Promise.all(Array.from({length:+par},worker));
