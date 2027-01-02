// ROADMAP #39 to #43 and #47 (D50). Synthetic data only.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createVault } from '../js/core/vault-factory.js';
import { createSync } from '../js/core/sync-factory.js';
import { applyDeletionLedger, sameSyncContent } from '../js/core/deletions.js';
import { encryptJSON, decryptJSON } from '../js/core/crypto.js';

const OLD = 'synthetic old password', NEW = 'synthetic new password';
const settings = { owner: 'fixture', repo: 'fixture', branch: 'main', path: 'vault.json', token: 'synthetic' };
const item = (id, updatedAt = 1) => ({ id, updatedAt });
const base = (...ids) => ({ schema: 1, records: ids.map((id) => item(id)) });
const ids = (d) => d.records.filter((r) => !r.deleted).map((r) => r.id).sort();
const merge = (a, b) => {
  const all = new Map(b.records.map((r) => [r.id, r]));
  for (const r of a.records) if (!all.has(r.id) || r.updatedAt >= all.get(r.id).updatedAt) all.set(r.id, r);
  return { ...b, ...a, records: [...all.values()].sort((x, y) => (x.id < y.id ? -1 : 1)) };
};
let counter = 0;

function memoryStorage(entries) {
  const m = new Map(entries);
  return { fail: null, get length() { return m.size; }, key: (i) => [...m.keys()][i] ?? null,
    getItem: (k) => m.get(k) ?? null, removeItem: (k) => m.delete(k), entries: () => [...m],
    setItem(k, v) { if (this.fail && k.endsWith(this.fail)) throw new Error('synthetic storage failure'); m.set(k, String(v)); } };
}
function quiet(t) { const previous = console.error; console.error = () => {}; t.after(() => { console.error = previous; }); }
function make(t, { validated = true, storage = memoryStorage(), prefix = 'reliable-' + ++counter } = {}) {
  const v = createVault({ storage, storagePrefix: prefix, kdfIterations: 100000, ...(validated ? { validatePayload: (d) => Array.isArray(d?.records) } : {}) });
  t.after(() => v.dispose().catch(() => {}));
  return Object.assign(v, { storage, prefix });
}
/** Opens the stored bytes as the app does after a restart. */
async function restart(t, v, password) {
  const prefix = 'reliable-' + ++counter;
  const storage = memoryStorage(v.storage.entries().map(([k, x]) => [prefix + k.slice(v.prefix.length), x]));
  const next = make(t, { validated: v.hasPayloadValidator(), storage, prefix });
  await next.unlockWithPassword(password);
  return next;
}
const wrongPassword = { name: 'WrongPasswordError' };

/** One fake GitHub file, shared by all devices of a test. */
function github(t) {
  const remote = { file: null, sha: null, puts: 0, onPut: null }, previous = globalThis.fetch;
  t.after(() => { globalThis.fetch = previous; });
  globalThis.fetch = async (_url, init) => {
    if (init.method === 'PUT') {
      await remote.onPut?.();
      remote.puts++; remote.sha = 'sha-' + remote.puts;
      remote.file = JSON.parse(Buffer.from(JSON.parse(init.body).content, 'base64').toString());
      return Response.json({ content: { sha: remote.sha } });
    }
    if (!remote.file) return new Response(null, { status: 404 });
    return Response.json({ sha: remote.sha, encoding: 'base64', content: Buffer.from(JSON.stringify(remote.file)).toString('base64') });
  };
  return remote;
}
const sync = (v, extra = {}) => (v.engine ??= createSync({ vault: v, appName: 'Synthetic fixture' }))
  .syncNow({ settings, schemaVersion: 1, migrate: (d) => d, merge, ...extra });
