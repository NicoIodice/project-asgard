/* PROGRESS tab: adherence, weight trend, body-weight chart + log, strength table. */
import { D } from '../data.js';
import { S } from '../state.js';
import { TODAY, addDays, diffDays, fmt } from '../util/dates.js';
import { $ } from '../util/html.js';
import { BODY_FIELDS, byDate, checkinStatus, trend, weighIns } from '../domain/body.js';
import { dayType, dayTypeOf, phaseOf, phaseRate, swappedDays, swappedFrom, usedExercises } from '../domain/plan.js';
import { dayStatus, initialExerciseState, replay, stateOf } from '../domain/progression.js';
import { loadLabel } from '../domain/plates.js';
import { clock } from '../domain/session.js';
import { dateField } from '../ui/calendar.js';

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
  const bodyRows = [...S.body].sort((a, c) => (a.d < c.d ? 1 : -1)).map(b => `<tr><td>${fmt(b.d, { day: 'numeric', month: 'short', year: 'numeric' })}</td>${BODY_FIELDS.map(f => `<td>${b[f.k] ?? '—'}</td>`).join('')}<td><button class="btn small" data-act="delbody" data-d="${b.d}">✕</button></td></tr>`).join('');
  const due = checkinStatus().filter(x => x.left <= 0);
  $('tab-progress').innerHTML = `
  <div class="grid3">
    <div class="card"><small class="muted">Sessions planned (last 4 weeks)</small><div class="kpi">${planned}</div></div>
    <div class="card"><small class="muted">Done</small><div class="kpi ok">${done}</div><small>${planned ? Math.round(done / planned * 100) : 0}% adherence</small></div>
    <div class="card"><small class="muted">Missed</small><div class="kpi ${missed ? 'bad' : ''}">${missed}</div><small>Unlogged: ${planned - done - missed}</small></div>
    <div class="card"><small class="muted">Weight trend (3 weeks)</small><div class="kpi">${rate == null ? '—' : (rate > 0 ? '+' : '') + rate.toFixed(2) + ' kg/wk'}</div>
      <small>${p.name} target: ${lo > 0 ? '+' : ''}${lo} to ${hi > 0 ? '+' : ''}${hi} kg/wk</small></div>
  </div>
  <div class="card"><h2>Body weight &amp; measurements</h2>
    <p class="muted">Weigh yourself 3 mornings a week (after the toilet, before food) and log the average once a week: the weight trend is what tells the Nutrition tab to eat more or less.
      Waist every 2 weeks, arm / chest / thigh every 4 weeks (they change slowly; measuring more often only shows noise). Same time of day, same tape, same spot. Intervals in Settings.</p>
    ${due.length ? `<div class="callout swap">📏 Due now: <b>${due.map(x => x.f.n).join(', ')}</b>. Take it in the morning, before eating or drinking. <button class="btn small" data-act="checkin-open">📏 Check-in</button></div>` : ''}
    <div class="row">
      ${dateField({ id: 'bDate', value: TODAY, max: TODAY, label: 'Measured on' })}
      ${BODY_FIELDS.map(f => `<label class="inline">${f.n} <input type="number" id="b_${f.k}" step="${f.step}" min="0" placeholder="${f.unit}" title="${f.hint}"></label>`).join('')}
      <button class="btn primary" data-act="addbody">Add</button></div>
    <div style="margin-top:12px">${chartSVG()}</div>
    <details><summary>All entries</summary><div class="tscroll"><table><tr><th>Date</th>${BODY_FIELDS.map(f => `<th>${f.k === 'kg' ? 'kg' : f.n}</th>`).join('')}<th></th></tr>${bodyRows}</table></div></details>
  </div>
  <div class="card"><h2>Strength — where every exercise is now</h2>${swapsHTML()}
    <div class="tscroll"><table><tr><th>Exercise</th><th>Start</th><th>Next session</th><th>Gained</th><th>Logged</th><th>Last</th></tr>${strengthRows()}</table></div>
  </div>
  <div class="card row"><span>⏱ <b>Time per exercise</b> and every practice you've done, with its length against your usual one, are in the training history.</span>
    <button class="btn small right" data-act="open-history">📜 Open history</button></div>`;
}
