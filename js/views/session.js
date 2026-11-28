/* Practice-session UI: start/finish controls, per-exercise timer block, the floating bar and the ticker.
   Clocks are plain text nodes carrying data-ts (start, ms); the ticker rewrites only their text, so
   inputs and scroll position are never disturbed. */
import { D } from '../data.js';
import { $, esc } from '../util/html.js';
import { clock, parseRest, session } from '../domain/session.js';

const MODE_LABEL = { idle: 'Ready', work: 'Set running', 'rest-set': 'Resting between sets', 'rest-ex': 'Resting before next exercise' };

/** <span> that the ticker keeps updated. lo/hi (s) mark a rest target; end freezes it. */
const clockEl = (ts, { lo, hi, end, cls = '' } = {}) =>
  `<span class="clock ${cls}" data-clock data-ts="${ts}"${end ? ` data-end="${end}"` : ''}${lo ? ` data-lo="${lo}" data-hi="${hi}"` : ''}>0:00</span>`;

/** Start / finish controls in the day view (only for lift days that are not in the future). */
export function sessionControlsHTML(d, future) {
  const s = session();
  if (future) return '';
  if (!s) return `<div class="row" style="margin-top:12px"><button class="btn primary" data-act="sess-start" data-d="${d}">▶ Start practice</button>
    <span class="muted" style="font-size:.85rem">Timers for sets and rests, started by you. Nothing runs by itself.</span></div>`;
  if (s.d !== d) return `<div class="callout blue" style="margin-top:12px">A practice is running on ${esc(s.d)}. Finish it before starting another.</div>`;
  return `<div class="callout blue sess-running" style="margin-top:12px"><b>Practice running</b> · ${clockEl(s.start)}
    <span class="muted">— pick an exercise below, start a set, end it, then start the rest when you are ready.</span></div>`;
}

/** The block inside an exercise card while a practice is running on that day. */
export function sessionCardHTML(d, id, nSets, rest) {
  const s = session();
  if (!s || s.d !== d) return '';
  const l = s.log[id], n = l ? l.sets.length : 0;
  if (s.ex !== id) {
    if (l && l.done) return `<div class="sess sess-done">✔ ${n} set${n === 1 ? '' : 's'} · ${clockEl(l.first, { end: l.end })}
      <button class="btn small" data-act="sess-activate" data-id="${id}">Resume</button></div>`;
    return `<div class="sess"><button class="btn small primary" data-act="sess-activate" data-id="${id}">▶ Start this exercise</button></div>`;
  }
  const dots = [...Array(nSets)].map((_, i) => `<i class="${i < n ? 'on' : i === n && s.mode === 'work' ? 'cur' : ''}"></i>`).join('');
  const [lo, hi] = parseRest(rest);
  const total = l && l.first ? `<span class="muted">on this exercise: ${clockEl(l.first, { end: l.done ? l.end : 0 })}</span>` : '';
  const head = `<div class="sess-head"><span class="sets">${dots}</span><span class="sess-label">${MODE_LABEL[s.mode]}</span>${total}</div>`;
  const finishBtn = n ? `<button class="btn small" data-act="sess-finish-ex">✔ Finish exercise</button>` : '';
  let body = '';
  if (l && l.done) {
    body = s.mode === 'rest-ex'
      ? `<div class="bigclock">${clockEl(s.since, { lo, hi })}<small class="muted"> target ${esc(rest)}</small></div>
         <div class="row"><button class="btn primary" data-act="sess-next">Next exercise ▶</button></div>`
      : `<div class="row"><button class="btn" data-act="sess-rest-ex">⏱ Rest before next exercise</button>
         <button class="btn primary" data-act="sess-next">Next exercise ▶</button>
         <button class="btn small" data-act="sess-startset">+ Extra set</button></div>`;
  } else if (s.mode === 'work') {
    body = `<div class="bigclock">${clockEl(s.since)}</div>
      <div class="row"><button class="btn primary" data-act="sess-endset">■ End set ${n + 1}</button></div>`;
  } else if (s.mode === 'rest-set') {
    body = `<div class="bigclock">${clockEl(s.since, { lo, hi })}<small class="muted"> target ${esc(rest)}</small></div>
      <div class="row"><button class="btn primary" data-act="sess-startset">▶ Start set ${n + 1}</button>${finishBtn}</div>`;
  } else if (n === 0) {
    body = `<div class="row"><button class="btn primary" data-act="sess-startset">▶ Start set 1</button></div>`;
  } else if (n < nSets) {
    body = `<div class="row"><button class="btn" data-act="sess-rest-set">⏱ Rest between sets</button>
      <button class="btn primary" data-act="sess-startset">▶ Start set ${n + 1}</button>${finishBtn}</div>`;
  } else {
    body = `<div class="row"><button class="btn primary" data-act="sess-finish-ex">✔ Finish exercise</button>
      <button class="btn" data-act="sess-rest-set">⏱ Rest</button><button class="btn" data-act="sess-startset">+ Extra set</button></div>`;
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
  if (!s) { bar.innerHTML = ''; bar.hidden = true; return; }
  const ex = s.ex ? D.exercises[s.ex] : null;
  bar.hidden = false;
  bar.innerHTML = `<div class="wrap sessbar">
    <div><small>Practice</small><b>${clockEl(s.start)}</b></div>
    <div class="grow"><small>${MODE_LABEL[s.mode]}</small><b>${ex ? esc(ex.n) : 'Pick an exercise'}</b>
      ${s.mode !== 'idle' ? clockEl(s.since, { cls: 'mode' }) : ''}</div>
    <button class="btn small" data-act="sess-goto">Open</button>
    <button class="btn small primary" data-act="sess-finish">🏁 Finish</button></div>`;
}

/* ---------- ticker ---------- */
const notified = new Set();

function beep() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)(), o = ctx.createOscillator(), g = ctx.createGain();
    o.connect(g); g.connect(ctx.destination); o.frequency.value = 880; g.gain.value = 0.15;
    o.start(); o.stop(ctx.currentTime + 0.25);
    setTimeout(() => ctx.close(), 500);
  } catch (e) { /* audio not available */ }
  try { navigator.vibrate && navigator.vibrate(200); } catch (e) { /* not supported */ }
}

export function tick() {
  const now = Date.now();
  document.querySelectorAll('[data-clock]').forEach(el => {
    const ts = Number(el.dataset.ts), end = el.dataset.end ? Number(el.dataset.end) : now;
    const sec = Math.max(0, Math.floor((end - ts) / 1000));
    el.textContent = clock(sec);
    if (el.dataset.lo) {
      const lo = Number(el.dataset.lo), hi = Number(el.dataset.hi);
      el.classList.toggle('reached', sec >= lo && sec <= hi);
      el.classList.toggle('over', sec > hi);
      if (sec >= lo && !notified.has(ts)) { notified.add(ts); if (sec - lo < 3) beep(); }
    }
  });
}

export function startTicker() {
  tick();
  setInterval(tick, 250);
  document.addEventListener('visibilitychange', tick);
}
