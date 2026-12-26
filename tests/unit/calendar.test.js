import test from 'node:test';
import assert from 'node:assert/strict';
import '../helpers.js';
import { addMonths } from '../../js/ui/calendar.js';

test('addMonths: same day, the last one in a shorter month, across years', () => {
  assert.equal(addMonths('2026-12-16', 1), '2027-01-16');
  assert.equal(addMonths('2027-01-31', 1), '2027-02-28');
  assert.equal(addMonths('2028-03-31', -1), '2028-02-29');
  assert.equal(addMonths('2027-01-05', -1), '2026-12-05');
});
