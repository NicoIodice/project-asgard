/* PLAN tab: road-to-July timeline, week strip, and the selected day (workout, or cardio/rest guidance). */
import { D } from '../data.js';
import { S } from '../state.js';
import { ui } from '../ui-state.js';
import { TODAY, addDays, diffDays, fmt, parse, weekdayIndex } from '../util/dates.js';
import { $, esc } from '../util/html.js';
import { dayType, dayTypeOf, exercisesOn, isDeload, phaseOf, plannedType, swapOptions, swappedFrom, weekNo } from '../domain/plan.js';
import { dayStatus, replay, stateOf } from '../domain/progression.js';
import { loadLabel, loadPlan } from '../domain/plates.js';
import { LEGEND, bodyMap, muscleChips } from '../ui/bodymap.js';
import { howLinks } from '../ui/how-links.js';
import { exerciseMedia, mobilityRoutine } from '../ui/media.js';
import { practiceLogHTML, sessionCardClass, sessionCardHTML, sessionControlsHTML, sessionWarmupHTML, warmupCardClass } from './session.js';
import { clock, estimateSec, restFor, restLabel, timingHistory } from '../domain/session.js';

/** Result buttons: first whether it was done (Done and Skipped exclude each other), then how it went. */
const RESULT_MAIN = [['done', '✅ Done'], ['skip', '⏭ Skipped']];
const RESULT_FEEL = [['easy', '💪 Easy'], ['hard', '🥵 Hard'], ['partial', '⚠️ Missed reps']];
const DONE = new Set(['done', 'easy', 'hard', 'partial']);

function timelineHTML() {
  const total = D.phases.totalWeeks, st = S.settings.start;
  const short = { day: 'numeric', month: 'short' };
  const segs = D.phases.phases.map(p => {
    const tip = `${p.name} · weeks ${p.from}–${p.to} (${fmt(addDays(st, (p.from - 1) * 7), short)} – ${fmt(addDays(st, p.to * 7 - 1), short)})
Training: ${p.train}
Food: ${p.food}`;
    return `<div tabindex="0" style="flex:${p.to - p.from + 1};background:${p.color}" data-tip="${esc(tip)}"><span>${p.name}</span></div>`;
  }).join('');
  const pos = Math.max(0, Math.min(1, (diffDays(S.settings.start, TODAY) + 0.5) / (total * 7))) * 100;
  const long = { day: 'numeric', month: 'short', year: 'numeric' };
  return `<div class="timeline">${segs}<span class="now" style="left:${pos}%" title="Today"></span></div>
   <div class="row muted" style="font-size:.78rem"><span>${fmt(st, long)}</span>
   <span style="margin:auto">Deload weeks: ${D.phases.deloadWeeks.join(', ')} · ▮ = today</span><span>${fmt(addDays(st, total * 7 - 1), long)}</span></div>`;
}

export function renderPlan() {
  const days = [...Array(7)].map((_, i) => addDays(ui.week, i));
  const strip = days.map(d => {
    const t = dayTypeOf(dayType(d)), stt = dayStatus(d);
    const cls = ['day', d === ui.sel ? 'sel' : '', d === TODAY ? 'today' : '', stt === 'done' ? 'done' : '', stt === 'missed' ? 'missed' : '', isDeload(d) ? 'dl' : ''].join(' ');
    return `<div class="${cls}" data-act="sel" data-d="${d}"><div class="dn">${D.weekdays[weekdayIndex(d)]}</div><div class="dd">${parse(d).getDate()}</div>
      <div class="ic">${t.icon}</div><div class="dt">${t.short}</div><div style="font-size:.75rem">${stt === 'done' ? '✅' : stt === 'missed' ? '❌' : '&nbsp;'}</div></div>`;
  }).join('');
  const w = weekNo(ui.week), p = phaseOf(ui.week);
  $('tab-plan').innerHTML = `
  <div class="card">
    <div class="row"><h2 style="margin:0">Road to July</h2><span class="right muted">${phaseOf(TODAY).name} phase now</span></div>
    ${timelineHTML()}
  </div>
  <div class="card">
    <div class="weeknav">
      <button class="btn small" data-act="wk" data-n="-7">◀ Week</button>
      <button class="btn small" data-act="today">Today</button>
      <button class="btn small" data-act="wk" data-n="7">Week ▶</button>
      <b style="margin-left:8px">Week ${w < 1 ? '–' : w}</b>
      <span class="pill" style="border-color:${p.color};color:${p.color}">${p.name}</span>
      ${isDeload(ui.week) ? '<span class="pill deload">Deload week</span>' : ''}
      <span class="muted right" style="font-size:.85rem">${fmt(ui.week, { day: 'numeric', month: 'short' })} – ${fmt(addDays(ui.week, 6), { day: 'numeric', month: 'short' })}</span>
    </div>
    <div class="week">${strip}</div>
  </div>
  <div id="dayDetail"></div>`;
  renderDay();
}

