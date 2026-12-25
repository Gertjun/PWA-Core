import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtemp,mkdir,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {physicalVaultName,registryName} from '../js/core/h1/profile.js';
import {openIndexedVaultStorage} from '../js/core/indexeddb-vault-storage.js';
import {U} from './h1/fixtures.js';
const releases=[
 ['1.6.0','3cddf39ff1e145e9b6134449ab55f199d6a1c259','2f68eebcb7215750a7d890ef27c251d78de51ba4'],
 ['1.8.0','5feed396cb7c96a2afdd6268599d7e39b72c26d2','b6d380579d8cdb67cc36e72832e0d364a9960dc1'],
 ['1.10.0','2134cc632d3e8c7f7ada8794d785607040f49c05','4773a855715497c303bd6e88d62fe0d483a02baf'],
 ['1.11.0','373d9587cb36ff03c7bde0dd0182d989de860904','20d91a173c2cd7370d4d6f8c78bc6fbd2dfefe8d']
];
const common={'crypto.js':'e7a6ba7e1e9b8fec47a14b314fde00a49299a17a','deletions.js':'256aab312789c74d955fe9bf2a4c3d47cfbd4088'};
const git=(...args)=>execFileSync('git',args,{stdio:['ignore','pipe','pipe'],maxBuffer:1024*1024});
const hashBlob=b=>createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex');
function memory(initial){
 const m=new Map(Object.entries(initial)), touched=[];
 return {get length(){return m.size;},key:i=>[...m.keys()][i]??null,getItem:k=>m.get(k)??null,
 setItem:(k,v)=>{touched.push(k);m.set(k,String(v));},removeItem:k=>{touched.push(k);m.delete(k);},touched,capture:()=>Object.fromEntries(m)};
}
const pw='Synthetic namespace probe',data={schema:1,history:[{id:'synthetic-event',value:1}]};
const prefix='h1-legacy-probe',own=prefix+':',newName=physicalVaultName(U(20));
async function exercise(createVault){
 const validatePayload=d=>d?.schema===1&&Array.isArray(d.history);
 const initial={[own+'vault']:'old marker',[own+'sync']:'old config','unrelated:sentinel':'keep',
 // These are synthetic foreign Storage keys, NOT actual IndexedDB records.
 [newName]:'foreign-name-canary',[registryName]:'foreign-registry-canary'};
 const canaries=Object.fromEntries(Object.entries(initial).filter(([k])=>!k.startsWith(own)));
 const seed=createVault({storagePrefix:prefix,kdfIterations:100000,storage:memory({}),validatePayload});
 let env;
 try{await seed.create(pw,data);await seed.flush();env=seed.getEnvelope();}finally{await seed.dispose();}
 for(const action of [v=>v.reset(),v=>v.create(pw,data),v=>v.importEnvelope(env,pw)]){
  const storage=memory(initial),vault=createVault({storagePrefix:prefix,kdfIterations:100000,storage,validatePayload});
  try{await action(vault);await vault.flush();}finally{await vault.dispose();}
  assert(storage.touched.length>0,'actual old write/delete path not exercised');
  assert(storage.touched.every(k=>k.startsWith(own)),'historical write outside exact prefix');
  for(const [key,value] of Object.entries(canaries))assert.equal(storage.getItem(key),value);
 }
}
test('exact four historical release modules and current Core use bounded legacy Storage namespace',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'h1-namespace-'));
 try{
  await writeFile(join(dir,'package.json'),'{"type":"module"}');
  for(const [version,commit,blob] of releases){
   assert.equal(git('rev-parse',commit+'^{commit}').toString().trim(),commit);
   const target=join(dir,version);await mkdir(target);
   for(const [name,expected] of Object.entries({...common,'vault-factory.js':blob})){
    const bytes=git('show',commit+':js/core/'+name);assert.equal(hashBlob(bytes),expected);
    await writeFile(join(target,name),bytes);
   }
   await exercise((await import(pathToFileURL(join(target,'vault-factory.js')).href)).createVault);
  }
  await exercise((await import('../js/core/vault-factory.js')).createVault);
 }finally{await rm(dir,{recursive:true,force:true});}
});
test('actual D33 open route derives only old database name and rejects colon injection',async()=>{
 const calls=[],idb={open(...args){calls.push(args);throw Error('synthetic stop before storage');}};
 await assert.rejects(openIndexedVaultStorage({storagePrefix:prefix,indexedDB:idb}));
 assert.deepEqual(calls,[['pwa-core-vault:'+prefix,1]]);
 assert.notEqual(calls[0][0],newName);assert.notEqual(calls[0][0],registryName);
 await assert.rejects(openIndexedVaultStorage({storagePrefix:newName,indexedDB:idb}));
 await assert.rejects(openIndexedVaultStorage({storagePrefix:'x:y',indexedDB:idb}));
 assert.equal(calls.length,1);
});
