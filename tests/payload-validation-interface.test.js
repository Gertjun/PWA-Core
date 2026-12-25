import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('EA-06 singleton forwards opt-in validator and recovery API',async()=>{
 const source=await readFile(new URL('../js/core/vault.js',import.meta.url),'utf8');
 assert.match(source,/validatePayload: APP\.validatePayload/);
 for(const api of ['assertValidPayload','hasPayloadValidator','exportInvalidLocalEnvelope'])assert.ok(source.includes('defaultVault.'+api+'(...args)'));
 assert.match(source,/export const PayloadValidationError = defaultVault\.PayloadValidationError/);
});
test('EA-06 shared lock UI exposes encrypted recovery only after payload rejection',async()=>{
 const source=await readFile(new URL('../js/core/shell-legacy.js',import.meta.url),'utf8');
 assert.match(source,/err instanceof vault\.PayloadValidationError\) showPayloadRecovery\(\)/);
 assert.match(source,/await vault\.exportInvalidLocalEnvelope\(password\)/);
 assert.match(source,/JSON\.stringify\(envelope, null, 2\)/);
 assert.match(source,/if \(!vault\.hasPayloadValidator\(\) \|\| vault\.isUnlocked\(\)\) return/);
});
