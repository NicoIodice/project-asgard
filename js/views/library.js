/* EXERCISES tab: every exercise with cues and muscle map, or (toggle at the top) the training history. */
import { D } from '../data.js';
import { S } from '../state.js';
import { $, esc } from '../util/html.js';
import { LIFT_TYPES, dayExercises } from '../domain/plan.js';
import { LEGEND, bodyMap, muscleChips } from '../ui/bodymap.js';
import { howLinks } from '../ui/how-links.js';
import { exerciseMedia } from '../ui/media.js';
import { restFor, restLabel } from '../domain/session.js';
import { ui } from '../ui-state.js';
import { historyRows } from '../domain/history.js';
import { historyHTML } from './history.js';

function libCard(id) {
  const ex = D.exercises[id];
  return `<div class="ex"><div class="ex-head"><div class="info"><h4>${ex.n} ${howLinks(id)}</h4>
    <div class="muted" style="font-size:.85rem">${ex.s} sets × ${ex.r[0]}–${ex.r[1]}${ex.t === 'time' ? ' s' : ' reps'}${ex.each ? ' per ' + ex.each : ''} · rest ${restLabel(restFor(id))}</div>
    <div class="chips">${muscleChips(ex.p, ex.x)}</div></div>
    <div>${bodyMap(ex.p, ex.x, 120, false)}</div></div>
    ${exerciseMedia(id)}
    <ol style="margin:4px 0;padding-left:18px;font-size:.88rem">${ex.c.map(c => `<li>${esc(c)}</li>`).join('')}</ol>
    ${ex.alt ? `<div class="muted" style="font-size:.82rem">💡 ${esc(ex.alt)}</div>` : ''}</div>`;
}

/** Library / History switch. */
function viewSwitch() {
  const n = historyRows().length, b = (v, label) => `<button class="${ui.libView === v ? 'on' : ''}" data-act="lib-view" data-v="${v}" aria-pressed="${ui.libView === v}">${label}</button>`;
  return `<div class="seg" role="group" aria-label="Exercises view">${b('lib', '📚 Library')}${b('history', `📜 History${n ? ` <span class="badge">${n}</span>` : ''}`)}</div>`;
}

export function renderLib() {
  if (ui.libView === 'history') { $('tab-lib').innerHTML = viewSwitch() + historyHTML(); return; }
  const used = new Set();
  let html = viewSwitch() + '<div class="card"><h2>Exercise library</h2><p class="muted">Every exercise in your plan, with the muscles it works. Red = main muscles, orange = also working.</p>' + LEGEND + '</div>';
  LIFT_TYPES.forEach(k => {
    const ids = dayExercises(k, S.settings);
    ids.forEach(i => used.add(i));
    html += `<div class="card"><h2>${D.dayTypes[k].icon} ${D.dayTypes[k].name}</h2><div class="grid2">${ids.map(libCard).join('')}</div></div>`;
  });
  const extra = Object.keys(D.exercises).filter(i => !used.has(i));
  if (extra.length) html += `<div class="card"><h2>Unlocked with equipment</h2><div class="grid2">${extra.map(libCard).join('')}</div></div>`;
  $('tab-lib').innerHTML = html;
}
