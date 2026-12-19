// Read-only synthetic G2 prerequisite. The complete original capture must
// come from the trusted fixture, independently of the current witness read.
import {requireVerifiedProfile} from './profile.js';
import {snapshotDigest} from './snapshot-codec.js';
import {createMixedRetiredHistoryReader} from './retired-history.js';
import {createSourceIntentInspector} from './source-intent-inspector.js';
import {createSubsequentSourceCompletionContext, projectFirstSourceCompletion} from './source-completion-witness.js';

const fail = () => { throw new Error('H1-allocatiehistorie van bronafsluitingen niet bevestigd.'); };
const raw = JSON.stringify;
const same = (left, right) => raw(left) === raw(right);
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

function parse(value) {
  if (typeof value !== 'string') fail();
  const result = JSON.parse(value);
  if (raw(result) !== value) fail();
  return result;
}

async function digest(value) {
  const bytes = await globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return Array.from(new Uint8Array(bytes), byte => byte.toString(16).padStart(2, '0')).join('');
}

function order(rows) {
  return [...rows].sort(([left], [right]) => raw(left) < raw(right) ? -1 : raw(left) > raw(right) ? 1 : 0);
}

async function verifyTransitions(args, acknowledgements) {
  const states = JSON.parse(args.preparedIntent)[25] === 'changed'
    ? ['staged', 'committing', 'acknowledged'] : ['committing', 'acknowledged'];
  if (!Array.isArray(acknowledgements) || acknowledgements.length !== states.length) fail();

  const inspector = createSourceIntentInspector(args);
  let current = args.preparedIntent;
  const revisions = [];
  for (const [index, entry] of acknowledgements.entries()) {
    if (!Array.isArray(entry) || entry.length !== 2) fail();
    const [nextIntent, observations] = entry;
    const next = parse(nextIntent);
    const proposal = await inspector.inspect(current, observations, next[4]);
    if (proposal.status !== 'source-intent-only-proposal' ||
        proposal.nextIntent !== nextIntent || next[26] !== states[index]) fail();
    revisions.push(next[4]);
    current = nextIntent;
  }
  return {terminalIntent: current, revisions, observedRaw: acknowledgements.at(-1)[1]};
}

function verifyProgress(projected, final, trail, changed) {
  if (!Array.isArray(trail) || trail.length !== (changed ? 6 : 2) ||
      trail[0] !== projected || trail.at(-1) !== final) fail();
  const progress = parse(projected);
  return trail.map((value, index) => {
    const next = parse(value);
    progress[4] = next[4];
    if (index === trail.length - 1) progress[6] = 'retired';
    else if (index > 0) {
      progress[6] = 'retiring';
      progress[7][0][2][Math.floor((index - 1) / 2)][3] = index % 2 ? 'delete-intent' : 'deleted';
    }
    if (!same(progress, next)) fail();
    return next[4];
  });
}