function dayHeaderHTML(d, typeId, t, p, dl) {
  const practice = (S.logs[d] || {}).practice;
  const typeSel = `<select data-act="override" data-d="${d}">${Object.entries(D.dayTypes).map(([k, v]) => `<option value="${k}"${k === typeId ? ' selected' : ''}>${v.icon} ${v.name}</option>`).join('')}</select>
    ${S.overrides[d] && S.overrides[d] !== S.settings.template[weekdayIndex(d)] && !swappedFrom(d) ? `<button class="btn small" data-act="unoverride" data-d="${d}">Back to template</button>` : ''}`;
  return `<div class="card">
    <div class="row"><div><h2 style="margin:0">${t.icon} ${t.name}</h2>
      <div class="muted">${fmt(d, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })} · Week ${weekNo(d)} · <span style="color:${p.color}">${p.name}</span>
      ${dl ? ' · <span class="pill deload">Deload: 2 sets, same weight, stop 3 reps before failure</span>' : ''}
      ${practice ? ` · <span class="pill" title="Work ${clock(practice.work)} · rest ${clock(practice.rest)}">⏱ Practice ${clock(practice.sec)} · ${practice.sets} sets</span>` : ''}</div></div>
      <div class="right row"><span class="muted" style="font-size:.85rem">Change this day:</span>${typeSel}</div></div>
    ${swapHTML(d, typeId)}`;
}

/** On a planned leg day: one-tap swap to a stand-in day (knee rest). On a swapped day: what it replaced and the way back. */
function swapHTML(d, typeId) {
  const from = swappedFrom(d);
  if (from) {
    const t = dayTypeOf(typeId), f = dayTypeOf(from);
    return `<div class="callout swap"><b>${t.icon} Swapped from ${f.icon} ${esc(f.name)}.</b> ${esc(t.swapNote || '')}
      <div class="row" style="margin-top:8px"><button class="btn small" data-act="unswap" data-d="${d}">${f.icon} Back to ${esc(f.short)}</button></div></div>`;
  }
  if (typeId !== plannedType(d)) return '';
  const opts = swapOptions(typeId);
  if (!opts.length) return '';
  return `<div class="callout swap">${opts.map(([k, t]) => `<div class="row"><span>${esc(t.swapPrompt || '')}</span>
      <button class="btn small primary" data-act="swap" data-d="${d}" data-t="${k}">${t.icon} Swap to ${esc(t.name)}</button></div>
      <div class="muted" style="font-size:.85rem;margin-top:6px">${esc(t.swapNote || '')}</div>`).join('')}</div>`;
}

export function renderDay() {
  const d = ui.sel, typeId = dayType(d), t = dayTypeOf(typeId), p = phaseOf(d), dl = isDeload(d);
  const L = S.logs[d] || {}, stt = dayStatus(d), future = d > TODAY;
  let html = dayHeaderHTML(d, typeId, t, p, dl);
  if (future) html += `<div class="callout blue" style="margin-top:12px">Planned. Weights shown are what you'd do if your training stays as logged so far — they update automatically as you log.</div>`;
  if (t.kind !== 'lift') { $('dayDetail').innerHTML = html + nonLiftHTML(typeId, p, d, L, stt, future) + '</div>'; return; }
  $('dayDetail').innerHTML = html + liftHTML(d, typeId, dl, L, stt, future) + '</div>';
}

