// ROADMAP #47: a download that is not stored on this device must never lead to
// an upload of older data over newer data on GitHub. Synthetic data only.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createVault } from '../js/core/vault-factory.js';
import { createSync } from '../js/core/sync-factory.js';
import { decryptJSON } from '../js/core/crypto.js';

const PASSWORD = 'synthetic password';
const settings = { owner: 'fixture', repo: 'fixture', branch: 'main', path: 'vault.json', token: 'synthetic' };
const records = (n) => Array.from({ length: n }, (_, i) => ({ id: 'r' + String(i).padStart(3, '0'), updatedAt: 1 }));
const ids = (d) => d.records.map((r) => r.id).sort();
const merge = (a, b) => {
  const all = new Map(b.records.map((r) => [r.id, r]));
  for (const r of a.records) if (!all.has(r.id) || r.updatedAt >= all.get(r.id).updatedAt) all.set(r.id, r);
  return { ...b, ...a, records: [...all.values()] };
};
let counter = 0;

/** Like localStorage: a write beyond the limit fails and keeps the old value. */
function memoryStorage(entries) {
  const m = new Map(entries);
  return { limit: Infinity, get length() { return m.size; }, key: (i) => [...m.keys()][i] ?? null,
    getItem: (k) => m.get(k) ?? null, removeItem: (k) => m.delete(k), entries: () => [...m],
    setItem(k, v) {
      let size = k.length + String(v).length;
      for (const [key, value] of m) if (key !== k) size += key.length + value.length;
      if (size > this.limit) throw Object.assign(new Error('full'), { name: 'QuotaExceededError' });
      m.set(k, String(v));
    },
    /** Room for small records only; the larger vault no longer fits. */
    fill() { this.limit = [...m].reduce((sum, [k, v]) => sum + k.length + v.length, 0) + 200; } };
}
function make(t, { validated, storage = memoryStorage(), prefix = 'interrupted-' + ++counter }) {
  const v = createVault({ storage, storagePrefix: prefix, kdfIterations: 100000, ...(validated ? { validatePayload: (d) => Array.isArray(d?.records) } : {}) });
  t.after(() => v.dispose().catch(() => {}));
  return Object.assign(v, { storage, prefix });
}
/** Opens the stored bytes as the app does after a restart, with free space. */
async function restart(t, v) {
  const prefix = 'interrupted-' + ++counter;
  const storage = memoryStorage(v.storage.entries().map(([k, x]) => [prefix + k.slice(v.prefix.length), x]));
  const next = make(t, { validated: v.hasPayloadValidator(), storage, prefix });
  await next.unlockWithPassword(PASSWORD);
  return next;
}
/** One fake GitHub file, shared by both devices. */
function github(t) {
  const remote = { file: null, sha: null, puts: 0 };
  t.mock.method(globalThis, 'fetch', async (_url, init = {}) => {
    if (init.method === 'PUT') {
      const body = JSON.parse(init.body);
      if ((body.sha ?? null) !== remote.sha) return new Response('{}', { status: 409 });
      remote.sha = 'sha-' + ++remote.puts;
      remote.file = JSON.parse(Buffer.from(body.content, 'base64').toString());
      return Response.json({ content: { sha: remote.sha } });
    }
    if (!remote.file) return new Response('{}', { status: 404 });
    return Response.json({ sha: remote.sha, encoding: 'base64', content: Buffer.from(JSON.stringify(remote.file)).toString('base64') });
  });
  return remote;
}
const sync = (v) => (v.engine ??= createSync({ vault: v, appName: 'Synthetic fixture' }))
  .syncNow({ settings, schemaVersion: 1, migrate: (d) => d, merge });
/** Device A has stored 200 newer records on GitHub; device B still holds five. */
async function newerOnGitHub(t, validated) {
  t.mock.method(console, 'error', () => {});
  const remote = github(t), a = make(t, { validated }), b = make(t, { validated });
  await a.create(PASSWORD, { schema: 1, records: records(5) });
  await sync(a);
  await b.importEnvelope(remote.file, PASSWORD);
  b.setSyncMeta({ sha: remote.sha, dirty: false });
  for (let i = 0; i < 2; i++) { await sync(b); await sync(a); }
  await sync(b);
  await sync(a);
  await a.setData({ ...a.getData(), records: records(205) });
  await sync(a);
  return { remote, a, b, onGitHub: async () => ids(await decryptJSON(remote.file.payload, a.getDataKey())) };
}

for (const validated of [true, false]) {
  const suffix = `, validator ${validated}`, newest = ids({ records: records(205) });

  test('#47 full storage, reopen and synchronise keeps the newer data' + suffix, async (t) => {
    const { a, b, onGitHub } = await newerOnGitHub(t, validated);
    b.storage.fill();
    await assert.rejects(sync(b));
    const again = await restart(t, b);
    assert.equal(again.getData().records.length, 5); // the download was never stored
    await sync(again);
    assert.deepEqual(await onGitHub(), newest);
    assert.deepEqual(ids(again.getData()), newest);
    await sync(a);
    assert.deepEqual(ids(a.getData()), newest);
  });

  test('#47 an edit after reopening is merged with the newer data' + suffix, async (t) => {
    const { b, onGitHub } = await newerOnGitHub(t, validated);
    b.storage.fill();
    await assert.rejects(sync(b));
    const again = await restart(t, b);
    await again.setData({ ...again.getData(), records: [...again.getData().records, { id: 'x', updatedAt: 2 }] });
    await sync(again);
    assert.deepEqual(await onGitHub(), [...newest, 'x']);
  });

  test('#47 a failed merge keeps both the own edit and the newer data' + suffix, async (t) => {
    const { b, onGitHub } = await newerOnGitHub(t, validated);
    await b.setData({ ...b.getData(), records: [...b.getData().records, { id: 'x', updatedAt: 2 }] });
    b.storage.fill();
    await assert.rejects(sync(b));
    const again = await restart(t, b);
    await sync(again);
    assert.deepEqual(await onGitHub(), [...newest, 'x']);
  });

  test('#47 storage that stays full never changes GitHub' + suffix, async (t) => {
    const { remote, b, onGitHub } = await newerOnGitHub(t, validated);
    const { puts } = remote;
    b.storage.fill();
    for (let i = 0; i < 2; i++) await assert.rejects(sync(b));
    const again = await restart(t, b);
    again.storage.fill();
    for (let i = 0; i < 2; i++) await assert.rejects(sync(again));
    assert.equal(remote.puts, puts);
    assert.deepEqual(await onGitHub(), newest);
  });

  test('#47 without reopening, a retry after freeing space keeps the newer data' + suffix, async (t) => {
    const { b, onGitHub } = await newerOnGitHub(t, validated);
    b.storage.fill();
    await assert.rejects(sync(b));
    b.storage.limit = Infinity;
    await b.retryFlush();
    await sync(b);
    assert.deepEqual(await onGitHub(), newest);
    assert.deepEqual(ids(b.getData()), newest);
  });

  test('#47 the sha is recorded after the vault, and an edit meanwhile stays marked' + suffix, async (t) => {
    const { remote, b } = await newerOnGitHub(t, validated);
    const before = b.getSyncMeta().sha, next = { ...b.getData(), records: records(205) };
    const plain = b.adoptRemote(remote.file, next, remote.sha, { keepLocal: false });
    assert.equal(b.getSyncMeta().sha, before); // not stored yet
    const edit = b.setData({ ...b.getData(), records: records(206) });
    await Promise.all([plain, edit]);
    assert.equal(b.getSyncMeta().sha, remote.sha);
    assert.equal(b.getSyncMeta().dirty, true);
  });
}
