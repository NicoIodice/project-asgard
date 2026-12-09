/* PROGRESS tab: adherence, weight trend, body-weight chart + log, strength table. */
import { D } from '../data.js';
import { S } from '../state.js';
import { TODAY, addDays, diffDays, fmt } from '../util/dates.js';
import { $ } from '../util/html.js';
import { byDate, trend, weighIns } from '../domain/body.js';
import { dayType, dayTypeOf, phaseOf, phaseRate, swappedDays, swappedFrom, usedExercises } from '../domain/plan.js';
import { dayStatus, initialExerciseState, replay, stateOf } from '../domain/progression.js';
import { loadLabel } from '../domain/plates.js';
import { clock, restExSec, timingHistory } from '../domain/session.js';

function chartSVG() {
  const pts = weighIns();
  if (pts.length < 2) return '<p class="muted">Add at least two weigh-ins to see the chart.</p>';
  const W = 640, H = 220, L = 40, R = 12, T = 12, B = 28;
  const x0 = pts[0].d, span = Math.max(1, diffDays(x0, pts[pts.length - 1].d));
  const ks = pts.map(p => p.kg), mn = Math.floor(Math.min(...ks) - 1), mx = Math.ceil(Math.max(...ks) + 1);
  const X = d => L + (W - L - R) * diffDays(x0, d) / span, Y = k => T + (H - T - B) * (1 - (k - mn) / (mx - mn));
  const line = pts.map((p, i) => `${i ? 'L' : 'M'}${X(p.d).toFixed(1)},${Y(p.kg).toFixed(1)}`).join(' ');
  let grid = '';
  const stepK = Math.max(1, Math.round((mx - mn) / 5));
  for (let k = mn; k <= mx; k += stepK) grid += `<line class="ax" x1="${L}" x2="${W - R}" y1="${Y(k)}" y2="${Y(k)}"/><text x="${L - 6}" y="${Y(k) + 4}" text-anchor="end">${k}</text>`;
  const wp = [...S.body].filter(b => typeof b.kg === 'number' && typeof b.waist === 'number').sort(byDate);
  let wl = '';
  if (wp.length >= 2) {
    const wn = Math.min(...wp.map(p => p.waist)) - 2, wx = Math.max(...wp.map(p => p.waist)) + 2;
    const YW = v => T + (H - T - B) * (1 - (v - wn) / (wx - wn));
    wl = `<path class="ln2" d="${wp.map((p, i) => `${i ? 'L' : 'M'}${X(p.d).toFixed(1)},${YW(p.waist).toFixed(1)}`).join(' ')}"/>`;
  }
  return `<svg class="chart" viewBox="0 0 ${W} ${H}">${grid}<path class="ln" d="${line}"/>${wl}
    ${pts.map(p => `<circle class="pt" cx="${X(p.d)}" cy="${Y(p.kg)}" r="3.5"><title>${fmt(p.d)}: ${p.kg} kg${p.waist ? ' · waist ' + p.waist + ' cm' : ''}</title></circle>`).join('')}
    <text x="${L}" y="${H - 6}">${fmt(pts[0].d, { day: 'numeric', month: 'short' })}</text><text x="${W - R}" y="${H - 6}" text-anchor="end">${fmt(pts[pts.length - 1].d, { day: 'numeric', month: 'short' })}</text></svg>
    <div class="legend"><span><i style="background:var(--accent2)"></i>Body weight (kg)</span>${wl ? '<span><i style="background:var(--accent)"></i>Waist (own scale)</span>' : ''}</div>`;
}

function adherence() {
  let planned = 0, done = 0, missed = 0;
  for (let i = 0; i < 28; i++) {
    const d = addDays(TODAY, -i);
    if (d < S.settings.start) break;
    const k = D.dayTypes[dayType(d)];
    if (!k || k.kind === 'rest') continue;
    planned++;
    const s = dayStatus(d);
    if (s === 'done') done++; else if (s === 'missed') missed++;
  }
  return { planned, done, missed };
}

function strengthRows() {
  const st = replay(addDays(TODAY, 1));
  return usedExercises().map(id => {
    const ex = D.exercises[id], x = stateOf(st, id), i = initialExerciseState(id);
    const gain = ex.t === 'time' ? `${x.t - i.t > 0 ? '+' : ''}${x.t - i.t} s` : (x.w - i.w ? `${x.w - i.w > 0 ? '+' : ''}${x.w - i.w} kg` : '—');
    return `<tr><td>${ex.n}</td><td>${ex.t === 'time' ? '—' : loadLabel(ex.t, i.w)}</td><td><b>${ex.t === 'time' ? x.t + ' s' : loadLabel(ex.t, x.w) + ' × ' + x.t}</b></td><td class="${gain.startsWith('+') ? 'ok' : ''}">${gain}</td><td>${x.n}</td><td>${x.last ? fmt(x.last, { day: 'numeric', month: 'short' }) : '—'}</td></tr>`;
  }).join('');
}

