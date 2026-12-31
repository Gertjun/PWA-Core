import test from 'node:test'
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { mkdtempSync, rmSync, copyFileSync, renameSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { Worker, workerData, parentPort } from 'node:worker_threads'
import { DatabaseSync } from 'node:sqlite'
import { operator, provision, client } from './adapter.mjs'

if (workerData) {
  const { root, device, wire, barrier } = workerData
  const endpoint = operator(root).issue(device)
  Atomics.add(barrier, 0, 1)
  Atomics.notify(barrier, 0)
  Atomics.wait(barrier, 0, 1, 5000)
  try { parentPort.postMessage(endpoint.write(wire)) }
  catch (e) { parentPort.postMessage(e.message) }
} else {
  function scenario(name, fn) {
    test(name, async t => {
      const dir = mkdtempSync(tmpdir() + '/vl-b03-')
      t.after(() => rmSync(dir, { recursive: true, force: true }))
      const root = dir + '/trial'
      provision(root)
      const admin = operator(root)
      const a = admin.issue('A'), b = admin.issue('B')
      const c = client(randomBytes(32))
      const wire = c.prepare('one', 0, 123456789)
      const path = domain => root + '/' + domain + '/store.sqlite'
      await fn({ root, admin, a, b, c, wire, path })
    })
  }
  scenario('encrypted transfer, authenticated revision, conflict and ID binding', ({ a,b,c,wire }) => {
    assert.equal(a.write(wire), 1)
    assert.equal(c.open(b.read()), 123456789)
    const head = b.read()
    assert.throws(() => c.open({ ...head, packet: head.packet.slice(2) }), /invalid/)
    assert.throws(() => c.open({ ...head, packet: '0'.repeat(64) }))
    assert.throws(() => c.open({ ...b.read(), revision: 2 }))
    assert.throws(() => b.write(wire), /conflict/)
    assert.throws(() => a.write(c.prepare('one', 1, 7)), /reused/)
    assert.equal(b.write(c.prepare('two', 1, 8)), 2)
    assert.equal(a.write(wire), 1)
    assert.equal(c.open(a.read()), 8)
  })
  scenario('two SQLite writers', async ({ root, wire }) => {
    const barrier = new Int32Array(new SharedArrayBuffer(4))
    const results = await Promise.all(['A','B'].map(device => new Promise((resolve,reject) => {
      const w = new Worker(new URL(import.meta.url), { workerData: { root, device, wire, barrier } })
      w.once('message', resolve)
      w.once('error', reject)
    })))
    assert.deepEqual(results.sort(), [1,'conflict'])
    assert.equal(operator(root).issue('A').read().revision, 1)
  })
  scenario('cut upload, outage, lost response, reconnect and duplicate', ({ root,a,wire }) => {
    assert.throws(() => a.write(wire.slice(0,-1)), /invalid/)
    let online = false
    function send() {
      if (!online) throw Error('offline')
      a.write(wire)
      throw Error('response lost')
    }
    assert.throws(send, /offline/)
    assert.equal(a.read().revision, 0)
    online = true
    assert.throws(send, /response lost/)
    assert.equal(operator(root).issue('A').write(wire), 1)
    assert.equal(a.read().revision, 1)
  })
  scenario('abort after data update rolls back across files', ({ a,path,wire }) => {
    const db = new DatabaseSync(path('authority'))
    db.exec("CREATE TRIGGER fail BEFORE INSERT ON snapshot BEGIN SELECT RAISE(ABORT,'fault'); END")
    assert.throws(() => a.write(wire), /quarantine/)
    assert.equal(a.read().revision, 0)
    db.exec('DROP TRIGGER fail')
    db.close()
    assert.equal(a.write(wire), 1)
  })
  scenario('cold rollback before revoke, owner only rebuild, durable denial', ({ root,admin,a,b,path,wire,c }) => {
    const file = path('sync')
    copyFileSync(file, file + '.old')
    a.write(wire)
    admin.revoke('A')
    copyFileSync(file + '.old', file)
    assert.throws(() => a.read(), /denied|quarantine/)
    assert.throws(() => a.write(wire), /denied|quarantine/)
    assert.throws(() => b.read(), /quarantine/)
    assert.throws(() => b.restore(), TypeError)
    assert.throws(() => admin.issue('owner'), /quarantine/)
    operator(root).restore()
    assert.throws(() => operator(root).issue('A'), /denied/)
    assert.throws(() => b.read(), /denied/)
    assert.equal(c.open(admin.issue('B').read()), 123456789)
  })
  scenario('exact pre-revoke copy never reopens reads, retries or new writes', ({ admin,a,path,wire,c }) => {
    a.write(wire)
    const file = path('sync')
    copyFileSync(file, file + '.old')
    admin.revoke('A')
    copyFileSync(file + '.old', file)
    assert.throws(() => a.read(), /denied/)
    assert.throws(() => a.write(wire), /denied/)
    assert.throws(() => a.write(c.prepare('new', 1, 2)), /denied/)
    assert.throws(() => admin.issue('A'), /denied/)
    assert.equal(c.open(admin.issue('B').read()), 123456789)
  })
  scenario('same data, revoke during queued sync, stale authority and anchor', async ({ admin,a,b,path,wire }) => {
    const file = path('authority')
    copyFileSync(file, file + '.old')
    const pending = Promise.resolve().then(() => a.write(wire))
    admin.revoke('A')
    await assert.rejects(pending, /denied/)
    assert.throws(() => a.read(), /denied/)
    assert.throws(() => b.read(), /denied/)
    const current = admin.issue('B')
    copyFileSync(file + '.old', file)
    assert.throws(() => current.read(), /quarantine/)
    assert.throws(() => admin.issue('A'), /quarantine/)
    assert.throws(() => admin.restore(), /quarantine/)
  })
  scenario('offline editing while authority or anchor unavailable', ({ a,c,path }) => {
    for (const domain of ['authority','anchor']) {
      const file = path(domain)
      renameSync(file, file + '.away')
      const local = c.prepare(domain, aRevision(domain), 42)
      assert.throws(() => a.read(), /quarantine/)
      assert.throws(() => a.write(local), /quarantine/)
      renameSync(file + '.away', file)
      assert.equal(a.write(local), aRevision(domain) + 1)
      assert.equal(c.open(a.read()), 42)
    }
    function aRevision(domain) { return Number(domain === 'anchor') }
  })
  scenario('loss, revoke while missing, restore ciphertext and receipts', ({ admin,a,b,path,wire,c }) => {
    b.write(wire)
    rmSync(path('sync'))
    assert.throws(() => a.read(), /quarantine/)
    admin.revoke('A')
    admin.restore()
    assert.throws(() => a.write(wire), /denied/)
    const fresh = admin.issue('B')
    assert.equal(fresh.write(wire), 1)
    assert.equal(c.open(fresh.read()), 123456789)
  })
}
