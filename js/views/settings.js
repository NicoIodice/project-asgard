/* SETTINGS tab: profile, equipment flags, plates, weekly template, starting weights, backup. */
import { D } from '../data.js';
import { S } from '../state.js';
import { $ } from '../util/html.js';
import { usedExercises } from '../domain/plan.js';
import { dateField } from '../ui/calendar.js';

const LOAD_KIND = { db2: 'each dumbbell', db1: 'one dumbbell', bar: 'long bar' };

export function renderSettings() {
  const s = S.settings;
  const dayOptions = sel => Object.entries(D.dayTypes).map(([k, v]) => `<option value="${k}"${sel === k ? ' selected' : ''}>${v.icon} ${v.short}</option>`).join('');
  const tmpl = D.weekdays.map((wd, i) => `<label class="inline" style="margin-bottom:6px">${wd}<select data-act="tmpl" data-i="${i}">${dayOptions(s.template[i])}</select></label>`).join('');
  const plates = Object.keys(s.plates).sort((a, b) => b - a).map(k => `<label class="inline">${k} kg × <input type="number" min="0" step="1" value="${s.plates[k]}" data-act="plate" data-k="${k}" style="width:64px"></label>`).join('');
  const sw = usedExercises().filter(id => D.exercises[id].t !== 'time').map(id => {
    const ex = D.exercises[id], v = typeof s.startWeights[id] === 'number' ? s.startWeights[id] : ex.w;
    return `<tr><td>${ex.n}</td><td>${LOAD_KIND[ex.t] || 'extra load'}</td><td><input type="number" step="0.5" min="0" value="${v}" data-act="sw" data-id="${id}"> kg</td></tr>`;
  }).join('');
  $('tab-settings').innerHTML = `
  <div class="grid2">
    <div class="card"><h2>You</h2>
      <div class="row"><label class="inline">Age <input type="number" value="${s.age}" data-act="set" data-k="age"></label>
      <label class="inline">Height (cm) <input type="number" value="${s.height}" data-act="set" data-k="height"></label></div>
      <div class="row" style="margin-top:8px"><label class="inline">Weight on 1 Aug <input type="number" step="0.1" value="${s.aug1Kg}" data-act="set" data-k="aug1Kg"></label></div>
      <h3 style="margin-top:14px">Build phase strategy</h3>
      <select data-act="setsel" data-k="buildMode">
        <option value="bulk"${s.buildMode === 'bulk' ? ' selected' : ''}>Lean bulk (+300 kcal) — you can see the outline of your upper abs</option>
        <option value="recomp"${s.buildMode === 'recomp' ? ' selected' : ''}>Recomp (maintenance) — still some belly fat</option></select>
    </div>
    <div class="card"><h2>Equipment</h2>
      <label class="inline"><input type="checkbox" data-act="chk" data-k="hasBar"${s.hasBar ? ' checked' : ''}> I have a pull-up bar</label>
      <label class="inline"><input type="checkbox" data-act="chk" data-k="hasBench"${s.hasBench ? ' checked' : ''}> I have a bench</label>
      <h3 style="margin-top:12px">Plates (total count you own)</h3><div class="row">${plates}</div>
      <label class="inline" style="margin-top:8px">Fixed dumbbell pairs <input type="text" value="${(s.dbPairs || []).join(', ')}" data-act="pairs" style="width:110px"> kg each (comma-separated)</label></div>
  </div>
  <div class="card"><h2>Practice timers</h2>
    <p class="muted">In practice mode the rest starts by itself when you end a set or finish an exercise, and counts down to these times.
      Heavy lifts are the 5–8-rep compound exercises (squat, deadlift, presses, rows, Bulgarian split squat, squat jump): a very short rest there usually costs reps on the next set.
      ${(() => { const m = Object.values(D.exercises).filter(e => e.restMin); return m.length ? `Never less than: ${m.map(e => `${e.n} ${e.restMin} s`).join(', ')} (<code>restMin</code> in data/exercises.json).` : ''; })()}</p>
    <div class="row">
      <label class="inline">Between sets <input type="number" min="10" step="5" value="${s.restSet}" data-act="set" data-k="restSet"> s</label>
      <label class="inline">Between sets, heavy lifts <input type="number" min="10" step="5" value="${s.restHeavy}" data-act="set" data-k="restHeavy"> s</label>
      <label class="inline">Between exercises <input type="number" min="10" step="5" value="${s.restEx}" data-act="set" data-k="restEx"> s</label>
      <label class="inline">Warm-up <input type="number" min="1" step="1" value="${s.warmupMin ?? 10}" data-act="set" data-k="warmupMin"> min</label>
      <label class="inline">Get ready for a plank <input type="number" min="0" step="1" value="${s.holdPrep ?? 5}" data-act="set" data-k="holdPrep"> s</label>
      <label class="inline">Switch sides (side plank) <input type="number" min="0" step="1" value="${s.holdSwitch ?? 5}" data-act="set" data-k="holdSwitch"> s</label>
      <label class="inline">Beep the last <input type="number" min="0" max="15" step="1" value="${s.beepLead ?? 5}" data-act="set" data-k="beepLead"> s of every countdown (0 = no beeps)</label></div>
    <div class="row" style="margin-top:8px">
      <label class="inline"><input type="checkbox" data-act="chk" data-k="alarm"${s.alarm === false ? '' : ' checked'}> Sounds: the alarm when a rest, the warm-up or a plank hold is over (a rest rings again after 15 s and 30 s if you don't press anything) and the countdown beeps</label>
      <button class="btn small" data-act="testalarm">🔔 Test alarm</button></div>
    <p class="muted" style="font-size:.85rem;margin-bottom:0">The sounds are scheduled ahead on the audio clock, so they also ring with the page in the background or another app in front; during a practice the page keeps an inaudible sound running so the browser doesn't put it to sleep. Keep the page open (the screen stays on while it is in front) and turn the volume up. Vibration only works with the page in front.</p></div>
  <div class="card"><h2>Body check-in</h2>
    <p class="muted">How often the 📏 check-in asks for each measurement. When one is due, finishing a practice reminds you to take it the next morning, before eating or drinking; it never stops you from finishing (0 = never ask).</p>
    <div class="row">
      <label class="inline">Weight every <input type="number" min="0" step="1" value="${s.weighEvery ?? 7}" data-act="set" data-k="weighEvery"> days</label>
      <label class="inline">Waist every <input type="number" min="0" step="1" value="${s.waistEvery ?? 14}" data-act="set" data-k="waistEvery"> days</label>
      <label class="inline">Arm, chest, thigh every <input type="number" min="0" step="1" value="${s.measureEvery ?? 28}" data-act="set" data-k="measureEvery"> days</label></div></div>
  <div class="card"><h2>Weekly template</h2><p class="muted">Default day for each weekday. You can still change any single day on the Plan tab.</p><div>${tmpl}</div>
    <div class="row" style="margin-top:8px">Plan start (the Monday of the week you pick) ${dateField({ value: s.start, act: 'setdate', label: 'Plan start' })}</div></div>
  <div class="card"><h2>Starting weights</h2><p class="muted">These are my estimates from what you told me (12 kg dumbbells, 18 kg bar). Correct them before your first session — progress is calculated from here.</p>
    <div class="tscroll"><table><tr><th>Exercise</th><th>Load</th><th>Start</th></tr>${sw}</table></div></div>
  <div class="card"><h2>Backup</h2><p class="muted">Your progress is saved in this browser only. If you move the file or change browser, export first and import there.</p>
    <div class="row"><button class="btn" data-act="export">⬇ Export backup</button>
    <label class="btn" style="display:inline-block">⬆ Import backup<input type="file" accept=".json" data-act="import" style="display:none"></label>
    <button class="btn" data-act="reset" style="border-color:var(--bad)">Reset everything</button></div></div>`;
}
