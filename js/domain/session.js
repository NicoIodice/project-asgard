/* Practice session: a stopwatch flow for one workout day. Stored in S.session so a reload keeps it running.

   mode: 'warmup'   the warm-up (exercise 0): starts with the practice, counts down from Settings → warm-up
                    minutes, ends when the first set of any exercise starts
         'idle'     nothing running (waiting for you to press something)
         'work'     a set is running (a timed hold also carries s.hold: its get-ready / hold phases)
         'rest-set' resting between two sets of the same exercise (starts by itself when a set ends)
         'rest-ex'  resting between exercises (starts by itself on "Finish exercise" unless it was the last
                    one, ends when the next exercise's first set starts)
   Moving on is always a button press: rests start on their own; a set starts when you press Start set, Next
   exercise or Start this exercise (an exercise without sets yet), never on its own.
   Every set and rest is kept as a segment { k, id, s, e } (ms timestamps), so the clocks stay correct
   when the tab is in the background or the page is reloaded, and the day keeps a log of each activity. */
import { D } from '../data.js';
import { S } from '../state.js';
import { exercisesOn, isDeload } from './plan.js';

export const session = () => S.session || null;

/** Rest between sets in seconds: Settings (heavy lifts, exercises.json "heavy", have their own), raised to the
    exercise's "restMin" when it has one. */
export function restFor(id) {
  const e = D.exercises[id] || {};
  const base = Number(e.heavy ? S.settings.restHeavy : S.settings.restSet) || 30;
  return Math.max(base, Number(e.restMin) || 0);
}
export const restExSec = () => Number(S.settings.restEx) || 120;
export const warmupSec = () => Math.round((Number(S.settings.warmupMin) || 10) * 60);
/** Id of the warm-up in the segment log (it is "exercise 0", not an exercise of exercises.json). */
export const WARMUP = 'warmup';
/** 30 -> '30 s', 90 -> '90 s', 120 -> '2 min', 150 -> '2:30 min' */
export const restLabel = sec => sec >= 120 && sec % 60 === 0 ? `${sec / 60} min` : sec > 120 ? `${clock(sec)} min` : `${sec} s`;

/** Target of the countdown that is running (a rest or the warm-up), or 0. */
export function restTarget(s = session()) {
  if (!s) return 0;
  if (s.mode === 'warmup') return warmupSec();
  if (s.mode === 'rest-set') return restFor(s.segId || s.ex);
  if (s.mode === 'rest-ex') return restExSec();
  return 0;
}

/* ---------- timed holds (plank, side plank) ---------- */
const secs = (v, def) => (Number.isFinite(v) && v >= 0 ? v : def);
/** Seconds to get into position after pressing Start set, before the hold countdown begins (Settings; 0 = none). */
export const prepSec = () => secs(S.settings.holdPrep, 5);
/** Seconds to change sides between the two holds of a per-side exercise, e.g. side plank (Settings; 0 = none). */
export const switchSec = () => secs(S.settings.holdSwitch, 5);

/** Phases of one set of a timed exercise: [[label, sec, isHold], …]. Per-side holds count down each side,
    with switchSec() to change sides in between; a wait of 0 s has no phase. null for exercises that are not timed. */
export function holdPhases(id, target) {
  const ex = D.exercises[id];
  if (!ex || ex.t !== 'time' || !(target > 0)) return null;
  const holds = ex.each
    ? [[`Hold — ${ex.each} 1`, target, true], [`Switch ${ex.each}`, switchSec(), false], [`Hold — ${ex.each} 2`, target, true]]
    : [['Hold', target, true]];
  return [['Get ready', prepSec(), false], ...holds].filter(([, len]) => len > 0);
}

/** Where a hold is after `sec` seconds: { i, label, left, hold, over } (over: every phase has run out). */
export function holdAt(phases, sec) {
  let t = 0;
  for (let i = 0; i < phases.length; i++) {
    const [label, len, hold] = phases[i];
    if (sec < t + len) return { i, label, left: Math.ceil(t + len - sec), hold, over: false };
    t += len;
  }
  return { i: phases.length - 1, label: phases[phases.length - 1][0], left: 0, hold: true, over: true };
}

/* ---------- state changes ---------- */
const entry = (s, id) => s.log[id] || (s.log[id] = { first: null, end: null, done: false, sets: [] });

/** Close whatever is running (adds to the work / rest totals and the segment log) and go back to 'idle'. */
function closeSegment(s, now) {
  const sec = Math.max(0, Math.round((now - s.since) / 1000));
  if (s.mode === 'work') { s.work += sec; entry(s, s.ex).sets.push({ s: s.since, e: now }); }
  else if (s.mode === 'rest-set' || s.mode === 'rest-ex') s.rest += sec;
  else if (s.mode === 'warmup') s.warm = (s.warm || 0) + sec;
  /* A rest you skip straight past (e.g. Finish exercise right after the last set) is not worth a log line. */
  if (s.mode === 'work' || (s.mode !== 'idle' && now - s.since >= 2000)) (s.seg || (s.seg = [])).push({ k: s.mode, id: s.segId || s.ex, s: s.since, e: now });
  s.mode = 'idle';
  s.since = now;
  delete s.hold;
}

