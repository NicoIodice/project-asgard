import test from 'node:test';
import assert from 'node:assert/strict';
import { decide } from '../../scripts/practice-reminder.mjs';

const at = (h, m = 0) => new Date(2026, 11, 16, h, m);   // local time, 16 Dec 2026

test('decide: nothing before 18:00, the reminder from 18:00 to midnight', () => {
  const base = { serverRunning: false, lastRemindedOn: null };
  assert.equal(decide({ ...base, now: at(7, 30) }), 'too-early');
  assert.equal(decide({ ...base, now: at(17, 59) }), 'too-early');
  assert.equal(decide({ ...base, now: at(18, 0) }), 'remind');
  assert.equal(decide({ ...base, now: at(23, 59) }), 'remind');
  assert.equal(decide({ ...base, now: at(0, 30) }), 'too-early');   // after midnight it is a new day
});

test('decide: the hour can be changed', () => {
  assert.equal(decide({ now: at(17), fromHour: 17, serverRunning: false }), 'remind');
  assert.equal(decide({ now: at(19), fromHour: 20, serverRunning: false }), 'too-early');
});

test('decide: not when the server already runs', () => {
  assert.equal(decide({ now: at(19), serverRunning: true, lastRemindedOn: null }), 'already-running');
});

test('decide: once a day, so a server you closed stays closed', () => {
  assert.equal(decide({ now: at(21), serverRunning: false, lastRemindedOn: '2026-12-16' }), 'already-today');
  assert.equal(decide({ now: at(21), serverRunning: false, lastRemindedOn: '2026-12-15' }), 'remind');
});
