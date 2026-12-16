/* Test setup: fills D from data/*.json (the browser fetches them; here they are read from disk) and gives every
   test a fresh S built from data/defaults.json. No localStorage and no dev server in Node, so initState() falls
   back to the defaults, exactly like a first visit. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { D } from '../js/data.js';
import { DATA_FILES } from '../js/config.js';
import * as state from '../js/state.js';

export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const readJson = p => JSON.parse(fs.readFileSync(path.join(root, p), 'utf8'));

if (!D.exercises) Object.assign(D, Object.fromEntries(Object.entries(DATA_FILES).map(([k, p]) => [k, readJson(p)])));

/** Fresh state from the defaults, with these keys replaced (e.g. { logs: {...} }). Returns S. */
export async function freshState(over = {}) {
  await state.initState();
  Object.entries(structuredClone(over)).forEach(([k, v]) => {
    state.S[k] = k === 'settings' ? Object.assign(state.S.settings, v) : v;
  });
  return state.S;
}

/** Epoch ms for a local date + time, e.g. at('2026-12-16', '18:00:30'). */
export const at = (d, t = '18:00:00') => new Date(`${d}T${t}`).getTime();
