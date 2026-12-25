// D34 5a: the localStorage vault never overwrites the reference to a vault that
// lives in the new storage. Synthetic data only.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createVault, VaultMovedError } from '../js/core/vault-factory.js';

const pw = 'Synthetic moved vault password';
const id = '11111111-1111-4111-8111-111111111111';
const reference = (backend) => JSON.stringify({ format: 'pwa-vault', version: 2, kdf: {}, wrappedKey: {}, payload: {}, backend, migrationId: id });
let counter = 0;
function fixture(initial = {}, extra = {}) {
  const prefix = 'moved-barrier-' + ++counter, m = new Map(Object.entries(initial).map(([k, v]) => [prefix + ':' + k, v]));
  const storage = { get length() { return m.size; }, key: (i) => [...m.keys()][i] ?? null, getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) };
  const vault = createVault({ storagePrefix: prefix, kdfIterations: 100_000, storage, validatePayload: (d) => d?.schema === 1, ...extra });
  return { prefix, storage, vault, put: (k, v) => m.set(prefix + ':' + k, v), bytes: () => JSON.stringify([...m].sort()) };
}

for (const backend of ['indexeddb', 'indexeddb-reset', 'something-newer']) {
  test(`${backend}: create, import, reset and metadata writes refuse and keep every byte`, async () => {
    const seed = fixture(); await seed.vault.create(pw, { schema: 1 });
    const envelope = seed.vault.getEnvelope(), key = seed.vault.getDataKey(); await seed.vault.dispose();
    const f = fixture({ vault: reference(backend), device: 'old device bytes', sync: '{"dirty":true}', biometric: 'old credential' });
    const before = f.bytes();
    for (const action of [() => f.vault.create(pw, { schema: 1 }), () => f.vault.importEnvelope(envelope, pw), () => f.vault.reset(),
      async () => f.vault.setSyncMeta({ dirty: false }), async () => f.vault.updateSyncMeta({ dirty: false }), async () => f.vault.getDeviceId()]) {
      await assert.rejects(action, (e) => e instanceof VaultMovedError && e.name === 'VaultMovedError');
      assert.equal(f.bytes(), before); assert.equal(f.vault.isUnlocked(), false);
    }
    await assert.rejects(() => f.vault.importEnvelopeWithKey(envelope, key)); assert.equal(f.bytes(), before);
    await f.vault.dispose();
  });
}

test('an open session cannot write once the vault has moved, and keeps its unsaved change exportable', async () => {
  const f = fixture(); await f.vault.create(pw, { schema: 1, text: 'first' });
  f.put('vault', reference('indexeddb')); const before = f.bytes();
  await assert.rejects(() => f.vault.setData({ schema: 1, text: 'second' }), VaultMovedError); assert.equal(f.bytes(), before);
  await assert.rejects(() => f.vault.setDeviceSettings({ a: 1 }), VaultMovedError); assert.equal(f.bytes(), before);
  await assert.rejects(() => f.vault.reset(), VaultMovedError); assert.equal(f.bytes(), before);
  assert.equal(f.vault.getData().text, 'first'); assert.ok(await f.vault.createRecoveryEnvelope());
  f.vault.lock(); await f.vault.dispose();
});

test('the reference appearing during create leaves no usable session and no write', async () => {
  const f = fixture(); const pending = f.vault.create(pw, { schema: 1 });
  f.put('vault', reference('indexeddb')); const before = f.bytes();
  await assert.rejects(pending, VaultMovedError); assert.equal(f.bytes(), before); assert.equal(f.vault.isUnlocked(), false);
  await f.vault.dispose();
});

test('the reference appearing during import and during reset blocks both', async () => {
  const seed = fixture(); await seed.vault.create(pw, { schema: 1 }); const envelope = seed.vault.getEnvelope();
  const f = fixture(); const importing = f.vault.importEnvelope(envelope, pw);
  f.put('vault', reference('indexeddb')); let before = f.bytes();
  await assert.rejects(importing); assert.equal(f.bytes(), before); await f.vault.dispose();
  const resetting = seed.vault.reset(); seed.put('vault', reference('indexeddb')); before = seed.bytes();
  await assert.rejects(resetting, VaultMovedError); assert.equal(seed.bytes(), before);
  seed.vault.lock(); await seed.vault.dispose();
});

test('a normal vault whose own data mentions "backend" keeps working', async () => {
  const f = fixture(); await f.vault.create(pw, { schema: 1, backend: 'indexeddb' });
  await f.vault.setData({ schema: 1, backend: 'changed' }); await f.vault.reset();
  assert.equal(f.storage.length, 0); await f.vault.dispose();
  const broken = fixture({ vault: '{"backend"' }); await broken.vault.create(pw, { schema: 1 }); await broken.vault.dispose();
});
