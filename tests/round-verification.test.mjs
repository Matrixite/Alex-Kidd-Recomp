import test from 'node:test';
import assert from 'node:assert/strict';
import {roundPassed} from '../tools/round-verification.mjs';
test('round checks reject unequal reference state, missing artwork, and wrong stages',()=>{
  const ok={stage:1,nativeExit:0,referenceExit:0,hdCapture:true,scene:[136,136],round:[0,0],map:[123,123],x:[100,100],y:[80,80]};
  assert.equal(roundPassed(ok),true);
  for(const key of ['scene','round','map','x','y'])assert.equal(roundPassed({...ok,[key]:[1,2]}),false,key);
  assert.equal(roundPassed({...ok,hdCapture:false}),false);
  assert.equal(roundPassed({...ok,round:[1,1]}),false);
  assert.equal(roundPassed({...ok,referenceExit:1}),false);
});
