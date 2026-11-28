/* Practice session: a manual stopwatch flow for one workout day. Stored in S.session so a reload keeps it running.

   mode: 'idle'     nothing running (waiting for you to press something)
         'work'     a set is running
         'rest-set' resting between two sets of the same exercise
         'rest-ex'  resting between exercises (after "Finish exercise")
   Nothing advances by itself: every change of mode is a button press, and all times are timestamps
   (ms), so the clocks stay correct when the tab is in the background or the page is reloaded. */
import { S } from '../state.js';

export const session = () => S.session || null;

const entry = (s, id) => s.log[id] || (s.log[id] = { first: null, end: null, done: false, sets: [] });

/** Close whatever is running (adds to the work / rest totals) and go back to 'idle'. */
function closeSegment(s, now) {
  const sec = Math.max(0, Math.round((now - s.since) / 1000));
  if (s.mode === 'work') { s.work += sec; entry(s, s.ex).sets.push({ s: s.since, e: now }); }
  else if (s.mode === 'rest-set' || s.mode === 'rest-ex') s.rest += sec;
  s.mode = 'idle';
  s.since = now;
}

export function startSession(d, now = Date.now()) {
  S.session = { d, start: now, ex: null, mode: 'idle', since: now, work: 0, rest: 0, log: {} };
}

/** Make an exercise the active one (ends a running set or rest). */
export function activate(id, now = Date.now()) {
  const s = S.session; if (!s) return;
  closeSegment(s, now);
  s.ex = id;
}

export function startSet(now = Date.now()) {
  const s = S.session; if (!s || !s.ex) return;
  closeSegment(s, now);
  const l = entry(s, s.ex);
  if (l.first == null) l.first = now;
  l.done = false; l.end = null;
  s.mode = 'work'; s.since = now;
}

export function endSet(now = Date.now()) {
  const s = S.session; if (!s || s.mode !== 'work') return;
  closeSegment(s, now);
}

/** kind: 'rest-set' (between sets) or 'rest-ex' (before the next exercise). */
export function startRest(kind, now = Date.now()) {
  const s = S.session; if (!s || !s.ex) return;
  closeSegment(s, now);
  s.mode = kind; s.since = now;
}

export function finishExercise(now = Date.now()) {
  const s = S.session; if (!s || !s.ex) return;
  closeSegment(s, now);
  const l = entry(s, s.ex);
  if (l.first == null) l.first = now;
  l.done = true; l.end = now;
}

/** The next exercise not finished yet, searching forward from the active one and then wrapping around. */
export function nextExerciseId(ids) {
  const s = S.session; if (!s) return null;
  const from = s.ex ? ids.indexOf(s.ex) : -1;
  const order = [...ids.slice(from + 1), ...ids.slice(0, from + 1)];
  return order.find(id => id !== s.ex && !(s.log[id] && s.log[id].done)) || null;
}

/** Ends the session and returns its summary (also stored on the day's log by the caller). */
export function finishSession(now = Date.now()) {
  const s = S.session; if (!s) return null;
  closeSegment(s, now);
  const summary = {
    start: s.start, end: now, sec: Math.round((now - s.start) / 1000), work: s.work, rest: s.rest,
    exercises: Object.values(s.log).filter(l => l.done).length,
    sets: Object.values(s.log).reduce((a, l) => a + l.sets.length, 0)
  };
  S.session = null;
  return summary;
}

/** '2–3 min' -> [120, 180]; '90 s' -> [90, 90]; unknown text -> [90, 90]. */
export function parseRest(text) {
  const m = /(\d+)(?:\s*[–-]\s*(\d+))?\s*(min|s)/.exec(text || '');
  if (!m) return [90, 90];
  const k = m[3] === 'min' ? 60 : 1;
  return [Number(m[1]) * k, Number(m[2] || m[1]) * k];
}

/** 75 -> '1:15', 3725 -> '1:02:05' */
export function clock(sec) {
  sec = Math.max(0, Math.floor(sec));
  const h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60), s = sec % 60;
  return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(s).padStart(2, '0');
}
