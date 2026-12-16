/* Persistent user state (settings, logs, overrides, body entries) in localStorage. S is a live binding.
   Served by scripts/serve.py, the state is also mirrored to local/progress.json (git-ignored) through its
   /__progress endpoint: the newer of the two (savedAt, ms) wins at startup, and every save writes the file.
   Anywhere else (GitHub Pages, plain http.server) there is no endpoint and only localStorage is used. */
import { STORAGE_KEY, PROGRESS_URL } from './config.js';
import { D } from './data.js';

export let S = null;

export const defaults = () => structuredClone(D.defaults);

function load() {
  try {
    const r = localStorage.getItem(STORAGE_KEY);
    if (r) {
      /* def stays untouched (out is a separate copy), so the default day swaps and weight changes shipped in
         defaults.json merge under the saved ones instead of being replaced by them. */
      const o = JSON.parse(r), def = defaults();
      const out = Object.assign(defaults(), o);
      out.settings = Object.assign(defaults().settings, o.settings || {});
      out.settings.plates = Object.assign(defaults().settings.plates, (o.settings || {}).plates || {});
      if (!out.settings.heightSet) { out.settings.height = 168; out.settings.heightSet = true; }
      out.logs = o.logs || {}; out.overrides = Object.assign(def.overrides || {}, o.overrides || {}); out.body = o.body || def.body;
      out.weightChanges = Object.assign(def.weightChanges || {}, o.weightChanges || {});
      /* A corrected plate inventory in defaults.json (higher settings.platesRev) replaces the saved one, once. */
      if (Number((o.settings || {}).platesRev || 0) < Number(def.settings.platesRev || 0)) {
        out.settings.plates = { ...def.settings.plates };
        out.settings.platesRev = def.settings.platesRev;
      }
      return out;
    }
  } catch (e) { /* corrupted or blocked storage: start from defaults */ }
  return defaults();
}

/* ---------- deterministic JSON (backup export and local/progress.json) ---------- */
/** Top-level keys in this order; logs, overrides and weightChanges by date; body entries by date. */
const KEY_ORDER = ['v', 'savedAt', 'settings', 'overrides', 'weightChanges', 'logs', 'body', 'session'];
const byKey = o => Object.fromEntries(Object.keys(o || {}).sort().map(k => [k, o[k]]));

/** The state as text, always in the same shape, so the file diffs cleanly and anyone (or any tool) writing it by
    hand can follow data/progress.template.json. */
export function serialize(o) {
  const out = {};
  KEY_ORDER.forEach(k => { if (k in o) out[k] = o[k]; });
  Object.keys(o).filter(k => !KEY_ORDER.includes(k)).sort().forEach(k => { out[k] = o[k]; });
  out.overrides = byKey(o.overrides); out.weightChanges = byKey(o.weightChanges); out.logs = byKey(o.logs);
  out.body = [...(o.body || [])].sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : 0));
  return JSON.stringify(out, null, 1) + '\n';
}

/* ---------- local/progress.json (only with scripts/serve.py) ---------- */
let fileSync = false, pushTimer = null;

function pushFile(now = false) {
  if (!fileSync || !S) return;
  clearTimeout(pushTimer);
  const send = () => fetch(PROGRESS_URL, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: serialize(S) })
    .catch(() => { /* server stopped: localStorage still has everything */ });
  if (now) send(); else pushTimer = setTimeout(send, 400);
}

const readLocal = () => { try { return JSON.parse(localStorage.getItem(STORAGE_KEY)); } catch (e) { return null; } };

/** Before initState: reads local/progress.json if the dev server offers it and keeps whichever copy is newer.
    Returns true when the browser's copy is newer (initState then writes it to the file). */
async function syncFromFile() {
  let res = null;
  try { res = await fetch(PROGRESS_URL, { cache: 'no-store' }); } catch (e) { return false; }
  if (!res.headers.get('X-Progress-File')) return false;   // not scripts/serve.py: localStorage only
  fileSync = true;
  let file = null;
  if (res.ok) { try { file = await res.json(); } catch (e) { file = null; } }
  const local = readLocal(), fAt = Number(file && file.savedAt) || 0, lAt = Number(local && local.savedAt) || 0;
  if (file && file.settings && (!local || fAt > lAt)) { localStorage.setItem(STORAGE_KEY, JSON.stringify(file)); return false; }
  return !!(local && local.settings && (!file || lAt > fAt));
}

export async function initState() {
  const push = await syncFromFile();
  S = load();
  if (push) pushFile(true);
}
export function save() {
  if (S) S.savedAt = Date.now();
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(S)); } catch (e) { /* storage full or blocked */ }
  pushFile();
}
export function resetState() { S = defaults(); save(); }
/** Replace everything with an imported backup. Throws if the object is not a backup. */
export function importState(o) {
  if (!o || !o.settings) throw new Error('Not a backup file');
  localStorage.setItem(STORAGE_KEY, JSON.stringify(o));
  S = load();
  save();
}
