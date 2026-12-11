// Synthetic archive-aware admission. The registry write records a fresh prepared
// plan; it cannot stage a snapshot, continue the writer, or access a source.
import {createAdmissionValidator} from './admission-index.js';
import {requireVerifiedProfile, registryName} from './profile.js';
import {createArchivedSourceHistoryAllocationReader, createArchivedSourceStagedHistoryReader, createInitialArchivedSourceHistoryReader} from './source-abandon-history.js';
import {createLocalSourceCancelAuthorityReadback} from './source-cancel-authority.js';
import {createSourcePriorObservationReader, createSubsequentSourceVaultTransaction} from './source-vault-transaction.js';
import {createSourceIntentInspector} from './source-intent-inspector.js';

const stores = ['abandon-archive', 'abandon-progress', 'abandon-witness', 'completion-progress',
  'completion-witness', 'journal', 'scope-anchor', 'source-intent', 'unresolved-index', 'vault-anchor'];
const empty = {'abandon-progress': [], journal: [], 'source-intent': [], 'unresolved-index': []};
const fail = () => { throw new Error('H1-opname na bronannulering geweigerd.'); };
const raw = JSON.stringify;
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const attempts = new Set();
const acknowledgementAttempts = new WeakMap();

function request(query) {
  return new Promise((resolve, reject) => {
    query.onsuccess = () => resolve(query.result);
    query.onerror = () => reject(query.error);
  });
}

async function digest(value) {
  const bytes = await globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return Array.from(new Uint8Array(bytes), byte => byte.toString(16).padStart(2, '0')).join('');
}

async function writeRegistry(db, owner, live, before, plan, preparedIntent, stagedIntent) {
  live();
  if (db.name !== registryName || db.version !== 1 || raw(Array.from(db.objectStoreNames)) !== raw(stores)) fail();
  const tx = db.transaction(stores, 'readwrite', {durability: 'strict'});
  const done = new Promise((resolve, reject) => {
    tx.oncomplete = resolve;
    tx.onabort = () => reject(tx.error || new Error('H1-opname afgebroken.'));
  });
  done.catch(() => {});
  const abort = () => { try { tx.abort(); } catch { /* The outcome requires readback. */ } };
  owner.signal.addEventListener('abort', abort, {once: true});
  try {
    live();
    const handles = Object.fromEntries(stores.map(name => [name, tx.objectStore(name)]));
    if (Object.values(handles).some(store => store.keyPath !== null || store.autoIncrement)) fail();
    await Promise.all(stores.map(async name => {
      const expected = before[name];
      const store = handles[name];
      const [keys, values] = await Promise.all([
        request(store.getAllKeys(undefined, expected.length + 1)),
        request(store.getAll(undefined, expected.length + 1))
      ]);
      if (keys.length !== expected.length || values.length !== expected.length ||
          keys.length !== new Set(keys.map(key => raw(key))).size) fail();
      const indexed = new Map(keys.map((key, index) => [raw(key), values[index]]));
      if (expected.some(([key, value]) => indexed.get(raw(key)) !== value)) fail();
    }));
    live();
    if (stagedIntent === undefined) {
      await Promise.all([
        request(handles['source-intent'].add(preparedIntent, plan.intentId)),
        ...plan.rows.map(([key, value]) => request(handles['unresolved-index'].add(value, key)))
      ]);
    } else {
      await request(handles['source-intent'].put(stagedIntent, plan.intentId));
    }
    await done;
    live();
  } catch (error) {
    abort();
    await done.catch(() => {});
    throw error;
  } finally {
    owner.signal.removeEventListener('abort', abort);
  }
}

export function createSourceAdmissionAfterInitialAbandon(args) {
  return createAdmission(args, false);
}

export function createSourceAdmissionAfterInitialAbandonReadback(args) {
  return createAdmission(args, true);
}

export function createSourceAdmissionAfterVerifiedArchive(args) {
  return createAdmission(args, false, true);
}

export function createSourceAdmissionAfterVerifiedArchiveReadback(args) {
  return createAdmission(args, true, true);
}

export function createVerifiedArchiveSourceStage(args) {
  return createAdmission(args, true, true, 'stage');
}