function liftHTML(d, typeId, dl, L, stt, future) {
  const st = replay(d), ids = exercisesOn(d, typeId);
  const allP = new Set(), allS = new Set();
  ids.forEach(id => { D.exercises[id].p.forEach(m => allP.add(m)); D.exercises[id].x.forEach(m => allS.add(m)); });
  const t = dayTypeOf(typeId), sets = ids.reduce((a, id) => a + (dl ? 2 : D.exercises[id].s), 0);
  const hist = timingHistory(), est = dl ? null : estimateSec(ids, hist), warm = Number(S.settings.warmupMin) || 10;
  let html = `<div class="grid2" style="margin-top:12px">
     <div><div class="daymap">${bodyMap([...allP], [...allS], 200, true)}</div>${LEGEND}</div>
     <div>
       <div class="row" style="gap:18px"><div><div class="kpi">${ids.length}</div><small>exercises</small></div><div><div class="kpi">${sets}</div><small>sets</small></div><div><div class="kpi">~${est ? Math.round(est / 60 + warm) : Math.round(sets * (t.minPerSet || 2.4) + 1 + warm)}</div><small>minutes${est ? ' (your times)' : ''}, warm-up included</small></div></div>
       <div class="chips">${muscleChips([...allP], [...allS], true)}</div>
       ${D.content.autoAdjust}
     </div></div>`;
  html += sessionControlsHTML(d, future) + practiceLogHTML(L.practice) + warmupHTML(d, t, warm);
  ids.forEach((id, i) => { html += exerciseHTML(d, id, i, st, L, dl, future, hist); });
  if (!future) html += `<div class="row" style="margin-top:10px">
      ${stt === 'done' ? '' : `<button class="btn primary" data-act="alldone" data-d="${d}">✅ Mark the rest as done</button>`}
      <button class="btn" data-act="daymissed" data-d="${d}">${stt === 'missed' ? 'Undo missed' : '❌ Missed this day'}</button>
      <button class="btn" data-act="clearday" data-d="${d}">Clear log</button>
      <span class="muted right">${stt === 'done' ? '✅ Session complete' : stt === 'missed' ? '❌ Marked as missed' : ''}</span></div>`;
  return html + `<div style="margin-top:10px"><textarea placeholder="Notes (sleep, pain, energy…)" data-act="note" data-d="${d}">${esc(L.note || '')}</textarea></div>`;
}

/** Exercise 0: the warm-up. In a practice it counts down and leads on to the first exercise. */
function warmupHTML(d, t, min) {
  return `<div class="ex ex-warm${warmupCardClass(d)}" data-ex="warmup">
      <div class="ex-head"><div class="num">0</div><div class="info">
        <h4 style="margin:0">Warm-up</h4>
        <div class="rx">${min} min · every time, you're 40 now 😉</div>
        <ul class="tight">${(t.warmup || []).map(w => `<li>${esc(w)}</li>`).join('')}</ul>
      </div></div>
      ${sessionWarmupHTML(d)}</div>`;
}

function exerciseHTML(d, id, i, st, L, dl, future, hist) {
  const ex = D.exercises[id], x = stateOf(st, id), e = (L.ex || {})[id] || {}, nSets = dl ? 2 : ex.s;
  const w = typeof e.w === 'number' ? e.w : x.w;
  const lp = loadPlan(ex.t, w);
  const reps = ex.t === 'time' ? `${x.t} s` : `${x.t} reps`;
  const each = ex.each ? ` per ${ex.each}` : '';
  const wInput = ex.t === 'time' ? '' : `<label class="inline" style="margin:0">Used <input type="number" step="0.5" min="0" value="${w}" data-act="w" data-d="${d}" data-id="${id}"${future ? ' disabled' : ''}> kg${ex.t === 'bw' ? ' extra' : ''}</label>`;
  const rInput = `<label class="inline" style="margin:0" title="What you actually did per set (if the sets differed, the lowest). Fewer than the target counts as missed reps.">${ex.t === 'time' ? 'Held' : 'Reps'} <input type="number" step="1" min="0" value="${typeof e.r === 'number' ? e.r : x.t}" data-act="reps" data-d="${d}" data-id="${id}"${future ? ' disabled' : ''}>${ex.t === 'time' ? ' s' : ''}</label>`;
  const btn = ([s, l], on) => `<button class="o${on ? ' on' : ''}" data-s="${s}" data-act="res" data-d="${d}" data-id="${id}">${l}</button>`;
  const btns = future ? '<span class="muted" style="font-size:.85rem">Log it on the day.</span>' :
    `<span class="resgroup">${RESULT_MAIN.map(r => btn(r, r[0] === 'done' ? DONE.has(e.s) : e.s === r[0])).join('')}</span>
     <span class="resgroup feel${DONE.has(e.s) ? '' : ' idle'}" title="How did it go? (counts as Done)"><small class="muted">How was it?</small>${RESULT_FEEL.map(r => btn(r, e.s === r[0])).join('')}</span>`;
  const tm = hist.ex[id];
  const timing = tm ? `<div class="avgline">⏱ Usually ${clock(tm.avg)} on this exercise (${tm.n} practice${tm.n === 1 ? '' : 's'} · fastest ${clock(tm.best)} · last ${clock(tm.last)})</div>` : '';
  return `<div class="ex st-${e.s || 'none'}${sessionCardClass(d, id)}" data-ex="${id}">
      <div class="ex-head"><div class="num">${i + 1}</div><div class="info">
        <h4 style="margin:0">${ex.n} ${howLinks(id)}</h4>
        <div class="rx">${nSets} × ${reps}${each}${ex.t !== 'time' ? ' · ' + loadLabel(ex.t, w) : ''}</div>
        <div class="load${lp.ok ? '' : ' bad'}">${lp.txt ? '🏋 ' + lp.txt + ' · ' : ''}range ${ex.r[0]}–${ex.r[1]}${ex.t === 'time' ? ' s' : ''} · rest ${restLabel(restFor(id))}</div>
        ${timing}
        <div class="chips">${muscleChips(ex.p, ex.x)}</div>
      </div><div class="mini">${bodyMap(ex.p, ex.x, 96, false)}</div></div>
      ${sessionCardHTML(d, id, nSets, hist)}
      <div class="why${x.warn ? ' warn' : ''}">${x.n ? '↗ ' : ''}${esc(x.why)}</div>
      ${exerciseMedia(id)}
      <details><summary>How to do it</summary><ol>${ex.c.map(c => `<li>${esc(c)}</li>`).join('')}</ol>${ex.alt ? `<div class="muted" style="font-size:.85rem">💡 ${esc(ex.alt)}</div>` : ''}</details>
      <div class="logrow">${wInput}${rInput}${btns}</div></div>`;
}

