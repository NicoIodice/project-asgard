/* Practice-day reminder. A Windows scheduled task runs this when you log on and when you unlock the laptop
   (scripts/install-reminder.ps1 registers it; see README "Practice reminder"). From 18:00 it starts the local
   server with start-server.bat, which also opens the app, unless the server is already running or the reminder
   already went off today (so closing the server after practice keeps it closed).
   Usage: node scripts/practice-reminder.mjs [--port 8600] [--from 18] [--dry-run] */
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { iso } from '../js/util/dates.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const DEFAULTS = { port: 8600, fromHour: 18 };

/** Whether to start the server now: 'remind', or why not ('too-early' | 'already-running' | 'already-today'). */
export function decide({ now, fromHour = DEFAULTS.fromHour, serverRunning, lastRemindedOn }) {
  if (now.getHours() < fromHour) return 'too-early';
  if (serverRunning) return 'already-running';
  if (lastRemindedOn === iso(now)) return 'already-today';
  return 'remind';
}

/** True when something accepts connections on 127.0.0.1:port (where scripts/serve.py listens). */
export function isListening(port, timeoutMs = 1000) {
  return new Promise(resolve => {
    const sock = net.connect({ host: '127.0.0.1', port });
    const done = ok => { sock.destroy(); resolve(ok); };
    sock.setTimeout(timeoutMs, () => done(false));
    sock.once('connect', () => done(true));
    sock.once('error', () => done(false));
  });
}

/** The file holding the date of the last reminder, next to the progress file (git-ignored local/). */
export const markerPath = () => path.join(process.env.ASGARD_LOCAL_DIR || path.join(ROOT, 'local'), '.last-reminder');

/** start-server.bat in a console window of its own, so it outlives this process and you can stop it with Ctrl+C. */
function startServer(port) {
  if (process.platform !== 'win32') throw new Error('start-server.bat needs Windows; run `npm run serve` instead');
  spawn('cmd.exe', ['/d', '/c', 'start', '"Thor Plan server"', '/d', `"${ROOT}"`, 'start-server.bat', String(port)],
    { windowsVerbatimArguments: true, detached: true, stdio: 'ignore', windowsHide: false }).unref();
}

/** Checks and, when it is time, records today and starts the server. Returns decide()'s answer. */
export async function run({ now = new Date(), port = DEFAULTS.port, fromHour = DEFAULTS.fromHour,
  marker = markerPath(), launch = startServer, dryRun = false } = {}) {
  const lastRemindedOn = fs.existsSync(marker) ? fs.readFileSync(marker, 'utf8').trim() : null;
  const reason = decide({ now, fromHour, serverRunning: await isListening(port), lastRemindedOn });
  if (reason === 'remind' && !dryRun) {
    fs.mkdirSync(path.dirname(marker), { recursive: true });
    fs.writeFileSync(marker, iso(now) + '\n');
    launch(port);
  }
  return reason;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const arg = name => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : undefined; };
  const reason = await run({
    port: Number(arg('--port') ?? DEFAULTS.port),
    fromHour: Number(arg('--from') ?? DEFAULTS.fromHour),
    dryRun: process.argv.includes('--dry-run'),
  });
  console.log(`practice reminder: ${reason}`);
}
