import test from 'node:test';
import assert from 'node:assert/strict';
import { describeSync, resolveMutationTimestamp } from '../js/core/sync-factory.js';

test('alleen een schoon bevestigde kluis kan een groene status krijgen', () => {
  const clean = { configured: true, online: true, meta: { lastSyncAt: 1234 }, storage: {} };
  assert.deepEqual(describeSync(clean), { state: 'ok', lastSyncAt: 1234, dirty: false, pendingStorage: false });
  for (const [changes, state] of [
    [{ configured: false }, 'off'],
    [{ meta: { lastSyncAt: null } }, 'unconfirmed'],
    [{ online: false }, 'offline'],
    [{ blocked: true, syncing: true }, 'blocked'],
    [{ syncing: true }, 'syncing'],
    [{ failed: true }, 'error'],
    [{ storage: { pending: true, lastError: {} } }, 'storage-error'],
    [{ storage: { pending: true } }, 'pending'],
    [{ meta: { lastSyncAt: 1234, dirty: true } }, 'pending'],
  ]) assert.equal(describeSync({ ...clean, ...changes }).state, state);
  assert.equal(describeSync({ ...clean, failed: true }).lastSyncAt, 1234);
});

test('de optionele resolver werkt op een kopie en laat onbekende datums ongemoeid', () => {
  const payload = { admin: { latest: 5678 } };
  const time = resolveMutationTimestamp(({ admin }) => {
    const original = admin.latest;
    admin.latest = 99;
    return original;
  }, payload);
  assert.equal(time, 5678);
  assert.equal(payload.admin.latest, 5678);
  for (const get of [undefined, () => undefined, () => '5678', () => Infinity, () => 1e17, () => 0,
    () => { throw new Error('synthetic resolver'); }]) {
    assert.equal(resolveMutationTimestamp(get, payload), null);
  }
});