// Pure projection over the caller's verified complete retired inventory.
export async function projectCompletedSourceAllocations(current, captures, common) {
  const witnesses = new Map(current['completion-witness']);
  const retired = new Map(current['completion-progress']);
  if (!Array.isArray(captures) || !captures.length || captures.length !== witnesses.size ||
      current['scope-anchor'].length !== 1 || current['vault-anchor'].length !== 1) fail();

  const prefix = Object.fromEntries(Object.keys(current).map(name => [name, []]));
  const allocations = new Set();
  const retained = [];
  const entries = [];
  const frontiers = [];
  let previous, stableBinding, genesisRevision;
  for (const capture of captures) {
    const {preparedIntent, baseline, candidate, acknowledgements, progressTrail, priorRegistryRaw, priorPhysicalRaw} = capture;
    if (!same(Object.keys(capture).sort(), ['acknowledgements', 'baseline', 'candidate', 'preparedIntent',
      'priorPhysicalRaw', 'priorRegistryRaw', 'progressTrail'])) fail();
    const j = parse(preparedIntent);
    const changed = j[25] === 'changed';
    const binding = [...j.slice(6, 15), j[16], j[20]];
    stableBinding ??= binding;
    genesisRevision ??= j[19];
    if (!same(binding, stableBinding) || !baseline || baseline.version !== 1 || baseline.state !== 'active' ||
        !['fresh', 'legacy'].includes(baseline.sourceKind) || baseline.revision !== j[19] || baseline.migrationId !== j[20] ||
        await snapshotDigest(baseline.snapshot) !== j[21] || await snapshotDigest(candidate) !== j[24] ||
        (!changed && !same(baseline.snapshot, candidate))) fail();

    const priorCursorRaw = previous?.cursor ?? null;
    if (previous ? !same(baseline, previous.baseline) || priorRegistryRaw !== raw(prefix) ||
      priorPhysicalRaw !== raw({observedRaw: previous.retiredObservation, retainedSourceReceipts: order(retained)}) :
      priorRegistryRaw !== null || priorPhysicalRaw !== null) fail();

    frontiers.push(Object.freeze([baseline, priorCursorRaw, priorRegistryRaw, priorPhysicalRaw]));
    const args = {...common, preparedIntent, baseline, candidate, expectedBinding: j.slice(6, 17), priorCursorRaw,
      positiveInitialCursorAbsence: !previous, firstScope: !previous, firstVault: !previous};
    const acknowledgementsProof = await verifyTransitions(args, acknowledgements);
    const {terminalIntent, observedRaw, revisions} = acknowledgementsProof;
    const witnessRaw = witnesses.get(j[3]), finalProgress = retired.get(j[3]);
    const witness = parse(witnessRaw), firstProgress = parse(progressTrail?.[0]);
    const nextRevisions = {newScopeRevision: witness[11], newVaultRevision: witness[12][0][12], progressRevision: firstProgress[4]};
    const proof = previous
      ? await (await createSubsequentSourceCompletionContext({...args, terminalIntent, priorRegistryRaw, priorPhysicalRaw,
        expectedScopeAnchor: prefix['scope-anchor'][0][1], expectedVaultAnchor: prefix['vault-anchor'][0][1]})).project(observedRaw, nextRevisions)
      : await projectFirstSourceCompletion({...args, terminalIntent, observedRaw, ...nextRevisions});
    if (proof.witness !== witnessRaw) fail();

    const retirementRevisions = verifyProgress(proof.progress, finalProgress, progressTrail, changed);
    const observed = parse(observedRaw);
    const finishedIds = [j[3], j[4], j[5], j[18], ...(changed ? j.slice(22, 24) : []),
      ...revisions, witness[11], witness[12][0][12], ...retirementRevisions];
    for (const id of finishedIds) {
      if (typeof id !== 'string' || id.length !== 36 || !uuid.test(id) || allocations.has(id) ||
          [genesisRevision, j[19], ...stableBinding].includes(id)) fail();
      allocations.add(id);
    }
    entries.push(Object.freeze({intentId: j[3], outcome: j[25], allocatedIds: Object.freeze(finishedIds)}));
    prefix['completion-witness'] = order([...prefix['completion-witness'], [j[3], witnessRaw]]);
    prefix['completion-progress'] = order([...prefix['completion-progress'], [j[3], finalProgress]]);
    prefix['scope-anchor'] = [[j.slice(6, 9), proof.scopeAnchor]];
    prefix['vault-anchor'] = [[j[10], proof.vaultAnchor]];
    retained.push([j[5], observed.sourceReceipt]);
    previous = {cursor: observed.cursor, baseline: {...baseline, revision: j[23], snapshot: candidate},
      retiredObservation: raw({...observed, stage: null, stagedSnapshot: null, receipt: null, sourceReceipt: null})};
  }

  if (!same(prefix, current)) fail();
  frontiers.push(Object.freeze([previous.baseline, previous.cursor, raw(prefix),
    raw({observedRaw: previous.retiredObservation, retainedSourceReceipts: order(retained)})]));
  return Object.freeze({status: 'completed-source-allocations-verified', entries: Object.freeze(entries),
    excludedAllocatedIds: Object.freeze([...allocations].sort()), frontiers: Object.freeze(frontiers)});
}

export function createCompletedSourceAllocationReader(args) {
  const {db, vaultDb, profile, profiles, coordinator, handle, epoch, authorizeFixture,
    approvedRegistryRaw, approvedCapturesRaw} = args;
  const p = requireVerifiedProfile(profile);
  const live = () => {
    coordinator.assertCurrent(handle, epoch);
    if (coordinator.inspect(handle).profile !== p) fail();
  };
  live();
  if (args.completionAllocationFixture !== true || p.required.length !== 1 ||
      typeof authorizeFixture !== 'function') fail();

  const expected = parse(approvedRegistryRaw), captures = parse(approvedCapturesRaw);
  const scope = [p.scopeId, p.profileId, p.roleId];
  const anchor = parse(expected['scope-anchor']?.find(([key]) => same(key, scope))?.[1]);
  const common = {db, vaultDb, profile: p, profiles: Object.freeze([...profiles]), coordinator, handle, epoch, authorizeFixture};
  let used = false;
  return Object.freeze({async inspect() {
    live();
    if (used) fail();
    used = true;
    let projection;
    await createMixedRetiredHistoryReader({...common, async authorizeFixture(challenge) {
      live();
      if (challenge.registry !== approvedRegistryRaw) fail();
      const {frontiers, ...summary} = await projectCompletedSourceAllocations(expected, captures, common);
      projection = Object.freeze(summary);
      const approval = Object.freeze({action: 'verify-completed-source-allocations', epoch,
        registry: approvedRegistryRaw, captures: approvedCapturesRaw, projection});
      if (await authorizeFixture(approval) !== approval) fail();
      live();
      return challenge;
    }}).inspect(anchor[7], anchor[8]);
    const registryDigest = await digest(approvedRegistryRaw);
    live();
    return Object.freeze({...projection, registryDigest});
  }});
}
