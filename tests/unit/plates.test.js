import test from 'node:test';
import assert from 'node:assert/strict';
import { freshState } from '../helpers.js';
import { loadPlan, nextLoad } from '../../js/domain/plates.js';

/* Default inventory: 8 × 1 kg, 4 × 2 kg, 4 × 5 kg; a fixed 5 kg dumbbell pair. */
test('two dumbbells share the plates: what fits on both', async () => {
  await freshState();
  assert.equal(loadPlan('db2', 12).ok, true);    // 5 + 1 per side
  assert.equal(loadPlan('db2', 18).ok, true);    // 5 + 2 + 1 + 1
  assert.equal(loadPlan('db2', 20).ok, false);
  assert.equal(loadPlan('db2', 13).ok, false);   // 6.5 per side
});

test('the fixed pair counts as loadable; the next step up falls back to what can be made', async () => {
  await freshState();
  assert.match(loadPlan('db2', 5).txt, /fixed 5 kg/);
  assert.equal(nextLoad('db2', 5, 2), 6);     // 7 kg can't be made (3.5 per side): 6 kg on plates
  assert.equal(nextLoad('db2', 18, 2), 20);   // nothing in between: the step stays, progression then warns
});
