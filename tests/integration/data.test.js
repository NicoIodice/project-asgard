/* The data files and the progress template as the app sees them. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { freshState, readJson, root } from '../helpers.js';
import { historyRows } from '../../js/domain/history.js';
import { dayStatus } from '../../js/domain/progression.js';
import { serialize } from '../../js/state.js';

test('node scripts/validate.mjs passes', () => {
  const out = execFileSync(process.execPath, ['scripts/validate.mjs'], { cwd: root, encoding: 'utf8' });
  assert.match(out, /^OK:/);
});

test('the progress template loads into the app and reads back as expected', async () => {
  const t = readJson('data/progress.template.json');
  await freshState({ logs: t.logs, body: t.body, overrides: { ...t.overrides } });
  assert.equal(dayStatus('2026-12-02'), 'done');
  assert.equal(dayStatus('2026-12-03'), 'missed');
  const rows = historyRows();
  assert.deepEqual(rows.map(r => r.d), ['2026-12-03', '2026-12-02', '2026-12-01']);
  assert.equal(rows[2].practice.sec, 3300);
  assert.deepEqual(Object.keys(JSON.parse(serialize(t)).logs), Object.keys(t.logs).sort());
});