function begin(s, mode, now) { s.mode = mode; s.since = now; s.segId = s.ex; }

/** A practice starts with the warm-up countdown. */
export function startSession(d, now = Date.now()) {
  S.session = { d, start: now, ex: null, mode: 'warmup', since: now, segId: WARMUP, work: 0, rest: 0, warm: 0, log: {}, seg: [] };
}

/** Make an exercise the active one. The warm-up and a rest between exercises keep running (they lead into this
    one; its first set ends them). Leaving an exercise that has sets for another one finishes it. */
export function activate(id, now = Date.now()) {
  const s = S.session; if (!s) return;
  if ((s.mode !== 'rest-ex' && s.mode !== 'warmup') || !id) closeSegment(s, now);
  const prev = s.ex && s.ex !== id ? s.log[s.ex] : null;
  if (prev && prev.sets.length && !prev.done) { prev.done = true; prev.end = lastSetEnd(prev); }
  s.ex = id;
}

/** An exercise not started in this practice yet (no sets, not finished): picking it starts its first set. */
export const notStarted = id => { const l = S.session && S.session.log[id]; return !l || (!l.done && !l.sets.length); };

/** Starts a set of the active exercise. hold: holdPhases() of a timed exercise, so its countdown and alarm run. */
export function startSet(now = Date.now(), hold = null) {
  const s = S.session; if (!s || !s.ex) return;
  closeSegment(s, now);
  const l = entry(s, s.ex);
  if (l.first == null) l.first = now;
  l.done = false; l.end = null;
  begin(s, 'work', now);
  if (hold) s.hold = hold;
}

/** Ends the running set and starts the rest between sets. */
export function endSet(now = Date.now()) {
  const s = S.session; if (!s || s.mode !== 'work') return;
  closeSegment(s, now);
  begin(s, 'rest-set', now);
}

/** kind: 'rest-set' (between sets) or 'rest-ex' (before the next exercise). */
export function startRest(kind, now = Date.now()) {
  const s = S.session; if (!s || !s.ex) return;
  closeSegment(s, now);
  begin(s, kind, now);
}

/* ---------- sets planned for an exercise in this practice ---------- */
/** Sets the plan gives an exercise on its day (2 in a deload week). */
export const baseSets = (d, id) => (isDeload(d) ? 2 : (D.exercises[id] || {}).s || 3);
/** Sets planned in this practice: the plan's, unless changed with ＋ / − (s.log[id].plan). */
export function setsPlanned(id, base, s = session()) {
  const l = s && s.log[id];
  return l && l.plan > 0 ? l.plan : base;
}
/** ＋ / − on the set count, any time (before the first set, during a set or a rest). Never below the sets already
    done (plus the one running), never below 1. */
export function changeSets(id, delta, base) {
  const s = S.session; if (!s) return;
  const l = entry(s, id), running = s.ex === id && s.mode === 'work' ? 1 : 0;
  l.plan = Math.max(1, l.sets.length + running, setsPlanned(id, base, s) + delta);
}
/** True while the running set is the last one planned: ending it finishes the exercise. */
export function onLastSet(base, s = session()) {
  if (!s || !s.ex || s.mode !== 'work') return false;
  return entry(s, s.ex).sets.length + 1 >= setsPlanned(s.ex, base, s);
}
/** One more set on a finished exercise (changed your mind during the rest before the next one): it becomes the
    active, unfinished exercise again with one more set planned, and the time rested so far counts as rest between
    sets. The caller then starts the set. */
export function reopen(id, base) {
  const s = S.session; if (!s) return;
  const l = entry(s, id);
  if (s.mode === 'rest-ex' && s.ex === id) { s.mode = 'rest-set'; s.segId = id; }
  else if (s.ex !== id) activate(id);
  s.ex = id;
  l.done = false; l.end = null;
  l.plan = Math.max(setsPlanned(id, base, s), l.sets.length + 1);
}

/** Marks the active exercise finished and, unless it was the last one (rest = false), starts the rest before the next. */
export function finishExercise(now = Date.now(), rest = true) {
  const s = S.session; if (!s || !s.ex) return;
  closeSegment(s, now);
  const l = entry(s, s.ex);
  if (l.first == null) l.first = now;
  l.done = true; l.end = now;
  if (rest) begin(s, 'rest-ex', now);
}

/** The next exercise still to do, searching forward from the active one and then wrapping around. Skips the
    ones finished in this practice and the ones that already have a result on the day (done, skipped…). */
export function nextExerciseId(ids) {
  const s = S.session; if (!s) return null;
  const marked = ((S.logs[s.d] || {}).ex) || {};
  const from = s.ex ? ids.indexOf(s.ex) : -1;
  const order = [...ids.slice(from + 1), ...ids.slice(0, from + 1)];
  return order.find(id => id !== s.ex && !(s.log[id] && s.log[id].done) && !(marked[id] && marked[id].s)) || null;
}

