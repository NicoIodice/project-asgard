/* Practice-session UI: start/finish controls, per-exercise timer block, the floating bar, the activity log
   and the ticker. Clocks are plain text nodes carrying data-ts (start, ms); the ticker rewrites only their
   text, so inputs and scroll position are never disturbed. The rest, warm-up and hold alarms follow the session
   state, not the DOM, so they ring on any tab; they are scheduled on the audio clock, so they also ring with the
   page in the background. */
import { D } from '../data.js';
import { S } from '../state.js';
import { $, esc } from '../util/html.js';
import { dayType, exercisesOn } from '../domain/plan.js';
import {
  WARMUP, baseSets, clock, holdAt, lastSetEnd, nextExerciseId, notStarted, restExSec, restLabel, restTarget, segmentsByExercise, session, setsPlanned, timingHistory, unmarkedIds
} from '../domain/session.js';
import { keepAlive, keepAwake, scheduleSounds, vibrate } from '../ui/alarm.js';
import { checkinDue } from '../domain/body.js';

const MODE_LABEL = { warmup: 'Warming up', idle: 'Ready', work: 'Set running', 'rest-set': 'Resting between sets', 'rest-ex': 'Resting before next exercise' };
const exName = id => id === WARMUP ? 'Warm-up' : (D.exercises[id] || { n: id }).n;

/** <span> that the ticker keeps updated. down (s) makes it a countdown to a rest target (stops at 0:00); end freezes it. */
const clockEl = (ts, { down, end, cls = '' } = {}) =>
  `<span class="clock ${cls}" data-clock data-ts="${ts}"${end ? ` data-end="${end}"` : ''}${down ? ` data-down="${down}"` : ''}>0:00</span>`;

/** Countdown of a timed hold: 'Get ready 0:02', then 'Hold 0:45' down to 0:00 (the ticker fills it in). */
const holdEl = (s, cls = '') => `<span class="hold ${cls}" data-hold="${esc(JSON.stringify(s.hold))}" data-ts="${s.since}"><span class="hold-lbl"></span> <span class="clock">0:00</span></span>`;

/** Big countdown for a running rest, with its target. */
const restClock = (s, label) => `<div class="bigclock">${clockEl(s.since, { down: restTarget(s) })}
  <small class="muted"> ${label} · ${restLabel(restTarget(s))}${S.settings.alarm === false ? '' : ' · 🔔 alarm at 0:00'}</small></div>`;

/** 'Set 1 0:42 · rest 0:30 · Set 2 0:40 · rest before next 2:05' for one exercise's segments ({ k, sec }). */
function segLine(segs) {
  let n = 0;
  return segs.map(g => g.k === 'work' ? `Set ${++n} <b>${clock(g.sec)}</b>`
    : g.k === 'warmup' ? `<b>${clock(g.sec)}</b>`
    : g.k === 'rest-set' ? `rest ${clock(g.sec)}` : `rest before next ${clock(g.sec)}`).join(' · ');
}
const liveSegs = (s, id) => (s.seg || []).filter(g => g.id === id).map(g => ({ k: g.k, sec: Math.round((g.e - g.s) / 1000) }));

/** Time on an exercise runs from its first set's start to its last set's end; it stops counting once the
    planned sets are done (or the exercise is finished), so the rest after the last set is not included. */
function exerciseSpan(s, l, nSets) {
  if (!l || l.first == null) return null;
  const stopped = l.done || (l.sets.length >= nSets && s.mode !== 'work');
  return { ts: l.first, end: stopped ? lastSetEnd(l) : 0 };
}

/** Pace against the exercise's average time (from finished practices). The ticker fills in the bar and text. */
function paceHTML(avg, span, compact = false) {
  if (!avg) return compact ? '' : '<div class="pace pace-none muted">⏱ No average yet for this exercise: this practice sets it.</div>';
  const attrs = `data-pace data-avg="${avg}"${span ? ` data-ts="${span.ts}"` : ''}${span && span.end ? ` data-end="${span.end}"` : ''}${compact ? ' data-compact="1"' : ''}`;
  if (compact) return `<span class="pace compact" ${attrs}><span class="pace-txt"></span></span>`;
  return `<div class="pace" ${attrs}><div class="pace-bar"><i></i></div><span class="pace-txt"></span></div>`;
}

/** "End practice" button: only a real one once every exercise of the day has a result (Done, Skipped…) and the
    body check-in that is due (weight, waist, measurements) is saved. */