async function twoDevices(t, validated, initial = base('a')) {
  const remote = github(t), a = make(t, { validated }), b = make(t, { validated });
  await a.create(OLD, initial);
  await sync(a);
  await b.importEnvelope(remote.file, OLD);
  b.setSyncMeta({ sha: remote.sha, dirty: false });
  await sync(b); await sync(a); await sync(b); await sync(a);
  return { remote, a, b };
}
for (const validated of [true, false]) {
  const suffix = `, validator ${validated}`;

  test('#39 mislukte wachtwoordwijziging gaat later niet alsnog in' + suffix, async (t) => {
    quiet(t);
    for (const next of ['setData', 'retryFlush', 'queued']) {
      const v = make(t, { validated });
      await v.create(OLD, base('a'));
      v.markSynced('sha', v.getRevision());
      v.storage.fail = ':vault';
      if (next === 'queued') {
        // A running write holds the queue; only the write of the password fails.
        const encrypt = crypto.subtle.encrypt, setItem = v.storage.setItem;
        let release, writes = 0;
        const held = new Promise((resolve) => { release = resolve; });
        t.after(() => { crypto.subtle.encrypt = encrypt; });
        v.storage.fail = null;
        v.storage.setItem = function (k, x) { this.fail = k.endsWith(':vault') && ++writes === 2 ? ':vault' : null; return setItem.call(this, k, x); };
        crypto.subtle.encrypt = async (...x) => { crypto.subtle.encrypt = encrypt; const box = await encrypt.apply(crypto.subtle, x); await held; return box; };
        const first = v.setData(base('a', 'x'));
        const changing = assert.rejects(v.changePassword(OLD, NEW), /synthetic storage failure/);
        while (!v.getSyncMeta().keyDirty) await new Promise((r) => setTimeout(r, 1));
        const last = v.setData(base('a', 'b'));
        release();
        await Promise.all([first, changing, last]);
      } else {
        await assert.rejects(v.changePassword(OLD, NEW));
        v.storage.fail = null;
        if (next === 'setData') await v.setData(base('a', 'b')); else await v.retryFlush();
      }
      assert.equal(v.getSyncMeta().keyDirty, false, next);
      assert.equal(v.getSyncMeta().dirty, true, next);
      await assert.rejects(restart(t, v, NEW), wrongPassword);
      assert.deepEqual(ids((await restart(t, v, OLD)).getData()), next === 'retryFlush' ? ['a'] : ['a', 'b']);
      await v.changePassword(OLD, NEW);
      await restart(t, v, NEW);
      await assert.rejects(restart(t, v, OLD), wrongPassword);
    }
  });

  test('#40 opslaan tijdens het wissen zet de kluis niet terug' + suffix, async (t) => {
    const logged = []; quiet(t); console.error = (...x) => logged.push(x);
    const v = make(t, { validated });
    await v.create(OLD, base('a'));
    const revision = v.getRevision();
    const wiping = v.reset(), saving = assert.rejects(v.setData(base('a', 'b')), /gewist/);
    await Promise.all([wiping, saving]);
    v.markSynced('late', revision); // upload confirmed after the wipe
    assert.deepEqual(v.storage.entries(), []);
    assert.equal(v.hasVault(), false);
    assert.equal(v.getStorageStatus().pending, false);
    assert.equal(v.getStorageStatus().lastError, null);
    assert.deepEqual(logged, []);
    await v.create(NEW, base('c'));
    v.markSynced('new', v.getRevision());
    assert.equal(v.getSyncMeta().sha, 'new');
    assert.deepEqual(ids((await restart(t, v, NEW)).getData()), ['c']);
  });

  test('#40 wissen tijdens een synchronisatie laat niets achter' + suffix, async (t) => {
    const remote = github(t), v = make(t, { validated });
    await v.create(OLD, base('a')); await sync(v);
    await v.setData(base('a', 'b'));
    remote.onPut = () => v.reset();
    await sync(v).catch(() => {});
    assert.deepEqual(v.storage.entries(), []);
  });

  test('#41 enige apparaat afmelden bewaart een nog niet vastgelegde verwijdering' + suffix, async (t) => {
    const { remote, b } = await twoDevices(t, validated, base('a', 'gone'));
    // A third device that never synchronised itself.
    const c = make(t, { validated }); await c.importEnvelope(remote.file, OLD);
    c.setSyncMeta({ sha: remote.sha, dirty: false });
    const old = structuredClone(c.getData());
    await c.setData({ ...c.getData(), records: [item('a'), { id: 'gone', deleted: true, updatedAt: 5 }] });
    for (const device of c.getSyncDevices()) if (device.registered) await c.deactivateSyncDevice(device.id);
    assert.equal(c.getData().__pwaSync.deletions['records:gone'], 5);
    // The remote still holds the record and changed meanwhile.
    remote.file = { ...remote.file, payload: await encryptJSON({ ...old, records: [...old.records, item('z')] }, b.getDataKey()) }; remote.sha = 'changed';
    await sync(c);
    assert.deepEqual(ids(c.getData()), ['a', 'z']);
  });

  test('#42 onvolledige wachtwoordgegevens op GitHub worden niet overgenomen' + suffix, async (t) => {
    const { remote, a } = await twoDevices(t, validated);
    const { wrappedKey } = remote.file, puts = remote.puts;
    for (const broken of [{ iv: wrappedKey.iv }, { ...wrappedKey, data: wrappedKey.data.slice(0, 20) }, { ...wrappedKey, iv: '?' }, 'text', true]) {
      const before = a.storage.entries();
      remote.file = { ...remote.file, wrappedKey: broken }; remote.sha = 'damaged';
      await assert.rejects(sync(a), /beschadigd/);
      assert.deepEqual(a.storage.entries().filter(([k]) => !k.endsWith(':sync')), before.filter(([k]) => !k.endsWith(':sync')));
      await restart(t, a, OLD);
    }
    assert.equal(remote.puts, puts);
  });

  test('#42 wachtwoordwijziging of back-up herstelt een beschadigd bestand' + suffix, async (t) => {
    for (const how of ['password', 'backup']) await t.test(how, async (t) => {
      const { remote, a } = await twoDevices(t, validated);
      const backup = structuredClone(remote.file), password = how === 'password' ? NEW : OLD;
      remote.file = { ...remote.file, wrappedKey: { iv: remote.file.wrappedKey.iv } }; remote.sha = 'damaged';
      await assert.rejects(sync(a), { name: 'RemotePasswordDataError' });
      if (how === 'password') await a.changePassword(OLD, NEW); else await a.restoreBackup(backup, OLD);
      await sync(a);
      assert.deepEqual(remote.file.wrappedKey, a.getEnvelope().wrappedKey);
      await restart(t, a, password);
      const fresh = make(t, { validated }); await fresh.importEnvelope(remote.file, password);
      assert.deepEqual(ids(fresh.getData()), ['a']);
    });
  });

  test('wachtwoordwijziging elders: na synchronisatie geldt alleen het nieuwe wachtwoord' + suffix, async (t) => {
    const { a, b } = await twoDevices(t, validated);
    await b.changePassword(OLD, NEW); await sync(b); await sync(a);
    await restart(t, a, NEW);
    await assert.rejects(restart(t, a, OLD), wrongPassword);
  });

  test('#43 synchroniseren zonder nieuws uploadt niet' + suffix, async (t) => {
    const { remote, a, b } = await twoDevices(t, validated);
    const settled = remote.puts;
    for (let round = 0; round < 4; round++) { assert.equal(await sync(a), 'up-to-date'); assert.equal(await sync(b), 'up-to-date'); }
    assert.equal(remote.puts, settled);
    await a.setData({ ...a.getData(), records: [item('a'), item('b')] }); await sync(a);
    assert.equal(remote.puts, settled + 1);
    assert.equal(await sync(b), 'downloaded');
    assert.equal(remote.puts, settled + 1);
    assert.deepEqual([b.getSyncMeta().sha, b.getSyncMeta().dirty], [remote.sha, false]);
    assert.equal(await sync(a), 'up-to-date');
    assert.deepEqual(ids((await restart(t, b, OLD)).getData()), ['a', 'b']);
  });

  test('#43 verwijdering, migratie en wachtwoord worden wel geüpload en komen tot rust' + suffix, async (t) => {
    const { remote, a, b } = await twoDevices(t, validated, base('a', 'gone'));
    await a.setData({ ...a.getData(), records: [item('a'), { id: 'gone', deleted: true, updatedAt: 5 }] });
    await sync(a);
    let puts = remote.puts;
    await sync(b); assert.equal(remote.puts, puts + 1); // new acknowledgement
    for (let i = 0; i < 3; i++) { await sync(a); await sync(b); }
    puts = remote.puts;
    await sync(a); await sync(b); assert.equal(remote.puts, puts);
    for (const v of [a, b]) { assert.equal(v.getData().records.length, 1); assert.equal(v.getData().__pwaSync.deletions['records:gone'], 5); }
    await a.changePassword(OLD, NEW); await sync(a); assert.equal(remote.puts, puts + 1);
    await sync(b); assert.equal(remote.puts, puts + 1); // only adopts it
    await restart(t, b, NEW);
    await a.setData({ ...a.getData(), note: 'x' }); await sync(a); puts = remote.puts;
    await sync(b, { migrate: (d) => ({ ...d, migrated: true }) }); assert.equal(remote.puts, puts + 1);
  });

  test('#43 een wijziging tijdens het ophalen blijft wachten op upload' + suffix, async (t) => {
    const { remote, a, b } = await twoDevices(t, validated);
    await a.setData({ ...a.getData(), records: [item('a'), item('b')] }); await sync(a);
    const real = b.markSynced; let saving;
    const engine = createSync({ vault: { ...b, markSynced: (...x) => { saving = b.setData({ ...b.getData(), note: 'later' }); return real(...x); } }, appName: 'Synthetic fixture' });
    await engine.syncNow({ settings, schemaVersion: 1, merge }); await saving;
    assert.equal(b.getSyncMeta().dirty, true);
    await sync(b);
    assert.equal((await decryptJSON(remote.file.payload, a.getDataKey())).note, 'later');
  });

  test('#47 onderbroken ophalen overschrijft nieuwere gegevens op GitHub niet' + suffix, async (t) => {
    quiet(t);
    const { remote, a, b } = await twoDevices(t, validated);
    await a.setData({ ...a.getData(), records: [item('a'), item('b')] }); await sync(a);
    b.storage.fail = ':vault';
    await assert.rejects(sync(b));
    b.storage.fail = null;
    const again = await restart(t, b, OLD); // closed before the vault was stored
    assert.deepEqual(ids(again.getData()), ['a']);
    await again.setData({ ...again.getData(), records: [...again.getData().records, item('c')] });
    await sync(again);
    assert.deepEqual(ids(await decryptJSON(remote.file.payload, a.getDataKey())), ['a', 'b', 'c']);
  });
}

