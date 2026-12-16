import test from 'node:test';
import assert from 'node:assert/strict';
import { addDays, diffDays, mondayOf, weekdayIndex, iso, parse } from '../../js/util/dates.js';

test('addDays crosses months, years and DST changes', () => {
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(addDays('2027-03-01', -1), '2027-02-28');
  assert.equal(addDays('2027-03-27', 2), '2027-03-29');   // last Sunday of March: clocks go forward in Europe
  assert.equal(addDays('2027-10-30', 2), '2027-11-01');   // and back
});

test('diffDays counts calendar days, also across DST', () => {
  assert.equal(diffDays('2027-03-27', '2027-03-29'), 2);
  assert.equal(diffDays('2026-12-16', '2026-12-09'), -7);
});

test('weeks start on Monday', () => {
  assert.equal(mondayOf('2026-12-16'), '2026-12-14');
  assert.equal(mondayOf('2026-12-14'), '2026-12-14');
  assert.equal(weekdayIndex('2026-12-20'), 6);   // Sunday
});

test('iso and parse are inverse in local time', () => {
  assert.equal(iso(parse('2027-02-28')), '2027-02-28');
});
