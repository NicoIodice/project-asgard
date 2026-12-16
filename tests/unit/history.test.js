import test from 'node:test';
import assert from 'node:assert/strict';
import { freshState } from '../helpers.js';
import { durationBand, durationStats, historyRows } from '../../js/domain/history.js';

const practice = sec => ({ start: 0, end: sec * 1000, sec, work: 0, rest: 0, sets: 0 });

test('within ±10 % of the day type average is usual; beyond is long / short', () => {
  const stat = { n: 3, avg: 3600 };
  assert.equal(durationBand(3960, stat).band, 'usual');   // exactly +10 %
  assert.equal(durationBand(3961, stat).band, 'long');
  assert.equal(durationBand(3240, stat).band, 'usual');
  assert.equal(durationBand(3239, stat).band, 'short');
  assert.equal(durationBand(3000, { n: 1, avg: 3600 }).band, 'first');   // nothing to compare with yet
});

test('average, fastest and slowest practice per day type', async () => {
  await freshState({ logs: {
    '2026-12-02': { type: 'upperA', practice: practice(3000) },
    '2026-12-09': { type: 'upperA', practice: practice(3600) },
    '2026-12-11': { type: 'upperB', practice: practice(3500) }
  } });
  const s = durationStats();
  assert.deepEqual([s.upperA.n, s.upperA.avg, s.upperA.min, s.upperA.max], [2, 3300, 3000, 3600]);
  assert.equal(s.upperB.n, 1);
});

test('history lists logged days up to today, newest first, and leaves out empty logs and future days', async () => {
  await freshState({ logs: {
    '2026-12-01': { type: 'upperA', ex: { db_row: { s: 'done', w: 14, r: 6 } } },
    '2026-12-07': { type: 'football', status: 'done' },
    '2026-12-08': { type: 'upperA', ex: {} },
    '2099-01-01': { type: 'football', status: 'done' }
  } });
  const rows = historyRows();
  assert.deepEqual(rows.map(r => r.d), ['2026-12-07', '2026-12-01']);
  assert.equal(rows[1].done, 1);
});