function endPracticeBtn(d, small = false) {
  const left = unmarkedIds(d).length;
  if (left) return `<button class="btn${small ? ' small' : ''} locked" data-act="sess-finish" aria-disabled="true"
    title="Mark every exercise (Done or Skipped) before finishing">🏁 ${small ? 'Finish' : 'End practice'} · ${left} to mark</button>`;
  if (checkinDue().length) return `<button class="btn${small ? ' small' : ''} locked" data-act="sess-finish" aria-disabled="true"
    title="Save the body check-in that is due before finishing">🏁 ${small ? 'Finish' : 'End practice'} · 📏 check-in</button>`;
  return `<button class="btn${small ? ' small' : ''} primary" data-act="sess-finish">🏁 ${small ? 'Finish' : 'End practice'}</button>`;
}

/** Start / finish controls in the day view (only for lift days that are not in the future). */
export function sessionControlsHTML(d, future) {
  const s = session();
  if (future) return '';
  if (!s) return `<div class="row" style="margin-top:12px"><button class="btn primary" data-act="sess-start" data-d="${d}">▶ Start practice</button>
    <span class="muted" style="font-size:.85rem">It starts with the ${S.settings.warmupMin || 10}-min warm-up (go to the first exercise whenever you are ready). Rests start by themselves (${restLabel(Number(S.settings.restSet))} between sets, ${restLabel(Number(S.settings.restHeavy))} on heavy lifts, ${restLabel(restExSec())} between exercises) and ${S.settings.alarm === false ? 'show when they are over' : 'ring an alarm when over'}. Planks count down from their target (after 2 s to get in position, 5 s to switch sides). Change the times in Settings.</span></div>`;
  if (s.d !== d) return `<div class="callout blue" style="margin-top:12px">A practice is running on ${esc(s.d)}. Finish it before starting another.</div>`;
  return `<div class="callout blue sess-running" style="margin-top:12px"><b>Practice running</b> · ${clockEl(s.start)}
    <span class="muted">— ${s.mode === 'warmup' ? 'warm up, then go to the first exercise.' : 'pick an exercise below and start a set.'} Rests start by themselves; keep this page open (the screen stays on). Mark every exercise Done or Skipped to finish.</span></div>`;
}

/** Every set and rest of a finished practice, one line per exercise. */
export function practiceSegListHTML(p) {
  if (!p || !p.seg || !p.seg.length) return '';
  return `<ul class="tight seglog">${segmentsByExercise(p.seg).map(([id, segs]) =>
    `<li><b>${esc(exName(id))}</b>${p.ex && p.ex[id] ? ` (${clock(p.ex[id].sec)})` : ''}: ${segLine(segs)}</li>`).join('')}</ul>`;
}

/** Saved activity log of a finished practice (day view). */
export function practiceLogHTML(p) {
  if (!p || !p.seg || !p.seg.length) return '';
  return `<details style="margin-top:10px"><summary>⏱ Practice log — ${clock(p.sec)} total${p.warm ? ` · warm-up ${clock(p.warm)}` : ''} · work ${clock(p.work)} · rest ${clock(p.rest)}</summary>${practiceSegListHTML(p)}</details>`;
}

/** The block inside the warm-up card (exercise 0) while a practice is running on that day: its countdown, and
    the way on to the first exercise (whose first set starts right away), whether or not the time is up. */
export function sessionWarmupHTML(d) {
  const s = session();
  if (!s || s.d !== d) return '';
  if (s.mode === 'warmup') {
    const next = nextExerciseId(exercisesOn(d));
    return `<div class="sess sess-active"><div class="sess-head"><span class="sess-label">${MODE_LABEL.warmup}</span></div>
      ${restClock(s, 'warm-up')}
      <div class="row">${next ? `<button class="btn primary" data-act="sess-next">▶ Warmed up: start ${esc(D.exercises[next].n)}</button>
        <span class="muted" style="font-size:.85rem">Ready before the time is up? Go ahead: its first set starts now.</span>` : endPracticeBtn(d)}</div></div>`;
  }
  const g = (s.seg || []).find(x => x.k === 'warmup');
  return g ? `<div class="sess sess-done">✔ Warm-up ${clock((g.e - g.s) / 1000)}</div>` : '';
}

