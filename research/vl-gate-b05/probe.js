// Test fixture only. Browser persistence is real, all remote responses are simulated.
window.ready = new Promise((resolve, reject) => {
  const request = indexedDB.open('b05', 1)
  request.onupgradeneeded = () => request.result.createObjectStore('journal')
  request.onerror = () => reject(request.error)
  request.onsuccess = () => resolve(request.result)
})

async function journal(change) {
  const db = await window.ready
  return new Promise((resolve, reject) => {
    const tx = db.transaction('journal', change ? 'readwrite' : 'readonly')
    const store = tx.objectStore('journal')
    const get = store.get('state')
    let value
    get.onsuccess = () => {
      value = get.result
      if (change) {
        value = change(value)
        store.put(value, 'state')
      }
    }
    tx.oncomplete = () => resolve(value)
    tx.onabort = () => reject(tx.error)
  })
}

const same = (a, b) => a && b && a.id === b.id && a.base === b.base && a.payload === b.payload

// Explicit test setup. Missing storage never triggers this automatically.
async function seed(owner, root) {
  return journal(old => old ?? {owner, known: [root], pending: []})
}

async function queue(item) {
  return journal(state => {
    if (!state || [...state.known, ...state.pending].some(x => x.id === item.id))
      throw Error('missing state or duplicate id')
    state.pending.push(item)
    return state
  })
}

function checkHistory(state, reply, op) {
  if (reply.error) return reply.error
  if (reply.owner !== state.owner) return 'wrong account'
  if (!reply.complete) return 'incomplete'
  const rows = reply.rows
  if (!state.known.every(x => rows.some(y => same(x, y)))) return 'history missing'
  const found = rows.find(x => x.id === op.id)
  if (found && !same(found, op)) return 'id mismatch'
  if (rows.some(x => x.id !== op.id && x.base === op.base)) return 'conflict'
  if (rows.some(x => x.id !== op.id && !state.known.some(y => same(x, y)))) return 'reconcile'
  if (state.known.at(-1).id !== op.base) return 'stale base'
  return found ? 'present' : 'absent'
}

async function syncOne() {
  const state = await journal()
  if (!state) return 'recovery required'
  const op = state.pending[0]
  if (!op) return 'idle'
  const before = checkHistory(state, await remote('list', state.owner), op)
  if (before === 'absent') {
    const status = await remote('create', state.owner, op)
    if (!['created', 'exists'].includes(status)) return status
  } else if (before !== 'present') return before
  const after = checkHistory(state, await remote('list', state.owner), op)
  if (after !== 'present') return after
  let outcome = 'local state changed'
  await journal(current => {
    if (current?.owner === state.owner && same(current.pending[0], op)
        && current.known.at(-1).id === op.base) {
      current.known.push(current.pending.shift())
      outcome = 'confirmed'
    }
    return current
  })
  return outcome
}