/** Average time per exercise from finished practices, with a picker to estimate a custom practice. */
function timingHTML() {
  const h = timingHistory(), ids = Object.keys(h.ex).filter(id => D.exercises[id]);
  if (!ids.length) return `<div class="card"><h2>⏱ Time per exercise</h2><p class="muted">Finish a practice (▶ Start practice on a lift day) and the average time you spend on each exercise shows up here.</p></div>`;
  const rest = h.restEx ?? restExSec();
  ids.sort((a, b) => D.exercises[a].n.localeCompare(D.exercises[b].n));
  const rows = ids.map(id => {
    const o = h.ex[id];
    return `<tr><td><input type="checkbox" data-act="tpick" data-sec="${o.avg}" aria-label="Pick ${D.exercises[id].n}"></td><td>${D.exercises[id].n}</td><td><b>${clock(o.avg)}</b></td><td>${clock(o.best)}</td><td>${clock(o.last)} <small class="muted">${fmt(o.lastD, { day: 'numeric', month: 'short' })}</small></td><td>${o.sets}</td><td>${o.n}</td></tr>`;
  }).join('');
  const days = Object.entries(h.day).map(([t, o]) => `${dayTypeOf(t).icon} ${dayTypeOf(t).short} <b>${clock(o.avg)}</b> (${o.n}×)`).join(' · ');
  return `<div class="card" data-tpick data-rest="${rest}"><h2>⏱ Time per exercise</h2>
    <p class="muted">From the first set's start to the last set's end (sets plus the rests between them), averaged over every finished practice.
      Rest between exercises: ${h.restEx != null ? `<b>${clock(h.restEx)}</b> on average` : `${clock(rest)} (Settings)`}.${days ? ` Whole practice: ${days}.` : ''}</p>
    <div class="tscroll"><table><tr><th></th><th>Exercise</th><th>Average</th><th>Fastest</th><th>Last</th><th>Sets</th><th>Practices</th></tr>${rows}</table></div>
    <div class="callout blue tpick-total" style="margin-bottom:0">Tick exercises to estimate a practice.</div></div>`;
}

/** Days swapped to a stand-in (knee rest instead of legs): count per stand-in, with the dates. */
function swapsHTML() {
  const days = swappedDays(TODAY);
  if (!days.length) return '';
  const short = { day: 'numeric', month: 'short' };
  const list = days.map(d => `${fmt(d, short)} (${dayTypeOf(swappedFrom(d)).short} → ${dayTypeOf(dayType(d)).short})`).join(', ');
  return `<div class="callout swap">🛡️ <b>${days.length} leg day${days.length === 1 ? '' : 's'} swapped</b> for knee rest so far: ${list}.
    <div class="muted" style="font-size:.85rem">The leg exercises below stay at their last logged weight and reps until you log a leg day again.</div></div>`;
}

export function renderProgress() {
  const { planned, done, missed } = adherence();
  const rate = trend(21), p = phaseOf(TODAY), [lo, hi] = phaseRate(p);
  const bodyRows = [...S.body].sort((a, c) => (a.d < c.d ? 1 : -1)).map(b => `<tr><td>${fmt(b.d, { day: 'numeric', month: 'short', year: 'numeric' })}</td><td>${b.kg ?? '—'}</td><td>${b.waist ?? '—'}</td><td>${b.arm ?? '—'}</td><td><button class="btn small" data-act="delbody" data-d="${b.d}">✕</button></td></tr>`).join('');
  $('tab-progress').innerHTML = `
  <div class="grid3">
    <div class="card"><small class="muted">Sessions planned (last 4 weeks)</small><div class="kpi">${planned}</div></div>
    <div class="card"><small class="muted">Done</small><div class="kpi ok">${done}</div><small>${planned ? Math.round(done / planned * 100) : 0}% adherence</small></div>
    <div class="card"><small class="muted">Missed</small><div class="kpi ${missed ? 'bad' : ''}">${missed}</div><small>Unlogged: ${planned - done - missed}</small></div>
    <div class="card"><small class="muted">Weight trend (3 weeks)</small><div class="kpi">${rate == null ? '—' : (rate > 0 ? '+' : '') + rate.toFixed(2) + ' kg/wk'}</div>
      <small>${p.name} target: ${lo > 0 ? '+' : ''}${lo} to ${hi > 0 ? '+' : ''}${hi} kg/wk</small></div>
  </div>
  <div class="card"><h2>Body weight &amp; measurements</h2>
    <p class="muted">Weigh yourself 3 mornings a week (after the toilet, before food) and log the average once a week. Waist: tape at the navel, relaxed. Arm: flexed, widest point.</p>
    <div class="row">
      <input type="date" id="bDate" value="${TODAY}">
      <label class="inline">Weight <input type="number" id="bKg" step="0.1" placeholder="kg"></label>
      <label class="inline">Waist <input type="number" id="bWaist" step="0.5" placeholder="cm"></label>
      <label class="inline">Arm <input type="number" id="bArm" step="0.5" placeholder="cm"></label>
      <button class="btn primary" data-act="addbody">Add</button></div>
    <div style="margin-top:12px">${chartSVG()}</div>
    <details><summary>All entries</summary><div class="tscroll"><table><tr><th>Date</th><th>kg</th><th>Waist</th><th>Arm</th><th></th></tr>${bodyRows}</table></div></details>
  </div>
  <div class="card"><h2>Strength — where every exercise is now</h2>${swapsHTML()}
    <div class="tscroll"><table><tr><th>Exercise</th><th>Start</th><th>Next session</th><th>Gained</th><th>Logged</th><th>Last</th></tr>${strengthRows()}</table></div>
  </div>
  ${timingHTML()}`;
}
