// Local synthetic harness only. The operator owns the factory and all paths.
// A device receives only its frozen endpoint. No caller-supplied actor or role.
import { DatabaseSync } from 'node:sqlite'
import { createHash, randomBytes, createCipheriv, createDecipheriv } from 'node:crypto'
import { mkdirSync, existsSync } from 'node:fs'
import { join } from 'node:path'

const digest = value => createHash('sha256').update(value).digest('hex')
const check = (ok, reason = 'quarantine') => {
  if (!ok) throw Error(reason)
}
const encode = JSON.stringify
const names = ['anchor', 'authority', 'sync']
const file = (root, name) => join(root, name, 'store.sqlite')
const empty = () => ({ revision: 0, packet: null })

// Provision once in a new root. Never initialize on open or on a failed read.
export function provision(root) {
  mkdirSync(root)
  const state = encode({ generation: 1, revoked: [], history: [], receipts: [], head: empty() })
  for (const [i, value] of [digest(state), state, encode(empty())].entries()) {
    mkdirSync(join(root, names[i]))
    const db = new DatabaseSync(file(root, names[i]))
    try {
      db.exec('CREATE TABLE snapshot(id INTEGER PRIMARY KEY CHECK(id=1), body TEXT NOT NULL) STRICT')
      db.prepare('INSERT INTO snapshot VALUES(1,?)').run(value)
    } finally { db.close() }
  }
}

// One host, separate backup domains. SQLite super-journal requires file-backed
// main and rollback journals. This does not model distributed commit.
function transaction(root, mode, action) {
  const paths = names.map(name => file(root, name))
  const count = mode === 'revoke' ? 2 : 3
  check(paths.slice(0, mode === 'restore' ? 2 : count).every(p => existsSync(p)))
  let db
  try {
    db = new DatabaseSync(paths[0])
    db.exec('PRAGMA busy_timeout=5000')
    for (let i = 1; i < count; i++) db.prepare('ATTACH ? AS ' + names[i]).run(paths[i])
    for (const schema of ['main', 'authority', 'sync'].slice(0, count)) {
      check(db.prepare('PRAGMA ' + schema + '.journal_mode').get().journal_mode === 'delete')
      db.exec('PRAGMA ' + schema + '.synchronous=FULL')
    }
    db.exec('BEGIN IMMEDIATE')
    const read = schema => db.prepare('SELECT body FROM ' + schema + '.snapshot WHERE id=1').get()?.body
    const raw = read('authority')
    check(typeof raw === 'string' && digest(raw) === read('main'))
    const state = JSON.parse(raw)
    if (mode === 'restore') {
      db.exec('CREATE TABLE IF NOT EXISTS sync.snapshot(id INTEGER PRIMARY KEY CHECK(id=1), body TEXT NOT NULL) STRICT')
    } else if (count === 3) check(read('sync') === encode(state.head))
    const result = action(state)
    const next = encode(state)
    if (next !== raw) {
      const save = (schema, value) =>
        db.prepare('INSERT OR REPLACE INTO ' + schema + '.snapshot VALUES(1,?)').run(value)
      if (count === 3) save('sync', encode(state.head))
      save('authority', next)
      save('main', digest(next))
    }
    db.exec('COMMIT')
    return result
  } catch (error) {
    if (['denied','conflict','reused','invalid'].includes(error.message)) throw error
    throw Error('quarantine', { cause: error })
  } finally { db?.close() } // rolls back any open transaction
}

export function operator(root) {
  return Object.freeze({
    revoke(device) {
      check(['A','B'].includes(device), 'invalid')
      transaction(root, 'revoke', state => {
        if (!state.revoked.includes(device)) {
          state.revoked.push(device)
          state.generation++
        }
      })
    },
    restore() {
      transaction(root, 'restore', state => { state.generation++ })
    },
    issue(device) {
      const allowed = s => check(['A','B'].includes(device) && !s.revoked.includes(device), 'denied')
      const generation = transaction(root, 'issue', s => {
        allowed(s)
        return s.generation
      })
      const run = fn => transaction(root, 'sync', s => {
        allowed(s)
        check(generation === s.generation, 'denied')
        return fn(s)
      })
      return Object.freeze({
        read: () => run(s => s.head),
        write: wire => run(s => {
          check(typeof wire === 'string' && Buffer.byteLength(wire) <= 4096, 'invalid')
          let msg
          try { msg = JSON.parse(wire) } catch { throw Error('invalid') }
          check(Array.isArray(msg) && msg.length === 3, 'invalid')
          const [id, base, packet] = msg
          check(typeof id === 'string' && /^[a-z0-9]{1,32}$/.test(id) &&
            Number.isSafeInteger(base) && base >= 0 &&
            typeof packet === 'string' && /^[0-9a-f]{64}$/.test(packet), 'invalid')
          const old = s.receipts.find(r => r.device === device && r.id === id)
          if (old) {
            check(old.hash === digest(wire), 'reused')
            return old.revision
          }
          check(base === s.head.revision, 'conflict')
          const revision = base + 1
          s.history.push(s.head)
          s.head = { revision, packet }
          s.receipts.push({ device, id, hash: digest(wire), revision })
          return revision
        })
      })
    }
  })
}

// Client-only, single synthetic resource, unsigned 32-bit fixtures.
export function client(key) {
  return {
    prepare(id, base, number) {
      const iv = randomBytes(12)
      const cipher = createCipheriv('aes-256-gcm', key, iv)
      cipher.setAAD(Buffer.from('vl-b03/' + (base + 1)))
      const data = Buffer.alloc(4)
      data.writeUInt32BE(number)
      const packet = Buffer.concat([iv, cipher.update(data), cipher.final(), cipher.getAuthTag()])
      return encode([id, base, packet.toString('hex')])
    },
    open({ revision, packet }) {
      check(Number.isSafeInteger(revision) && revision > 0 && typeof packet === 'string' && /^[0-9a-f]{64}$/.test(packet), 'invalid')
      const data = Buffer.from(packet, 'hex')
      const decipher = createDecipheriv('aes-256-gcm', key, data.subarray(0, 12), { authTagLength: 16 })
      decipher.setAAD(Buffer.from('vl-b03/' + revision))
      decipher.setAuthTag(data.subarray(16))
      return Buffer.concat([decipher.update(data.subarray(12, 16)), decipher.final()]).readUInt32BE()
    }
  }
}
