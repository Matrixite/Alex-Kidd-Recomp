import test from 'node:test';
import assert from 'node:assert/strict';
import {validateBuildReceipt} from '../tools/package-validation.mjs';
test('portable package rejects debug, stale binaries and stale asset bindings',()=>{
  const receipt={configuration:'Release',executableSha256:'abc',assetIndexSha256:'def'};
  assert.doesNotThrow(()=>validateBuildReceipt(receipt,'abc','def'));
  assert.throws(()=>validateBuildReceipt({...receipt,configuration:'Debug'},'abc','def'),/Release/);
  assert.throws(()=>validateBuildReceipt(receipt,'changed','def'),/executable/);
  assert.throws(()=>validateBuildReceipt(receipt,'abc','changed'),/asset index/);
});