function nonLiftHTML(typeId, p, d, L, stt, future) {
  const cut = p.id === 'cut' || p.id === 'peak';
  let body = '';
  if (typeId === 'football') body = `<div class="grid2" style="margin-top:12px"><div>
     <h3>⚽ Football — 60 min</h3><ul class="tight">
     <li><b>Before (45–60 min):</b> banana or 3 dates — keep it.</li>
     <li><b>During:</b> 500 ml water; on long/hot sessions add a pinch of salt or an electrolyte tab.</li>
     <li><b>After (within 2 h):</b> 30–40 g protein + carbs. This is a hard session — treat it like leg day.</li>
     <li><b>5 min cool-down:</b> hip flexors, groin, hamstrings, calves (30 s each side).</li></ul>
     <div class="callout">Football counts as your conditioning. No extra HIIT needed in any phase.</div></div>
     <div>${bodyMap(['quads', 'hamstrings', 'calves', 'glutes'], ['abs', 'obliques'], 180, true)}${LEGEND}</div></div>`;
  else if (typeId === 'recovery') body = `<div class="grid2" style="margin-top:12px"><div>
     <h3>🚴 Bike ${cut ? '35–40' : '30'} min, Zone 2</h3>
     <p>Easy pace — you can talk in full sentences. Heart rate about <b>108–126 bpm</b> (60–70% of ~180 max at 40).</p>
     <h3>🧘 Mobility, 10 min (on your mat)</h3>${mobilityRoutine()}</div>
     <div>${bodyMap(['quads', 'calves'], ['glutes', 'hamstrings'], 180, true)}${LEGEND}</div></div>`;
  else body = `<div style="margin-top:12px"><h3>😴 Rest day</h3><ul class="tight">
     <li>Walk 30–45 min — aim for <b>${cut ? '10,000' : '8,000'} steps</b> today.</li>
     <li>Optional: the 10-min mobility routine below.</li>
     <li>Sleep 7–9 h. Muscle is built on rest days, not in the session.</li>
     <li>Eat the same protein as on training days; fewer carbs is fine.</li></ul>
     <details><summary>Mobility routine</summary>${mobilityRoutine()}</details></div>`;
  if (!future) body += `<div class="row" style="margin-top:12px">
     <button class="btn ${stt === 'done' ? 'primary' : ''}" data-act="simple" data-s="done" data-d="${d}">✅ Done</button>
     <button class="btn ${stt === 'missed' ? 'primary' : ''}" data-act="simple" data-s="missed" data-d="${d}">❌ Not done</button>
     <button class="btn" data-act="clearday" data-d="${d}">Clear</button></div>`;
  return body + `<div style="margin-top:10px"><textarea placeholder="Notes" data-act="note" data-d="${d}">${esc(L.note || '')}</textarea></div>`;
}
