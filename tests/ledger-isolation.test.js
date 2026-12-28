// Een opschoning van verwijderde records mag de actuele gegevens niet wijzigen. Uitsluitend synthetische gegevens.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createVault, PayloadValidationError } from '../js/core/vault-factory.js';
import { applyDeletionLedger, SYSTEM_KEY } from '../js/core/deletions.js';

const KEY = 'groups/items:gone', AT = 1000;
function memoryStorage() {
  const m = new Map();
  return { get length() { return m.size; }, key: i => [...m.keys()][i] ?? null,
    getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k),
    snapshot: () => JSON.stringify([...m]) };
}
const device = acknowledged => ({ createdAt: 1, lastSeenAt: Date.now(), acknowledged });
async function fixture(prefix, { validatePayload, other = false } = {}) {
  const storage = memoryStorage();
  const v = createVault({ storage, storagePrefix: prefix, kdfIterations: 100000, validatePayload });
  await v.create('synthetic password', {
    groups: [{ id: 'g', items: [{ id: 'gone', deleted: true, updatedAt: AT }, { id: 'stay', updatedAt: 1 }] }],
    // Zelfde sleutelvolgorde als Core: anders maskeert de JSON-vergelijking de fout.
    __pwaSync: { version: 1,
      devices: { [v.getDeviceId()]: device({ [KEY]: AT }), ...(other ? { other: device({}) } : {}) },
      deletions: { [KEY]: AT } },
  });
  return { v, storage };
}
const items = data => data.groups[0].items.map(x => x.id);
const stored = async v => v.decryptRemote(v.getEnvelope());

test('refused device deactivation leaves nested memory, storage and revision unchanged', async () => {
  let refuse = false;
  const { v, storage } = await fixture('ledger-refused', { validatePayload: () => !refuse, other: true });
  try {
    const data = v.getData(), bytes = storage.snapshot(), revision = v.getRevision();
    refuse = true;
    await assert.rejects(v.deactivateSyncDevice('other'), PayloadValidationError);
    refuse = false;
    assert.deepEqual(v.getData(), data);
    assert.equal(storage.snapshot(), bytes);
    assert.equal(v.getRevision(), revision);
  } finally { await v.dispose(); }
});
for (const validated of [true, false]) {
  const validatePayload = validated ? () => true : undefined;
  test(`accepted device deactivation persists nested cleanup, validator ${validated}`, async () => {
    const { v } = await fixture('ledger-accepted-' + validated, { validatePayload, other: true });
    try {
      const revision = v.getRevision();
      await v.deactivateSyncDevice('other');
      assert.deepEqual(items(v.getData()), ['stay']);
      assert.deepEqual(await stored(v), v.getData());
      assert.equal(v.getRevision(), revision + 1);
    } finally { await v.dispose(); }
  });
  test(`prepareSyncData persists nested cleanup as a new dirty revision, validator ${validated}`, async () => {
    const { v } = await fixture('ledger-prepare-' + validated, { validatePayload });
    try {
      const revision = v.getRevision();
      v.updateSyncMeta({ dirty: false });
      await v.prepareSyncData();
      assert.deepEqual(items(v.getData()), ['stay']);
      assert.deepEqual(await stored(v), v.getData());
      assert.equal(v.getRevision(), revision + 1);
      assert.equal(v.getSyncMeta().dirty, true);
    } finally { await v.dispose(); }
  });
}
test('refused prepareSyncData leaves nested memory and storage unchanged', async () => {
  let refuse = false;
  // Weiger alleen de opgeschoonde uitkomst, niet de controle vooraf.
  const { v, storage } = await fixture('ledger-prepare-refused', { validatePayload: d => !refuse || d.groups[0].items.length === 2 });
  try {
    const data = v.getData(), bytes = storage.snapshot(), revision = v.getRevision();
    refuse = true;
    await assert.rejects(v.prepareSyncData(), PayloadValidationError);
    assert.deepEqual(v.getData(), data);
    assert.equal(storage.snapshot(), bytes);
    assert.equal(v.getRevision(), revision);
  } finally { await v.dispose(); }
});
for (const [name, merge] of [
  ['shares nested parts', (local) => ({ ...local })],
  ['returns its input', (local) => local],
]) {
  test(`mergeRemoteData without validator leaves memory unchanged when the app merge ${name}`, async () => {
    const { v } = await fixture('ledger-merge-' + name.split(' ')[0]);
    try {
      const before = structuredClone(v.getData()), revision = v.getRevision();
      const merged = v.mergeRemoteData(structuredClone(before), (d) => d, merge);
      assert.deepEqual(items(merged), ['stay']);
      assert.deepEqual(v.getData(), before);
      assert.equal(v.getRevision(), revision);
    } finally { await v.dispose(); }
  });
}
test('without validator, records that do not change keep their identity after cleanup', async () => {
  // An app without validator may still hold a record that is open in a form.
  const { v } = await fixture('ledger-identity');
  try {
    const stay = v.getData().groups[0].items[1];
    await v.prepareSyncData();
    assert.equal(v.getData().groups[0].items[0], stay);
  } finally { await v.dispose(); }
});
test('applyDeletionLedger never writes into the records it receives', () => {
  const freeze = (x) => { if (x && typeof x === 'object') { Object.values(x).forEach(freeze); Object.freeze(x); } return x; };
  const input = {
    ...freeze({ groups: [{ id: 'g', items: [{ id: 'gone', deleted: true, updatedAt: AT }, { id: 'stay' }] }], other: [{ id: 'o' }] }),
    [SYSTEM_KEY]: { version: 1, devices: {}, deletions: { [KEY]: AT } },
  };
  const result = applyDeletionLedger(input);
  assert.deepEqual(items(result), ['stay']);
  assert.deepEqual(items(input), ['gone', 'stay']);
  assert.equal(result.other, input.other);
});
