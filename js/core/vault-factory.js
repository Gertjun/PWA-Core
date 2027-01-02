// Factory voor volledig geïsoleerde kluisinstanties.
import * as c from './crypto.js';
import { SYSTEM_KEY, collectDeletions, mergeSyncStates, registerDevice, acknowledgeDeletions, deactivateDevice, reconcileData, reconcileBackup, applyDeletionLedger, sameSyncContent } from './deletions.js';

const activePrefixes = new Set();
const MIN_KDF_ITERATIONS = 100_000;
const MAX_KDF_ITERATIONS = 2_000_000;

export class DuplicateVaultInstanceError extends Error {
  constructor(prefix) { super(`Er bestaat al een kluisinstantie voor opslagprefix "${prefix}" in deze runtime.`); this.name = 'DuplicateVaultInstanceError'; }
}

export class PayloadValidationError extends Error {
  constructor() { super('De app-gegevens voldoen niet aan het gegevenscontract.'); this.name = 'PayloadValidationError'; }
}

// Approved vault data is frozen. A write into it is a mistake in Core; the
// original engine error can name fields of the app data and is never passed on.
export class SnapshotIntegrityError extends Error {
  constructor() { super('Een interne bewerking is afgebroken om de kluisgegevens te beschermen.'); this.name = 'SnapshotIntegrityError'; }
}

// The vault of this app lives in another storage. localStorage then holds only
// a reference; overwriting it would hide the real vault from the app.
export class VaultMovedError extends Error {
  constructor() { super('De kluis van deze app staat in de nieuwe opslag. Er is niets gewijzigd. Sluit dit tabblad en open de bijgewerkte app opnieuw.'); this.name = 'VaultMovedError'; }
}
// An encrypted envelope never has a "backend" field. The quick text check keeps
// large envelopes out of the parser on every write.
function isMovedVaultReference(raw) {
  if (typeof raw !== 'string' || !raw.includes('"backend"')) return false;
  try {
    const value = JSON.parse(raw);
    return value?.format === 'pwa-vault' && Object.hasOwn(value, 'backend');
  } catch { return false; }
}

export function assertJsonValue(value, ancestors = new Set()) {
  if (value === null || typeof value === 'string' || typeof value === 'boolean' ||
      (typeof value === 'number' && Number.isFinite(value))) return;
  if (typeof value !== 'object' || ancestors.has(value)) throw new PayloadValidationError();
  const array = Array.isArray(value);
  const proto = Object.getPrototypeOf(value);
  if (array ? proto !== Array.prototype : proto !== Object.prototype && proto !== null) throw new PayloadValidationError();
  const keys = Reflect.ownKeys(value);
  if (array && keys.length !== value.length + 1) throw new PayloadValidationError();
  ancestors.add(value);
  for (const key of keys) {
    if (array && key === 'length') continue;
    const desc = Object.getOwnPropertyDescriptor(value, key);
    if (typeof key !== 'string' || !desc.enumerable || !Object.hasOwn(desc, 'value') ||
        (array && (!/^(0|[1-9][0-9]*)$/.test(key) || Number(key) >= value.length))) throw new PayloadValidationError();
    assertJsonValue(desc.value, ancestors);
  }
  ancestors.delete(value);
}

// All objects of a plain JSON-like tree, or null when the tree holds anything
// that Object.freeze cannot protect (Map, Date, typed arrays, ...), or when it
// holds shared or circular references.
function plainTreeObjects(root) {
  const seen = new Set([root]);
  for (const value of seen) { // a Set iterates over entries added meanwhile
    const proto = Object.getPrototypeOf(value);
    if (Array.isArray(value) ? proto !== Array.prototype : proto !== Object.prototype && proto !== null) return null;
    for (const key of Object.keys(value)) {
      const child = value[key];
      if (child === null || typeof child !== 'object') continue;
      if (seen.has(child)) return null;
      seen.add(child);
    }
  }
  return seen;
}

