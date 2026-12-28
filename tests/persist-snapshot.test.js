// persist() must write the exact data of its own revision, whatever the app,
// its validator or a later action does while encryption is still running.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createVault, PayloadValidationError } from '../js/core/vault-factory.js';
import { decryptJSON } from '../js/core/crypto.js';

const pw = 'synthetic test password';
const payload = (amount) => ({ records: [{ id: 'one', amount }] });
const valid = (d) => Array.isArray(d?.records) && d.records.every((r) => Number.isFinite(r.amount) && r.amount >= 0);

function memoryStorage() {
  const values = new Map();
  const writes = [];
  return {
    writes, fail: false,
    get length() { return values.size; },
    key: (i) => [...values.keys()][i] ?? null,
    getItem: (k) => values.get(k) ?? null,
    setItem(k, v) {
      if (this.fail && k.endsWith(':vault')) throw Object.assign(new Error('full'), { name: 'QuotaExceededError' });
      values.set(k, String(v));
      if (k.endsWith(':vault')) writes.push(JSON.parse(v));
    },
    removeItem: (k) => values.delete(k),
  };
}
const make = (storage, prefix, validatePayload) =>
  createVault({ storagePrefix: prefix, kdfIterations: 100000, storage, validatePayload });
const amounts = async (envelopes, key) => {
  const result = [];
  for (const env of envelopes) result.push((await decryptJSON(env.payload, key)).records[0].amount);
  return result;
};

test('validator die gegevens bewaart en later wijzigt raakt de opgeslagen kluis niet', async () => {
  const storage = memoryStorage(), held = [];
  const v = make(storage, 'persist-held', (d) => { held.push(d); return valid(d); });
  try {
    await v.create(pw, payload(1));
    const saving = v.setData(payload(2));
    for (const d of held) d.records[0].amount = -99;
    await saving;
    for (const d of held) d.records[0].amount = -98;
    assert.deepEqual(v.getData(), payload(2));
    assert.deepEqual(await amounts(storage.writes, v.getDataKey()), [1, 2]);
  } finally { await v.dispose(); }
});

test('zonder validator schrijft een lopende opslag de stand van dat moment', async () => {
  const storage = memoryStorage(), v = make(storage, 'persist-plain');
  try {
    await v.create(pw, payload(1));
    const next = payload(2);
    const saving = v.setData(next);
    next.records[0].amount = 3;
    await saving;
    // Existing contract without a validator: getData returns the live object.
    assert.equal(v.getData(), next);
    assert.deepEqual(await amounts(storage.writes, v.getDataKey()), [1, 2]);
  } finally { await v.dispose(); }
});

test('snel opeenvolgende wijzigingen schrijven elk hun eigen revisie in volgorde', async () => {
  for (const validator of [valid, undefined]) {
    const storage = memoryStorage(), v = make(storage, 'persist-order', validator);
    try {
      await v.create(pw, payload(1));
      await Promise.all([v.setData(payload(2)), v.setData(payload(3)), v.setData(payload(4))]);
      assert.equal(v.getPersistedRevision(), v.getRevision());
      assert.deepEqual(await amounts(storage.writes, v.getDataKey()), [1, 2, 3, 4]);
    } finally { await v.dispose(); }
  }
});

test('vergrendelen tijdens opslaan bewaart de wijziging en opent de kluis niet', async () => {
  const storage = memoryStorage(), v = make(storage, 'persist-lock', valid);
  try {
    await v.create(pw, payload(1));
    const saving = v.setData(payload(2));
    v.lock();
    await saving.catch(() => {});
    await v.flush();
    assert.equal(v.isUnlocked(), false);
    await v.unlockWithPassword(pw);
    assert.deepEqual(v.getData(), payload(2));
  } finally { await v.dispose(); }
});

// Since the approved-snapshot design, unchanged approved data is not checked again.
// Data that Core cannot freeze completely (here a Date) keeps the repeated check.
test('opnieuw opslaan controleert alleen gegevens opnieuw die niet bevroren konden worden', async () => {
  for (const [name, extra, checkedAgain] of [['frozen', {}, false], ['date', { at: new Date(0) }, true]]) {
    const storage = memoryStorage();
    let refuse = false;
    const v = make(storage, 'persist-retry-' + name, (d) => !refuse && valid(d));
    const originalError = console.error;
    console.error = () => {};
    try {
      await v.create(pw, { ...payload(1), ...extra });
      storage.fail = true;
      await assert.rejects(v.setData({ ...payload(2), ...extra }));
      storage.fail = false;
      refuse = true;
      if (checkedAgain) {
        await assert.rejects(v.retryFlush(), PayloadValidationError);
        assert.equal(storage.writes.length, 1);
        assert.ok(v.getPersistedRevision() < v.getRevision());
        refuse = false;
      }
      await v.retryFlush();
      assert.equal(v.getPersistedRevision(), v.getRevision());
      assert.deepEqual(await amounts(storage.writes, v.getDataKey()), [1, 2]);
    } finally { console.error = originalError; await v.dispose(); }
  }
});

test('opslaan met validator maakt geen overbodige kopie van de gegevens', async () => {
  const original = globalThis.structuredClone;
  const copies = async (prefix, validator) => {
    const v = make(memoryStorage(), prefix, validator);
    try {
      await v.create(pw, payload(1));
      let count = 0;
      globalThis.structuredClone = (value, ...rest) => { if (value?.records) count++; return original(value, ...rest); };
      await v.changePassword(pw, pw + ' 2'); // One persist() without other data work.
      return count;
    } finally { globalThis.structuredClone = original; await v.dispose(); }
  };
  assert.equal(await copies('persist-copies', valid), 0); // Approved and frozen: safe to encrypt as it is.
  assert.equal(await copies('persist-copies-plain'), 1); // The snapshot stays required.
});
