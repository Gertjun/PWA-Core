import { DurableObject } from 'cloudflare:workers'

function reply(status, data = null) {
  return Response.json(data, { status, headers: { 'cache-control': 'no-store' } })
}

// Only the local harness provisions these synthetic credentials.
export default {
  async fetch(req, env) {
    if (env.MODE !== 'local' || req.method !== 'POST' ||
        new URL(req.url).pathname !== '/probe') return reply(404)
    const key = req.headers.get('authorization')
    const actor = ['owner', 'device'].find(a => env[a] && key === 'Bearer ' + env[a])
    if (!actor) return reply(401)
    const length = Number(req.headers.get('content-length'))
    if (!length || length > 4096) return reply(413)
    let q
    try { q = await req.json() } catch { return reply(400) }
    if (!q || q.v !== 1 || !Number.isSafeInteger(q.epoch) ||
        !['read','put','revoke'].includes(q.op)) return reply(400)
    if (q.op !== 'read' && (!Number.isSafeInteger(q.gen) ||
        typeof q.id !== 'string' || !/^[a-z0-9]{1,32}$/.test(q.id) ||
        typeof q.value !== 'string' || !/^fixture-[0-9]+$/.test(q.value))) return reply(400)
    if (q.op === 'revoke' && actor !== 'owner') return reply(403)
    try {
      const ns = env.GATE
      return await ns.get(ns.idFromName('vl-personal-01')).fetch('https://internal/', {
        method: 'POST', body: JSON.stringify({actor,q})
      })
    } catch { return reply(503) }
  }
}

export class Gate extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env)
    this.db = ctx.storage
    const sql = this.db.sql
    sql.exec('CREATE TABLE IF NOT EXISTS head (k INTEGER PRIMARY KEY, gen INTEGER, epoch INTEGER, value TEXT)')
    sql.exec("INSERT OR IGNORE INTO head VALUES (1,0,1,'fixture-0')")
    sql.exec('CREATE TABLE IF NOT EXISTS ops (id TEXT PRIMARY KEY, binding TEXT, result INTEGER)')
  }

  async fetch(req) {
    const {actor,q} = await req.json()
    const sql = this.db.sql
    const head = () => sql.exec('SELECT gen,epoch,value FROM head WHERE k=1').one()
    const allowed = h => h.epoch === q.epoch && (actor === 'owner' || h.epoch === 1)
    if (!allowed(head())) return reply(403)
    if (q.op === 'read') return reply(200, head())
    const binding = JSON.stringify([actor,q.v,q.op,q.epoch,q.gen,q.value])
    // Persist intent even if the second transaction fails.
    sql.exec('INSERT OR IGNORE INTO ops VALUES (?,?,NULL)', q.id,binding)
    const prior = sql.exec('SELECT binding,result FROM ops WHERE id=?',q.id).one()
    if (prior.binding !== binding) return reply(409)
    if (prior.result !== null) return reply(200,{receipt:prior.result})
    try {
      return this.db.transactionSync(() => {
        const h = head()
        if (!allowed(h)) return reply(403)
        if (h.gen !== q.gen) return reply(409)
        const value = q.op === 'put' ? q.value : h.value
        sql.exec('UPDATE head SET gen=gen+1, epoch=epoch+?, value=? WHERE k=1',
          Number(q.op === 'revoke'),value)
        if (q.fault === 'abort') throw Error('abort')
        if (head().value !== value) throw Error('readback')
        sql.exec('UPDATE ops SET result=? WHERE id=?',h.gen+1,q.id)
        return reply(201,{receipt:h.gen+1})
      })
    } catch { return reply(503) }
  }
}
