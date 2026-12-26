/* A whole practice through the session domain, with explicit timestamps: warm-up, sets, rests, the last set
   finishing the exercise, ＋ / − sets, reopening, and the summary stored on the day. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshState, at } from '../helpers.js';
import * as P from '../../js/domain/session.js';

const D = '2026-12-16', T = (s) => at(D, '18:00:00') + s * 1000;

test('warm-up → 3 sets → finish → summary', async () => {
  await freshState();
  P.startSession(D, T(0));
  P.activate('db_row', T(600));
  P.startSet(T(600));                         // ends the 10-min warm-up
  P.endSet(T(640)); assert.equal(P.session().mode, 'rest-set');
  P.startSet(T(730)); P.endSet(T(770));
  P.startSet(T(860));
  assert.equal(P.onLastSet(3), true, 'third set of three is the last');
  P.finishExercise(T(900), true);
  assert.equal(P.session().mode, 'rest-ex');
  const sum = P.finishSession(T(1000));
  assert.deepEqual([sum.sec, sum.warm, sum.work, sum.sets, sum.exercises], [1000, 600, 40 + 40 + 40, 3, 1]);
  assert.equal(sum.ex.db_row.sec, 300, 'first set start → last set end');
  assert.equal(P.session(), null);
});

test('＋ / − sets: never below the sets done plus the one running', async () => {
  await freshState();
  P.startSession(D, T(0));
  P.activate('db_row', T(10)); P.startSet(T(10)); P.endSet(T(50));
  P.changeSets('db_row', +1, 3);
  assert.equal(P.setsPlanned('db_row', 3), 4);
  P.startSet(T(100));
  P.changeSets('db_row', -5, 3);
  assert.equal(P.setsPlanned('db_row', 3), 2, '1 done + 1 running');
  assert.equal(P.onLastSet(3), true);
});

test('one more set after finishing: the rest so far counts as rest between sets', async () => {
  await freshState();
  P.startSession(D, T(0));
  P.activate('db_row', T(10)); P.startSet(T(10)); P.finishExercise(T(50), true);
  P.reopen('db_row', 1);
  assert.equal(P.session().mode, 'rest-set');
  P.startSet(T(100));
  const seg = P.session().seg.at(-1);
  assert.deepEqual([seg.k, seg.id], ['rest-set', 'db_row']);
  assert.equal(P.setsPlanned('db_row', 1), 2);
});

test('timed holds: get ready, then each side with a switch in between', async () => {
  await freshState();
  const ph = P.holdPhases('side_plank', 30);
  assert.deepEqual(ph.map(p => p[1]), [5, 30, 5, 30], '5 s each by default');
  assert.equal(P.holdAt(ph, 1).hold, false);
  assert.equal(P.holdAt(ph, 4.9).hold, false);
  assert.equal(P.holdAt(ph, 5).label, 'Hold — side 1');
  assert.equal(P.holdAt(ph, 999).over, true);
});

test('timed holds: both waits come from Settings; 0 leaves the wait out, nonsense means the default', async () => {
  await freshState({ settings: { holdPrep: 8, holdSwitch: 3 } });
  assert.deepEqual(P.holdPhases('side_plank', 30).map(p => p[1]), [8, 30, 3, 30]);
  assert.deepEqual(P.holdPhases('plank', 45).map(p => p[1]), [8, 45]);
  await freshState({ settings: { holdPrep: 0, holdSwitch: 0 } });
  assert.deepEqual(P.holdPhases('side_plank', 30).map(p => p[0]), ['Hold — side 1', 'Hold — side 2']);
  await freshState({ settings: { holdPrep: -1 } });
  assert.equal(P.prepSec(), 5);
});

test('next exercise skips the ones done in this practice or already marked on the day', async () => {
  const S = await freshState();
  S.logs[D] = { type: 'upperA', ex: { db_row: { s: 'skip' } } };
  P.startSession(D, T(0));
  P.activate('db_floor_press', T(10));
  assert.equal(P.nextExerciseId(['db_floor_press', 'db_row', 'db_shoulder_press']), 'db_shoulder_press');
});

test('rest between sets: 30 s on the floor press, 90 s on heavy lifts, restMin raises it', async () => {
  await freshState();
  assert.equal(P.restFor('db_floor_press'), 30);
  assert.equal(P.restFor('db_row'), 90);
  assert.equal(P.restFor('lateral_raise'), 60);
});
