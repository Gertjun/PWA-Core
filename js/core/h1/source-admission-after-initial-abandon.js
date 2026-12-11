// Isolated archive-aware source operations. Each entry point accepts only
// the approved evidence for its own registry or physical transition.
import {createAdmissionValidator} from './admission-index.js';
import {requireVerifiedProfile, registryName} from './profile.js';
import {
  createArchivedSourceAcknowledgedHistoryReader,
  createArchivedSourceCommittingHistoryReader,
  createArchivedSourceFinalizationHistoryReader,
  createArchivedSourceHistoryAllocationReader,
  createArchivedSourcePromotedHistoryReader,
  createArchivedSourceStagedHistoryReader,
  createInitialArchivedSourceHistoryReader
} from './source-abandon-history.js';
import {createLocalSourceCancelAuthorityReadback} from './source-cancel-authority.js';
import {createSourceIntentInspector} from './source-intent-inspector.js';
import {
  createSourcePriorObservationReader,
  createSubsequentSourcePreparedPromotion,
  createSubsequentSourceRetirementAccess,
  createSubsequentSourceVaultTransaction
} from './source-vault-transaction.js';

const stores = ['abandon-archive', 'abandon-progress', 'abandon-witness', 'completion-progress',
  'completion-witness', 'journal', 'scope-anchor', 'source-intent', 'unresolved-index', 'vault-anchor'];
const empty = {'abandon-progress': [], journal: [], 'source-intent': [], 'unresolved-index': []};
const fail = () => { throw new Error('H1-opname na bronannulering geweigerd.'); };
const raw = JSON.stringify;
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const attempts = new Set();
const registryTransitionAttempts = new WeakMap();

function consumeRegistryTransition(db, nextIntent) {
  let consumed = registryTransitionAttempts.get(db);
  if (!consumed) {
    consumed = new Set();
    registryTransitionAttempts.set(db, consumed);
  }
  if (consumed.has(nextIntent)) fail();
  consumed.add(nextIntent);
}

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

