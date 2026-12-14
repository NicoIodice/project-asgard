/* Training history: every logged day up to today (lift days, football, recovery…), with its practice timing
   when it was done in practice mode, and how long each kind of day usually takes. */
import { S } from '../state.js';
import { TODAY } from '../util/dates.js';
import { dayType, dayTypeOf, exercisesOn, isDeload, swappedFrom } from './plan.js';
import { dayStatus } from './progression.js';

/** Results that count as done (Skipped does not). */
export const DONE = new Set(['done', 'easy', 'hard', 'partial']);

/** A duration within ±BAND of the day type's average counts as "usual". */
export const BAND = 0.10;

/** Logged days, newest first: { d, type, kind, status, practice, done, skip, total, note, deload, swapped }. */
export function historyRows() {
  return Object.keys(S.logs).filter(d => d <= TODAY).sort().reverse().map(d => {
    const L = S.logs[d] || {}, type = L.type || dayType(d), kind = dayTypeOf(type).kind;
    const ex = L.ex || {}, ids = kind === 'lift' ? exercisesOn(d, type) : [];
    const status = dayStatus(d);
    if (!status && !L.practice && !ids.some(id => ex[id] && ex[id].s) && !L.note) return null;   // nothing worth listing
    return {
      d, type, kind, status, practice: L.practice || null, note: L.note || '',
      done: ids.filter(id => ex[id] && DONE.has(ex[id].s)).length,
      skip: ids.filter(id => ex[id] && ex[id].s === 'skip').length,
      total: ids.length, ids, ex, deload: isDeload(d), swapped: swappedFrom(d)
    };
  }).filter(Boolean);
}

/** Practice length per day type: { type: { n, avg, min, max } } (seconds). */
export function durationStats(rows = historyRows()) {
  const out = {};
  rows.forEach(r => {
    const sec = r.practice && r.practice.sec;
    if (!(sec > 0)) return;
    const o = out[r.type] || (out[r.type] = { n: 0, total: 0, min: Infinity, max: 0 });
    o.n++; o.total += sec; o.min = Math.min(o.min, sec); o.max = Math.max(o.max, sec);
  });
  Object.values(out).forEach(o => { o.avg = Math.round(o.total / o.n); });
  return out;
}

/** Where a practice length sits against its day type's average:
    { band: 'usual' | 'long' | 'short' | 'first', diff (s), pct } — 'first' while there is nothing to compare with. */
export function durationBand(sec, stat) {
  if (!(sec > 0) || !stat || stat.n < 2) return { band: 'first', diff: 0, pct: 0 };
  const diff = sec - stat.avg, pct = diff / stat.avg;
  return { band: pct > BAND ? 'long' : pct < -BAND ? 'short' : 'usual', diff, pct };
}
