/* HISTORY (Exercises tab → History): every logged training day, its practice length against the usual length of
   that kind of day, and the time spent on each exercise. */
import { D } from '../data.js';
import { S } from '../state.js';
import { ui } from '../ui-state.js';
import { fmt } from '../util/dates.js';
import { esc } from '../util/html.js';
import { dayTypeOf } from '../domain/plan.js';
import { loadLabel } from '../domain/plates.js';
import { BAND, durationBand, durationStats, historyRows } from '../domain/history.js';
import { clock, restExSec, timingHistory } from '../domain/session.js';
import { practiceSegListHTML } from './session.js';

const RESULT = { done: '✅', easy: '💪', hard: '🥵', partial: '⚠️', skip: '⏭' };
const RESULT_TXT = { done: 'Done', easy: 'Easy', hard: 'Hard', partial: 'Missed reps', skip: 'Skipped' };
const short = { day: 'numeric', month: 'short' };

/** Small marker of a practice length against its day type's average: a dot plus a bar with a tick at the average. */
function bandHTML(sec, stat) {
  const b = durationBand(sec, stat);
  if (b.band === 'first') return `<span class="dur-mark first" title="Nothing to compare with yet: the average needs 2 practices of this kind">·</span>`;
  const pct = Math.round(b.pct * 100), sign = b.diff >= 0 ? '+' : '−';
  const tip = `${sign}${clock(Math.abs(b.diff))} (${pct >= 0 ? '+' : ''}${pct}%) against the ${clock(stat.avg)} average · ${b.band === 'usual' ? `within ±${BAND * 100}%` : b.band === 'long' ? 'longer than usual' : 'shorter than usual'}`;
  /* Bar spans 50 %–150 % of the average; the tick sits at 100 %. */
  const fill = Math.max(2, Math.min(100, (sec / stat.avg - 0.5) * 100));
  return `<span class="dur-mark ${b.band}" title="${esc(tip)}"><i class="dot"></i><span class="dur-bar"><i style="width:${fill}%"></i></span></span>`;
}

function statusHTML(r) {
  if (r.status === 'missed') return '<span class="hst bad">❌ Missed</span>';
  if (r.kind !== 'lift') return r.status === 'done' ? '<span class="hst ok">✅ Done</span>' : '<span class="hst muted">—</span>';
  if (r.status === 'done') return `<span class="hst ok">✅ ${r.done}/${r.total}${r.skip ? ` <small>· ${r.skip} ⏭</small>` : ''}</span>`;
  return `<span class="hst warn">${r.done + r.skip}/${r.total} marked</span>`;
}

/** The exercises of a lift day with what was logged on each. */
function exerciseList(r) {
  if (!r.ids.length) return '';
  const t = r.practice && r.practice.ex;
  return `<ul class="tight hex">${r.ids.map(id => {
    const ex = D.exercises[id], e = r.ex[id] || {};
    if (!ex) return '';
    const what = e.s === 'skip' || !e.s ? '' : ex.t === 'time' ? `${e.r ?? '?'} s` : `${typeof e.w === 'number' ? loadLabel(ex.t, e.w) : '?'} × ${e.r ?? '?'}`;
    return `<li><span title="${RESULT_TXT[e.s] || 'Not marked'}">${RESULT[e.s] || '▫️'}</span> ${esc(ex.n)}${what ? ` <span class="muted">${what}</span>` : ''}${t && t[id] ? ` <span class="muted">· ⏱ ${clock(t[id].sec)}</span>` : ''}</li>`;
  }).join('')}</ul>`;
}

function rowHTML(r, stats) {
  const t = dayTypeOf(r.type), p = r.practice;
  const dur = p && p.sec > 0 ? `<b>${clock(p.sec)}</b>${bandHTML(p.sec, stats[r.type])}` : '<span class="muted">—</span>';
  const tags = [r.deload ? '<span class="pill deload">Deload</span>' : '', r.swapped ? `<span class="pill" title="Swapped from ${esc(dayTypeOf(r.swapped).name)}">🛡️ swap</span>` : '', r.note ? '<span title="Has a note">📝</span>' : ''].join('');
  const detail = [
    p ? `<div class="hsplit">${p.warm ? `Warm-up <b>${clock(p.warm)}</b> · ` : ''}work <b>${clock(p.work)}</b> · rest <b>${clock(p.rest)}</b> · ${p.sets} sets · ${p.exercises} exercises
      · ${fmt(r.d, short)} ${new Date(p.start).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}–${new Date(p.end).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}</div>` : '',
    exerciseList(r),
    p ? `<details><summary>Set-by-set log</summary>${practiceSegListHTML(p)}</details>` : '',
    r.note ? `<div class="hnote">📝 ${esc(r.note)}</div>` : '',
    `<div class="row" style="margin-top:8px"><button class="btn small" data-act="open-day" data-d="${r.d}">Open this day in the Plan →</button></div>`
  ].join('');
  return `<details class="hrow k-${r.kind}"><summary>
      <span class="hd">${fmt(r.d, { weekday: 'short', day: 'numeric', month: 'short' })}</span>
      <span class="ht">${t.icon} ${esc(t.short)} ${tags}</span>
      <span class="hdur">${dur}</span>
      <span class="hsets">${p ? `${p.sets} sets` : ''}</span>
      ${statusHTML(r)}</summary>
    <div class="hbody">${detail}</div></details>`;
}