/** CSS state of the warm-up card. */
export function warmupCardClass(d) {
  const s = session();
  if (!s || s.d !== d) return '';
  return s.mode === 'warmup' ? ' ex-active ex-resting' : ' ex-finished';
}

/** ＋ / − on the number of sets of this exercise in this practice (any time, before or during it). */
function setsCtl(id, plan, base, min) {
  return `<span class="setctl" title="Sets in this practice${plan !== base ? ` (plan: ${base})` : ''}">
    <button class="btn tiny" data-act="sess-sets" data-id="${id}" data-n="-1" aria-label="One set less"${plan <= min ? ' disabled' : ''}>−</button>
    <b>${plan} set${plan === 1 ? '' : 's'}</b>${plan !== base ? `<small class="muted"> (${plan > base ? '+' : ''}${plan - base})</small>` : ''}
    <button class="btn tiny" data-act="sess-sets" data-id="${id}" data-n="1" aria-label="One more set">＋</button></span>`;
}

/** The block inside an exercise card while a practice is running on that day. base: the sets the plan gives it.
    Ending the last planned set finishes the exercise (and marks it Done); ＋ / − changes the number of sets any time;
    after finishing, ↩ One more set reopens it. */
export function sessionCardHTML(d, id, base, hist = timingHistory()) {
  const s = session();
  if (!s || s.d !== d) return '';
  const l = s.log[id], n = l ? l.sets.length : 0, avg = (hist.ex[id] || {}).avg, plan = setsPlanned(id, base, s);
  const moreBtn = (cls = 'small') => `<button class="btn ${cls}" data-act="sess-more" data-id="${id}" title="Reopens this exercise and starts one more set">↩ One more set</button>`;
  if (s.ex !== id) {
    if (l && l.done) return `<div class="sess sess-done">✔ ${n} set${n === 1 ? '' : 's'} · ${clockEl(l.first, { end: lastSetEnd(l) || l.end })}
      ${moreBtn()}</div>`;
    return `<div class="sess row"><button class="btn small primary" data-act="sess-activate" data-id="${id}"${notStarted(id) ? ' title="Starts its first set"' : ''}>▶ Start this exercise</button>
      ${setsCtl(id, plan, base, Math.max(1, n))}${avg ? ` <span class="muted" style="font-size:.85rem">usually ${clock(avg)}</span>` : ''}</div>`;
  }
  const working = s.mode === 'work';
  const dots = [...Array(Math.max(plan, n))].map((_, i) => `<i class="${i < n ? 'on' : i === n && working ? 'cur' : ''}"></i>`).join('');
  const span = exerciseSpan(s, l, plan);
  const total = span ? `<span class="muted">on this exercise: ${clockEl(span.ts, { end: span.end })}</span>` : '';
  const segs = liveSegs(s, id), done = !!(l && l.done);
  const head = `<div class="sess-head"><span class="sets">${dots}</span>${done ? '' : setsCtl(id, plan, base, Math.max(1, n + (working ? 1 : 0)))}<span class="sess-label">${MODE_LABEL[s.mode]}</span>${total}</div>
    ${paceHTML(avg, span)}
    ${segs.length ? `<div class="seglog muted">${segLine(segs)}</div>` : ''}`;
  const allDone = n >= plan;
  const next = nextExerciseId(exercisesOn(d));
  const nextBtn = next ? `<button class="btn primary" data-act="sess-next">▶ Next: ${esc(D.exercises[next].n)}</button>` : endPracticeBtn(d);
  const startBtn = `<button class="btn primary" data-act="sess-startset">▶ Start set ${n + 1}${plan > 1 ? ` of ${Math.max(plan, n + 1)}` : ''}</button>`;
  const finishBtn = cls => n ? `<button class="btn ${cls}" data-act="sess-finish-ex" title="Finishes the exercise and marks it Done">✔ Finish exercise</button>` : '';
  let body = '';
  if (s.mode === 'rest-ex' && done) {
    body = `${restClock(s, 'rest before the next exercise')}
      <div class="row">${nextBtn}${moreBtn()}</div>`;
  } else if (s.mode === 'rest-ex' || s.mode === 'warmup') {
    body = `${restClock(s, s.mode === 'warmup' ? 'warm-up' : 'rest before this exercise')}
      <div class="row">${startBtn}</div>`;
  } else if (done) {
    body = `<div class="row">${next ? '<button class="btn" data-act="sess-rest-ex">⏱ Rest before next exercise</button>' : ''}
      ${nextBtn}${moreBtn()}</div>`;
  } else if (working) {
    const last = n + 1 >= plan;
    body = `<div class="bigclock">${s.hold ? holdEl(s) : clockEl(s.since)}</div>
      <div class="row"><button class="btn primary" data-act="sess-endset">■ End set ${n + 1}${last ? ' · finish exercise' : ''}</button>
      ${last ? `<span class="muted" style="font-size:.85rem">Last set: ${next ? 'the rest before the next exercise starts' : 'that was the last exercise'} and it is marked Done.</span>` : ''}</div>`;
  } else if (s.mode === 'rest-set') {
    /* Only reached with every planned set done after − (or a reopened exercise): finishing is then the way on. */
    body = `${restClock(s, 'rest between sets')}<div class="row">${allDone ? `${finishBtn('primary')}${moreBtn()}` : `${startBtn}${finishBtn('small')}`}</div>`;
  } else if (n === 0) {
    body = `<div class="row">${startBtn}</div>`;
  } else {
    body = `<div class="row">${allDone ? finishBtn('primary') : startBtn}<button class="btn small" data-act="sess-rest-set">⏱ Rest between sets</button>${allDone ? '' : finishBtn('small')}</div>`;
  }
  return `<div class="sess sess-active">${head}${body}</div>`;
}

