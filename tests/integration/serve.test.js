/* scripts/serve.py: the /__progress endpoint writes the progress file (here in a temp folder, never local/). */
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn, execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { root } from '../helpers.js';

const python = ['python', 'python3', 'py'].find(c => { try { execFileSync(c, ['--version'], { stdio: 'ignore' }); return true; } catch { return false; } });

test('GET / PUT /__progress', { skip: !python && 'Python not found' }, async t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'asgard-'));
  const port = 20000 + Math.floor(Math.random() * 20000);
  const srv = spawn(python, ['scripts/serve.py', String(port)], { cwd: root, env: { ...process.env, ASGARD_LOCAL_DIR: dir }, stdio: 'ignore' });
  t.after(() => { srv.kill(); fs.rmSync(dir, { recursive: true, force: true }); });
  const url = `http://127.0.0.1:${port}/__progress`;
  let res;
  for (let i = 0; i < 50 && !res; i++) { try { res = await fetch(url); } catch { await new Promise(r => setTimeout(r, 100)); } }
  assert.ok(res, 'server did not start');
  assert.equal(res.status, 404);
  assert.equal(res.headers.get('x-progress-file'), '1');

  const bad = await fetch(url, { method: 'PUT', body: '{"no":"settings"}' });
  assert.equal(bad.status, 400);
  const body = JSON.stringify({ v: 1, savedAt: 1, settings: {}, logs: {}, body: [] });
  assert.equal((await fetch(url, { method: 'PUT', body })).status, 204);
  assert.equal(fs.readFileSync(path.join(dir, 'progress.json'), 'utf8'), body);
  assert.equal(await (await fetch(url)).text(), body);

  await fetch(url, { method: 'PUT', body: body.replace('"savedAt":1', '"savedAt":2') });
  assert.equal(fs.readdirSync(path.join(dir, 'backups')).length, 1, 'the previous copy is kept once a day');
});
