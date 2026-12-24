// Eigen scanproef: past een losse kopie aan (pad d). Daarna: D7=mix-max node .../mix-m14.mjs --d7
import {readFileSync,writeFileSync} from 'node:fs';
export function edit(f,pairs){let t=readFileSync(f,'utf8');for(const [a,b] of pairs){if(t.split(a).length!==2)throw Error('niet uniek '+(t.split(a).length-1)+': '+a.slice(0,90));t=t.replace(a,()=>b);}writeFileSync(f,t);}
const d='/home/claude/w/x/mix/tests/browser-h1/';
edit(d+'mix-native.mjs',[["  if(kind.startsWith('rows-')){",`  if(kind.startsWith('mix-')){
   // eigen proef: verwijderen in eigen kluis, 256 verschillende rijen in de duurste winkel, bytegrens precies vol
   const store=Object.keys(image.registry).sort((a,b)=>b.length-a.length)[0],own=physical(vaults(owner)[0]),seen=structuredClone(baseline);
   const rows=seen[0].registry[store],before0=size(seen[0].registry);
   const steps=[[own,'vault-record','current',null]];
   for(let n=0;n<256;n++)steps.push(['registry',store,'~'+String(n).padStart(3,'0'),String(n).padStart(3,'0')]);
   const test=structuredClone(seen);test[0][own]['vault-record']=[];for(const [n,s,k,v] of steps.slice(1))test[0].registry[s].push([k,v]);
   const room=300000-(size(test[0].registry)-before0);
   steps.at(-1)[3]=steps.at(-1)[3]+'"'.repeat(Math.floor(room/2))+'x'.repeat(room%2);
   test[0].registry[store].at(-1)[1]=steps.at(-1)[3];
   assert.equal(size(test[0].registry)-before0,300000);
   const over=structuredClone(test);over[0].registry[store].at(-1)[1]+='x';
   assert.throws(()=>h.scanAdmission(raw(baseline),raw(over)),/scan field|unbounded/);
   const extra=structuredClone(test);extra[0].registry[store].at(-1)[1]=extra[0].registry[store].at(-1)[1].slice(0,-60);extra[0].registry[store].push(['~zzz','']);
   assert.throws(()=>h.scanAdmission(raw(baseline),raw(extra)),/scan rows/);
   h.scanAdmission(raw(baseline),raw(test));
   for(const [name,store,key,value] of steps){
    await mutate({name,store,key,value},catalogImage(seen));
    const t=seen[0][name][store];if(value===null)t.splice(t.findIndex(([k])=>k===key),1);else t.push([key,value]);
   }
   pending.changed=true;
   assert.equal(raw(seen),raw(test));
   checks.push(['synthetic setup',kind,terminal,1,hash(baseline),hash(seen)]);
   console.error('MIX winkel '+store+' rijen vooraf '+(rows.length-256));
   return raw(seen);
  }
  if(kind.startsWith('rows-')){`]]);
edit(d+'mix-m14.mjs',[["name.startsWith('scan-')||name==='rows-exact')","name.startsWith('scan-')||name.startsWith('mix-')||name==='rows-exact')"]]);
