import test from 'node:test';
import assert from 'node:assert/strict';
import { freshState } from '../helpers.js';
import { dayExercises, dayType, exercisesOn, isDeload, swappedFrom, weekNo } from '../../js/domain/plan.js';

test('day type comes from the weekly template unless the day was changed', async () => {
  const S = await freshState();
  assert.equal(dayType('2026-12-17'), S.settings.template[3]);   // Thursday
  S.overrides['2026-12-17'] = 'core';
  assert.equal(dayType('2026-12-17'), 'core');
});

test('equipment flags pick the exercise variant', async () => {
  await freshState({ settings: { hasBench: false } });
  assert.equal(dayExercises('upperA')[0], 'db_floor_press');
  await freshState({ settings: { hasBench: true } });
  assert.equal(dayExercises('upperA')[0], 'db_bench_press');
});

test('a changed exercise list keeps the old one for past days ("history" in day-types.json)', async () => {
  await freshState();
  assert.ok(!exercisesOn('2026-12-11', 'core').includes('mountain_climber'));
  assert.ok(exercisesOn('2026-12-12', 'core').includes('mountain_climber'));
});

test('a leg day swapped to the knee-rest day knows what it replaced', async () => {
  const S = await freshState();
  S.overrides['2026-12-17'] = 'core';
  assert.equal(swappedFrom('2026-12-17'), 'lowerA');
  assert.equal(swappedFrom('2026-12-16'), null);
});

test('weeks count from the plan start; deload weeks come from phases.json', async () => {
  await freshState();
  assert.equal(weekNo('2026-11-30'), 1);
  assert.equal(weekNo('2026-12-16'), 3);
  assert.equal(isDeload('2026-12-16'), false);
  assert.equal(isDeload('2027-01-06'), true);   // week 6
});
