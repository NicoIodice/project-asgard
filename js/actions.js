/* User actions. Handlers are looked up by the element's data-act attribute (event delegation). */
import { D } from './data.js';
import { S, save, resetState, importState } from './state.js';
import { ui } from './ui-state.js';
import { TODAY, addDays, fmt, mondayOf, weekdayIndex } from './util/dates.js';
import { $ } from './util/html.js';
import { dayExercises, dayType, plannedType } from './domain/plan.js';
import { replay, stateOf } from './domain/progression.js';
import * as practice from './domain/session.js';
import { loadLabel, loadPlan } from './domain/plates.js';
import { restFor, restLabel } from './domain/session.js';
import { alarm, unlockAudio } from './ui/alarm.js';
import { render, renderHeader, renderPlan, setTab } from './render.js';

/* ---------- log helpers ---------- */
function ensureLog(d) {
  if (!S.logs[d]) S.logs[d] = { type: dayType(d), ex: {} };
  if (!S.logs[d].ex) S.logs[d].ex = {};
  S.logs[d].type = dayType(d);
  return S.logs[d];
}
/** Drop a day's log if nothing meaningful is left in it. */
function cleanLog(d) {
  const L = S.logs[d];
  if (L && !L.status && !L.note && !L.practice && (!L.ex || !Object.values(L.ex).some(e => e && (e.s || typeof e.w === 'number' || typeof e.r === 'number')))) delete S.logs[d];
}
const commit = () => { save(); render(); };
/** Scroll the highlighted exercise card into view after a render. */
const focusActive = () => document.querySelector('.ex-active')?.scrollIntoView({ behavior: 'smooth', block: 'center' });

/* ---------- click actions ---------- */
const click = {
  sel(el) { ui.sel = el.dataset.d; renderPlan(); },
  wk(el) { ui.week = addDays(ui.week, Number(el.dataset.n)); ui.sel = ui.week; renderPlan(); },
  today() { ui.sel = TODAY; ui.week = mondayOf(TODAY); renderPlan(); },

  res(el) {
    const d = el.dataset.d, id = el.dataset.id, L = ensureLog(d), cur = L.ex[id] || {};
    const num = act => { const i = document.querySelector(`input[data-act="${act}"][data-id="${id}"]`); return i && i.value !== '' ? Number(i.value) : NaN; };
    const w = num('w'), r = num('reps');
    if (cur.s === el.dataset.s) delete cur.s;
    else { cur.s = el.dataset.s; if (!isNaN(w)) cur.w = w; if (!isNaN(r)) cur.r = r; }
    L.ex[id] = cur;
    if (L.status === 'missed') delete L.status;
    cleanLog(d); commit();
  },
  alldone(el) {
    const d = el.dataset.d, L = ensureLog(d), st = replay(d);
    delete L.status;
    dayExercises(dayType(d)).forEach(id => {
      const cur = L.ex[id] || {};
      if (!cur.s) {
        cur.s = 'done';
        if (typeof cur.w !== 'number') cur.w = stateOf(st, id).w;
        if (typeof cur.r !== 'number') cur.r = stateOf(st, id).t;
      }
      L.ex[id] = cur;
    });
    commit();
  },
  daymissed(el) {
    const d = el.dataset.d, L = ensureLog(d);
    if (L.status === 'missed') delete L.status; else L.status = 'missed';
    cleanLog(d); commit();
  },
  simple(el) {
    const d = el.dataset.d, L = ensureLog(d);
    L.status = L.status === el.dataset.s ? undefined : el.dataset.s;
    if (!L.status) delete L.status;
    cleanLog(d); commit();
  },
  clearday(el) {
    const d = el.dataset.d;
    if (confirm('Clear everything logged on ' + fmt(d) + '?')) { delete S.logs[d]; commit(); }
  },
  /** A default swap (defaults.json overrides) is undone by storing the template type, so it does not come back on reload. */
  unoverride(el) {
    const d = el.dataset.d;
    if ((D.defaults.overrides || {})[d]) S.overrides[d] = S.settings.template[weekdayIndex(d)]; else delete S.overrides[d];
    commit();
  },
  /** Swap one planned day (e.g. a leg day) for its stand-in (e.g. Core + Back); saved like any day change. */
  swap(el) {
    const d = el.dataset.d, t = el.dataset.t;
    if (!D.dayTypes[t]) return;
    S.overrides[d] = t;
    if (S.logs[d]) S.logs[d].type = t;
    commit();
  },
  /** Undo a swap: back to what the day was planned as (a default swap counts as planned). */
  unswap(el) {
    const d = el.dataset.d, planned = plannedType(d);
    if ((D.defaults.overrides || {})[d]) S.overrides[d] = planned; else delete S.overrides[d];
    if (S.logs[d]) S.logs[d].type = planned;
    commit();
  },

  addbody() {
    const dd = $('bDate').value, kg = parseFloat($('bKg').value), wa = parseFloat($('bWaist').value), ar = parseFloat($('bArm').value);
    if (!dd || (isNaN(kg) && isNaN(wa) && isNaN(ar))) return;
    let entry = S.body.find(b => b.d === dd);
    if (!entry) { entry = { d: dd, kg: null, waist: null, arm: null }; S.body.push(entry); }
    if (!isNaN(kg)) entry.kg = kg;
    if (!isNaN(wa)) entry.waist = wa;
    if (!isNaN(ar)) entry.arm = ar;
    commit();
  },
  delbody(el) { S.body = S.body.filter(b => b.d !== el.dataset.d); commit(); },

  testalarm() { unlockAudio(); alarm(); },

  kcaladj(el) { S.settings.kcalAdj = Number(S.settings.kcalAdj || 0) + Number(el.dataset.n); commit(); },
  kcalreset() { S.settings.kcalAdj = 0; commit(); },

  /* ----- practice session (timers) ----- */
  'sess-start'(el) {
    ui.sel = el.dataset.d; ui.week = mondayOf(ui.sel);
    practice.startSession(el.dataset.d); commit();
  },
  'sess-activate'(el) { practice.activate(el.dataset.id); commit(); focusActive(); },
  'sess-startset'() { practice.startSet(); commit(); },
  'sess-endset'() { practice.endSet(); commit(); },
  'sess-rest-set'() { practice.startRest('rest-set'); commit(); },
  'sess-rest-ex'() { practice.startRest('rest-ex'); commit(); },
  'sess-finish-ex'() { practice.finishExercise(); commit(); },
  'sess-next'() {
    const s = practice.session(); if (!s) return;
    const next = practice.nextExerciseId(dayExercises(dayType(s.d)));
    if (next) practice.activate(next);
    else if (s.ex) practice.activate(null);
    commit(); focusActive();
  },
  'sess-goto'() {
    const s = practice.session(); if (!s) return;
    ui.sel = s.d; ui.week = mondayOf(s.d);
    setTab('plan'); focusActive();
  },
  'sess-finish'() {
    const s = practice.session(); if (!s) return;
    if (!confirm('Finish this practice?')) return;
    const d = s.d, summary = practice.finishSession();
    ensureLog(d).practice = summary;
    commit();
  },

  export() {
    const blob = new Blob([JSON.stringify(S, null, 1)], { type: 'application/json' });
    const u = URL.createObjectURL(blob), a = document.createElement('a');
    a.href = u; a.download = `thor-plan-backup-${TODAY}.json`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(u), 1000);
  },
  reset() {
    if (confirm('Delete ALL logs, weigh-ins and settings? Export a backup first if unsure.')) { resetState(); render(); }
  }
};