/** CSS state of the exercise card: active / working / resting / finished. */
export function sessionCardClass(d, id) {
  const s = session();
  if (!s || s.d !== d) return '';
  if (s.ex === id) return ' ex-active' + (s.mode === 'work' ? ' ex-working' : s.mode.startsWith('rest') ? ' ex-resting' : '');
  return s.log[id] && s.log[id].done ? ' ex-finished' : '';
}

/** Floating bar, visible on every tab while a practice is running. */
export function renderSessionBar() {
  const s = session(), bar = $('sessionBar');
  document.body.classList.toggle('has-session', !!s);
  keepAwake(!!s);
  if (!s) { bar.innerHTML = ''; bar.hidden = true; return; }
  const ex = s.ex ? D.exercises[s.ex] : null, hist = timingHistory();
  const dayAvg = (hist.day[(S.logs[s.d] || {}).type || dayType(s.d)] || {}).avg;
  const nSets = ex ? setsPlanned(s.ex, baseSets(s.d, s.ex), s) : 0, span = ex ? exerciseSpan(s, s.log[s.ex], nSets) : null;
  const modeClock = s.mode === 'work' && s.hold ? holdEl(s, 'mode') : s.mode !== 'idle' ? clockEl(s.since, { cls: 'mode', down: restTarget(s) }) : '';
  const due = checkinDue().length;   // the 📏 button only shows on a practice where something is due (Settings intervals)
  bar.hidden = false;
  bar.innerHTML = `<div class="wrap sessbar">
    <div><small>Practice${dayAvg ? ` · avg ${clock(dayAvg)}` : ''}</small><b>${clockEl(s.start)}</b></div>
    <div class="grow"><small>${MODE_LABEL[s.mode]}</small><b>${ex ? esc(ex.n) : s.mode === 'warmup' ? 'Warm-up' : 'Pick an exercise'}</b>
      ${modeClock}${ex ? paceHTML((hist.ex[s.ex] || {}).avg, span, true) : ''}</div>
    <button class="btn small" data-act="sess-goto">Open</button>
    ${due ? `<button class="btn small checkin-btn due" data-act="checkin-open" title="Body check-in due: needed before finishing">📏<span class="badge">${due}</span><span class="lbl"> Check-in</span></button>` : ''}
    ${endPracticeBtn(s.d, true)}</div>`;
}

/* ---------- ticker ---------- */
/** Sounds of the running countdown, in seconds since it started: a short tick on each of the last beepLead
    seconds (Settings), then at 0 the alarm (end of a rest or the warm-up, rung again 15 s and 30 s later if
    nothing was pressed; end of the last hold of a set) or a "go" beep (get ready / switch sides over, first side done).
    late: how long after its time a sound is still worth playing (e.g. after a reload). */
