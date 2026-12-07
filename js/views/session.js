/* Practice-session UI: start/finish controls, per-exercise timer block, the floating bar, the activity log
   and the ticker. Clocks are plain text nodes carrying data-ts (start, ms); the ticker rewrites only their
   text, so inputs and scroll position are never disturbed. The rest alarm follows the session state, not
   the DOM, so it rings on any tab. */
import { D } from '../data.js';
import { S } from '../state.js';
import { $, esc } from '../util/html.js';
import { clock, restExSec, restLabel, restTarget, segmentsByExercise, session } from '../domain/session.js';
import { alarm, keepAwake } from '../ui/alarm.js';

const MODE_LABEL = { idle: 'Ready', work: 'Set running', 'rest-set': 'Resting between sets', 'rest-ex': 'Resting before next exercise' };

/** <span> that the ticker keeps updated. down (s) makes it a countdown to a rest target; end freezes it. */
const clockEl = (ts, { down, end, cls = '' } = {}) =>
  `<span class="clock ${cls}" data-clock data-ts="${ts}"${end ? ` data-end="${end}"` : ''}${down ? ` data-down="${down}"` : ''}>0:00</span>`;

/** Big countdown for a running rest, with its target. */
const restClock = (s, label) => `<div class="bigclock">${clockEl(s.since, { down: restTarget(s) })}
  <small class="muted"> ${label} · ${restLabel(restTarget(s))}${S.settings.alarm === false ? '' : ' · 🔔 alarm at 0:00'}</small></div>`;

/** 'Set 1 0:42 · rest 0:30 · Set 2 0:40 · rest before next 2:05' for one exercise's segments ({ k, sec }). */
function segLine(segs) {
  let n = 0;
  return segs.map(g => g.k === 'work' ? `Set ${++n} <b>${clock(g.sec)}</b>`
    : g.k === 'rest-set' ? `rest ${clock(g.sec)}` : `rest before next ${clock(g.sec)}`).join(' · ');
}
const liveSegs = (s, id) => (s.seg || []).filter(g => g.id === id).map(g => ({ k: g.k, sec: Math.round((g.e - g.s) / 1000) }));

/** Start / finish controls in the day view (only for lift days that are not in the future). */
export function sessionControlsHTML(d, future) {
  const s = session();
  if (future) return '';
  if (!s) return `<div class="row" style="margin-top:12px"><button class="btn primary" data-act="sess-start" data-d="${d}">▶ Start practice</button>
    <span class="muted" style="font-size:.85rem">Rests start by themselves (${restLabel(Number(S.settings.restSet))} between sets, ${restLabel(Number(S.settings.restHeavy))} on heavy lifts, ${restLabel(restExSec())} between exercises) and ${S.settings.alarm === false ? 'show when they are over' : 'ring an alarm when over'}. Sets and exercises are always your tap. Change the times in Settings.</span></div>`;
  if (s.d !== d) return `<div class="callout blue" style="margin-top:12px">A practice is running on ${esc(s.d)}. Finish it before starting another.</div>`;
  return `<div class="callout blue sess-running" style="margin-top:12px"><b>Practice running</b> · ${clockEl(s.start)}
    <span class="muted">— pick an exercise below and start a set. Rests start by themselves; keep this page open (the screen stays on).</span></div>`;
}

/** Saved activity log of a finished practice (day view). */
export function practiceLogHTML(p) {
  if (!p || !p.seg || !p.seg.length) return '';
  const rows = segmentsByExercise(p.seg).map(([id, segs]) =>
    `<li><b>${esc((D.exercises[id] || { n: id }).n)}</b>: ${segLine(segs)}</li>`).join('');
  return `<details style="margin-top:10px"><summary>⏱ Practice log — ${clock(p.sec)} total · work ${clock(p.work)} · rest ${clock(p.rest)}</summary><ul class="tight seglog">${rows}</ul></details>`;
}