/** Exercises of the day without a result yet (Done / Skipped…): a practice can only be finished once this is empty. */
export function unmarkedIds(d) {
  const ex = ((S.logs[d] || {}).ex) || {};
  return exercisesOn(d).filter(id => !(ex[id] && ex[id].s));
}

/** When the last set of an exercise ended (ms), or null before its first set. */
export const lastSetEnd = l => (l && l.sets.length ? l.sets[l.sets.length - 1].e : null);

/** Ends the session and returns its summary (also stored on the day's log by the caller).
    ex: { id: { sec, sets } } — time on each exercise, from its first set's start to its last set's end. */
export function finishSession(now = Date.now()) {
  const s = S.session; if (!s) return null;
  closeSegment(s, now);
  const ex = {};
  Object.entries(s.log).forEach(([id, l]) => {
    const end = lastSetEnd(l);
    if (l.first != null && end) ex[id] = { sec: Math.max(0, Math.round((end - l.first) / 1000)), sets: l.sets.length };
  });
  const summary = {
    start: s.start, end: now, sec: Math.round((now - s.start) / 1000), work: s.work, rest: s.rest, warm: s.warm || 0,
    exercises: Object.values(s.log).filter(l => l.done).length,
    sets: Object.values(s.log).reduce((a, l) => a + l.sets.length, 0),
    ex,
    seg: (s.seg || []).map(g => ({ k: g.k, id: g.id, sec: Math.max(0, Math.round((g.e - g.s) / 1000)) }))
  };
  S.session = null;
  return summary;
}

/** Segments ({ k, id, sec }) grouped per exercise in the order they happened: [[id, [seg…]], …]. */
export function segmentsByExercise(seg) {
  const out = [];
  (seg || []).forEach(g => {
    const last = out[out.length - 1];
    if (last && last[0] === g.id) last[1].push(g); else out.push([g.id, [g]]);
  });
  return out;
}

/* ---------- timing history ---------- */
/** Per-exercise time of a saved practice. Practices saved before "ex" existed: its sets plus the rests between them. */
function practiceTimes(p) {
  if (p.ex) return p.ex;
  const out = {};
  segmentsByExercise(p.seg).forEach(([id, segs]) => {
    const g = segs.slice(0, segs.map(x => x.k).lastIndexOf('work') + 1).filter(x => x.k !== 'rest-ex');
    if (!g.length) return;
    const o = out[id] || (out[id] = { sec: 0, sets: 0 });
    g.forEach(x => { o.sec += x.sec; if (x.k === 'work') o.sets++; });
  });
  return out;
}

/** Timing history from every finished practice:
    ex:   { id: { n, avg, best, last, lastD, sets } }  time on each exercise (seconds; sets = average sets)
    restEx: average rest between exercises (s) or null
    day:  { dayType: { n, avg } }                       whole practice length per day type */
export function timingHistory() {
  const ex = {}, day = {}, restEx = [];
  Object.keys(S.logs).sort().forEach(d => {
    const L = S.logs[d], p = L && L.practice;
    if (!p) return;
    Object.entries(practiceTimes(p)).forEach(([id, t]) => {
      if (!(t.sec > 0)) return;
      const o = ex[id] || (ex[id] = { n: 0, total: 0, sets: 0, best: Infinity, last: 0, lastD: null });
      o.n++; o.total += t.sec; o.sets += t.sets || 0; o.best = Math.min(o.best, t.sec); o.last = t.sec; o.lastD = d;
    });
    (p.seg || []).forEach(g => { if (g.k === 'rest-ex' && g.sec > 0) restEx.push(g.sec); });
    if (p.sec > 0 && L.type) { const o = day[L.type] || (day[L.type] = { n: 0, total: 0 }); o.n++; o.total += p.sec; }
  });
  Object.values(ex).forEach(o => { o.avg = Math.round(o.total / o.n); o.sets = Math.round(o.sets / o.n * 10) / 10; });
  Object.values(day).forEach(o => { o.avg = Math.round(o.total / o.n); });
  return { ex, day, restEx: restEx.length ? Math.round(restEx.reduce((a, b) => a + b, 0) / restEx.length) : null };
}

/** Estimated length (s) of a practice made of these exercises, from their averages; null if any has no history. */
export function estimateSec(ids, h = timingHistory()) {
  if (!ids.length || ids.some(id => !h.ex[id])) return null;
  return ids.reduce((a, id) => a + h.ex[id].avg, 0) + (ids.length - 1) * (h.restEx ?? restExSec());
}

/** 75 -> '1:15', 3725 -> '1:02:05' */
export function clock(sec) {
  sec = Math.max(0, Math.floor(sec));
  const h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60), s = sec % 60;
  return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(s).padStart(2, '0');
}
