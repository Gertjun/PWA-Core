// Isolated H1 candidate. Not imported by the released runtime.
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const slug = /^[a-z0-9][a-z0-9._-]{0,127}$/;
const prefix = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;
const verified = new WeakSet();
const fail = () => { throw new TypeError('Ongeldig of onbekend H1-profiel.'); };
function match(value, pattern) { if (typeof value !== 'string' || /[\r\n\u2028\u2029]/.test(value) || !pattern.test(value)) fail(); return value; }
function record(value, fields) {
  if (!value || Object.getPrototypeOf(value) !== Object.prototype ||
      Reflect.ownKeys(value).length !== fields.length) fail();
  const out = {};
  for (const field of fields) {
    const d = Object.getOwnPropertyDescriptor(value, field);
    if (!d || !d.enumerable || !Object.hasOwn(d, 'value')) fail();
    out[field] = d.value;
  }
  return out;
}
function list(value) {
  if (!Array.isArray(value) || Object.getPrototypeOf(value) !== Array.prototype ||
      Reflect.ownKeys(value).length !== value.length + 1) fail();
  const out = [];
  for (let i = 0; i < value.length; i++) {
    const d = Object.getOwnPropertyDescriptor(value, String(i));
    if (!d || !d.enumerable || !Object.hasOwn(d, 'value')) fail();
    out.push(d.value);
  }
  return out;
}
function unique(values) { if (new Set(values).size !== values.length) fail(); }
function ordered(values) { if (values.some((v, i) => i > 0 && values[i-1] >= v)) fail(); }
const profileFields = ['version','appId','workspaceId','profileId','roleId','scopeId','required','resetDomains','domains'];
const domainFields = ['domainRef','vaultId','legacyPrefix','policyRef','authorityRef'];

function normalize(input) {
  const p = record(input, profileFields);
  if (p.version !== 1) fail();
  for (const k of ['workspaceId','profileId','scopeId']) match(p[k],uuid);
  for (const k of ['appId','roleId']) match(p[k],slug);
  const domains = list(p.domains).map(value => {
    const d = record(value,domainFields);
    for (const k of ['domainRef','vaultId','policyRef']) match(d[k],uuid);
    // Null authority requires an independently verified local-only authority;
    // that proof is not implemented here. This slice refuses it.
    match(d.authorityRef,uuid);
    match(d.legacyPrefix,prefix);
    return Object.freeze(d);
  });
  if (!domains.length) fail();
  for (const k of ['domainRef','vaultId','legacyPrefix']) unique(domains.map(d=>d[k]));
  ordered(domains.map(d=>d.legacyPrefix));
  const byRef = new Map(domains.map(d=>[d.domainRef,d]));
  const subset = raw => {
    const refs = list(raw).map(v=>match(v,uuid));
    if (!refs.length || refs.some(ref=>!byRef.has(ref))) fail();
    unique(refs);
    ordered(refs.map(ref=>byRef.get(ref).legacyPrefix));
    return Object.freeze(refs);
  };
  return Object.freeze({...p,required:subset(p.required),resetDomains:subset(p.resetDomains),domains:Object.freeze(domains)});
}
const identity = p => JSON.stringify([p.scopeId,p.profileId,p.roleId]);
const binding = (p,d) => JSON.stringify([p.appId,p.workspaceId,d.vaultId,d.legacyPrefix,d.policyRef,d.authorityRef]);

// Only a trusted synthetic coordinator supplies the complete, previously
// verified mapping. This checks structure/consistency, not authority or auth.
export function createProfileCatalog(trustedProfiles) {
  const profiles = list(trustedProfiles).map(normalize);
  if (!profiles.length) fail();
  const byIdentity = new Map(), byVault = new Map(), byPrefix = new Map();
  for (const p of profiles) {
    const key = identity(p);
    if (byIdentity.has(key)) fail();
    byIdentity.set(key,p);
    for (const d of p.domains) {
      const b = binding(p,d);
      if ((byVault.has(d.vaultId) && byVault.get(d.vaultId)!==b) ||
          (byPrefix.has(d.legacyPrefix) && byPrefix.get(d.legacyPrefix)!==b)) fail();
      byVault.set(d.vaultId,b); byPrefix.set(d.legacyPrefix,b);
    }
  }
  return Object.freeze({
    resolve(input) {
      const p=normalize(input), known=byIdentity.get(identity(p));
      if (!known || JSON.stringify(p)!==JSON.stringify(known)) fail();
      verified.add(known);
      return known;
    }
  });
}
export function requireVerifiedProfile(profile) {
  if (!verified.has(profile)) fail();
  return profile;
}
export function physicalVaultName(vaultId) { return 'pwa-core-h1-v1-vault:'+match(vaultId,uuid); }
export const registryName = 'pwa-core-h1-v1-registry';
// Only ordinary required-domain locking is supported in this slice.
// Reset and replay locking need their later separately verified admission.
export function sessionLockNames(profile) {
  const p=requireVerifiedProfile(profile);
  const byRef=new Map(p.domains.map(d=>[d.domainRef,d]));
  return Object.freeze(['pwa-core:h1:group:'+p.scopeId,...p.required.map(ref=>'pwa-core:'+byRef.get(ref).legacyPrefix+':unlocked-session')]);
}
