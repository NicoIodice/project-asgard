/* Persistent user state (settings, logs, overrides, body entries) in localStorage. S is a live binding. */
import { STORAGE_KEY } from './config.js';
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

export const initState = () => { S = load(); };
export function save() { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(S)); } catch (e) { /* storage full or blocked */ } }
export function resetState() { S = defaults(); save(); }
/** Replace everything with an imported backup. Throws if the object is not a backup. */
export function importState(o) {
  if (!o || !o.settings) throw new Error('Not a backup file');
  localStorage.setItem(STORAGE_KEY, JSON.stringify(o));
  S = load();
}