function countdownEvents(s) {
  const lead = Math.max(0, Math.floor(Number(S.settings.beepLead)) || 0), ev = [];
  const ticks = (from, to) => { for (let k = lead; k >= 1; k--) if (to - k > from) ev.push({ at: to - k, k: 'tick', late: 1 }); };
  if (s.mode === 'work' && s.hold) {
    let t = 0;
    s.hold.forEach(([, len], i) => { ticks(t, t + len); t += len; ev.push({ at: t, k: i === s.hold.length - 1 ? 'alarm' : 'go', late: 3 }); });
    return ev;
  }
  const target = restTarget(s);
  if (!target) return ev;
  ticks(0, target);
  [0, 15, 30].forEach(x => ev.push({ at: target + x, k: 'alarm', late: 15 }));
  return ev;
}
const fired = new Map();   // countdown start (ms) -> how many of its vibrations are done

/** Hands the running countdown's sounds to the audio clock (once per countdown; a new countdown replaces them)
    and keeps the page awake for the browser. Vibrations can't be scheduled: the ticker does them, so they only
    happen while the page is in front. */
function syncSounds(now) {
  const s = session(), on = !!s && S.settings.alarm !== false;
  keepAlive(on);
  const ev = on ? countdownEvents(s) : [];
  if (!ev.length) { scheduleSounds(null, []); return; }
  const sec = (now - s.since) / 1000;
  scheduleSounds(`${s.since}|${s.mode}|${ev.map(e => e.k + e.at).join(',')}`,
    ev.filter(e => sec < e.at + e.late).map(e => ({ in: e.at - sec, k: e.k })));   // long past (reload): not played late
  let i = fired.get(s.since) || 0;
  while (i < ev.length && sec >= ev[i].at + ev[i].late) i++;
  if (i < ev.length && sec >= ev[i].at) { vibrate(ev[i].k); i++; }
  fired.set(s.since, i);
}

function tickPace(el, now) {
  const avg = Number(el.dataset.avg), ts = Number(el.dataset.ts) || 0, frozen = !!el.dataset.end;
  const sec = ts ? Math.max(0, Math.floor(((frozen ? Number(el.dataset.end) : now) - ts) / 1000)) : 0;
  const left = avg - sec, r = sec / avg, txt = el.querySelector('.pace-txt'), bar = el.querySelector('.pace-bar i');
  el.classList.toggle('pace-ok', !!ts && r < 0.85);
  el.classList.toggle('pace-near', r >= 0.85 && r <= 1);
  el.classList.toggle('pace-over', r > 1);
  if (bar) bar.style.width = Math.min(100, r * 100) + '%';
  if (el.dataset.compact) { txt.textContent = ts ? `${clock(sec)} / avg ${clock(avg)}` : `avg ${clock(avg)}`; return; }
  txt.textContent = !ts ? `⏱ Your average on this exercise: ${clock(avg)}`
    : frozen ? (left >= 0 ? `⏱ ${clock(sec)}: ${clock(left)} faster than your average ${clock(avg)} ✓` : `⏱ ${clock(sec)}: ${clock(-left)} slower than your average ${clock(avg)}`)
    : left >= 0 ? `⏱ ${clock(sec)} of your ${clock(avg)} average · ${clock(left)} left` : `⏱ ${clock(sec)} · ${clock(-left)} over your ${clock(avg)} average`;
}

export function tick() {
  const now = Date.now();
  document.querySelectorAll('[data-clock]').forEach(el => {
    const ts = Number(el.dataset.ts), end = el.dataset.end ? Number(el.dataset.end) : now;
    const sec = Math.max(0, Math.floor((end - ts) / 1000));
    if (!el.dataset.down) { el.textContent = clock(sec); return; }
    const left = Number(el.dataset.down) - sec;
    el.textContent = clock(Math.max(0, left));   // a countdown stops at 0:00
    el.classList.toggle('reached', left <= 0);
  });
  document.querySelectorAll('[data-hold]').forEach(el => {
    const h = holdAt(JSON.parse(el.dataset.hold), (now - Number(el.dataset.ts)) / 1000);
    el.querySelector('.hold-lbl').textContent = h.over ? 'Time! End the set' : h.label;
    el.querySelector('.clock').textContent = clock(h.left);
    el.classList.toggle('prep', !h.hold);
    el.classList.toggle('reached', h.over);
  });
  document.querySelectorAll('[data-pace]').forEach(el => tickPace(el, now));
  syncSounds(now);
}

export function startTicker() {
  tick();
  setInterval(tick, 250);
  document.addEventListener('visibilitychange', () => { tick(); keepAwake(!!session()); });
}