export function createVault({ storagePrefix, kdfIterations, storage = globalThis.localStorage, validatePayload, reconcilePayload, restoreMode = 'replace', summarizeRestore } = {}) {
  if (validatePayload !== undefined && typeof validatePayload !== 'function') throw new TypeError('validatePayload moet een functie zijn.');
  if (reconcilePayload !== undefined && (typeof reconcilePayload !== 'function' || typeof validatePayload !== 'function')) {
    throw new TypeError('reconcilePayload vereist een functie en validatePayload.');
  }
  if (!['replace','merge'].includes(restoreMode)) throw new TypeError('Ongeldige restoreMode.');
  if (restoreMode === 'merge' && (!validatePayload || !reconcilePayload)) {
    throw new TypeError('restoreMode merge vereist validatePayload en reconcilePayload.');
  }
  if (summarizeRestore !== undefined && (typeof summarizeRestore !== 'function' || restoreMode !== 'merge')) {
    throw new TypeError('summarizeRestore vereist restoreMode merge en een functie.');
  }
  // Opt-in plans may only be committed once, with the originally checked snapshot.
  const issuedPlans = new WeakMap();
  const dataUpdates = new WeakMap();
  // Opt-in: oude callers behouden hun bestaande gedrag. De validator krijgt nooit de werkelijke snapshot.
  // "owned" skips the first copy. Only for a value that Core built entirely from
  // private parts: no app code or caller may ever have held a reference to it.
  function checkedPayload(value, { owned = false } = {}) {
    if (!validatePayload) return value;
    try {
      const snapshot = owned ? value : structuredClone(value);
      const result = validatePayload(structuredClone(snapshot));
      if (result !== true) {
        if (result && typeof result.then === 'function') Promise.resolve(result).catch(() => {});
        throw new PayloadValidationError();
      }
      return snapshot;
    } catch { throw new PayloadValidationError(); }
  }
  // Approved snapshots (docs/SYNC-VALIDATION-DESIGN.md). A member was approved by
  // the validator and is deeply frozen, so repeating the check cannot find
  // anything new. Members never leave Core: hand out copies only.
  const attested = new WeakSet();
  const isAttested = (value) => attested.has(value);
  // The ONLY function that marks. No await between approval, freezing and marking.
  // Data that cannot be frozen completely stays unmarked and keeps every check.
  function attest(value, options) {
    if (!validatePayload || isAttested(value)) return value;
    const snapshot = checkedPayload(value, options);
    if (snapshot === null || typeof snapshot !== 'object') return snapshot;
    const objects = plainTreeObjects(snapshot);
    if (!objects) return snapshot;
    for (const object of objects) Object.freeze(object);
    attested.add(snapshot);
    return snapshot;
  }
  // Errors of app callbacks keep their meaning. A TypeError of Core itself can be
  // a refused write into frozen data and must not carry field names.
  const appErrors = new WeakSet();
  const fromApp = (callback) => (...args) => {
    try { return callback(...args); }
    catch (error) {
      if (error !== null && typeof error === 'object') appErrors.add(error);
      throw error;
    }
  };
  const withoutFieldNames = (error) =>
    validatePayload && error instanceof TypeError && !appErrors.has(error) ? new SnapshotIntegrityError() : error;
  const guarded = (operation) => (...args) => {
    try { return operation(...args); } catch (error) { throw withoutFieldNames(error); }
  };
  const guardedAsync = (operation) => async (...args) => {
    try { return await operation(...args); } catch (error) { throw withoutFieldNames(error); }
  };
  // Remote data stays in Core; the sync engine only holds an opaque reference.
  const remoteSnapshots = new WeakMap();
  const spentPlans = new WeakSet();
  // JSON storage must not silently erase values or fail only after installation.
  // Inspect the original result, before structuredClone can normalize it.
  // Replacement policy: application receives isolated validated inputs, never the
  // live vault or its cryptographic material. Core owns the deletion ledger.
  function reconcileReplacement(current, incoming, operation, preferred) {
    if (!reconcilePayload) return checkedPayload(reconcileBackup(preferred, preferred === current ? incoming : current), { owned: true });
    const a = attest(current), b = attest(incoming);
    try {
      const result = reconcilePayload(structuredClone(a), structuredClone(b), Object.freeze({ operation }));
      if (result && typeof result.then === 'function') {
        Promise.resolve(result).catch(() => {});
        throw new PayloadValidationError();
      }
      if (!result || typeof result !== 'object' || Array.isArray(result)) throw new PayloadValidationError();
      assertJsonValue(result);
      const candidate = structuredClone(result);
      // Do not accept app-authored Core device or deletion metadata.
      delete candidate[SYSTEM_KEY];
      const next = reconcileData(a, b, () => candidate);
      return checkedPayload(next, { owned: true });
    } catch { throw new PayloadValidationError(); }
  }
  if (typeof storagePrefix !== 'string' || !/^[a-z0-9][a-z0-9._-]*$/i.test(storagePrefix)) throw new TypeError('storagePrefix moet één stabiel namespace-segment zijn (letters, cijfers, punt, underscore of koppelteken; geen dubbele punt).');
  if (!Number.isSafeInteger(kdfIterations) || kdfIterations < MIN_KDF_ITERATIONS || kdfIterations > MAX_KDF_ITERATIONS) {
    throw new TypeError('kdfIterations moet tussen ' + MIN_KDF_ITERATIONS + ' en ' + MAX_KDF_ITERATIONS + ' liggen.');
  }
  if (!storage || !Number.isInteger(storage.length) || !['getItem','setItem','removeItem','key'].every((key) => typeof storage[key] === 'function')) throw new TypeError('storage voldoet niet aan het Storage-contract.');
  const P = storagePrefix;
  if (activePrefixes.has(P)) throw new DuplicateVaultInstanceError(P);
  activePrefixes.add(P);
  let disposed = false;
  const assertActive = () => { if (disposed) throw new Error('Deze kluisinstantie is vrijgegeven.'); };
// De kluis: versleutelde opslag van alle app-gegevens op dit apparaat.
// Het kluisbestand ("envelope") is lokaal en op GitHub identiek van vorm:
//
// {
//   format: 'pwa-vault', version: 1,
//   kdf: { name: 'PBKDF2-SHA256', iterations, salt },
//   wrappedKey: { iv, data },   // datasleutel, ingepakt met wachtwoordsleutel
//   payload:    { iv, data },   // de gegevens, versleuteld met de datasleutel
//   updatedAt
// }
//
// Opslaan gebeurt via een wachtrij: wijzigingen worden altijd in de juiste
// volgorde weggeschreven, ook als ze heel snel na elkaar komen.


const KEYS = { vault: `${P}:vault`, device: `${P}:device`, sync: `${P}:sync` };
const FORMAT = 'pwa-vault';
const FORMAT_VERSION = 1;

let dataKey = null;
let data = null;
let envelope = null;
// Counts envelopes installed outside the write queue (create, open, password
// change, remote). A queued write that started earlier must not put its older
// envelope, and thereby an older password, back in memory.
let envelopeGeneration = 0;
const setEnvelope = (next) => { envelope = next; envelopeGeneration++; };
let sessionEpoch = 0;
let revision = 0;          // telt lokale wijzigingen
let restoreRevision = 0;   // koppelt een herstel aan de upload die het mag bevestigen
let persistedRevision = 0; // welke wijziging nu in `envelope` staat
let queue = Promise.resolve();
let deviceWriteChain = Promise.resolve();
let deviceGeneration = 0;
const writeErrors = new Map();
let lastWriteError = null;
let wipeGeneration = 0;    // a write that started before a wipe may not finish after it
let wipedRevision = -1;
// Password data of failed password changes, with the data that stays valid.
const revokedWraps = new Map();
// One active opaque preview per vault; never store the incoming password/key.
let restorePreview = null;
let previewGeneration = 0;
const invalidateRestorePreview = () => { restorePreview = null; previewGeneration++; };



class WrongPasswordError extends Error {
  constructor() { super('Onjuist wachtwoord.'); this.name = 'WrongPasswordError'; }
}

// Internal: the caller is told, but a wipe leaves no write error behind.
class VaultWipedError extends Error {
  constructor() { super('De kluis is intussen gewist. Deze wijziging is niet opgeslagen.'); this.name = 'VaultWipedError'; }
}

function load(key) {
  assertActive();
  const raw = storage.getItem(key);
  if (!raw) return null;
  try { return JSON.parse(raw); } catch { return null; }
}

function assertNotMoved() {
  if (isMovedVaultReference(storage.getItem(KEYS.vault))) throw new VaultMovedError();
}

function save(key, value) {
  assertActive();
  assertNotMoved();
  try {
    storage.setItem(key, JSON.stringify(value));
  } catch (err) {
    if (err?.name === 'QuotaExceededError') throw new Error('De opslag op dit apparaat is vol.');
    throw err;
  }
}

function requireUnlocked() {
  assertActive();
  if (!dataKey) throw new Error('De kluis is vergrendeld.');
}

function enqueue(job, writeRevision) {
  const run = queue.then(job);
  queue = run.catch((err) => {
    if (err instanceof VaultWipedError) return;
    if (Number.isInteger(writeRevision)) writeErrors.set(writeRevision, err);
    lastWriteError = err;
    console.error('Opslaan mislukt:', err?.name || 'Error');
  });
  return run;
}

class StorageWriteError extends Error {
  constructor(targetRevision, cause) {
    super(`Opslag van revisie ${targetRevision} is niet bevestigd.`, { cause });
    this.name = 'StorageWriteError';
    this.targetRevision = targetRevision;
  }
}

/**
 * Bevestigt dat de revisie die bij aanroep actueel was duurzaam lokaal is opgeslagen.
 * Een latere volledige snapshot mag eerdere mislukte writes inhalen.
 */
async function flush() {
  assertActive();
  const targetRevision = revision;
  await queue;
  if (persistedRevision >= targetRevision) {
    for (const rev of writeErrors.keys()) if (rev <= persistedRevision) writeErrors.delete(rev);
    if (!writeErrors.size) lastWriteError = null;
    return { revision: persistedRevision };
  }
  const failure = [...writeErrors.entries()]
    .filter(([rev]) => rev <= targetRevision)
    .sort((a, b) => b[0] - a[0])[0]?.[1] || lastWriteError || new Error('Geen opslagbevestiging ontvangen.');
  throw new StorageWriteError(targetRevision, failure);
}

/** Geeft uitsluitend niet-gevoelige metadata over de lokale schrijfwachtrij. */
function getStorageStatus() {
  assertActive();
  return {
    requestedRevision: revision,
    persistedRevision,
    pending: persistedRevision < revision,
    lastError: lastWriteError ? {
      name: lastWriteError.name || 'Error',
      message: /quota|opslag.*vol/i.test((lastWriteError.name || '') + ' ' + (lastWriteError.message || ''))
        ? 'De opslag op dit apparaat is vol.'
        : 'Opslaan is mislukt.',
    } : null,
  };
}

/**
 * Probeert één volledige actuele snapshot opnieuw op te slaan.
 * Er is bewust geen automatische retry-loop.
 */
async function retryFlush() {
  requireUnlocked();
  if (persistedRevision < revision) await persist({ reencrypt: true });
  return flush();
}

const wrapOf = (env) => ({ kdf: env.kdf, wrappedKey: env.wrappedKey });
const wrapId = ({ kdf, wrappedKey } = {}) => JSON.stringify([kdf?.name, kdf?.iterations, kdf?.salt, wrappedKey?.iv, wrappedKey?.data]);
// Queued writes may still carry the password data of a change that failed.
function withValidWrap(env) {
  let valid = env;
  for (let wrap; (wrap = revokedWraps.get(wrapId(valid)));) valid = { ...valid, ...wrap };
  return valid;
}

/** Schrijft een volledige, geïsoleerde snapshot weg via de seriële wachtrij. */
function persist({ reencrypt, onFailure }) {
  // With a validator this is the approved, frozen data itself, or else a private
  // copy that was checked just now. Without one it is the live data: copy it.
  const checked = attest(data);
  const snapData = validatePayload ? checked : structuredClone(checked);
  const snapKey = dataKey;
  const snapEnvelope = structuredClone(envelope);
  const snapRev = revision;
  const snapGeneration = envelopeGeneration;
  const snapWipe = wipeGeneration;
  return enqueue(async () => {
    let nextEnvelope;
    try {
      const payload = reencrypt ? { payload: await c.encryptJSON(snapData, snapKey), updatedAt: Date.now() } : {};
      if (wipeGeneration !== snapWipe) throw new VaultWipedError();
      nextEnvelope = withValidWrap({ ...snapEnvelope, ...payload });
      save(KEYS.vault, nextEnvelope);
    } catch (error) {
      // Before the next queued write, so that it cannot complete this change.
      if (!(error instanceof VaultWipedError)) onFailure?.();
      throw error;
    }
    if (envelopeGeneration === snapGeneration) envelope = nextEnvelope;
    persistedRevision = Math.max(persistedRevision, snapRev);
    for (const rev of writeErrors.keys()) if (rev <= persistedRevision) writeErrors.delete(rev);
    if (!writeErrors.size) lastWriteError = null;
  }, snapRev);
}

function validateEnvelope(env) {
  if (!env || env.format !== FORMAT || !env.kdf || !env.wrappedKey || !env.payload) {
    throw new Error('Dit is geen geldig kluisbestand.');
  }
  if (env.version > FORMAT_VERSION) {
    throw new Error('Dit kluisbestand is gemaakt met een nieuwere versie van de app. Werk de app eerst bij.');
  }
  if (env.version !== FORMAT_VERSION) throw new Error('Dit is geen geldig kluisbestand.');
  if (env.kdf.name !== 'PBKDF2-SHA256' || !Number.isSafeInteger(env.kdf.iterations) ||
      env.kdf.iterations < MIN_KDF_ITERATIONS || env.kdf.iterations > MAX_KDF_ITERATIONS) {
    throw new Error('Dit kluisbestand heeft onveilige of ongeldige wachtwoordinstellingen.');
  }
  let salt;
  try { salt = c.b64ToBytes(env.kdf.salt); } catch { /* hieronder afgewezen */ }
  if (!(salt instanceof Uint8Array) || salt.length !== 16) {
    throw new Error('Dit kluisbestand heeft een ongeldige wachtwoordsalt.');
  }
}

const hasVault = () => load(KEYS.vault) !== null;
const isUnlocked = () => dataKey !== null;
const getRevision = () => revision;
const getPersistedRevision = () => persistedRevision;
function getData() { requireUnlocked(); return validatePayload ? structuredClone(data) : data; }
/** Geeft de huidige envelop in geheugen. Roep eerst flush() aan voor opslagbevestiging. */
function getEnvelope() { requireUnlocked(); return validatePayload ? structuredClone(envelope) : envelope; }
function assertValidPayload() { requireUnlocked(); if (!isAttested(data)) checkedPayload(data); }
const hasPayloadValidator = () => !!validatePayload;

/**
 * Maakt een versleutelde recovery-envelop van de actuele geheugenstand zonder
 * storage te wijzigen. Bedoeld voor herstel bij een externe storage-conflict.
 */
async function createRecoveryEnvelope() {
  requireUnlocked();
  return {
    ...structuredClone(envelope),
    payload: await c.encryptJSON(structuredClone(data), dataKey),
    updatedAt: Date.now(),
  };
}

/** Maakt een versleutelde export van device-settings zonder storage te wijzigen. */
async function createDeviceSettingsRecovery(value) {
  requireUnlocked();
  return c.encryptJSON(structuredClone(value), dataKey);
}
function getDataKey() { requireUnlocked(); return dataKey; }

// Expliciete herstelroute voor een bestaande, ontsleutelbare maar ongeldige kluis.
 // Geeft alleen de originele versleutelde envelop terug, zonder een sessie te openen.
async function exportInvalidLocalEnvelope(password) {
  assertActive();
  if (!validatePayload || isUnlocked()) throw new Error('Herstelkopie is alleen beschikbaar voor een vergrendelde kluis met gegevensvalidator.');
  await flush();
  const raw = storage.getItem(KEYS.vault);
  const env = JSON.parse(raw);
  const { plain } = await openEnvelope(env, password);
  try { checkedPayload(plain); }
  catch (error) {
    if (!(error instanceof PayloadValidationError)) throw error;
    if (isUnlocked() || storage.getItem(KEYS.vault) !== raw) throw new Error('De kluis is intussen gewijzigd.');
    return structuredClone(env);
  }
  throw new Error('De kluis bevat geldige gegevens; gebruik de normale back-upfunctie.');
}

function newKdf() {
  return { name: 'PBKDF2-SHA256', iterations: kdfIterations, salt: c.bytesToB64(c.randomBytes(16)) };
}

async function openEnvelope(env, password) {
  validateEnvelope(env);
  const kek = await c.passwordKey(password, c.b64ToBytes(env.kdf.salt), env.kdf.iterations);
  let key;
  try { key = await c.unwrapDataKey(env.wrappedKey, kek); } catch { throw new WrongPasswordError(); }
  const plain = await c.decryptJSON(env.payload, key);
  return { key, plain };
}

function installEnvelope(env, key, plain, { persisted = true } = {}) {
  setEnvelope(env); dataKey = key; data = plain;
  revision++;
  if (persisted) {
    persistedRevision = revision;
    writeErrors.clear();
    lastWriteError = null;
  }
}

// ---------- Aanmaken / openen / sluiten ----------

async function create(password, initialData) {
  assertActive();
  assertNotMoved();
  if (reconcilePayload && (isUnlocked() || storage.getItem(KEYS.vault) !== null)) throw new Error('Gebruik herstel voor een bestaande kluis.');
  initialData = attest(initialData);
  const kdf = newKdf();
  const kek = await c.passwordKey(password, c.b64ToBytes(kdf.salt), kdf.iterations);
  dataKey = await c.generateDataKey();
  data = initialData;
  setEnvelope({
    format: FORMAT, version: FORMAT_VERSION, kdf,
    wrappedKey: await c.wrapDataKey(dataKey, kek), payload: null, updatedAt: 0,
  });
  revision++;
  try {
    setSyncMeta({ sha: null, dirty: true });
    await persist({ reencrypt: true });
  } catch (error) {
    // Never leave a usable session that can only write over a moved vault.
    if (error instanceof VaultMovedError) lock();
    throw error;
  }
}

// An explicit lock cancels pending unlocks; a newer operation or local edit
// must not be overwritten by an older asynchronous decryption.
function assertSessionUnchanged(epoch, rev) {
  assertActive();
  if (sessionEpoch !== epoch || revision !== rev) throw new Error('De kluissessie is intussen gewijzigd.');
}

async function unlockWithPassword(password) {
  if (reconcilePayload && isUnlocked()) throw new Error('De kluis is al ontgrendeld.');
  const epoch = sessionEpoch, rev = revision;
  await flush();
  assertSessionUnchanged(epoch, rev);
  const env = load(KEYS.vault);
  const { key, plain } = await openEnvelope(env, password);
  const next = attest(plain, { owned: true });
  assertSessionUnchanged(epoch, rev);
  installEnvelope(env, key, next);
}

async function unlockWithKey(key) {
  if (reconcilePayload && isUnlocked()) throw new Error('De kluis is al ontgrendeld.');
  const epoch = sessionEpoch, rev = revision;
  await flush();
  assertSessionUnchanged(epoch, rev);
  const env = load(KEYS.vault);
  validateEnvelope(env);
  const next = attest(await c.decryptJSON(env.payload, key), { owned: true });
  assertSessionUnchanged(epoch, rev);
  installEnvelope(env, key, next);
}

/** Bestaande kluis (bijv. van GitHub) op dit apparaat installeren. */
async function importEnvelope(env, password) {
  assertActive();
  assertNotMoved();
  const epoch = sessionEpoch, rev = revision;
  const previous = storage.getItem(KEYS.vault);
  if (reconcilePayload && (previous !== null || isUnlocked())) throw new Error('Gebruik herstel voor een bestaande kluis.');
  env = structuredClone(env);
  const { key, plain } = await openEnvelope(env, password);
  const next = attest(plain, { owned: true });
  await flush();
  assertSessionUnchanged(epoch, rev);
  if (storage.getItem(KEYS.vault) !== previous) throw new Error('De kluis is intussen gewijzigd.');
  save(KEYS.vault, env);
  installEnvelope(env, key, next);
}

/** Importeert uitsluitend in een lege kluis, met een reeds geautoriseerde datasleutel.
 * De aanroeper moet de exclusieve app-sessielock bezitten.
 */
async function importEnvelopeWithKey(env, key, { deviceSettings, syncMeta } = {}) {
  assertActive();
  const epoch = sessionEpoch, rev = revision;
  if (key?.type !== 'secret' || key.algorithm?.name !== 'AES-GCM' ||
      key.algorithm.length !== 256 || !key.extractable ||
      !key.usages.includes('encrypt') || !key.usages.includes('decrypt')) {
    throw new TypeError('Ongeldige kluissleutel.');
  }
  const assertEmpty = () => {
    if (isUnlocked() || storage.getItem(KEYS.vault) !== null) {
      throw new Error('Op dit apparaat bestaat al een kluis.');
    }
  };
  assertEmpty();
  const snapshot = structuredClone(env);
  validateEnvelope(snapshot);
  const plain = attest(await c.decryptJSON(snapshot.payload, key), { owned: true });
  const deviceBox = deviceSettings === undefined ? undefined : await c.encryptJSON(deviceSettings, key);
  const meta = syncMeta === undefined ? undefined : structuredClone(syncMeta);
  await flush();
  assertSessionUnchanged(epoch, rev);
  assertEmpty();
  // Commit the vault last. Until then a failed setup can be retried.
  // Preserve any pre-existing auxiliary records, even if corrupt.
  const changes = [
    ...(deviceBox === undefined ? [] : [[KEYS.device, deviceBox]]),
    ...(meta === undefined ? [] : [[KEYS.sync, meta]]),
  ];
  const previous = changes.map(([name]) => [name, storage.getItem(name)]);
  let written = 0;
  try {
    for (const [name, value] of changes) {
      save(name, value);
      written++;
    }
    save(KEYS.vault, snapshot);
  } catch (error) {
    // Storage.setItem is atomic per key; a failing write does not change it.
    // A rollback failure leaves only auxiliary records, never a new vault.
    for (const [name, raw] of previous.slice(0, written).reverse()) {
      try {
        if (raw === null) storage.removeItem(name);
        else storage.setItem(name, raw);
      } catch {
        throw new Error('Koppeling niet voltooid; lokale hulpinstellingen konden niet volledig worden hersteld. Probeer opnieuw.', { cause: error });
      }
    }
    throw error;
  }
  installEnvelope(snapshot, key, plain);
}

// Read-only preparation for apps that explicitly opt in. Never flush pending
// writes, issue network requests, update metadata, or expose candidate plaintext.
function previewBinding() {
  requireUnlocked();
  if (persistedRevision !== revision) throw new Error('Bevestig eerst de lokale opslag.');
  const raw = storage.getItem(KEYS.vault);
  if (raw === null || raw !== JSON.stringify(envelope)) throw new Error('De lokale kluis is intussen gewijzigd.');
  return { epoch: sessionEpoch, revision, key: dataKey, raw, sync: storage.getItem(KEYS.sync), device: storage.getItem(KEYS.device) };
}
function assertPreviewBinding(binding) {
  const current = previewBinding();
  if (current.epoch !== binding.epoch || current.revision !== binding.revision ||
      current.key !== binding.key || current.raw !== binding.raw ||
      current.sync !== binding.sync || current.device !== binding.device) {
    throw new Error('De kluis is intussen gewijzigd. Maak een nieuw herstelvoorbeeld.');
  }
}
function validatedSummary(current, incoming, candidate) {
  try {
    const rows = summarizeRestore(structuredClone(current), structuredClone(incoming), structuredClone(candidate));
    if (rows && typeof rows.then === 'function') { Promise.resolve(rows).catch(() => {}); throw new PayloadValidationError(); }
    assertJsonValue(rows);
    if (!Array.isArray(rows) || rows.length < 1 || rows.length > 16) throw new PayloadValidationError();
    const safeText = (value, max) => typeof value === 'string' && value.trim().length > 0 &&
      value.length <= max && !/[\x00-\x1f\x7f-\x9f\u202a-\u202e\u2066-\u2069]/u.test(value);
    if (!rows.every(row => row && !Array.isArray(row) && Object.keys(row).length === 2 &&
      Object.hasOwn(row,'label') && Object.hasOwn(row,'value') && safeText(row.label,80) &&
      (safeText(row.value,160) || (Number.isSafeInteger(row.value) && row.value >= 0)))) throw new PayloadValidationError();
    return Object.freeze(rows.map(row => Object.freeze({label:row.label,value:row.value})));
  } catch { throw new PayloadValidationError(); }
}
async function prepareRestorePreview(env, password) {
  if (!summarizeRestore) throw new Error('Herstelvoorbeeld is niet ingeschakeld.');
  invalidateRestorePreview();
  const generation = previewGeneration;
  const binding = previewBinding();
  const current = checkedPayload(data);
  const { key, plain } = await openEnvelope(structuredClone(env), password);
  assertPreviewBinding(binding);
  const sameKey = await c.sameKey(key, binding.key);
  assertPreviewBinding(binding);
  const incoming = checkedPayload(plain);
  const candidate = reconcileReplacement(current, incoming, 'restore', incoming);
  const summary = validatedSummary(current, incoming, candidate);
  assertPreviewBinding(binding);
  if (generation !== previewGeneration) throw new Error('Het herstelvoorbeeld is vervangen of geannuleerd.');
  const preview = Object.freeze({ summary, sameKey, mode:'merge', activeKeyChanged:false });
  restorePreview = { preview, binding, candidate, sameKey, expiresAt: Date.now()+300_000 };
  return preview;
}
function cancelRestorePreview(preview) {
  if (restorePreview?.preview !== preview) return false;
  invalidateRestorePreview();
  return true;
}
async function commitRestorePreview(preview) {
  requireUnlocked();
  const plan = restorePreview;
  if (!plan || plan.preview !== preview) throw new Error('Ongeldig of verlopen herstelvoorbeeld.');
  invalidateRestorePreview(); // consume even on failure; never replay a plan
  if (Date.now() >= plan.expiresAt) throw new Error('Het herstelvoorbeeld is verlopen.');
  assertPreviewBinding(plan.binding);
  const candidate = attest(plan.candidate);
  assertPreviewBinding(plan.binding);
  updateSyncMeta({dirty:true,keyDirty:true,force:true});
  data = candidate;
  revision++;
  restoreRevision = revision;
  await persist({reencrypt:true});
  return {sameKey:plan.sameKey,mode:'merge',activeKeyChanged:false};
}

/** Legacy/direct backup restore; preview-opt-in callers must confirm a plan. */
async function restoreBackup(env, password) {
  requireUnlocked();
  if (summarizeRestore) throw new Error('Gebruik eerst een herstelvoorbeeld en bevestig het herstel afzonderlijk.');
  const startRevision = revision, startKey = dataKey, startEpoch = sessionEpoch;
  // De check is ook voor bestaande apps relevant: een herstel mag geen
  // tussentijdse lokale wijziging of nieuwe sessie overschrijven.
  const assertUnchanged = () => {
    requireUnlocked();
    if (revision !== startRevision || dataKey !== startKey || sessionEpoch !== startEpoch) {
      throw new Error('De kluis is tijdens het herstel gewijzigd. Herstel afgebroken; probeer opnieuw.');
    }
  };
  env = structuredClone(env);
  const { key, plain } = await openEnvelope(env, password);
  assertUnchanged();
  const sameKey = await c.sameKey(key, startKey);
  await flush();
  assertUnchanged();
  // Bewaar de verwijdergeschiedenis van de huidige kluis vóór de back-up wordt geïnstalleerd.
  const incoming = checkedPayload(plain);
  const safePlain = attest(reconcileReplacement(data, incoming, 'restore', incoming), { owned: true });
  assertUnchanged();
  updateSyncMeta({ dirty: true, keyDirty: true, force: true });
  if (restoreMode === 'merge') {
    // Preserve current wrapping, data key and device settings; the backup
    // password only authenticates/decrypts the incoming snapshot.
    // Force + keyDirty protects the active wrapping during the next sync.
    data = safePlain;
    revision++;
  } else {
    installEnvelope(env, key, safePlain, { persisted: false });
  }
  restoreRevision = revision;
  await persist({ reencrypt: true });
  return restoreMode === 'merge' ? { sameKey, mode: 'merge', activeKeyChanged: false } : { sameKey };
}

/**
 * Een ander tabblad heeft de kluis gewijzigd: opnieuw inlezen.
 * Geeft false (en vergrendelt) als dat met de huidige sleutel niet lukt.
 */
async function reloadFromStorage() {
  if (!dataKey) return false;
  const epoch = sessionEpoch, rev = revision, key = dataKey;
  await flush();
  if (sessionEpoch !== epoch || revision !== rev) return false;
  const env = load(KEYS.vault);
  try {
    validateEnvelope(env);
    const next = attest(await c.decryptJSON(env.payload, key), { owned: true });
    assertSessionUnchanged(epoch, rev);
    // External writes are outside the exclusive session contract. Never rewrite
    // external storage from this route or install a lossy replacement in memory.
    if (reconcilePayload && JSON.stringify(next) !== JSON.stringify(data)) throw new PayloadValidationError();
    installEnvelope(env, key, next);
    return true;
  } catch {
    // A stale reload must not lock a newer session.
    if (sessionEpoch === epoch && revision === rev) lock();
    return false;
  }
}

function lock() {
  invalidateRestorePreview();
  sessionEpoch++;
  dataKey = null; data = null;
}

/** Wist alles van deze app op dit apparaat (niet op GitHub). */
async function reset() {
  assertActive();
  assertNotMoved();
  deviceGeneration++;
  await flush();
  assertNotMoved(); // may have moved while the last write was confirmed
  wipeGeneration++; // from here on no write that is still running may land
  const keys = Array.from({ length: storage.length }, (_, i) => storage.key(i)).filter((key) => key?.startsWith(`${P}:`));
  for (const key of keys) storage.removeItem(key);
  lock();
  envelope = null;
  // A running sync sees a changed revision and cannot confirm its upload.
  wipedRevision = persistedRevision = ++revision;
  writeErrors.clear();
  lastWriteError = null;
}

// ---------- Wijzigen ----------

class StaleDataUpdateError extends Error {
  constructor() { super('De kluis is intussen gewijzigd. Bereid de wijziging opnieuw voor.'); this.name = 'StaleDataUpdateError'; }
}
function dataUpdateBinding() {
  requireUnlocked();
  const raw = storage.getItem(KEYS.vault);
  if (persistedRevision !== revision || raw === null || raw !== JSON.stringify(envelope)) throw new StaleDataUpdateError();
  return { epoch:sessionEpoch, revision, generation:deviceGeneration, key:dataKey, raw, sync:storage.getItem(KEYS.sync) };
}
function assertDataUpdateBinding(binding) {
  const now = dataUpdateBinding();
  if (Object.keys(binding).some(key => binding[key] !== now[key])) throw new StaleDataUpdateError();
}
// Explicit opt-in API for validated applications. No storage mutation at begin.
function beginDataUpdate() {
  if (!validatePayload) throw new Error('Revisiegebonden wijziging vereist validatePayload.');
  const binding = dataUpdateBinding();
  const handle = Object.freeze({ data: checkedPayload(data) });
  dataUpdates.set(handle,binding);
  return handle;
}
function cancelDataUpdate(handle) { return dataUpdates.delete(handle); }
async function commitDataUpdate(handle,next) {
  const binding = dataUpdates.get(handle);
  if (!binding) throw new StaleDataUpdateError();
  dataUpdates.delete(handle); // consume on success AND failure
  assertDataUpdateBinding(binding);
  assertJsonValue(next);
  const candidate = attest(next);
  assertDataUpdateBinding(binding);
  // No await before dirty metadata and memory installation; normal persist
  // queue and pending/retry semantics remain unchanged.
  return installData(candidate);
}
async function setData(next) {
  requireUnlocked();
  const candidate = attest(next);
  return installData(candidate);
}
async function installData(candidate) {
  requireUnlocked();
  invalidateRestorePreview();
  // Mark dirty before changing memory; a failed metadata write must not
  // leave a new revision without a queued persistence operation.
  updateSyncMeta({ dirty: true });
  data = candidate;
  revision++;
  await persist({ reencrypt: true });
}

async function changePassword(current, next) {
  requireUnlocked();
  invalidateRestorePreview();
  const epoch = sessionEpoch, key = dataKey;
  await openEnvelope(envelope, current); // controleert huidig wachtwoord
  const kdf = newKdf();
  const kek = await c.passwordKey(next, c.b64ToBytes(kdf.salt), kdf.iterations);
  const wrappedKey = await c.wrapDataKey(key, kek);
  // Locking or a restore may have replaced the session or data key meanwhile.
  if (sessionEpoch !== epoch || dataKey !== key) throw new Error('De kluissessie is intussen gewijzigd.');
  // The envelope only holds the last stored payload. With a pending or failed
  // write that is older than the data in memory, so encrypt the current data.
  const reencrypt = persistedRevision < revision;
  const previous = wrapOf(envelope), { keyDirty } = getSyncMeta(), changed = wrapId({ kdf, wrappedKey });
  updateSyncMeta({ dirty: true, keyDirty: true });
  setEnvelope({ ...envelope, kdf, wrappedKey, updatedAt: Date.now() });
  revision++;
  await persist({ reencrypt, onFailure: () => {
    // The user is told that the change failed, so the old password stays valid.
    revokedWraps.set(changed, previous);
    if (!envelope || wrapId(envelope) !== changed) return;
    envelope = withValidWrap(envelope);
    try { updateSyncMeta({ keyDirty }); } catch { /* keyDirty then only uploads the old password data */ }
  } });
}

// ---------- Sync-ondersteuning ----------

class RemotePasswordDataError extends Error {
  constructor() {
    super('De wachtwoordgegevens in het bestand op GitHub zijn beschadigd. Er is niets overgenomen. Wijzig je wachtwoord in deze app en synchroniseer opnieuw om het bestand te herstellen.');
    this.name = 'RemotePasswordDataError';
  }
}
// Incomplete password data would lock the own password out of this device.
// Whether complete data belongs to a known password cannot be seen here (#42).
function assertCompleteWrap(env) {
  let sizes;
  try { sizes = [env.wrappedKey.iv, env.wrappedKey.data].map((part) => c.b64ToBytes(part).length); } catch { /* refused below */ }
  if (sizes?.[0] !== 12 || sizes[1] !== 48) throw new RemotePasswordDataError();
}
async function decryptRemotePayload(env, key) {
  // A pending password change or restored backup keeps the own password data
  // and repairs the file with the next upload, so it must get past this check.
  const { keyDirty, force } = getSyncMeta();
  if (!keyDirty && !force) assertCompleteWrap(env);
  try {
    return await c.decryptJSON(env.payload, key);
  } catch {
    throw new Error('Het bestand op GitHub is met een andere sleutel versleuteld. Controleer het pad, of wis dit apparaat en koppel opnieuw.');
  }
}
async function decryptRemote(env) {
  requireUnlocked();
  validateEnvelope(env);
  return checkedPayload(await decryptRemotePayload(env, dataKey));
}

/**
 * Opens the remote file for one validated sync. Returns only an opaque reference
 * with the schema number; the approved data and envelope stay in Core. Valid once,
 * for this vault, session, key, envelope object and sha.
 */
async function openRemoteForSync(env, sha) {
  requireUnlocked();
  if (!validatePayload) throw new Error('Deze synchronisatieroute vereist validatePayload.');
  const epoch = sessionEpoch, key = dataKey;
  const snapshot = structuredClone(env); // the caller keeps a reference to env
  validateEnvelope(snapshot);
  const plain = attest(await decryptRemotePayload(snapshot, key), { owned: true });
  if (sessionEpoch !== epoch || dataKey !== key) throw new Error('De kluissessie is intussen gewijzigd.');
  const handle = Object.freeze({ schema: structuredClone(plain?.schema) });
  remoteSnapshots.set(handle, { source: env, envelope: snapshot, sha, epoch, key, plain });
  return handle;
}

/** Neemt de remote versie over (incl. wachtwoordwijziging van een ander apparaat). */
async function adoptRemote(env, nextData, sha, options) {
  if (reconcilePayload) throw new Error('Gebruik een gevalideerd synchronisatieplan.');
  return installRemote(env, nextData, sha, options);
}
async function installRemote(env, nextData, sha, { keepLocal, ownEnvelope = false }) {
  requireUnlocked();
  if (validatePayload) {
    nextData = attest(nextData);
    if (!ownEnvelope) env = structuredClone(env);
    // Persist the validated snapshot, not an unchecked envelope payload.
    keepLocal = true;
  }
  assertNotMoved();
  const meta = getSyncMeta();
  const candidate = meta.keyDirty
    ? { ...env, kdf: envelope.kdf, wrappedKey: envelope.wrappedKey } // lokale wachtwoordwijziging wint
    : { ...env };
  assertCompleteWrap(candidate); // the exception above may have ended meanwhile
  setEnvelope(candidate);
  data = nextData;
  const installed = ++revision;
  await persist({ reencrypt: keepLocal });
  // Only now does this device hold the remote version. An earlier sha would
  // make an interrupted download look like a local change to newer data.
  if (getSyncMeta().sha === meta.sha) updateSyncMeta({ sha, dirty: keepLocal || revision !== installed });
}

function markSynced(sha, uploadedRevision) {
  if (uploadedRevision <= wipedRevision) return; // the vault was wiped meanwhile
  const stillDirty = revision !== uploadedRevision;
  const meta = getSyncMeta();
  updateSyncMeta({
    sha, dirty: stillDirty, keyDirty: stillDirty && meta.keyDirty,
    force: meta.force && restoreRevision > uploadedRevision, lastSyncAt: Date.now(),
  });
}

function getSyncMeta() {
  return { sha: null, dirty: false, keyDirty: false, force: false, lastSyncAt: null, ...load(KEYS.sync) };
}
const setSyncMeta = (meta) => save(KEYS.sync, meta);
const updateSyncMeta = (patch) => save(KEYS.sync, { ...getSyncMeta(), ...patch });


const DEVICE_ID_KEY = `${P}:device-id`;
function getDeviceId() {
  let id = storage.getItem(DEVICE_ID_KEY);
  if (!id) { assertNotMoved(); id = crypto.randomUUID(); storage.setItem(DEVICE_ID_KEY, id); }
  return id;
}
async function captureDeletionHistory() {
  requireUnlocked();
  assertValidPayload();
  const deletions = collectDeletions(data);
  const state = mergeSyncStates(data[SYSTEM_KEY], null);
  const before = JSON.stringify(state.deletions);
  for (const [key, time] of Object.entries(deletions)) state.deletions[key] = Math.max(Number(state.deletions[key]) || 0, Number(time) || 0);
  if (before !== JSON.stringify(state.deletions)) {
    const candidate = attest({ ...data, [SYSTEM_KEY]: state });
    updateSyncMeta({ dirty: true });
    data = candidate; revision++;
    await persist({ reencrypt: true });
  }
}
async function prepareSyncData() {
  requireUnlocked();
  await captureDeletionHistory();
  const id = getDeviceId();
  let state = registerDevice(data[SYSTEM_KEY], id);
  for (const [key, time] of Object.entries(collectDeletions(data))) state.deletions[key] = Math.max(Number(state.deletions[key]) || 0, Number(time) || 0);
  state = acknowledgeDeletions(state, id);
  const nextData = applyDeletionLedger({ ...data, [SYSTEM_KEY]: state });
  if (JSON.stringify(nextData) !== JSON.stringify(data)) {
    const candidate = attest(nextData);
    updateSyncMeta({ dirty: true });
    data = candidate; revision++;
    await persist({ reencrypt: true });
  }
}
// Pure preparation for opt-in sync. Neither device registration nor ledger
// changes reach storage until the entire candidate has passed validation.
function planValidatedSync({ remoteHandle, remoteData, remoteSha, merge, migrate, expectedRevision }) {
  assertValidPayload();
  const remote = remoteHandle === undefined ? null : remoteSnapshots.get(remoteHandle);
  if (remoteHandle !== undefined) {
    remoteSnapshots.delete(remoteHandle); // consume on success AND failure
    if (!remote || remoteData !== undefined || remote.sha !== remoteSha ||
        remote.epoch !== sessionEpoch || remote.key !== dataKey) return null;
  }
  if (!validatePayload || revision !== expectedRevision) return null;
  const existingId = storage.getItem(DEVICE_ID_KEY);
  const id = existingId || crypto.randomUUID();
  const local = structuredClone(data);
  let state = registerDevice(local[SYSTEM_KEY], id);
  for (const [key, time] of Object.entries(collectDeletions(local))) state.deletions[key] = Math.max(Number(state.deletions[key]) || 0, Number(time) || 0);
  state = acknowledgeDeletions(state, id);
  const candidate = applyDeletionLedger({ ...local, [SYSTEM_KEY]: state });
  const meta = getSyncMeta();
  const dirty = meta.dirty || JSON.stringify(candidate) !== JSON.stringify(data);
  // app.merge receives this object itself and may change or keep it. In that
  // case it is checked, but never frozen or marked.
  const forMerge = remoteSha !== null && !meta.force && remoteSha !== meta.sha && dirty;
  const prepared = forMerge ? checkedPayload(candidate, { owned: true }) : attest(candidate, { owned: true });
  let next = prepared, outcome = 'uploaded', uploadNeeded = true;
  if (remoteSha !== null) {
    const raw = remote ? remote.plain : checkedPayload(remoteData);
    if (meta.force) {
      next = reconcileReplacement(prepared, raw, 'force', prepared);
      next[SYSTEM_KEY] = acknowledgeDeletions(next[SYSTEM_KEY], id);
      outcome = 'restored';
    } else if (remoteSha === meta.sha) {
      outcome = dirty ? 'uploaded' : 'up-to-date';
    } else {
      const ledger = mergeSyncStates(prepared[SYSTEM_KEY], raw[SYSTEM_KEY]);
      for (const [key, time] of Object.entries(collectDeletions(raw))) ledger.deletions[key] = Math.max(Number(ledger.deletions[key]) || 0, Number(time) || 0);
      const migrated = checkedPayload(fromApp(migrate)(structuredClone({ ...raw, [SYSTEM_KEY]: ledger })));
      migrated[SYSTEM_KEY] = mergeSyncStates(ledger, migrated[SYSTEM_KEY]);
      next = dirty ? reconcileData(prepared, migrated, (x,y)=>checkedPayload(fromApp(merge)(x,y))) : reconcileReplacement(prepared, migrated, 'download', migrated);
      next[SYSTEM_KEY] = acknowledgeDeletions(next[SYSTEM_KEY], id);
      outcome = dirty ? 'merged' : 'downloaded';
      uploadNeeded = meta.keyDirty || !sameSyncContent(next, raw);
    }
  }
  // Every route above built "next" from private copies, never from app objects.
  const own = { next: attest(next, { owned: true }), outcome, id, existingId, expectedRevision, remote };
  // The caller gets a description. Only the private original is ever committed.
  let copy;
  const plan = {
    outcome, id, existingId, expectedRevision, uploadNeeded,
    get next() { return copy ??= structuredClone(own.next); },
    set next(value) { copy = value; },
  };
  issuedPlans.set(plan, own);
  return plan;
}
async function commitValidatedSync(plan, remoteEnvelope, remoteSha) {
  requireUnlocked();
  // A spent plan must not pass for a plan that the caller made itself.
  if (spentPlans.has(plan)) return false;
  const original = issuedPlans.get(plan);
  if (original) {
    issuedPlans.delete(plan);
    spentPlans.add(plan);
    plan = original;
  } else if (reconcilePayload) return false;
  const remote = original?.remote;
  if (remote && (remote.source !== remoteEnvelope || remote.sha !== remoteSha ||
      remote.epoch !== sessionEpoch || remote.key !== dataKey)) return false;
  const next = attest(plan.next);
  if (revision !== plan.expectedRevision || storage.getItem(DEVICE_ID_KEY) !== plan.existingId) return false;
  if (plan.outcome === 'up-to-date') {
    updateSyncMeta({ lastSyncAt: Date.now() });
    return true;
  }
  // No await between revision check and installation. The existing write
  // queue retains its retry/error semantics for actual storage failures.
  if (!plan.existingId) { assertNotMoved(); storage.setItem(DEVICE_ID_KEY, plan.id); }
  if (remoteEnvelope && ['merged','downloaded'].includes(plan.outcome)) {
    await installRemote(remote ? remote.envelope : remoteEnvelope, next, remoteSha, { keepLocal: true, ownEnvelope: !!remote });
  } else {
    await setData(next);
  }
  return true;
}

function reconcileRemoteData(remoteData, migrate) {
  assertValidPayload();
  const raw = structuredClone(checkedPayload(remoteData || {}));
  const state = mergeSyncStates(data?.[SYSTEM_KEY], raw[SYSTEM_KEY]);
  for (const [key, time] of Object.entries(collectDeletions(raw))) state.deletions[key] = Math.max(Number(state.deletions[key]) || 0, Number(time) || 0);
  raw[SYSTEM_KEY] = state;
  const migrated = checkedPayload(fromApp(migrate)(structuredClone(raw)) || {});
  migrated[SYSTEM_KEY] = mergeSyncStates(raw[SYSTEM_KEY], migrated[SYSTEM_KEY]);
  const next = reconcileReplacement(data, migrated, 'download', migrated);
  next[SYSTEM_KEY] = acknowledgeDeletions(next[SYSTEM_KEY], getDeviceId());
  return checkedPayload(next);
}
function mergeRemoteData(remoteData, migrate, appMerge) {
  assertValidPayload();
  const raw = structuredClone(checkedPayload(remoteData || {}));
  const state = mergeSyncStates(data?.[SYSTEM_KEY], raw[SYSTEM_KEY]);
  for (const [key, time] of Object.entries(collectDeletions(raw))) state.deletions[key] = Math.max(Number(state.deletions[key]) || 0, Number(time) || 0);
  raw[SYSTEM_KEY] = state;
  const migrated = checkedPayload(fromApp(migrate)(structuredClone(raw)) || {});
  migrated[SYSTEM_KEY] = mergeSyncStates(raw[SYSTEM_KEY], migrated[SYSTEM_KEY]);
  const next = reconcileData(validatePayload ? structuredClone(data) : data, migrated, fromApp(appMerge));
  next[SYSTEM_KEY] = acknowledgeDeletions(next[SYSTEM_KEY], getDeviceId());
  return checkedPayload(next);
}
function reconcileRestoredBackup(remoteData) {
  assertValidPayload();
  const next = reconcileReplacement(data, checkedPayload(remoteData), 'force', data);
  next[SYSTEM_KEY] = acknowledgeDeletions(next[SYSTEM_KEY], getDeviceId());
  return checkedPayload(next);
}


function getSyncDevices() {
  requireUnlocked();
  const state = data[SYSTEM_KEY] || { devices: {}, deletions: {} };
  const currentId = getDeviceId();
  const deletionKeys = Object.keys(state.deletions || {});
  const devices = Object.entries(state.devices || {}).map(([id, device]) => ({
    id,
    current: id === currentId,
    registered: true,
    createdAt: device.createdAt || null,
    lastSeenAt: device.lastSeenAt || null,
    deactivatedAt: device.deactivatedAt || null,
    acknowledgedCount: deletionKeys.filter((key) => Number(device.acknowledged?.[key]) >= Number(state.deletions[key])).length,
    deletionCount: deletionKeys.length,
  }));
  if (!devices.some((device) => device.current)) {
    devices.unshift({ id: currentId, current: true, registered: false, lastSeenAt: null, deactivatedAt: null, acknowledgedCount: 0, deletionCount: deletionKeys.length });
  }
  return devices;
}

async function deactivateSyncDevice(deviceId) {
  requireUnlocked();
  if (deviceId === getDeviceId()) throw new Error('Dit apparaat kun je hier niet afmelden. Gebruik een ander gekoppeld apparaat.');
  const state = deactivateDevice(data[SYSTEM_KEY], deviceId);
  // This device may not have synchronised yet: record its deletions first.
  for (const [key, time] of Object.entries(collectDeletions(data))) state.deletions[key] = Math.max(Number(state.deletions[key]) || 0, Number(time) || 0);
  await setData(applyDeletionLedger({ ...data, [SYSTEM_KEY]: state }));
}

// ---------- Apparaatinstellingen (versleuteld, worden NIET gesynchroniseerd) ----------

async function getDeviceSettings({ strict = false } = {}) {
  requireUnlocked();
  const key = dataKey, epoch = sessionEpoch, generation = deviceGeneration;
  const raw = storage.getItem(KEYS.device);
  if (raw === null) return null;
  let result;
  try { result = await c.decryptJSON(JSON.parse(raw), key); }
  catch {
    if (strict) throw new Error('Apparaatinstellingen zijn niet leesbaar.');
    result = null;
  }
  requireUnlocked();
  if (dataKey !== key || sessionEpoch !== epoch || deviceGeneration !== generation) throw new Error('De apparaatinstellingensessie is gewijzigd.');
  return result;
}

// Both replacement and read/modify/write use one local queue. A stale
// operation may never write after a lock, reset, key change or external write.
function queueDeviceWrite(mutator, { isCurrent = () => true, replace = false } = {}) {
  requireUnlocked();
  const key = dataKey, epoch = sessionEpoch, generation = deviceGeneration;
  const check = () => {
    requireUnlocked();
    if (dataKey !== key || sessionEpoch !== epoch || deviceGeneration !== generation || !isCurrent()) throw new Error('De apparaatinstellingensessie is gewijzigd.');
  };
  const run = deviceWriteChain.catch(() => {}).then(async () => {
    check();
    const raw = storage.getItem(KEYS.device);
    let current = null;
    if (!replace && raw !== null) {
      // Unlike the legacy getter, a patch must not overwrite unreadable data.
      try { current = await c.decryptJSON(JSON.parse(raw), key); }
      catch { throw new Error('Apparaatinstellingen zijn niet leesbaar.'); }
      check();
    }
    const next = mutator(structuredClone(current));
    if (next && typeof next.then === 'function') {
      Promise.resolve(next).catch(() => {});
      throw new Error('Apparaatinstellingenmutatie moet synchroon zijn.');
    }
    assertJsonValue(next);
    const snapshot = structuredClone(next);
    const box = await c.encryptJSON(snapshot, key);
    check();
    if (storage.getItem(KEYS.device) !== raw) throw new Error('Apparaatinstellingen zijn intussen extern gewijzigd.');
    save(KEYS.device, box);
    return snapshot;
  });
  deviceWriteChain = run.catch(() => {});
  return run;
}

async function setDeviceSettings(settings) {
  // Legacy full replacement; still accepts the same JSON values.
  const snapshot = structuredClone(settings);
  await queueDeviceWrite(() => snapshot, { replace: true });
}
async function updateDeviceSettings(mutator, options) {
  if (typeof mutator !== 'function') throw new TypeError('Apparaatinstellingenmutator ontbreekt.');
  return queueDeviceWrite(mutator, options);
}

  async function dispose() {
    if (disposed) return;
    if (dataKey) await flush();
    lock();
    envelope = null;
    disposed = true;
    activePrefixes.delete(P);
  }

  return { KEYS, WrongPasswordError, StorageWriteError, PayloadValidationError, StaleDataUpdateError, VaultMovedError, beginDataUpdate, commitDataUpdate, cancelDataUpdate, SnapshotIntegrityError, openRemoteForSync, planValidatedSync: guarded(planValidatedSync), commitValidatedSync: guardedAsync(commitValidatedSync), assertValidPayload, hasPayloadValidator, exportInvalidLocalEnvelope, flush, getStorageStatus, retryFlush, validateEnvelope, hasVault, isUnlocked, getRevision, getPersistedRevision, getData, getEnvelope, createRecoveryEnvelope, createDeviceSettingsRecovery, getDataKey, create, unlockWithPassword, unlockWithKey, importEnvelope, importEnvelopeWithKey, restoreBackup, prepareRestorePreview, commitRestorePreview, cancelRestorePreview, reloadFromStorage, lock, reset, setData, changePassword, decryptRemote, adoptRemote, markSynced, getSyncMeta, setSyncMeta, updateSyncMeta, getDeviceId, captureDeletionHistory: guardedAsync(captureDeletionHistory), prepareSyncData: guardedAsync(prepareSyncData), reconcileRemoteData: guarded(reconcileRemoteData), mergeRemoteData: guarded(mergeRemoteData), reconcileRestoredBackup: guarded(reconcileRestoredBackup), getSyncDevices, deactivateSyncDevice: guardedAsync(deactivateSyncDevice), getDeviceSettings, setDeviceSettings, updateDeviceSettings, dispose, DuplicateVaultInstanceError };
}
