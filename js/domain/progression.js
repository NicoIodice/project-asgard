/* Auto-progression engine: replays every log in date order to find the next target for each exercise. */
import { D } from '../data.js';
import { S } from '../state.js';
import { fmt } from '../util/dates.js';
import { dayType, exercisesOn, isDeload } from './plan.js';
import { loadPlan, loadLabel, nextLoad } from './plates.js';

export function initialExerciseState(id) {
  const e = D.exercises[id], sw = S.settings.startWeights[id];
  return { w: (typeof sw === 'number' ? sw : e.w), t: e.r[0], stalls: 0, resets: 0, n: 0, last: null,
    why: 'Starting point — adjust the weight if it feels wrong, then log it.', warn: false };
}

/** A planned weight change (weightChanges in defaults.json / saved state): applies from its date on, reps back to the bottom. */
function applyChange(x, ex, c, d) {
  if (typeof c.w !== 'number' || isNaN(c.w)) return;
  const when = fmt(d, { day: 'numeric', month: 'short' }), dir = c.w < x.w ? 'lowered' : c.w > x.w ? 'raised' : 'set';
  x.w = c.w; x.t = typeof c.t === 'number' ? c.t : ex.r[0]; x.stalls = 0; x.warn = false;
  x.why = `Weight ${dir} to ${loadLabel(ex.t, x.w)} from ${when} — target back to ${x.t}${ex.t === 'time' ? ' s' : ' reps'}, build up from there.`;
}

function applyOutcome(x, ex, e, deload, d) {
  if (!e || !e.s || e.s === 'skip') return;
  if (typeof e.w === 'number' && !isNaN(e.w) && e.w !== x.w) x.w = e.w;
  x.n++; x.last = d; x.warn = false;
  const [lo, hi] = ex.r, step = ex.t === 'time' ? 5 : 1, unit = ex.t === 'time' ? ' s' : ' reps', when = fmt(d, { day: 'numeric', month: 'short' });
  /* Logged reps (or seconds) override the button: fewer than the target counts as missed, more moves the target up to them. */
  const did = typeof e.r === 'number' && !isNaN(e.r) ? e.r : null, target = x.t;
  let s = e.s;
  if ((s === 'done' || s === 'easy' || s === 'hard') && did != null && did < target) s = 'partial';
  /* What was done that day, for the note: the reps (or seconds) logged, else the target (Done without reps = hit it). */
  const got = ` with ${did != null ? did : target}${unit}`;
  if (deload) { x.why = `Deload week (${when}${got}) — no change.`; return; }
  const up = () => {
    if (ex.t === 'time') { x.t = hi; x.why = `Max time reached (${when}${got}) — use the harder version from the cues.`; return; }
    const nw = nextLoad(ex.t, x.w, ex.inc);
    if (ex.t !== 'bw' && !loadPlan(ex.t, nw).ok) {
      x.t = hi; x.warn = true;
      x.why = `Ready for ${nw} kg but your plates can't make it. Stay at ${x.w} kg: lower in 3–4 s and add a 4th set until you buy plates.`;
      return;
    }
    x.why = `Top of the range hit on ${when}${got} → weight up ${x.w} → ${nw} kg, reps back to ${lo}.`;
    x.w = nw; x.t = lo;
  };
  if (s === 'hard') {
    /* Target reached but it was a grind: repeat it (no extra reps, no weight jump) until it moves well. */
    x.stalls = 0;
    if (did != null && did > x.t) x.t = Math.min(hi, did);
    x.why = `Hard on ${when}${got} → same target ${x.t}${unit} next time; add more once it feels smoother.`;
  } else if (s === 'done' || s === 'easy') {
    x.stalls = 0;
    if (did != null && did > x.t) x.t = Math.min(hi, did);
    const jump = s === 'easy' ? 2 * step : step;
    if (x.t >= hi || (s === 'easy' && x.t + jump > hi)) up();
    else { x.t = Math.min(hi, x.t + jump); x.why = `${s === 'easy' ? 'Easy' : 'Done'} on ${when}${got} → target ${x.t}${unit}${s === 'easy' ? ' (+2)' : ' (+1)'}.`; }
  } else if (s === 'partial') {
    x.stalls++;
    if (x.stalls >= 2) {
      x.stalls = 0; x.resets++; x.warn = true;
      if (ex.t === 'bw' || ex.t === 'time') { x.w = ex.t === 'bw' ? Math.max(0, x.w - ex.inc) : 0; x.t = lo; }
      else { const nw = Math.max(2, Math.floor(x.w * 0.9 / 2) * 2); x.w = nw; x.t = lo; }
      x.why = `Missed reps twice in a row (${when}) → reset to ${ex.t === 'time' ? x.t + ' s' : loadLabel(ex.t, x.w)} × ${x.t}. Build back up — you'll pass the old mark.` +
        (x.resets >= 2 ? ' Second reset: check sleep/food, or swap for a similar exercise.' : '');
    } else { x.why = `Missed reps on ${when}${did != null ? ` (${did} of ${target})` : ''} → same weight and target next time (stall 1 of 2).`; x.warn = true; }
  }
}

/** State of every exercise from all logs strictly before beforeISO, plus weight changes dated on or before it. */
export function replay(beforeISO) {
  const st = {}, changes = S.weightChanges || {};
  const dates = new Set([...Object.keys(S.logs).filter(d => d < beforeISO), ...Object.keys(changes).filter(d => d <= beforeISO)]);
  [...dates].sort().forEach(d => {
    Object.entries(changes[d] || {}).forEach(([id, c]) => {
      if (D.exercises[id]) applyChange(st[id] || (st[id] = initialExerciseState(id)), D.exercises[id], c, d);
    });
    if (d >= beforeISO) return;
    const L = S.logs[d];
    if (!L || !L.ex || L.status === 'missed') return;
    const dl = isDeload(d);
    Object.entries(L.ex).forEach(([id, e]) => {
      if (!D.exercises[id]) return;
      const x = st[id] || (st[id] = initialExerciseState(id));
      applyOutcome(x, D.exercises[id], e, dl, d);
    });
  });
  return st;
}

export const stateOf = (st, id) => st[id] || initialExerciseState(id);

/** 'done' | 'missed' | null for a date (a lift day counts as done once every exercise has a result). */
export function dayStatus(d) {
  const L = S.logs[d];
  if (!L) return null;
  if (L.status) return L.status;
  if (L.ex) {
    const ids = exercisesOn(d, L.type || dayType(d));
    if (ids.length && ids.every(id => L.ex[id] && L.ex[id].s)) return 'done';
  }
  return null;
}
