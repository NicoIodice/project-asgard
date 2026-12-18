/* scripts/practice-reminder.mjs: the marker file and the port check, with a stub instead of start-server.bat. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { run, isListening } from '../../scripts/practice-reminder.mjs';

const evening = new Date(2026, 11, 16, 19, 0);

function setup(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'asgard-reminder-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const started = [];
  return { marker: path.join(dir, 'sub', '.last-reminder'), started, launch: port => started.push(port) };
}

/** A port nothing listens on: bind one, note it, close it. */
async function freePort() {
  const srv = net.createServer().listen(0, '127.0.0.1');
  await new Promise(r => srv.once('listening', r));
  const { port } = srv.address();
  await new Promise(r => srv.close(r));
  return port;
}

test('in the evening it starts the server once and records the day', async t => {
  const { marker, started, launch } = setup(t);
  const port = await freePort();
  assert.equal(await run({ now: evening, port, marker, launch }), 'remind');
  assert.deepEqual(started, [port]);
  assert.equal(fs.readFileSync(marker, 'utf8'), '2026-12-16\n');

  assert.equal(await run({ now: new Date(2026, 11, 16, 22), port, marker, launch }), 'already-today');
  assert.equal(await run({ now: new Date(2026, 11, 17, 18, 5), port, marker, launch }), 'remind');
  assert.deepEqual(started, [port, port]);
  assert.equal(fs.readFileSync(marker, 'utf8'), '2026-12-17\n');
});

test('in the morning it does nothing and writes nothing', async t => {
  const { marker, started, launch } = setup(t);
  assert.equal(await run({ now: new Date(2026, 11, 16, 9), port: await freePort(), marker, launch }), 'too-early');
  assert.deepEqual(started, []);
  assert.equal(fs.existsSync(marker), false);
});

test('a server already listening on the port is left alone', async t => {
  const { marker, started, launch } = setup(t);
  const srv = net.createServer(s => s.end()).listen(0, '127.0.0.1');
  await new Promise(r => srv.once('listening', r));
  t.after(() => srv.close());
  const { port } = srv.address();
  assert.equal(await isListening(port), true);
  assert.equal(await run({ now: evening, port, marker, launch }), 'already-running');
  assert.deepEqual(started, []);
  assert.equal(fs.existsSync(marker), false);
});

test('--dry-run only reports', async t => {
  const { marker, started, launch } = setup(t);
  assert.equal(await run({ now: evening, port: await freePort(), marker, launch, dryRun: true }), 'remind');
  assert.deepEqual(started, []);
  assert.equal(fs.existsSync(marker), false);
});
