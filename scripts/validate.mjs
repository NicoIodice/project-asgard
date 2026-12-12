#!/usr/bin/env node
/* Sanity-checks every JSON file under data/ (run: node scripts/validate.mjs).
   Catches: invalid JSON, unknown muscle / exercise ids, missing exercise fields, bad phase ranges,
   {{placeholders}} in content.json that the views do not fill. Exit code 1 on any problem. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => JSON.parse(fs.readFileSync(path.join(root, p), 'utf8'));
const errors = [];
const err = (m) => errors.push(m);

// 1) every JSON file parses
for (const f of fs.readdirSync(path.join(root, 'data'))) {
  if (!f.endsWith('.json')) continue;
  try { read(`data/${f}`); } catch (e) { err(`data/${f}: invalid JSON (${e.message})`); }
}
if (errors.length) { console.error(errors.join('\n')); process.exit(1); }

const muscles = read('data/muscles.json');
const exercises = read('data/exercises.json');
const dayTypes = read('data/day-types.json');
const phases = read('data/phases.json');
const bodyMap = read('data/body-map.json');
const defaults = read('data/defaults.json');
const content = read('data/content.json');
const mobility = read('data/mobility.json');

// 2) exercises
const TYPES = ['db2', 'db1', 'bar', 'bw', 'time'];
for (const [id, e] of Object.entries(exercises)) {
  for (const k of ['n', 't', 'r', 's', 'w', 'inc', 'p', 'x', 'c']) if (e[k] == null) err(`exercises.json ${id}: missing "${k}"`);
  if (!TYPES.includes(e.t)) err(`exercises.json ${id}: unknown type "${e.t}"`);
  if (e.rest != null) err(`exercises.json ${id}: "rest" is no longer used — rest times are in Settings (mark heavy lifts with "heavy": true, or set a minimum with "restMin")`);
  if (e.restMin != null && !(typeof e.restMin === 'number' && e.restMin > 0)) err(`exercises.json ${id}: "restMin" must be a positive number of seconds`);
  if (e.heavy != null && typeof e.heavy !== 'boolean') err(`exercises.json ${id}: "heavy" must be true or false`);
  if (!Array.isArray(e.r) || e.r.length !== 2 || e.r[0] > e.r[1]) err(`exercises.json ${id}: "r" must be [min, max]`);
  for (const m of [...(e.p || []), ...(e.x || [])]) if (!muscles[m]) err(`exercises.json ${id}: unknown muscle "${m}"`);
  for (const img of e.images || []) if (!fs.existsSync(path.join(root, img))) err(`exercises.json ${id}: missing image ${img} (run node scripts/fetch-images.mjs)`);
}

// 2b) mobility routine
for (const [id, m] of Object.entries(mobility)) {
  for (const k of ['n', 'd']) if (!m[k]) err(`mobility.json ${id}: missing "${k}"`);
  if (m.imgSrc && !m.images) err(`mobility.json ${id}: "imgSrc" needs "images"`);
  for (const img of m.images || []) if (!fs.existsSync(path.join(root, img))) err(`mobility.json ${id}: missing image ${img} (run node scripts/fetch-images.mjs)`);
}

// 3) body map muscles
for (const [view, list] of Object.entries(bodyMap.views)) {
  for (const part of list) for (const m of part.muscles) if (!muscles[m]) err(`body-map.json ${view}/${part.name}: unknown muscle "${m}"`);
}

// 4) day types
for (const [id, t] of Object.entries(dayTypes)) {
  for (const k of ['name', 'short', 'icon', 'kind']) if (!t[k]) err(`day-types.json ${id}: missing "${k}"`);
  for (const x of t.exercises || []) {
    const ids = typeof x === 'string' ? [x] : [x.yes, x.no];
    if (typeof x !== 'string' && !['hasBar', 'hasBench'].includes(x.flag)) err(`day-types.json ${id}: unknown flag "${x.flag}"`);
    for (const e of ids) if (!exercises[e]) err(`day-types.json ${id}: unknown exercise "${e}"`);
  }
  let prev = '';
  for (const h of t.history || []) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(h.until || '')) err(`day-types.json ${id}: history "until" must be YYYY-MM-DD`);
    else if (h.until <= prev) err(`day-types.json ${id}: history must be oldest first`);
    prev = h.until || prev;
    if (!Array.isArray(h.exercises) || !h.exercises.length) err(`day-types.json ${id}: history ${h.until} needs an "exercises" list`);
    for (const x of h.exercises || []) for (const e of typeof x === 'string' ? [x] : [x.yes, x.no]) if (!exercises[e]) err(`day-types.json ${id}: history ${h.until} unknown exercise "${e}"`);
  }
  if (t.kind === 'lift' && !(Array.isArray(t.warmup) && t.warmup.length)) err(`day-types.json ${id}: lift day needs a "warmup" list`);
  if (t.minPerSet != null && !(typeof t.minPerSet === 'number' && t.minPerSet > 0)) err(`day-types.json ${id}: "minPerSet" must be a positive number`);
  for (const r of t.replaces || []) {
    if (!dayTypes[r]) err(`day-types.json ${id}: replaces unknown day type "${r}"`);
    else if (r === id) err(`day-types.json ${id}: cannot replace itself`);
  }
  if (t.replaces && !t.swapPrompt) err(`day-types.json ${id}: "replaces" needs a "swapPrompt"`);
}
if (new Date(defaults.settings.start + 'T00:00:00Z').getUTCDay() !== 1) err(`defaults.json: settings.start ${defaults.settings.start} must be a Monday`);
for (const t of defaults.settings.template) if (!dayTypes[t]) err(`defaults.json: template uses unknown day type "${t}"`);
for (const [d, t] of Object.entries(defaults.overrides || {})) if (!dayTypes[t]) err(`defaults.json: override ${d} uses unknown day type "${t}"`);
for (const [d, list] of Object.entries(defaults.weightChanges || {})) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) err(`defaults.json: weightChanges date "${d}" must be YYYY-MM-DD`);
  for (const [id, c] of Object.entries(list)) {
    if (!exercises[id]) err(`defaults.json: weightChanges ${d} unknown exercise "${id}"`);
    if (typeof c.w !== 'number' || c.w < 0) err(`defaults.json: weightChanges ${d} ${id} needs a weight "w" (kg)`);
    if (c.t != null && !(Number.isInteger(c.t) && c.t > 0)) err(`defaults.json: weightChanges ${d} ${id} target "t" must be a positive whole number`);
  }
}
if (defaults.settings.dbPairs != null && !(Array.isArray(defaults.settings.dbPairs) && defaults.settings.dbPairs.every(n => n > 0))) err('defaults.json: settings.dbPairs must be a list of kg values');
if (!(defaults.settings.beepLead >= 0)) err('defaults.json: settings.beepLead must be 0 or more seconds');
if (!(defaults.settings.warmupMin > 0)) err('defaults.json: settings.warmupMin must be a positive number of minutes');
for (const k of ['restSet', 'restHeavy', 'restEx']) if (!(defaults.settings[k] > 0)) err(`defaults.json: settings.${k} must be a positive number of seconds`);

// 5) phases: contiguous, covering weeks 1..totalWeeks, deloads inside the range
let next = 1;
for (const p of phases.phases) {
  if (p.from !== next) err(`phases.json ${p.id}: starts at week ${p.from}, expected ${next}`);
  next = p.to + 1;
}
if (next - 1 !== phases.totalWeeks) err(`phases.json: phases end at week ${next - 1} but totalWeeks is ${phases.totalWeeks}`);
for (const w of phases.deloadWeeks) if (w < 1 || w > phases.totalWeeks) err(`phases.json: deload week ${w} outside 1..${phases.totalWeeks}`);

// 6) content placeholders
const known = new Set(['prot', 'height', 'maxDb', 'maxBar']);
for (const [k, html] of Object.entries(content)) {
  for (const m of html.matchAll(/\{\{(\w+)\}\}/g)) if (!known.has(m[1])) err(`content.json ${k}: unknown placeholder {{${m[1]}}}`);
}

if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
console.log(`OK: ${Object.keys(exercises).length} exercises, ${Object.keys(mobility).length} mobility moves, ${Object.keys(dayTypes).length} day types, ${phases.phases.length} phases.`);
