import test from 'node:test';
import assert from 'node:assert/strict';
import { freshState } from '../helpers.js';
import { dayStatus, replay, stateOf } from '../../js/domain/progression.js';

/* db_row: one dumbbell, 6–8 reps, starts at 14 kg, +2 kg steps. Logs on Wednesdays (Upper A), weeks 3–5. */
const row = (s, r, w = 14) => ({ type: 'upperA', ex: { db_row: { s, w, r } } });
const after = d => stateOf(replay(d), 'db_row');

test('Done at the target: one more rep next time', async () => {
  await freshState({ logs: { '2026-12-16': row('done', 6) } });
  assert.deepEqual([after('2026-12-17').w, after('2026-12-17').t], [14, 7]);
});

test('Easy: two more reps; Hard: same target', async () => {
  await freshState({ logs: { '2026-12-16': row('easy', 6) } });
  assert.equal(after('2026-12-17').t, 8);
  await freshState({ logs: { '2026-12-16': row('hard', 6) } });
  assert.equal(after('2026-12-17').t, 6);
});

test('top of the range: weight up, reps back to the bottom', async () => {
  await freshState({ logs: { '2026-12-16': row('done', 8) } });
  const x = after('2026-12-17');
  assert.deepEqual([x.w, x.t], [16, 6]);
});

test('reps below the target count as missed even when Done is pressed; twice in a row lowers the weight', async () => {
  await freshState({ logs: { '2026-12-16': row('done', 4), '2026-12-23': row('done', 4) } });
  assert.equal(after('2026-12-17').stalls, 1);
  const x = after('2026-12-24');
  assert.ok(x.w < 14, `weight should drop, got ${x.w}`);
  assert.equal(x.t, 6);
});

test('a logged weight is where the next session starts', async () => {
  await freshState({ logs: { '2026-12-16': row('done', 6, 12) } });
  assert.equal(after('2026-12-17').w, 12);
});

test('a lift day is done once every exercise has a result', async () => {
  const S = await freshState({ logs: { '2026-12-16': row('done', 6) } });
  assert.equal(dayStatus('2026-12-16'), null);
  const ids = ['db_floor_press', 'db_row', 'db_shoulder_press', 'feet_elev_pushup', 'lateral_raise', 'oh_triceps', 'couch_dips', 'plank'];
  ids.forEach(id => { S.logs['2026-12-16'].ex[id] = { s: 'skip' }; });
  assert.equal(dayStatus('2026-12-16'), 'done');
});

test('the note says what was done last time: the reps logged, else the target', async () => {
  await freshState({ logs: { '2026-12-16': row('done', 6) } });
  assert.equal(after('2026-12-17').why, 'Done on 16 Dec with 6 reps → target 7 reps (+1).');
  await freshState({ logs: { '2026-12-16': row('easy', 6) } });
  assert.match(after('2026-12-17').why, /^Easy on 16 Dec with 6 reps → target 8 reps \(\+2\)\.$/);
  await freshState({ logs: { '2026-12-16': row('hard', 6) } });
  assert.match(after('2026-12-17').why, /^Hard on 16 Dec with 6 reps → same target 6 reps/);
  await freshState({ logs: { '2026-12-16': row('done', 8) } });
  assert.match(after('2026-12-17').why, /^Top of the range hit on 16 Dec with 8 reps → weight up 14 → 16 kg/);
  await freshState({ logs: { '2026-12-16': { type: 'upperA', ex: { db_row: { s: 'done', w: 14 } } } } });
  assert.match(after('2026-12-17').why, /with 6 reps → target 7 reps/);
});