test('#41 een markering verdwijnt alleen als de verwijdering is vastgelegd', () => {
  const gone = { id: 'x', deleted: true, updatedAt: 5 };
  const state = (deletions) => ({ version: 1, devices: {}, deletions });
  assert.equal(applyDeletionLedger({ records: [gone], __pwaSync: state({}) }).records.length, 1);
  assert.equal(applyDeletionLedger({ records: [gone], __pwaSync: state({ 'records:x': 5 }) }).records.length, 0);
});

test('#43 inhoud vergelijken: volgorde van velden telt niet, volgorde van lijsten wel', () => {
  assert.equal(sameSyncContent({ a: 1, b: [{ c: 1, d: null }] }, { b: [{ d: null, c: 1 }], a: 1 }), true);
  assert.equal(sameSyncContent({ a: 1, b: undefined }, { a: 1 }), true);
  for (const [x, y] of [[{ a: [1, 2] }, { a: [2, 1] }], [{ a: 1 }, { a: 1, b: null }], [{ a: 1 }, { b: 1 }], [{ a: [] }, { a: {} }], [{ a: 0 }, { a: '0' }], [{ a: null }, { a: {} }], [[1], [1, 2]]]) {
    assert.equal(sameSyncContent(x, y), false); assert.equal(sameSyncContent(y, x), false);
  }
});