/* ---------- change actions ---------- */
const change = {
  override(el) {
    const d = el.dataset.d;
    if (el.value === S.settings.template[weekdayIndex(d)] && !(D.defaults.overrides || {})[d]) delete S.overrides[d]; else S.overrides[d] = el.value;
    if (S.logs[d]) S.logs[d].type = el.value;
    commit();
  },
  /** Weight used: update the card in place instead of re-rendering the whole day. */
  w(el) {
    const d = el.dataset.d, id = el.dataset.id, v = parseFloat(el.value), L = ensureLog(d);
    L.ex[id] = L.ex[id] || {};
    if (isNaN(v)) delete L.ex[id].w; else L.ex[id].w = v;
    cleanLog(d); save();
    const card = el.closest('.ex'), ex = D.exercises[id];
    if (card && !isNaN(v)) {
      const lp = loadPlan(ex.t, v), ld = card.querySelector('.load'), rx = card.querySelector('.rx');
      if (ld) {
        ld.classList.toggle('bad', !lp.ok);
        ld.textContent = (lp.txt ? '🏋 ' + lp.txt + ' · ' : '') + `range ${ex.r[0]}–${ex.r[1]}${ex.t === 'time' ? ' s' : ''} · rest ${restLabel(restFor(id))}`;
      }
      if (rx && ex.t !== 'time') rx.textContent = rx.textContent.replace(/ · .*$/, ' · ' + loadLabel(ex.t, v));
    }
  },
  /** Reps (or seconds held) actually done: saved as typed, read by the progression on the next render. */
  reps(el) {
    const d = el.dataset.d, id = el.dataset.id, v = parseInt(el.value, 10), L = ensureLog(d);
    L.ex[id] = L.ex[id] || {};
    if (isNaN(v)) delete L.ex[id].r; else L.ex[id].r = Math.max(0, v);
    cleanLog(d); save();
  },
  note(el) { const d = el.dataset.d, L = ensureLog(d); L.note = el.value; cleanLog(d); save(); },

  set(el) {
    const v = parseFloat(el.value);
    if (isNaN(v)) return;
    S.settings[el.dataset.k] = v;
    if (el.dataset.k === 'height') S.settings.heightSet = true;
    save(); renderHeader();
  },
  setsel(el) { S.settings[el.dataset.k] = el.value; save(); renderHeader(); },
  setdate(el) { if (el.value) { S.settings.start = mondayOf(el.value); commit(); } },
  chk(el) { S.settings[el.dataset.k] = el.checked; save(); renderHeader(); },
  plate(el) { const v = parseInt(el.value, 10); S.settings.plates[el.dataset.k] = isNaN(v) ? 0 : Math.max(0, v); save(); },
  tmpl(el) { S.settings.template[Number(el.dataset.i)] = el.value; save(); },
  sw(el) {
    const v = parseFloat(el.value);
    if (isNaN(v)) delete S.settings.startWeights[el.dataset.id]; else S.settings.startWeights[el.dataset.id] = v;
    save();
  },
  import(el) {
    const f = el.files && el.files[0];
    if (!f) return;
    const r = new FileReader();
    r.onload = () => {
      try { importState(JSON.parse(r.result)); render(); alert('Backup imported.'); }
      catch (err) { alert('That file is not a valid backup.'); }
    };
    r.readAsText(f);
  }
};

const FORM_TAGS = new Set(['SELECT', 'INPUT', 'TEXTAREA']);

export function bindActions() {
  document.addEventListener('click', e => {
    const el = e.target.closest('[data-act]');
    if (!el || FORM_TAGS.has(el.tagName)) return;
    if (el.dataset.act.startsWith('sess-')) unlockAudio();   // sound is only allowed after a tap
    click[el.dataset.act]?.(el);
  });
  document.addEventListener('change', e => {
    const el = e.target, a = el.dataset && el.dataset.act;
    if (a) change[a]?.(el);
  });
}
