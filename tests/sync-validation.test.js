// Approved snapshots: docs/SYNC-VALIDATION-DESIGN.md, section 8. Synthetic data only.
import test from 'node:test';
import assert from 'node:assert/strict';
import { cp, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import * as normalVault from '../js/core/vault-factory.js';
import { createSync } from '../js/core/sync-factory.js';
import { ConflictError } from '../js/core/github.js';
import { encryptJSON, decryptJSON } from '../js/core/crypto.js';

const { PayloadValidationError, SnapshotIntegrityError } = normalVault;
const pw = 'synthetic test password';
const settings = { owner: 'fixture', repo: 'fixture', branch: 'main', path: 'vault.json', token: 'synthetic' };
const item = (id, amount = 1) => ({ id, amount, updatedAt: 1, tags: [{ name: 't-' + id }] });
const base = (...ids) => ({ schema: 1, records: ids.map((id) => item(id)) });
const valid = (d) => Array.isArray(d?.records) && d.records.every((r) => Number.isFinite(r.amount) && r.amount >= 0);
const union = (a, b) => ({ ...a, ...b, records: [...a.records, ...b.records.filter((x) => !a.records.some((y) => y.id === x.id))] });
const ids = (d) => d.records.map((r) => r.id).sort();

function memoryStorage() {
  const m = new Map();
  return { fail: null, get length() { return m.size; }, key: (i) => [...m.keys()][i] ?? null,
    getItem: (k) => m.get(k) ?? null, removeItem: (k) => m.delete(k),
    setItem(k, v) { if (this.fail && k.endsWith(this.fail)) throw new Error('synthetic storage failure'); m.set(k, String(v)); },
    dump: () => JSON.stringify([...m]) };
}
function eachObject(root, visit) {
  const seen = new Set();
  const walk = (x) => { if (x === null || typeof x !== 'object' || seen.has(x)) return; seen.add(x); visit(x); Object.values(x).forEach(walk); };
  walk(root);
}
// Nothing that app code or a caller receives may be a frozen Core snapshot.
const assertMutable = (value) => { eachObject(value, (o) => assert.equal(Object.isFrozen(o) && Object.keys(o).length > 0, false)); return value; };

let counter = 0;
async function setup(t, { core = normalVault, validator = valid, hook = false, initial = base('a'), storage = memoryStorage() } = {}) {
  const state = { calls: 0, storage, puts: 0, remote: null, sha: null, onGet: null, onPut: null, status: null };
  const v = core.createVault({
    storage, storagePrefix: 'approved-' + ++counter, kdfIterations: 100000,
    ...(validator ? { validatePayload: (d) => { state.calls++; assertMutable(d); return validator(d); } } : {}),
    ...(hook ? { reconcilePayload: (a, b) => union(assertMutable(a), assertMutable(b)) } : {}),
  });
  const previousFetch = globalThis.fetch, previousError = console.error;
  console.error = () => {};
  t.after(async () => { globalThis.fetch = previousFetch; console.error = previousError; await v.dispose().catch(() => {}); });
  globalThis.fetch = async (_url, init) => {
    if (init.method === 'PUT') {
      await state.onPut?.();
      if (state.status) { const status = state.status; state.status = null; return new Response('{}', { status }); }
      state.puts++;
      state.remote = JSON.parse(Buffer.from(JSON.parse(init.body).content, 'base64').toString());
      state.sha = 'sha-' + state.puts;
      return Response.json({ content: { sha: state.sha } });
    }
    await state.onGet?.();
    if (!state.remote) return new Response(null, { status: 404 });
    return Response.json({ sha: state.sha, encoding: 'base64', content: Buffer.from(JSON.stringify(state.remote)).toString('base64') });
  };
  await v.create(pw, initial);
  const sync = createSync({ vault: v, appName: 'Synthetic fixture' });
  const options = { settings, schemaVersion: 1, migrate: (d) => assertMutable(d), merge: (a, b) => union(assertMutable(a), assertMutable(b)) };
  return Object.assign(state, {
    v, run: (extra = {}) => sync.syncNow({ ...options, ...extra }),
    async external(data, sha = 'external') { state.remote = { ...v.getEnvelope(), payload: await encryptJSON(data, v.getDataKey()) }; state.sha = sha; },
    uploaded: () => decryptJSON(state.remote.payload, v.getDataKey()),
  });
}
async function prepare(s, outcome) {
  const { v } = s;
  if (outcome === 'first') return;
  await s.run();
  const current = v.getData();
  if (outcome === 'uploaded' || outcome === 'merged') await v.setData({ ...current, records: [item('a'), item('c')] });
  if (outcome === 'restored') await v.restoreBackup(v.getEnvelope(), pw);
  if (['downloaded', 'merged', 'restored'].includes(outcome)) await s.external({ ...current, records: [item('a'), item('b')] });
}
// outcome: [reported result, validator calls with reconcilePayload, without]
const outcomes = {
  first: ['uploaded', 1, 1], 'up-to-date': ['up-to-date', 2, 2], uploaded: ['uploaded', 2, 2],
  downloaded: ['downloaded', 6, 5], merged: ['merged', 5, 5], restored: ['restored', 4, 4],
};

test('1. elke uitkomst controleert nieuwe gegevens en slaat alleen herhalingen over', async (t) => {
  for (const hook of [true, false]) for (const [name, [result, withHook, without]] of Object.entries(outcomes)) {
    await t.test(`${name}, reconcilePayload ${hook}`, async (t) => {
      const s = await setup(t, { hook });
      await prepare(s, name);
      s.calls = 0;
      assert.equal(await s.run(), result);
      assert.equal(s.calls, hook ? withHook : without);
      assert.deepEqual(await s.uploaded(), s.v.getData());
      s.v.lock(); await s.v.unlockWithPassword(pw);
      assert.deepEqual(await s.uploaded(), s.v.getData());
    });
  }
});

test('2. ongeldige gegevens bij elke resterende controle: geen opslag, revisie of upload', async (t) => {
  const cases = {
    'extern bestand': { external: { schema: 1, records: [item('b', -1)] } },
    'voorbereide lokale gegevens': { refuse: (d) => d.records.some((r) => r.id === 'c') && !d.records.some((r) => r.id === 'b') && Object.keys(d.__pwaSync?.devices ?? {}).length > 0 },
    'uitkomst van migrate': { options: { migrate: (d) => ({ ...d, records: [item('b', -1)] }) } },
    'uitkomst van merge': { options: { merge: () => ({ schema: 1, records: [item('b', -1)] }) } },
    'definitieve gegevens': { options: { merge: () => base('merged') }, refuse: (d) => d.records.some((r) => r.id === 'merged') && !!d.__pwaSync },
  };
  for (const [name, spec] of Object.entries(cases)) await t.test(name, async (t) => {
    let refuse = () => false;
    const s = await setup(t, { validator: (d) => valid(d) && !refuse(d) });
    await s.v.setData(base('a', 'c'));
    await s.external(spec.external ?? base('a', 'b'));
    const before = s.storage.dump(), revision = s.v.getRevision(), data = s.v.getData();
    refuse = spec.refuse ?? refuse;
    await assert.rejects(s.run(spec.options), PayloadValidationError);
    assert.equal(s.puts, 0);
    assert.equal(s.storage.dump(), before);
    assert.equal(s.v.getRevision(), revision);
    assert.deepEqual(s.v.getData(), data);
  });
});

test('3. de verwijderadministratie verhult geen ongeldige uitkomst van merge', async (t) => {
  const s = await setup(t);
  await s.v.setData({ schema: 1, records: [item('a'), { id: 'gone', deleted: true, amount: 0, updatedAt: 5 }] });
  await s.run(); await s.run();
  assert.deepEqual(ids(s.v.getData()), ['a']); // Every device confirmed: cleaned up.
  await s.v.setData({ ...s.v.getData(), records: [item('a'), item('c')] });
  await s.external(base('a', 'b'));
  const puts = s.puts, revision = s.v.getRevision();
  const merge = (a, b) => ({ ...union(a, b), records: [item('a'), { id: 'gone', deleted: true, amount: -1, updatedAt: 5 }] });
  await assert.rejects(s.run({ merge }), PayloadValidationError);
  assert.equal(s.puts, puts); assert.equal(s.v.getRevision(), revision);
});

test('4. later wijzigen van invoer, uitkomst, plan of getData raakt de kluis niet', async (t) => {
  for (const hook of [true, false]) {
    const held = [], hold = (x) => { held.push(x); return x; };
    const s = await setup(t, { hook, validator: (d) => { held.push(d); return valid(d); } });
    const spoil = () => held.forEach((x) => { x.records.length = 0; x.records.push(item('spoiled')); if (x.__pwaSync) x.__pwaSync.deletions = { 'records:a': 9 }; });
    await s.v.setData(hold(base('a', 'c')));
    await s.external(base('a', 'b'));
    s.onPut = spoil;
    assert.equal(await s.run({ migrate: (d) => hold(hold(d)), merge: (a, b) => hold(union(hold(a), hold(b))) }), 'merged');
    spoil(); hold(s.v.getData()); spoil();
    assert.deepEqual(ids(s.v.getData()), ['a', 'b', 'c']);
    assert.deepEqual(await s.uploaded(), s.v.getData());

    const plan = s.v.planValidatedSync({ remoteData: { ...s.v.getData(), records: [item('d')] }, remoteSha: 'next', migrate: (d) => d, merge: union, expectedRevision: s.v.getRevision() });
    assertMutable(plan.next).records.push(item('spoiled'));
    plan.next = base('spoiled'); plan.outcome = 'spoiled';
    assert.equal(await s.v.commitValidatedSync(plan, s.v.getEnvelope(), 'next'), true);
    assert.equal(ids(s.v.getData()).includes('spoiled'), false);
    assert.equal(ids(s.v.getData()).includes('d'), true);
  }
});

test('6. gegevens die niet volledig te bevriezen zijn houden elke controle', async (t) => {
  const shared = { x: 1 };
  const kinds = { gewoon: [{}, 0], Date: [{ extra: new Date(0) }, 1], Map: [{ extra: new Map([['x', { y: 1 }]]) }, 1], bytes: [{ extra: new Uint8Array(2) }, 1], gedeeld: [{ p: shared, q: shared }, 1] };
  for (const [name, [extra, repeated]] of Object.entries(kinds)) await t.test(name, async (t) => {
    const s = await setup(t, { initial: { ...base('a'), ...extra } });
    s.calls = 0; s.v.assertValidPayload();
    assert.equal(s.calls, repeated);
    await s.v.setData({ ...base('a', 'b'), ...extra });
    s.calls = 0; s.v.assertValidPayload();
    assert.equal(s.calls, repeated);
  });
  const v = normalVault.createVault({ storage: memoryStorage(), storagePrefix: 'approved-circular', kdfIterations: 100000, validatePayload: () => true });
  const circular = base('a'); circular.self = circular;
  await assert.rejects(v.create(pw, circular)); // Terminates; JSON storage refuses it, as before.
  v.lock(); await v.dispose();
});

test('7 en 13. nagemaakte, verbruikte en verkeerd gebonden verwijzingen en plannen', async (t) => {
  for (const hook of [true, false]) await t.test(`reconcilePayload ${hook}`, async (t) => {
    const s = await setup(t, { hook }), { v } = s;
    await s.external(base('a', 'b'), 'one');
    const env = s.remote, open = () => v.openRemoteForSync(env, 'one');
    const plan = (remoteHandle, extra = {}) => v.planValidatedSync({ remoteHandle, remoteSha: 'one', migrate: (d) => d, merge: union, expectedRevision: v.getRevision(), ...extra });
    const before = s.storage.dump(), revision = v.getRevision();
    const unchanged = () => { assert.equal(s.storage.dump(), before); assert.equal(v.getRevision(), revision); };

    const handle = await open();
    assert.deepEqual(Object.keys(handle), ['schema']); assert.equal(handle.schema, 1); assert.equal(Object.isFrozen(handle), true);
    assert.equal(plan({ schema: 1 }), null); assert.equal(plan(null), null); assert.equal(plan({ ...handle }), null);
    const first = plan(handle);
    assert.equal(plan(handle), null); // Used once.
    assert.equal(plan(await open(), { remoteSha: 'two' }), null);
    assert.equal(plan(await open(), { remoteSha: null }), null);
    assert.equal(plan(await open(), { remoteData: base('x') }), null);
    unchanged();
    assert.equal(await v.commitValidatedSync(first, structuredClone(env), 'one'), false);
    assert.equal(await v.commitValidatedSync(first, env, 'one'), false); // Spent by the refused attempt.
    assert.equal(await v.commitValidatedSync(plan(await open()), env, 'two'), false);
    unchanged();

    const good = plan(await open());
    assert.equal(await v.commitValidatedSync(good, env, 'one'), true);
    const stored = s.storage.dump();
    assert.equal(await v.commitValidatedSync(good, env, 'one'), false);
    good.expectedRevision = v.getRevision(); // A spent plan never becomes a caller-made plan.
    assert.equal(await v.commitValidatedSync(good, env, 'one'), false);
    assert.equal(s.storage.dump(), stored);
    // Existing contract: only without reconcilePayload may a caller build a plan, always fully checked.
    const own = { next: base('own'), outcome: 'uploaded', id: v.getDeviceId(), existingId: v.getDeviceId(), expectedRevision: v.getRevision() };
    if (!hook) await assert.rejects(v.commitValidatedSync({ ...own, next: { records: [item('x', -1)] } }, null, null), PayloadValidationError);
    assert.equal(await v.commitValidatedSync(own, null, null), !hook);

    const late = await open(), latePlan = plan(await open());
    v.lock();
    await assert.rejects(v.commitValidatedSync(latePlan, env, 'one'), /vergrendeld/);
    assert.throws(() => v.assertValidPayload(), /vergrendeld/); // 14.
    await assert.rejects(open(), /vergrendeld/);
    await v.unlockWithPassword(pw);
    assert.equal(plan(late), null);
    const opening = open(); v.lock();
    await assert.rejects(opening, /sessie is intussen gewijzigd/);
  });
});

test('de envelop wordt vastgelegd zoals hij bij het openen was', async (t) => {
  const s = await setup(t), { v } = s;
  await s.external({ ...base('a', 'b') }, 'one');
  const env = s.remote, opening = v.openRemoteForSync(env, 'one');
  env.payload = { iv: 'x', data: 'x' };
  const handle = await opening;
  env.wrappedKey = { iv: 'x', data: 'x' };
  const plan = v.planValidatedSync({ remoteHandle: handle, remoteSha: 'one', migrate: (d) => d, merge: union, expectedRevision: v.getRevision() });
  assert.equal(await v.commitValidatedSync(plan, env, 'one'), true);
  v.lock(); await v.unlockWithPassword(pw);
  assert.deepEqual(ids(v.getData()), ['a', 'b']);
});

test('het schemanummer blijft ongewijzigd en de versiegrens blijft gelijk', async (t) => {
  const s = await setup(t);
  for (const schema of [undefined, null, 0, 1, '2', [3]]) {
    const data = { ...base('a'), schema }; if (schema === undefined) delete data.schema;
    await s.external(data);
    assert.deepEqual((await s.v.openRemoteForSync(s.remote, 'x')).schema, schema);
  }
  await s.external({ ...base('a', 'b'), schema: 2 });
  const before = s.storage.dump();
  await assert.rejects(s.run(), /nieuwere versie/);
  assert.equal(s.storage.dump(), before); assert.equal(s.puts, 0);
});

test('8. wijziging, vergrendeling, opslagfout en conflict op de wachtmomenten', async (t) => {
  const start = async (t) => {
    const s = await setup(t);
    await s.v.setData(base('a', 'c')); await s.external(base('a', 'b'));
    return s;
  };
  for (const moment of ['onGet', 'onPut']) {
    await t.test('lokale wijziging tijdens ' + moment, async (t) => {
      const s = await start(t);
      s[moment] = async () => { s[moment] = null; await s.v.setData({ ...s.v.getData(), records: [...s.v.getData().records, item('late')] }); };
      await s.run();
      if (s.v.getSyncMeta().dirty) await s.run();
      assert.deepEqual(ids(s.v.getData()), ['a', 'b', 'c', 'late']);
      assert.deepEqual(await s.uploaded(), s.v.getData());
    });
    await t.test('vergrendelen tijdens ' + moment, async (t) => {
      const s = await start(t);
      s[moment] = () => { s[moment] = null; s.v.lock(); };
      await s.run().catch(() => {});
      assert.equal(s.v.isUnlocked(), false);
      if (moment === 'onGet') assert.equal(s.puts, 0);
      await s.v.unlockWithPassword(pw);
      await s.run();
      assert.deepEqual(ids(s.v.getData()), ['a', 'b', 'c']);
      assert.deepEqual(await s.uploaded(), s.v.getData());
    });
  }
  for (const key of [':vault', ':sync']) await t.test('opslagfout op ' + key, async (t) => {
    const s = await start(t);
    s.onGet = () => { s.storage.fail = key; };
    await assert.rejects(s.run(), /synthetic storage failure/);
    assert.equal(s.puts, 0);
    s.onGet = null; s.storage.fail = null;
    await s.v.retryFlush();
    await s.run();
    assert.deepEqual(ids(s.v.getData()), ['a', 'b', 'c']);
    assert.deepEqual(await s.uploaded(), s.v.getData());
  });
  await t.test('conflict bij versturen probeert opnieuw met nieuwe gegevens', async (t) => {
    const s = await start(t);
    s.status = 409;
    s.onPut = async () => { s.onPut = null; await s.external(base('a', 'd'), 'other-device'); };
    await s.run();
    assert.deepEqual(ids(s.v.getData()), ['a', 'b', 'c', 'd']);
    assert.deepEqual(await s.uploaded(), s.v.getData());
  });
  await t.test('ConflictError blijft na vier pogingen bestaan', async (t) => {
    const s = await start(t);
    s.onPut = () => { s.status = 409; };
    await assert.rejects(s.run(), ConflictError);
    assert.deepEqual(ids(s.v.getData()), ['a', 'b', 'c']);
  });
});

test('10. zonder validator blijft getData de levende, wijzigbare gegevens geven', async (t) => {
  const s = await setup(t, { validator: null });
  const next = base('a', 'b');
  await s.v.setData(next);
  assert.equal(s.v.getData(), next); assertMutable(next);
  await s.external(base('a', 'c'));
  assert.equal(await s.run(), 'merged');
  assertMutable(s.v.getData());
  await assert.rejects(s.v.openRemoteForSync(s.remote, 'x'), /validatePayload/);
});

test('een kluis zonder de nieuwe functie synchroniseert via de bestaande route', async (t) => {
  const s = await setup(t);
  await s.v.setData(base('a', 'c')); await s.external(base('a', 'b'));
  const { openRemoteForSync, ...older } = s.v;
  const result = await createSync({ vault: older, appName: 'x' }).syncNow({ settings, schemaVersion: 1, migrate: (d) => d, merge: union });
  assert.equal(result, 'merged');
  assert.deepEqual(ids(s.v.getData()), ['a', 'b', 'c']);
});

test('15. een geweigerde schrijfactie in Core toont geen veldnamen; app-fouten blijven gelijk', async (t) => {
  const s = await setup(t);
  await s.v.setData(base('a', 'c'));
  const plan = (extra) => s.v.planValidatedSync({ remoteData: base('b'), remoteSha: 'x', migrate: (d) => d, merge: union, expectedRevision: s.v.getRevision(), ...extra });
  const original = Object.entries;
  // Simulates a future Core mistake that writes into approved data.
  Object.entries = (o) => { 'use strict'; if (o?.records) { const f = Object.freeze({ amount: 1 }); f.amount = 2; } return original(o); };
  try { assert.throws(() => plan(), (e) => e instanceof SnapshotIntegrityError && !/amount|records/.test(e.message + (e.cause ?? ''))); }
  finally { Object.entries = original; }
  const appError = new TypeError('app says no');
  assert.throws(() => plan({ merge: () => { throw appError; } }), (e) => e === appError);
  assert.throws(() => plan({ migrate: () => { throw appError; } }), (e) => e === appError);
});

// 5 and 12. A copy of Core with two test hooks: every skipped check still runs the
// validator and compares the content with what was approved. Never in the app.
test('5 en 12. elke overgeslagen controle zou nog steeds slagen, op bevroren en gelijke inhoud', async (t) => {
  const directory = await mkdtemp(join(tmpdir(), 'pwa-core-audit-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  await cp(new URL('../js/core/', import.meta.url), directory, { recursive: true });
  await writeFile(join(directory, 'package.json'), '{"type":"module"}');
  const path = join(directory, 'vault-factory.js');
  let source = await readFile(path, 'utf8');
  for (const [from, to] of [
    ['const isAttested = (value) => attested.has(value);', 'const isAttested = (value) => { const known = attested.has(value); if (known) globalThis.__coreAudit.skipped(value, validatePayload); return known; };'],
    ['    attested.add(snapshot);\n', '    attested.add(snapshot); globalThis.__coreAudit.marked(snapshot);\n'],
  ]) {
    assert.equal(source.split(from).length, 2, 'Precies één plek verwacht: ' + from);
    source = source.replace(from, () => to);
  }
  assert.equal(source.match(/attested\.add\(/g).length, 1);
  await writeFile(path, source);
  const approved = new WeakMap();
  const stats = { marked: 0, skipped: 0 };
  globalThis.__coreAudit = {
    marked(value) { stats.marked++; eachObject(value, (o) => assert.equal(Object.isFrozen(o), true)); approved.set(value, JSON.stringify(value)); },
    skipped(value, validatePayload) { stats.skipped++; assert.equal(JSON.stringify(value), approved.get(value)); assert.equal(validatePayload(structuredClone(value)), true); },
  };
  t.after(() => { delete globalThis.__coreAudit; });
  const core = await import(pathToFileURL(path).href);
  for (const hook of [true, false]) for (const [name, [result]] of Object.entries(outcomes)) {
    const s = await setup(t, { core, hook, initial: { ...base('a'), groups: [{ id: 'g', items: [{ id: 'x', deleted: true, updatedAt: 3 }, { id: 'y', updatedAt: 1 }] }] } });
    await prepare(s, name);
    stats.skipped = 0;
    assert.equal(await s.run(), result);
    assert.ok(stats.skipped > 0);
    // Other routes that install, change or write approved data.
    const { v } = s;
    v.assertValidPayload();
    await v.captureDeletionHistory(); await v.prepareSyncData();
    if (name === 'merged') {
      const data = v.getData();
      data.__pwaSync.devices.other = { createdAt: 1, lastSeenAt: 1, acknowledged: {} };
      await v.setData(data); await v.deactivateSyncDevice('other');
    }
    const update = v.beginDataUpdate();
    await v.commitDataUpdate(update, { ...update.data, extra: { nested: [1] } });
    await v.changePassword(pw, pw + ' 2'); await v.changePassword(pw + ' 2', pw);
    await v.restoreBackup(v.getEnvelope(), pw);
    assert.equal(await v.reloadFromStorage(), true);
    v.assertValidPayload();
    v.lock(); await v.unlockWithPassword(pw); const key = v.getDataKey(); v.lock(); await v.unlockWithKey(key);
    await s.run();
    assert.deepEqual(await s.uploaded(), v.getData());
  }
  assert.ok(stats.marked > 0);
});