async function writeRegistry(db, owner, live, before, plan, preparedIntent, {nextIntent, completion, retirementProgress, retire = false} = {}) {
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
    if (retirementProgress !== undefined) {
      const writes = [request(handles['completion-progress'].put(retirementProgress, plan.intentId))];
      if (retire) writes.push(request(handles['source-intent'].delete(plan.intentId)),
        ...plan.rows.map(([key]) => request(handles['unresolved-index'].delete(key))));
      await Promise.all(writes);
    } else if (completion) {
      const intent = JSON.parse(preparedIntent);
      await Promise.all([
        request(handles['completion-witness'].add(completion.witness, plan.intentId)),
        request(handles['completion-progress'].add(completion.progress, plan.intentId)),
        request(handles['scope-anchor'].put(completion.scopeAnchor, intent.slice(6, 9))),
        request(handles['vault-anchor'].put(completion.vaultAnchor, intent[10]))
      ]);
    } else if (nextIntent === undefined) {
      await Promise.all([
        request(handles['source-intent'].add(preparedIntent, plan.intentId)),
        ...plan.rows.map(([key, value]) => request(handles['unresolved-index'].add(value, key)))
      ]);
    } else {
      await request(handles['source-intent'].put(nextIntent, plan.intentId));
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

export function createVerifiedArchiveSourceCommitting(args) {
  return createAdmission(args, true, true, 'committing');
}

export function createVerifiedArchiveSourceCommittingReadback(args) {
  return createAdmission(args, true, true, 'committing-readback');
}

export function createVerifiedArchiveSourcePromotion(args) {
  return createAdmission(args, true, true, 'promote');
}

export function createVerifiedArchiveSourcePromotionReadback(args) {
  return createAdmission(args, true, true, 'promotion-readback');
}

export function createVerifiedArchiveSourceCommitAcknowledgement(args) {
  return createAdmission(args, true, true, 'commit-acknowledgement');
}

export function createVerifiedArchiveSourceCommitAcknowledgementReadback(args) {
  return createAdmission(args, true, true, 'commit-acknowledgement-readback');
}

export function createVerifiedArchiveSourceFinalization(args) {
  return createAdmission(args, true, true, 'finalize');
}

export function createVerifiedArchiveSourceFinalizationReadback(args) {
  return createAdmission(args, true, true, 'finalization-readback');
}

export function createVerifiedArchiveSourceRetirement(args) {
  return createAdmission(args, true, true, 'retire');
}

export function createVerifiedArchiveSourceRetirementReadback(args) {
  return createAdmission(args, true, true, 'retirement-readback');
}

// Exact captured registry progress trail. Physical removal is a separately
// observed intermediate fact and does not change the progress revision.
function verifyRetirementTrail(trail, removed, initial, changed, validId) {
  const max = changed ? 6 : 2;
  if (!Array.isArray(trail) || trail.length < 1 || trail.length > max || trail[0] !== initial ||
      !Array.isArray(removed) || removed.length !== 2 || removed.some(v => typeof v !== 'boolean')) fail();
  const projection = JSON.parse(initial), used = new Set([projection[4]]);
  for (let i = 1; i < trail.length; i++) {
    const next = JSON.parse(trail[i]);
    if (!validId(next[4]) || used.has(next[4])) fail();
    used.add(next[4]);
    projection[4] = next[4];
    if (i === max - 1) projection[6] = 'retired';
    else {
      projection[6] = 'retiring';
      projection[7][0][2][Math.floor((i - 1) / 2)][3] = i % 2 ? 'delete-intent' : 'deleted';
    }
    if (raw(projection) !== trail[i]) fail();
  }
  const i = trail.length - 1;
  if (!changed) {
    if (!removed.every(Boolean)) fail();
    return i === 0 ? 'retire' : null;
  }
  if (i === 0 && raw(removed) === '[false,false]') return 'record-delete-intent';
  if (i === 1 && !removed[1]) return removed[0] ? 'acknowledge-deletion' : 'remove-artifact';
  if (i === 2 && raw(removed) === '[true,false]') return 'record-delete-intent';
  if (i === 3 && removed[0]) return removed[1] ? 'acknowledge-deletion' : 'remove-artifact';
  if (i === 4 && removed.every(Boolean)) return 'retire';
  if (i === 5 && removed.every(Boolean)) return null;
  fail();
}

function createAdmission(args, readback, subsequent = false, transition) {
  const promotionReadback = transition === 'promotion-readback';
  const promoting = transition === 'promote' || promotionReadback;
  const confirmationReadback = transition === 'commit-acknowledgement-readback';
  const retirementReadback = transition === 'retirement-readback';
  const retiring = transition === 'retire' || retirementReadback;
  const finalizationReadback = transition === 'finalization-readback' || retiring;
  const finalizing = transition === 'finalize' || finalizationReadback;
  const confirming = transition === 'commit-acknowledgement' || confirmationReadback || finalizing;
  const committing = transition === 'committing' || transition === 'committing-readback' || promoting || confirming;
  const staging = committing ? undefined : transition;
  const {db, vaultDb, profile, profiles, coordinator, handle, epoch, preparedIntent,
    approvedRegistryRaw, approvedArchivesRaw, approvedAdmissionRaw, previewId,
    baselineMarkerObservation, generationAnchorRaw, priorHeadRaw, verifiedFirstEnrollment,
    expectedRpId, expectedOrigin, readGenerationFixture, readMarkerFixture, readPreviewFixture,
    verifySourceFixture, authorizeFixture, approvedCapturesRaw, priorCursorRaw, stagedIntentRevision,
    approvedStageAckRaw, committingIntentRevision, approvedCommittingRaw, approvedPromotionRaw,
    acknowledgedIntentRevision, approvedCommitAckRaw, finalizationRevisions, approvedFinalizationRaw,
    retirementTrailRaw, retirementRemovedRaw, retirementAction, nextProgressRevision} = args;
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
      ((transition === 'committing-readback' || promoting || confirming) ? typeof approvedCommittingRaw !== 'string' : approvedCommittingRaw !== undefined) ||
      ((promotionReadback || confirming) ? typeof approvedPromotionRaw !== 'string' : approvedPromotionRaw !== undefined) ||
      ((confirmationReadback || finalizing) ? typeof approvedCommitAckRaw !== 'string' : approvedCommitAckRaw !== undefined) ||
      (finalizationReadback ? typeof approvedFinalizationRaw !== 'string' : approvedFinalizationRaw !== undefined) ||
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
  const changed = intent[25] === 'changed';
  const needsStageProof = committing && changed;
  const needsStageRevision = staging === 'acknowledge' || staging === 'readback' || needsStageProof;
  const validRevision = value => typeof value === 'string' && value.length === 36 &&
    uuid.test(value) && ![...allocated, ...reserved].includes(value);
  if (staging && (args.stageFixture !== true || !changed)) fail();
  if (committing && (args.commitFixture !== true || !validRevision(committingIntentRevision) ||
      committingIntentRevision === stagedIntentRevision)) fail();
  if (!committing && committingIntentRevision !== undefined) fail();
  if (promoting && args.promotionFixture !== true) fail();
  if (confirming ? args.commitAcknowledgementFixture !== true || !validRevision(acknowledgedIntentRevision) ||
      [stagedIntentRevision, committingIntentRevision].includes(acknowledgedIntentRevision) :
      acknowledgedIntentRevision !== undefined) fail();
  let revisions;
  if (finalizing) {
    if (args.finalizationFixture !== true || !finalizationRevisions ||
        raw(Object.keys(finalizationRevisions).sort()) !== raw(['newScopeRevision', 'newVaultRevision', 'progressRevision'])) fail();
    const {newScopeRevision, newVaultRevision, progressRevision} = finalizationRevisions;
    revisions = Object.freeze({newScopeRevision, newVaultRevision, progressRevision});
    const ids = Object.values(revisions);
    if (new Set(ids).size !== ids.length || ids.some(id => !validRevision(id) ||
        [stagedIntentRevision, committingIntentRevision, acknowledgedIntentRevision].includes(id))) fail();
  } else if (finalizationRevisions !== undefined) fail();
  if (needsStageRevision ? !validRevision(stagedIntentRevision) : stagedIntentRevision !== undefined) fail();
  if ((needsStageProof || staging === 'readback') ? typeof approvedStageAckRaw !== 'string' : approvedStageAckRaw !== undefined) fail();
  if (retiring ? args.retirementFixture !== true || typeof retirementTrailRaw !== 'string' || typeof retirementRemovedRaw !== 'string' ||
      (retirementReadback ? retirementAction !== undefined || nextProgressRevision !== undefined : typeof retirementAction !== 'string') :
      [args.retirementFixture, retirementTrailRaw, retirementRemovedRaw, retirementAction, nextProgressRevision].some(v => v !== undefined)) fail();
  let retirementState, trail, removed;
  if (retiring) {
    trail = JSON.parse(retirementTrailRaw); removed = JSON.parse(retirementRemovedRaw);
    if (raw(trail) !== retirementTrailRaw || raw(removed) !== retirementRemovedRaw || !Array.isArray(trail)) fail();
    const capture = JSON.parse(approvedCommitAckRaw);
    retirementState = Object.freeze({progress: trail.at(-1), removed: Object.freeze(removed), promotionObservation: capture.promotedObservation});
  }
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

    async function check({committed, currentIntent, predecessorIntent, promoted = false, committingIntent, finalized = false, retirement = retirementState}) {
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
              (currentIntent === undefined && await readPhysical() !== challenge.physicalRaw)) fail();
          historyRequest = challenge;
          return challenge;
        }
      };
      const transitionState = {...physicalArgs, currentIntent};
      const readCommitting = promoted ? createArchivedSourcePromotedHistoryReader : createArchivedSourceCommittingHistoryReader;
      let reader;
      if (finalizing) {
        reader = createArchivedSourceFinalizationHistoryReader(historyArgs, transitionState, predecessorIntent, committingIntent, revisions, finalized, retirement);
      } else if (committingIntent !== undefined) {
        reader = createArchivedSourceAcknowledgedHistoryReader(historyArgs, transitionState, predecessorIntent, committingIntent);
      } else if (predecessorIntent !== undefined) {
        reader = readCommitting(historyArgs, transitionState, predecessorIntent);
      } else if (currentIntent !== undefined) {
        reader = createArchivedSourceStagedHistoryReader(historyArgs, transitionState);
      } else {
        reader = inspectHistory(historyArgs, {committedPreparedIntent: committed ? preparedIntent : undefined});
      }
      const history = await reader.inspect();
      if ([...allocated, stagedIntentRevision, committingIntentRevision, acknowledgedIntentRevision].some(id => history.excludedAllocatedIds.includes(id))) fail();
      live();
      return {physicalRaw: historyRequest.physicalRaw, stageObservation: historyRequest.stageObservation,
        promotionObservation: historyRequest.promotionObservation, completionProjection: historyRequest.completionProjection,
        ...(retiring ? {committedRegistry: historyRequest.committedRegistry, excludedAllocatedIds: history.excludedAllocatedIds} : {})};
    }

    const admissionEvidence = physicalRaw => raw({preparedIntent, previewRaw, approvedRegistryRaw, approvedArchivesRaw, physicalRaw,
      ...(subsequent ? {approvedCapturesRaw, priorCursorRaw} : {})});
    function registryWith(currentIntent) {
      return {...before, 'source-intent': [[plan.intentId, currentIntent]], 'unresolved-index': plan.rows};
    }

    if (committing) {
      const predecessor = [...intent];
      if (changed) {
        predecessor[4] = stagedIntentRevision;
        predecessor[26] = 'staged';
      }
      const predecessorIntent = raw(predecessor);
      const next = [...predecessor];
      next[4] = committingIntentRevision;
      next[26] = 'committing';
      const committingIntent = raw(next);
      const committingReadback = transition === 'committing-readback';

      async function verifyCommitting({committed, promoted = false, acknowledgedIntent, finalized = false, retirement = retirementState}) {
        const proof = acknowledgedIntent !== undefined
          ? await check({committed: true, currentIntent: acknowledgedIntent, predecessorIntent, promoted: true, committingIntent, finalized, retirement})
          : committed
            ? await check({committed: true, currentIntent: committingIntent, predecessorIntent, promoted})
            : await check({committed: true, currentIntent: changed ? predecessorIntent : undefined});
        if (admissionEvidence(proof.physicalRaw) !== approvedAdmissionRaw) fail();
        const observation = proof.stageObservation ?? JSON.parse(proof.physicalRaw).observedRaw;
        if (changed && raw({approvedAdmissionRaw, stagedIntent: predecessorIntent, stageObservation: observation}) !== approvedStageAckRaw) fail();
        return {...proof, observation};
      }

      const acknowledged = [...next];
      acknowledged[4] = acknowledgedIntentRevision;
      acknowledged[26] = 'acknowledged';
      const acknowledgedIntent = confirming ? raw(acknowledged) : undefined;
      const verified = await verifyCommitting({
        committed: committingReadback || promoting || confirming,
        promoted: promotionReadback || confirming,
        acknowledgedIntent: confirmationReadback || finalizing ? acknowledgedIntent : undefined,
        finalized: finalizationReadback
      });
      const {observation} = verified;
      const inspector = createSourceIntentInspector(physicalArgs);
      const proposal = await inspector.inspect(predecessorIntent, observation, committingIntentRevision);
      if (proposal.status !== 'source-intent-only-proposal' || proposal.nextIntent !== committingIntent) fail();
      const committingRaw = raw({approvedAdmissionRaw, ...(changed ? {approvedStageAckRaw} : {}),
        predecessorIntent, committingIntent, observation});
      if ((committingReadback || promoting || confirming) && committingRaw !== approvedCommittingRaw) fail();

      if (confirming) {
        if (raw({approvedCommittingRaw, committingIntent, observation}) !== approvedPromotionRaw) fail();
        const acknowledgement = await inspector.inspect(committingIntent, verified.promotionObservation, acknowledgedIntentRevision);
        if (acknowledgement.status !== 'source-intent-only-proposal' || acknowledgement.nextIntent !== acknowledgedIntent) fail();
        const commitAckRaw = raw({approvedPromotionRaw, committingIntent, acknowledgedIntent,
          promotedObservation: verified.promotionObservation});
        if (finalizing) {
          if (commitAckRaw !== approvedCommitAckRaw) fail();
          const completion = verified.completionProjection;
          const finalizationRaw = raw({approvedCommitAckRaw, acknowledgedIntent, revisions, completion});
          if (finalizationReadback) {
            if (finalizationRaw !== approvedFinalizationRaw) fail();
          } else {
            consumeRegistryTransition(db, finalizationRaw);
          }
          if (retiring) {
            const validId = value => validRevision(value) &&
              ![stagedIntentRevision, committingIntentRevision, acknowledgedIntentRevision, ...Object.values(revisions)].includes(value) &&
              !verified.excludedAllocatedIds.includes(value);
            const action = verifyRetirementTrail(trail, removed, completion.progress, changed, validId);
            const reread = retirement => verifyCommitting({committed: true, acknowledgedIntent, finalized: true, retirement});
            const permission = Object.freeze({action: retirementReadback ? 'readback-source-retirement-after-verified-archive' :
              'source-retirement-after-verified-archive', epoch, finalizationRaw, retirementTrailRaw, retirementRemovedRaw,
              step: action, nextProgressRevision: nextProgressRevision ?? null, registry: verified.committedRegistry});
            if (!retirementReadback && (!action || retirementAction !== action ||
                (action === 'remove-artifact' ? nextProgressRevision !== undefined :
                  !validId(nextProgressRevision) || trail.some(v => JSON.parse(v)[4] === nextProgressRevision)))) fail();
            if (await authorizeFixture(permission) !== permission || raw(await reread(retirementState)) !== raw(verified)) fail();
            if (retirementReadback) return Object.freeze({status: 'source-retirement-readback-after-verified-archive',
              progress: trail.at(-1), removed: Object.freeze([...removed]), nextAction: action});
            consumeRegistryTransition(db, raw([finalizationRaw, retirementTrailRaw, retirementRemovedRaw, action]));
            let nextTrail = [...trail], nextRemoved = [...removed];
            if (action === 'remove-artifact') {
              const retainedSourceReceiptsRaw = raw(JSON.parse(verified.physicalRaw).retainedSourceReceipts);
              const access = await createSubsequentSourceRetirementAccess({...physicalArgs, retainedSourceReceiptsRaw});
              const beforeRemoval = await access.read(), i = removed[0] ? 1 : 0;
              if (raw(beforeRemoval.removed) !== raw(removed) ||
                  raw(await reread(retirementState)) !== raw(verified)) fail();
              nextRemoved[i] = true;
              const afterRemoval = await access.remove(i === 0 ? 'stage' : 'receipt', beforeRemoval);
              if (raw(afterRemoval.removed) !== raw(nextRemoved)) fail();
            } else {
              const progress = JSON.parse(trail.at(-1));
              progress[4] = nextProgressRevision;
              if (action === 'retire') progress[6] = 'retired';
              else {
                progress[6] = 'retiring';
                const i = removed[0] && (trail.length >= 3) ? 1 : 0;
                progress[7][0][2][i][3] = action === 'record-delete-intent' ? 'delete-intent' : 'deleted';
              }
              nextTrail.push(raw(progress));
              verifyRetirementTrail(nextTrail, nextRemoved, completion.progress, changed, validId);
              await writeRegistry(db, owner, live, JSON.parse(verified.committedRegistry), plan, preparedIntent,
                {retirementProgress: raw(progress), retire: action === 'retire'});
            }
            const nextState = Object.freeze({...retirementState, progress: nextTrail.at(-1), removed: nextRemoved});
            const after = await reread(nextState);
            if (after.physicalRaw !== verified.physicalRaw || raw(after.completionProjection) !== raw(completion)) fail();
            return Object.freeze({status: action === 'retire' ? 'retired' : action, progress: nextTrail.at(-1),
              removed: Object.freeze(nextRemoved), retirementTrailRaw: raw(nextTrail)});
          }
          const approval = Object.freeze({action: finalizationReadback
            ? 'readback-source-finalization-after-verified-archive' : 'finalize-source-after-verified-archive', epoch, finalizationRaw});
          if (await authorizeFixture(approval) !== approval ||
              raw(await verifyCommitting({committed: true, acknowledgedIntent, finalized: finalizationReadback})) !== raw(verified)) fail();
          if (!finalizationReadback) {
            await writeRegistry(db, owner, live, registryWith(acknowledgedIntent), plan, preparedIntent, {completion});
            if (raw(await verifyCommitting({committed: true, acknowledgedIntent, finalized: true})) !== raw(verified)) fail();
          }
          return Object.freeze({status: finalizationReadback ? 'source-finalization-readback-after-verified-archive' :
            'source-finalized-after-verified-archive', intentId: plan.intentId, witnessDigest: completion.witnessDigest});
        }

        if (confirmationReadback) {
          if (commitAckRaw !== approvedCommitAckRaw) fail();
        } else {
          consumeRegistryTransition(db, acknowledgedIntent);
        }
        const approval = Object.freeze({action: confirmationReadback
          ? 'readback-source-commit-acknowledgement' : 'acknowledge-source-commit-after-verified-archive', epoch, commitAckRaw});
        if (await authorizeFixture(approval) !== approval ||
            raw(await verifyCommitting({committed: true, promoted: true, acknowledgedIntent: confirmationReadback ? acknowledgedIntent : undefined})) !== raw(verified)) fail();
        if (!confirmationReadback) {
          await writeRegistry(db, owner, live, registryWith(committingIntent), plan, preparedIntent, {nextIntent: acknowledgedIntent});
          if (raw(await verifyCommitting({committed: true, acknowledgedIntent})) !== raw(verified)) fail();
        }
        return Object.freeze({status: confirmationReadback ? 'source-commit-acknowledgement-readback' :
          'source-commit-acknowledged-after-verified-archive', intentId: plan.intentId, intent: acknowledgedIntent});
      }

      if (promoting) {
        const promotionRaw = raw({approvedCommittingRaw, committingIntent, observation});
        if (promotionReadback) {
          if (promotionRaw !== approvedPromotionRaw) fail();
          const approval = Object.freeze({action: 'readback-source-promotion-after-verified-archive', epoch,
            promotionRaw, promotedObservation: verified.promotionObservation});
          if (await authorizeFixture(approval) !== approval ||
              raw(await verifyCommitting({committed: true, promoted: true})) !== raw(verified)) fail();
        } else {
          const retainedSourceReceiptsRaw = raw(JSON.parse(verified.physicalRaw).retainedSourceReceipts);
          const physical = await createSubsequentSourcePreparedPromotion({...physicalArgs, retainedSourceReceiptsRaw,
            async authorizeFixture(challenge) {
              if (challenge.action !== 'source-commit' || challenge.currentIntent !== committingIntent ||
                  challenge.observations !== observation) fail();
              const approval = Object.freeze({action: 'promote-source-after-verified-archive', epoch, promotionRaw});
              if (await authorizeFixture(approval) !== approval ||
                  raw(await verifyCommitting({committed: true})) !== raw(verified)) fail();
              return challenge;
            }
          });
          await physical.commit(committingIntent);
          const after = await verifyCommitting({committed: true, promoted: true});
          if (after.observation !== observation || after.physicalRaw !== verified.physicalRaw) fail();
        }
        return Object.freeze({status: promotionReadback ? 'source-promotion-readback-after-verified-archive' :
          'source-promoted-after-verified-archive', intentId: plan.intentId, revision: intent[23]});
      }

      if (!committingReadback) consumeRegistryTransition(db, committingIntent);
      const approval = Object.freeze({action: committingReadback
        ? 'readback-source-committing-after-verified-archive' : 'begin-source-commit-after-verified-archive', epoch, committingRaw});
      if (await authorizeFixture(approval) !== approval ||
          (await verifyCommitting({committed: committingReadback})).observation !== observation) fail();
      if (!committingReadback) {
        await writeRegistry(db, owner, live, registryWith(predecessorIntent), plan, preparedIntent, {nextIntent: committingIntent});
        if ((await verifyCommitting({committed: true})).observation !== observation) fail();
      }
      return Object.freeze({status: committingReadback ? 'source-committing-readback-after-verified-archive' :
        'source-committing-after-verified-archive', intentId: plan.intentId, intent: committingIntent});
    }

    if (staging) {
      async function verifyStage(stagedCurrent) {
        const proof = await check({committed: true, currentIntent: stagedCurrent});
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
        consumeRegistryTransition(db, stagedIntent);
      }
      const approval = Object.freeze({action: ackReadback
        ? 'readback-source-stage-acknowledgement' : 'acknowledge-source-stage-after-verified-archive', epoch, stageAckRaw});
      if (await authorizeFixture(approval) !== approval ||
          (await verifyStage(current)).stageObservation !== verified.stageObservation) fail();
      if (!ackReadback) {
        await writeRegistry(db, owner, live, registryWith(preparedIntent), plan, preparedIntent, {nextIntent: stagedIntent});
        if ((await verifyStage(stagedIntent)).stageObservation !== verified.stageObservation) fail();
      }
      return Object.freeze({status: ackReadback ? 'source-stage-acknowledgement-readback' :
        'source-stage-acknowledged-after-verified-archive', intentId: plan.intentId, intent: stagedIntent});
    }

    const {physicalRaw} = await check({committed: readback});
    const admissionRaw = admissionEvidence(physicalRaw);
    const action = (readback ? 'readback-source-admission-after-' : 'admit-source-after-') + mode;
    if (readback && admissionRaw !== approvedAdmissionRaw) fail();
    const approval = Object.freeze({action, epoch, admissionRaw});
    if (await authorizeFixture(approval) !== approval || (await check({committed: readback})).physicalRaw !== physicalRaw) fail();
    if (!readback) {
      await writeRegistry(db, owner, live, before, plan, preparedIntent);
      if ((await check({committed: true})).physicalRaw !== physicalRaw) fail();
    }
    return Object.freeze({status: 'source-prepared-after-' + mode + (readback ? '-readback' : ''),
      intentId: plan.intentId, intent: preparedIntent});
  }
  return Object.freeze(transition === 'readback' || transition === 'committing-readback' || promotionReadback || confirmationReadback || (finalizationReadback && !retiring) || retirementReadback || (!transition && readback)
    ? {inspect: run} : {run});
}
