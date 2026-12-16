import test from 'node:test';
import assert from 'node:assert/strict';
import { freshState } from '../helpers.js';
import { serialize } from '../../js/state.js';

test('serialize: fixed key order, logs and body sorted by date, same content', async () => {
  const S = await freshState({
    logs: { '2026-12-09': { type: 'recovery', status: 'done' }, '2026-12-01': { type: 'football', status: 'done' } },
    body: [{ d: '2026-12-14', kg: 67 }, { d: '2026-11-23', kg: 66 }]
  });
  S.savedAt = 123;
  const text = serialize(S), o = JSON.parse(text);
  assert.deepEqual(Object.keys(o).slice(0, 8), ['v', 'savedAt', 'settings', 'overrides', 'weightChanges', 'logs', 'body', 'session']);
  assert.deepEqual(Object.keys(o.logs), ['2026-12-01', '2026-12-09']);
  assert.deepEqual(o.body.map(b => b.d), ['2026-11-23', '2026-12-14']);
  assert.equal(S.body[0].d, '2026-12-14', 'the state itself is not reordered');
  assert.equal(serialize(o), text, 'serializing twice gives the same text');
});
