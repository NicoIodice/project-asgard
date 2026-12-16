import test from 'node:test';
import assert from 'node:assert/strict';
import { freshState } from '../helpers.js';
import { checkinDue, checkinStatus, lastValue, saveBody } from '../../js/domain/body.js';
import { TODAY, addDays } from '../../js/util/dates.js';

test('a measurement never taken is due; one taken today is not', async () => {
  await freshState({ body: [] });
  assert.deepEqual(checkinDue().map(x => x.f.k), ['kg', 'waist', 'arm', 'chest', 'thigh']);
  saveBody(TODAY, { kg: 70, waist: 80 });
  assert.deepEqual(checkinDue().map(x => x.f.k), ['arm', 'chest', 'thigh']);
});

test('each field is due again after its own interval; 0 = never asked', async () => {
  await freshState({ body: [{ d: addDays(TODAY, -7), kg: 70, waist: 80, arm: 32, chest: 95, thigh: 54 }], settings: { measureEvery: 0 } });
  const st = Object.fromEntries(checkinStatus().map(x => [x.f.k, x.left]));
  assert.equal(st.kg, 0);          // weekly: due today
  assert.equal(st.waist, 7);       // every 2 weeks
  assert.equal(st.arm, Infinity);  // switched off
});

test('saving merges into the entry of that day and ignores empty or invalid values', async () => {
  const S = await freshState({ body: [{ d: '2026-12-14', kg: 67, waist: null, arm: null }] });
  assert.equal(saveBody('2026-12-14', { arm: 32, chest: NaN, thigh: 0 }), 1);
  assert.equal(S.body.length, 1);
  assert.deepEqual([S.body[0].kg, S.body[0].arm], [67, 32]);
  assert.equal(lastValue('arm').v, 32);
  assert.equal(saveBody('2026-12-15', {}), 0);
});
