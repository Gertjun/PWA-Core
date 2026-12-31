import { Miniflare } from 'miniflare'
import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, cp, readFile, writeFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { randomUUID } from 'node:crypto'

const put = (id,gen=0,value='fixture-1') => ({op:'put',id,gen,value})
async function lab(t) {
  const root = await mkdtemp(tmpdir()+'/vl-b02-')
  const bindings = { MODE:'local', owner:randomUUID(), device:randomUUID() }
  let mf
  const start = dir => {
    mf = new Miniflare({modules:true, scriptPath:'worker.mjs', compatibilityDate:'2026-04-01',
      host:'127.0.0.1',bindings,durableObjects:{GATE:{className:'Gate',useSQLite:true}},
      durableObjectsPersist:root+'/'+dir})
  }
  start('live')
  t.after(async()=>{ await mf.dispose(); await rm(root,{recursive:true}) })
  async function send(q={},actor='owner') {
    const res = await mf.dispatchFetch('http://localhost/probe',{method:'POST',
      headers:{'content-length':String(Buffer.byteLength(JSON.stringify({v:1,epoch:1,op:'read',...q}))),authorization:'Bearer '+bindings[actor]},
      body:JSON.stringify({v:1,epoch:1,op:'read',...q})})
    assert.equal(res.headers.get('cache-control'),'no-store')
    return [res.status,await res.json()]
  }
  return {send, root, async switchTo(dir,copy=false){
    await mf.dispose()
    if(copy) await cp(root+'/live',root+'/'+dir,{recursive:true})
    start(dir)
  }}
}

test('protocol, token, actor spoofing, length',async t=>{
  const {send}=await lab(t)
  assert.equal((await send({},'unknown'))[0],401)
  assert.equal((await send({v:2}))[0],400)
  assert.equal((await send({...put('a'),actor:'owner',op:'revoke'},'device'))[0],403)
  assert.equal((await send(put('a',0,'€'.repeat(1500))))[0],413)
})

test('16 concurrent requests, one generation winner',async t=>{
  const {send}=await lab(t)
  const results=await Promise.all(Array.from({length:16},(_,i)=>send(put('a'+i,0,'fixture-'+i))))
  assert.equal(results.filter(([s])=>s===409).length,15)
  const winner=results.findIndex(([s])=>s===201)
  assert.deepEqual(await send(),[200,{gen:1,epoch:1,value:'fixture-'+winner}])
})

test('abort rolls back head, intent survives restart, lost response and stale receipt',async t=>{
  const {send,switchTo}=await lab(t)
  const a=put('a')
  assert.equal((await send({...a,fault:'abort'}))[0],503)
  await switchTo('live')
  assert.equal((await send())[1].gen,0)
  assert.equal((await send({...a,value:'fixture-2'}))[0],409)
  await send(a)
  await switchTo('live')
  assert.equal((await send(put('b',1,'fixture-2')))[0],201)
  assert.deepEqual(await send(a),[200,{receipt:1}])
  assert.equal((await send())[1].gen,2)
})

test('revocation replaces epoch and fences reads, retries and new writes',async t=>{
  const {send}=await lab(t)
  const a=put('a')
  assert.equal((await send(a,'device'))[0],201)
  assert.equal((await send({...put('r',1),op:'revoke'}))[0],201)
  for(const q of [{},a,{...put('b',2),epoch:2}]) assert.equal((await send(q,'device'))[0],403)
  assert.equal((await send())[0],403)
  assert.equal((await send({epoch:2}))[1].gen,2)
})

// Trusted operator supplies an already confirmed checkpoint from outside
// the restore domain. No enrollment from the candidate itself.
async function inspect(send,file) {
  try {
    const expected=JSON.parse(await readFile(file,'utf8'))
    const [status,h]=await send({epoch:expected.epoch})
    if(status===200 && h.gen===expected.gen && h.epoch===expected.epoch &&
       h.value===expected.value) return 'match'
  } catch { /* missing witness or unavailable provider */ }
  return 'quarantine'
}

test('cold restore: stale SQLite accepts old device, external checkpoint blocks release',async t=>{
  const {send,root,switchTo}=await lab(t)
  const file=root+'/independent.json'
  assert.equal((await send(put('a')))[0],201)
  await switchTo('old',true)
  await switchTo('live')
  assert.equal((await send({...put('r',1),op:'revoke'}))[0],201)
  assert.equal(await inspect(send,file),'quarantine')
  await writeFile(file,JSON.stringify({gen:2,epoch:2,value:'fixture-1'}))
  await switchTo('clean',true)
  assert.equal(await inspect(send,file),'match')
  await switchTo('old')
  assert.equal((await send({},'device'))[0],200)
  assert.equal(await inspect(send,file),'quarantine')
  assert.equal(await inspect(async()=>{throw Error('offline')},file),'quarantine')
})

test('same generation fork rejected by exact content check',async t=>{
  const {send,root,switchTo}=await lab(t)
  const file=root+'/independent.json'
  await send(put('a'))
  await switchTo('fork',true)
  await send(put('b',1,'fixture-9'))
  await switchTo('live')
  assert.equal((await send(put('b',1,'fixture-2')))[0],201)
  await writeFile(file,JSON.stringify({gen:2,epoch:1,value:'fixture-2'}))
  assert.equal(await inspect(send,file),'match')
  await switchTo('fork')
  assert.equal(await inspect(send,file),'quarantine')
})

test('concurrent revoke and write linearize, retry conflict after checking head',async t=>{
  const {send}=await lab(t)
  const revoke={...put('r'),op:'revoke'}
  const [[r],[w]]=await Promise.all([send(revoke),send(put('a'),'device')])
  if(w===201) {
    assert.equal(r,409)
    assert.equal((await send({...revoke,id:'r2',gen:1}))[0],201)
  } else {
    assert.deepEqual([r,w],[201,403])
  }
  assert.equal((await send({},'device'))[0],403)
  assert.equal((await send({epoch:2}))[1].value,w===201?'fixture-1':'fixture-0')
})