/** The block inside an exercise card while a practice is running on that day. */
export function sessionCardHTML(d, id, nSets) {
  const s = session();
  if (!s || s.d !== d) return '';
  const l = s.log[id], n = l ? l.sets.length : 0;
  if (s.ex !== id) {
    if (l && l.done) return `<div class="sess sess-done">✔ ${n} set${n === 1 ? '' : 's'} · ${clockEl(l.first, { end: l.end })}
      <button class="btn small" data-act="sess-activate" data-id="${id}">Resume</button></div>`;
    return `<div class="sess"><button class="btn small primary" data-act="sess-activate" data-id="${id}">▶ Start this exercise</button></div>`;
  }
  const dots = [...Array(Math.max(nSets, n))].map((_, i) => `<i class="${i < n ? 'on' : i === n && s.mode === 'work' ? 'cur' : ''}"></i>`).join('');
  const total = l && l.first ? `<span class="muted">on this exercise: ${clockEl(l.first, { end: l.done ? l.end : 0 })}</span>` : '';
  const segs = liveSegs(s, id);
  const head = `<div class="sess-head"><span class="sets">${dots}</span><span class="sess-label">${MODE_LABEL[s.mode]}</span>${total}</div>
    ${segs.length ? `<div class="seglog muted">${segLine(segs)}</div>` : ''}`;
  const more = n >= nSets;
  const setBtn = (primary = true) => `<button class="btn${primary && !more ? ' primary' : ''}${more ? ' small' : ''}" data-act="sess-startset">${more ? '+ Extra set' : `▶ Start set ${n + 1}`}</button>`;
  const finishBtn = n ? `<button class="btn${more ? ' primary' : ' small'}" data-act="sess-finish-ex">✔ Finish exercise</button>` : '';
  let body = '';
  if (s.mode === 'rest-ex' && l && l.done) {
    body = `${restClock(s, 'rest before the next exercise')}
      <div class="row"><button class="btn primary" data-act="sess-next">Next exercise ▶</button>${setBtn(false)}</div>`;
  } else if (s.mode === 'rest-ex') {
    body = `${restClock(s, 'rest before this exercise')}
      <div class="row"><button class="btn primary" data-act="sess-startset">▶ Start set ${n + 1}</button></div>`;
  } else if (l && l.done) {
    body = `<div class="row"><button class="btn" data-act="sess-rest-ex">⏱ Rest before next exercise</button>
      <button class="btn primary" data-act="sess-next">Next exercise ▶</button>${setBtn(false)}</div>`;
  } else if (s.mode === 'work') {
    body = `<div class="bigclock">${clockEl(s.since)}</div>
      <div class="row"><button class="btn primary" data-act="sess-endset">■ End set ${n + 1}</button></div>`;
  } else if (s.mode === 'rest-set') {
    body = `${restClock(s, 'rest between sets')}<div class="row">${setBtn()}${finishBtn}</div>`;
  } else if (n === 0) {
    body = `<div class="row"><button class="btn primary" data-act="sess-startset">▶ Start set 1</button></div>`;
  } else {
    body = `<div class="row">${setBtn()}<button class="btn small" data-act="sess-rest-set">⏱ Rest between sets</button>${finishBtn}</div>`;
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
  const ex = s.ex ? D.exercises[s.ex] : null;
  bar.hidden = false;
  bar.innerHTML = `<div class="wrap sessbar">
    <div><small>Practice</small><b>${clockEl(s.start)}</b></div>
    <div class="grow"><small>${MODE_LABEL[s.mode]}</small><b>${ex ? esc(ex.n) : 'Pick an exercise'}</b>
      ${s.mode !== 'idle' ? clockEl(s.since, { cls: 'mode', down: restTarget(s) }) : ''}</div>
    <button class="btn small" data-act="sess-goto">Open</button>
    <button class="btn small primary" data-act="sess-finish">🏁 Finish</button></div>`;
}

/* ---------- ticker ---------- */
/** Rings at the end of a rest, then again 15 s and 30 s later if nothing was pressed. */
const RINGS = [0, 15, 30];
const rung = new Map();   // rest start (ms) -> how many rings are done

function checkAlarm(now) {
  const s = session(), target = restTarget(s);
  if (!target || S.settings.alarm === false) return;
  const sec = (now - s.since) / 1000;
  let i = rung.get(s.since) || 0;
  while (i < RINGS.length && sec >= target + RINGS[i] + 15) i++;   // long past (reload, phone asleep): skip, don't ring late
  if (i < RINGS.length && sec >= target + RINGS[i]) { alarm(); i++; }
  rung.set(s.since, i);
}

export function tick() {
  const now = Date.now();
  document.querySelectorAll('[data-clock]').forEach(el => {
    const ts = Number(el.dataset.ts), end = el.dataset.end ? Number(el.dataset.end) : now;
    const sec = Math.max(0, Math.floor((end - ts) / 1000));
    if (!el.dataset.down) { el.textContent = clock(sec); return; }
    const left = Number(el.dataset.down) - sec;
    el.textContent = left > 0 ? clock(left) : '+' + clock(-left);
    el.classList.toggle('reached', left <= 0 && left > -15);
    el.classList.toggle('over', left <= -15);
  });
  checkAlarm(now);
}

export function startTicker() {
  tick();
  setInterval(tick, 250);
  document.addEventListener('visibilitychange', () => { tick(); keepAwake(!!session()); });
}