export function createVerifiedArchiveStageAcknowledgement(args) {
  return createAdmission(args, true, true, 'acknowledge');
}

export function createVerifiedArchiveStageAcknowledgementReadback(args) {
  return createAdmission(args, true, true, 'readback');
}

function createAdmission(args, readback, subsequent = false, staging) {
  const {db, vaultDb, profile, profiles, coordinator, handle, epoch, preparedIntent,
    approvedRegistryRaw, approvedArchivesRaw, approvedAdmissionRaw, previewId,
    baselineMarkerObservation, generationAnchorRaw, priorHeadRaw, verifiedFirstEnrollment,
    expectedRpId, expectedOrigin, readGenerationFixture, readMarkerFixture, readPreviewFixture,
    verifySourceFixture, authorizeFixture, approvedCapturesRaw, priorCursorRaw, stagedIntentRevision, approvedStageAckRaw} = args;
  const p = requireVerifiedProfile(profile);
  const owner = coordinator.inspect(handle);
  function live() {
    coordinator.assertCurrent(handle, epoch);
    if (coordinator.inspect(handle).profile !== p) fail();
  }
  live();
  if (args.archiveFixture !== true || args.completionRegistry !== true ||
      (subsequent
        ? args.completionAllocationFixture !== true || typeof approvedCapturesRaw !== 'string' ||
          typeof priorCursorRaw !== 'string' || args.positiveInitialCursorAbsence !== false
        : args.firstScope !== true || args.firstVault !== true || priorCursorRaw !== null ||
          args.positiveInitialCursorAbsence !== true || approvedCapturesRaw !== undefined ||
          args.completionAllocationFixture !== undefined) ||
      ['priorRegistryRaw', 'priorPhysicalRaw', 'expectedScopeAnchor', 'expectedVaultAnchor',
        'retainedSourceReceiptsRaw', 'subsequentAbandonInspection', 'subsequentAbandonArchiveInspection',
        'frontierMode'].some(name => args[name] !== undefined) ||
      (readback ? typeof approvedAdmissionRaw !== 'string' : approvedAdmissionRaw !== undefined) ||
      (staging === 'readback' ? typeof approvedStageAckRaw !== 'string' : approvedStageAckRaw !== undefined) ||
      [authorizeFixture, readGenerationFixture, readMarkerFixture, readPreviewFixture, verifySourceFixture]
        .some(callback => typeof callback !== 'function')) fail();

  const catalog = Object.freeze([...profiles]);
  const binding = Object.freeze([...args.expectedBinding]);
  const baseline = structuredClone(args.baseline);
  const candidate = structuredClone(args.candidate);
  const plan = createAdmissionValidator(catalog).check(empty, 'source-intent', preparedIntent, p);
  const intent = JSON.parse(preparedIntent);
  const captures = JSON.parse(approvedArchivesRaw);
  const before = JSON.parse(approvedRegistryRaw);
  const marker = JSON.parse(baselineMarkerObservation);
  const currentCaptures = subsequent && Array.isArray(captures)
    ? captures.filter(capture => capture.priorCursorRaw === priorCursorRaw) : captures;
  const allocated = [intent[3], intent[4], intent[5], intent[18],
    ...(intent[25] === 'changed' ? intent.slice(22, 24) : []), previewId];
  const reserved = [...intent.slice(6, 15), intent[16], intent[19], intent[20]];
  if (typeof previewId !== 'string' || previewId.length !== 36 || !uuid.test(previewId) ||
      new Set(allocated).size !== allocated.length || allocated.some(id => reserved.includes(id)) ||
      !Array.isArray(currentCaptures) || !currentCaptures.length || raw(marker) !== baselineMarkerObservation ||
      currentCaptures.some(capture => {
        const previous = JSON.parse(capture.preparedIntent);
        return raw(previous.slice(6, 15)) !== raw(intent.slice(6, 15)) ||
          (subsequent && previous[16] !== intent[16]) ||
          raw(previous.slice(19, 22)) !== raw(intent.slice(19, 22)) ||
          capture.baselineMarkerObservation !== baselineMarkerObservation;
      })) fail();

  const physicalArgs = {db: vaultDb, profile: p, profiles: catalog, coordinator, handle, epoch,
    preparedIntent, expectedBinding: binding, priorCursorRaw, positiveInitialCursorAbsence: !subsequent,
    baseline, candidate};
  const mode = subsequent ? 'verified-archive' : 'initial-abandon';
  if (staging && (args.stageFixture !== true || intent[25] !== 'changed')) fail();
  if (staging === 'acknowledge' || staging === 'readback') {
    if (typeof stagedIntentRevision !== 'string' || stagedIntentRevision.length !== 36 ||
        !uuid.test(stagedIntentRevision) || [...allocated, ...reserved].includes(stagedIntentRevision)) fail();
  } else if (stagedIntentRevision !== undefined) fail();
  const inspectHistory = subsequent ? createArchivedSourceHistoryAllocationReader : createInitialArchivedSourceHistoryReader;
  let used = false;
  async function run() {
    if (used) fail();
    used = true;
    live();
    if (!readback) {
      // Consume even a failed attempt in this isolated process. An uncertain
      // commit can only be inspected with independent approval evidence.
      const keys = [plan.intentId, previewId];
      if (keys.some(key => attempts.has(key))) fail();
      keys.forEach(key => attempts.add(key));
    }

    const readPhysical = await createSourcePriorObservationReader(physicalArgs);
    const generationDigest = await digest(generationAnchorRaw);
    const previewRaw = raw([previewId, preparedIntent, generationDigest, baselineMarkerObservation]);
    const sourceRequest = Object.freeze({action: subsequent ? 'verify-subsequent-archive-admission-source' : 'verify-initial-archive-admission-source', epoch, previewRaw,
      binding, candidateDigest: intent[24], outcome: intent[25]});

    async function check(committed, stagedCurrent) {
      live();
      const generation = await createLocalSourceCancelAuthorityReadback({
        profile: p, coordinator, handle, epoch, anchorRaw: generationAnchorRaw, priorHeadRaw,
        verifiedFirstEnrollment, expectedRpId, expectedOrigin, readFixture: readGenerationFixture,
        async authorizeFixture(challenge) {
          const approval = Object.freeze({...challenge, action: subsequent ? 'inspect-subsequent-archive-admission-generation' : 'inspect-initial-archive-admission-generation'});
          return await authorizeFixture(approval) === approval ? challenge : null;
        }
      }).inspect();
      if (generation.status !== 'local-generation-readback-only' ||
          await verifySourceFixture(sourceRequest) !== sourceRequest) fail();
      let historyRequest;
      const historyArgs = {
        db, vaultDb, profile: p, profiles: catalog, coordinator, handle, epoch,
        archiveFixture: true, completionRegistry: true, approvedRegistryRaw, approvedArchivesRaw,
        ...(subsequent ? {frontierMode: 'across', completionAllocationFixture: true, approvedCapturesRaw} : {}),
        async authorizeFixture(challenge) {
          if (await authorizeFixture(challenge) !== challenge ||
              await readGenerationFixture() !== generationAnchorRaw ||
              await readMarkerFixture() !== baselineMarkerObservation ||
              await readPreviewFixture(sourceRequest) !== previewRaw ||
              (stagedCurrent === undefined && await readPhysical() !== challenge.physicalRaw)) fail();
          historyRequest = challenge;
          return challenge;
        }
      };
      const reader = stagedCurrent === undefined
        ? inspectHistory(historyArgs, {committedPreparedIntent: committed ? preparedIntent : undefined})
        : createArchivedSourceStagedHistoryReader(historyArgs, {...physicalArgs, currentIntent: stagedCurrent});
      const history = await reader.inspect();
      if ([...allocated, stagedIntentRevision].some(id => history.excludedAllocatedIds.includes(id))) fail();
      live();
      return {physicalRaw: historyRequest.physicalRaw, stageObservation: historyRequest.stageObservation};
    }

    const admissionEvidence = physicalRaw => raw({preparedIntent, previewRaw, approvedRegistryRaw, approvedArchivesRaw, physicalRaw,
      ...(subsequent ? {approvedCapturesRaw, priorCursorRaw} : {})});
    if (staging) {
      async function verifyStage(stagedCurrent) {
        const proof = await check(true, stagedCurrent);
        if (admissionEvidence(proof.physicalRaw) !== approvedAdmissionRaw) fail();
        return proof;
      }
      if (staging === 'stage') {
        const approved = await verifyStage();
        const retainedSourceReceiptsRaw = raw(JSON.parse(approved.physicalRaw).retainedSourceReceipts);
        const physical = await createSubsequentSourceVaultTransaction({...physicalArgs, retainedSourceReceiptsRaw,
          async authorizeFixture(challenge) {
            const approval = Object.freeze({action: 'stage-source-after-verified-archive', epoch,
              approvedAdmissionRaw, observations: challenge.observations});
            if (await authorizeFixture(approval) !== approval ||
                (await verifyStage()).physicalRaw !== approved.physicalRaw ||
                challenge.observations !== JSON.parse(approved.physicalRaw).observedRaw) fail();
            return challenge;
          }
        });
        await physical.stage(preparedIntent);
        await verifyStage(preparedIntent);
        return Object.freeze({status: 'source-stage-observed-after-verified-archive', intentId: plan.intentId});
      }

      const next = [...intent];
      next[4] = stagedIntentRevision;
      next[26] = 'staged';
      const stagedIntent = raw(next);
      const ackReadback = staging === 'readback';
      const current = ackReadback ? stagedIntent : preparedIntent;
      const verified = await verifyStage(current);
      const inspector = createSourceIntentInspector(physicalArgs);
      const proposal = await inspector.inspect(preparedIntent, verified.stageObservation, stagedIntentRevision);
      if (proposal.nextIntent !== stagedIntent || proposal.status !== 'source-intent-only-proposal') fail();
      const stageAckRaw = raw({approvedAdmissionRaw, stagedIntent, stageObservation: verified.stageObservation});
      if (ackReadback) {
        if (stageAckRaw !== approvedStageAckRaw) fail();
      } else {
        // A failed registry attempt is resolved by a fresh owner reading the
        // exact durable fact; repeating the same acknowledgement is refused.
        let consumed = acknowledgementAttempts.get(db);
        if (!consumed) {
          consumed = new Set();
          acknowledgementAttempts.set(db, consumed);
        }
        if (consumed.has(stagedIntent)) fail();
        consumed.add(stagedIntent);
      }
      const approval = Object.freeze({action: ackReadback
        ? 'readback-source-stage-acknowledgement' : 'acknowledge-source-stage-after-verified-archive', epoch, stageAckRaw});
      if (await authorizeFixture(approval) !== approval ||
          (await verifyStage(current)).stageObservation !== verified.stageObservation) fail();
      if (!ackReadback) {
        const preparedRegistry = {...before, 'source-intent': [[plan.intentId, preparedIntent]], 'unresolved-index': plan.rows};
        await writeRegistry(db, owner, live, preparedRegistry, plan, preparedIntent, stagedIntent);
        if ((await verifyStage(stagedIntent)).stageObservation !== verified.stageObservation) fail();
      }
      return Object.freeze({status: ackReadback ? 'source-stage-acknowledgement-readback' :
        'source-stage-acknowledged-after-verified-archive', intentId: plan.intentId, intent: stagedIntent});
    }

    const {physicalRaw} = await check(readback);
    const admissionRaw = admissionEvidence(physicalRaw);
    const action = (readback ? 'readback-source-admission-after-' : 'admit-source-after-') + mode;
    if (readback && admissionRaw !== approvedAdmissionRaw) fail();
    const approval = Object.freeze({action, epoch, admissionRaw});
    if (await authorizeFixture(approval) !== approval || (await check(readback)).physicalRaw !== physicalRaw) fail();
    if (!readback) {
      await writeRegistry(db, owner, live, before, plan, preparedIntent);
      if ((await check(true)).physicalRaw !== physicalRaw) fail();
    }
    return Object.freeze({status: 'source-prepared-after-' + mode + (readback ? '-readback' : ''),
      intentId: plan.intentId, intent: preparedIntent});
  }
  return Object.freeze(staging === 'readback' || (!staging && readback) ? {inspect: run} : {run});
}