/** One card per day type that has timed practices: usual length and range. */
function typeCards(stats) {
  const types = Object.keys(stats);
  if (!types.length) return '';
  return `<div class="grid3">${types.map(k => {
    const t = dayTypeOf(k), o = stats[k];
    return `<div class="card htype"><small class="muted">${t.icon} ${esc(t.name)}</small><div class="kpi">${clock(o.avg)}</div>
      <small>${o.n} practice${o.n === 1 ? '' : 's'}${o.n > 1 ? ` · ${clock(o.min)}–${clock(o.max)}` : ''}</small></div>`;
  }).join('')}</div>`;
}

/** Average time per exercise from finished practices, with a picker to estimate a custom practice. */
export function timingHTML() {
  const h = timingHistory(), ids = Object.keys(h.ex).filter(id => D.exercises[id]);
  if (!ids.length) return `<div class="card"><h2>⏱ Time per exercise</h2><p class="muted">Finish a practice (▶ Start practice on a lift day) and the average time you spend on each exercise shows up here.</p></div>`;
  const rest = h.restEx ?? restExSec();
  ids.sort((a, b) => D.exercises[a].n.localeCompare(D.exercises[b].n));
  const rows = ids.map(id => {
    const o = h.ex[id];
    return `<tr><td><input type="checkbox" data-act="tpick" data-sec="${o.avg}" aria-label="Pick ${D.exercises[id].n}"></td><td>${D.exercises[id].n}</td><td><b>${clock(o.avg)}</b></td><td>${clock(o.best)}</td><td>${clock(o.last)} <small class="muted">${fmt(o.lastD, short)}</small></td><td>${o.sets}</td><td>${o.n}</td></tr>`;
  }).join('');
  return `<div class="card" data-tpick data-rest="${rest}"><h2>⏱ Time per exercise</h2>
    <p class="muted">From the first set's start to the last set's end (sets plus the rests between them), averaged over every finished practice.
      Rest between exercises: ${h.restEx != null ? `<b>${clock(h.restEx)}</b> on average` : `${clock(rest)} (Settings)`}.</p>
    <div class="tscroll"><table><tr><th></th><th>Exercise</th><th>Average</th><th>Fastest</th><th>Last</th><th>Sets</th><th>Practices</th></tr>${rows}</table></div>
    <div class="callout blue tpick-total" style="margin-bottom:0">Tick exercises to estimate a practice.</div></div>`;
}

export function historyHTML() {
  const all = historyRows(), stats = durationStats(all);
  const types = [...new Set(all.map(r => r.type))];
  if (ui.histType !== 'all' && !types.includes(ui.histType)) ui.histType = 'all';
  const rows = ui.histType === 'all' ? all : all.filter(r => r.type === ui.histType);
  const timed = all.filter(r => r.practice && r.practice.sec > 0);
  const totalSec = timed.reduce((a, r) => a + r.practice.sec, 0);
  const chip = (k, label) => `<button class="btn small${ui.histType === k ? ' primary' : ''}" data-act="hist-type" data-t="${k}">${label}</button>`;
  const list = rows.length ? rows.map(r => rowHTML(r, stats)).join('')
    : '<p class="muted">Nothing logged yet. Days show up here once you log them (Done / Skipped on an exercise, Done on football or recovery, or a finished practice).</p>';
  return `<div class="grid3">
      <div class="card"><small class="muted">Days logged</small><div class="kpi">${all.length}</div><small>${all.filter(r => r.status === 'done').length} done · ${all.filter(r => r.status === 'missed').length} missed</small></div>
      <div class="card"><small class="muted">Timed practices</small><div class="kpi">${timed.length}</div><small>${clock(totalSec)} in total</small></div>
    </div>
    ${typeCards(stats)}
    <div class="card"><h2>📜 Training days</h2>
      <p class="muted" style="font-size:.85rem">Tap a day for its breakdown. The marker next to a practice compares it with the average of that kind of day:
        <span class="dur-mark usual"><i class="dot"></i></span> within ±${BAND * 100}% ·
        <span class="dur-mark long"><i class="dot"></i></span> longer ·
        <span class="dur-mark short"><i class="dot"></i></span> shorter (the bar runs from half to 1.5× the average; the line is the average).</p>
      ${types.length > 1 ? `<div class="row" style="margin-bottom:10px">${chip('all', 'All')}${types.map(k => chip(k, `${dayTypeOf(k).icon} ${esc(dayTypeOf(k).short)}`)).join('')}</div>` : ''}
      <div class="hlist">${list}</div></div>
    ${timingHTML()}`;
}
