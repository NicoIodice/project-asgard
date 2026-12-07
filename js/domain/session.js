/* Practice session: a stopwatch flow for one workout day. Stored in S.session so a reload keeps it running.

   mode: 'idle'     nothing running (waiting for you to press something)
         'work'     a set is running
         'rest-set' resting between two sets of the same exercise (starts by itself when a set ends)
         'rest-ex'  resting between exercises (starts by itself on "Finish exercise", keeps running
                    when you move on to the next exercise, ends when its first set starts)
   Moving on is always a button press: rests start on their own, but sets and exercises never do.
   Every set and rest is kept as a segment { k, id, s, e } (ms timestamps), so the clocks stay correct
   when the tab is in the background or the page is reloaded, and the day keeps a log of each activity. */
import { D } from '../data.js';
import { S } from '../state.js';

export const session = () => S.session || null;

/** Rest targets in seconds, from Settings: heavy lifts (exercises.json "heavy") rest longer between sets. */
export const restFor = id => Number((D.exercises[id] || {}).heavy ? S.settings.restHeavy : S.settings.restSet) || 30;
export const restExSec = () => Number(S.settings.restEx) || 120;
/** 30 -> '30 s', 90 -> '90 s', 120 -> '2 min', 150 -> '2:30 min' */
export const restLabel = sec => sec >= 120 && sec % 60 === 0 ? `${sec / 60} min` : sec > 120 ? `${clock(sec)} min` : `${sec} s`;

/** Target of the rest that is running, or 0. */
export function restTarget(s = session()) {
  if (!s) return 0;
  if (s.mode === 'rest-set') return restFor(s.segId || s.ex);
  if (s.mode === 'rest-ex') return restExSec();
  return 0;
}

const entry = (s, id) => s.log[id] || (s.log[id] = { first: null, end: null, done: false, sets: [] });

/** Close whatever is running (adds to the work / rest totals and the segment log) and go back to 'idle'. */
function closeSegment(s, now) {
  const sec = Math.max(0, Math.round((now - s.since) / 1000));
  if (s.mode === 'work') { s.work += sec; entry(s, s.ex).sets.push({ s: s.since, e: now }); }
  else if (s.mode === 'rest-set' || s.mode === 'rest-ex') s.rest += sec;
  /* A rest you skip straight past (e.g. Finish exercise right after the last set) is not worth a log line. */
  if (s.mode === 'work' || (s.mode !== 'idle' && now - s.since >= 2000)) (s.seg || (s.seg = [])).push({ k: s.mode, id: s.segId || s.ex, s: s.since, e: now });
  s.mode = 'idle';
  s.since = now;
}

function begin(s, mode, now) { s.mode = mode; s.since = now; s.segId = s.ex; }

export function startSession(d, now = Date.now()) {
  S.session = { d, start: now, ex: null, mode: 'idle', since: now, segId: null, work: 0, rest: 0, log: {}, seg: [] };
}

/** Make an exercise the active one. A rest between exercises keeps running (it is the rest before this one). */
export function activate(id, now = Date.now()) {
  const s = S.session; if (!s) return;
  if (s.mode !== 'rest-ex' || !id) closeSegment(s, now);
  s.ex = id;
}

export function startSet(now = Date.now()) {
  const s = S.session; if (!s || !s.ex) return;
  closeSegment(s, now);
  const l = entry(s, s.ex);
  if (l.first == null) l.first = now;
  l.done = false; l.end = null;
  begin(s, 'work', now);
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

/** Marks the active exercise finished and starts the rest before the next one. */
export function finishExercise(now = Date.now()) {
  const s = S.session; if (!s || !s.ex) return;
  closeSegment(s, now);
  const l = entry(s, s.ex);
  if (l.first == null) l.first = now;
  l.done = true; l.end = now;
  begin(s, 'rest-ex', now);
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
    sets: Object.values(s.log).reduce((a, l) => a + l.sets.length, 0),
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

/** 75 -> '1:15', 3725 -> '1:02:05' */
export function clock(sec) {
  sec = Math.max(0, Math.floor(sec));
  const h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60), s = sec % 60;
  return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(s).padStart(2, '0');
}
