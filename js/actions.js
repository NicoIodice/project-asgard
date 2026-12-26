/* User actions. Handlers are looked up by the element's data-act attribute (event delegation). */
import { D } from './data.js';
import { S, save, resetState, importState, serialize } from './state.js';
import { ui } from './ui-state.js';
import { TODAY, addDays, fmt, mondayOf, weekdayIndex } from './util/dates.js';
import { $ } from './util/html.js';
import { dayType, exercisesOn, plannedType } from './domain/plan.js';
import { replay, stateOf } from './domain/progression.js';
import * as practice from './domain/session.js';
import { loadLabel, loadPlan } from './domain/plates.js';
import { restFor, restLabel, unmarkedIds } from './domain/session.js';
import { alarm, unlockAudio } from './ui/alarm.js';
import { openCalendar } from './ui/calendar.js';
import { alertDialog, confirmDialog, dialogOpen, openDialog } from './ui/dialog.js';
import { render, renderHeader, renderPlan, setTab } from './render.js';
import { BODY_FIELDS, checkinDue, saveBody } from './domain/body.js';
import { checkinOpen, closeCheckin, openCheckin } from './views/checkin.js';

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
/** Scroll a card into view after a render (default: the highlighted exercise). */
const focusCard = (sel = '.ex-active') => requestAnimationFrame(() => document.querySelector(sel)?.scrollIntoView({ behavior: 'smooth', block: 'center' }));
const focusActive = () => focusCard();
/** Results: Done and Skipped exclude each other; Easy / Hard / Missed reps say how a done exercise went. */
const DONE = new Set(['done', 'easy', 'hard', 'partial']);
/** Countdown phases for a set of a timed exercise (plank): its current target, from the progression. */
const holdFor = (d, id) => practice.holdPhases(id, stateOf(replay(d), id).t);
/** Start a set of the active exercise (timed exercises get their hold countdown). */
function startSet() {
  const s = practice.session(); if (!s || !s.ex) return;
  practice.startSet(Date.now(), holdFor(s.d, s.ex));
}
/** Finishing an exercise in a practice marks it Done (as if Done was pressed), unless it already has a result
    (Easy / Hard / Missed reps / Skipped are still pressed by hand). Weight and reps: what is typed on the card,
    else the plan's target. */
function markDone(d, id) {
  if (!id || !D.exercises[id]) return;
  const L = ensureLog(d), cur = L.ex[id] || {};
  if (cur.s) return;
  const x = stateOf(replay(d), id);
  cur.s = 'done';
  if (typeof cur.w !== 'number') cur.w = x.w;
  if (typeof cur.r !== 'number') cur.r = x.t;
  L.ex[id] = cur;
  if (L.status === 'missed') delete L.status;
}
/** Finish the active exercise: rest before the next one (none after the last), and mark it Done. */
function finishActive() {
  const s = practice.session(); if (!s || !s.ex) return;
  const id = s.ex;
  practice.finishExercise(Date.now(), !!practice.nextExerciseId(exercisesOn(s.d)));
  markDone(s.d, id);
}
/** Make an exercise active; one left behind with sets gets finished by that, so it is marked Done too. */
function activate(id) {
  const s = practice.session(); if (!s) return;
  const prev = s.ex;
  practice.activate(id);
  if (prev && prev !== id && s.log[prev] && s.log[prev].done) markDone(s.d, prev);
}

/** Numbers typed in the body inputs with this id prefix: { kg: 70.2, … } (empty ones left out). */
function bodyValues(prefix) {
  const out = {};
  BODY_FIELDS.forEach(f => { const el = $(prefix + f.k), v = el ? parseFloat(el.value) : NaN; if (!isNaN(v)) out[f.k] = v; });
  return out;
}

/* ---------- click actions ---------- */
const click = {
  sel(el) { ui.sel = el.dataset.d; renderPlan(); },
  /** Exercises tab: the library or the training history. */
  'lib-view'(el) { ui.libView = el.dataset.v; render(); },
  'hist-type'(el) { ui.histType = el.dataset.t; render(); },
  'hist-view'(el) { ui.histView = el.dataset.v; render(); },
  'hist-month'(el) {
    const x = new Date(ui.histMonth + '-01T12:00'); x.setMonth(x.getMonth() + Number(el.dataset.n));
    ui.histMonth = `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}`; ui.histDay = ''; render();
  },
  /** Calendar day: show its breakdown (a second tap closes it). */
  'hist-day'(el) { ui.histDay = ui.histDay === el.dataset.d ? '' : el.dataset.d; render(); },
  /** From the header or Progress: open the history at the top of the page, where the Library / History switch is. */
  'open-history'() { ui.libView = 'history'; setTab('lib'); window.scrollTo({ top: 0 }); },
  /** History row → that day in the Plan tab. */
  'open-day'(el) { ui.sel = el.dataset.d; ui.week = mondayOf(ui.sel); setTab('plan'); window.scrollTo({ top: 0 }); },
  wk(el) { ui.week = addDays(ui.week, Number(el.dataset.n)); ui.sel = ui.week; renderPlan(); },
  today() { ui.sel = TODAY; ui.week = mondayOf(TODAY); renderPlan(); },

  res(el) {
    const d = el.dataset.d, id = el.dataset.id, L = ensureLog(d), cur = L.ex[id] || {}, cur0 = cur.s;
    const num = act => { const i = document.querySelector(`input[data-act="${act}"][data-id="${id}"]`); return i && i.value !== '' ? Number(i.value) : NaN; };
    const w = num('w'), r = num('reps'), want = el.dataset.s;
    /* The practice of this day, and this exercise's place in it (still going = not finished in it yet). */
    const s = practice.session(), inPractice = !!s && s.d === d, l = inPractice && s.log[id], going = inPractice && !(l && l.done);
    let next;
    if (want === 'done') next = DONE.has(cur.s) ? null : 'done';            // Done toggles; it also clears Easy / Hard / Missed
    else if (want === 'skip') next = cur.s === 'skip' ? null : 'skip';
    /* A second tap on Easy / Hard / Missed undoes it: plain Done once the exercise is done, no result while it is
       still going in the practice (finishing it marks it Done then). */
    else next = cur.s === want ? (going ? null : 'done') : want;
    if (!next) delete cur.s;
    else { cur.s = next; if (next !== 'skip') { if (!isNaN(w)) cur.w = w; if (!isNaN(r)) cur.r = r; } }
    L.ex[id] = cur;
    if (L.status === 'missed') delete L.status;
    /* Done on the exercise being practised, after at least one set, finishes it like ✔ Finish exercise: a running
       set ends, and the rest before the next exercise starts. Easy / Hard / Missed reps only log how it went: the
       set and the exercise keep going (it is finished by its last set or ✔ Finish exercise, keeping that result). */
    if (l && going && s.ex === id && next === 'done' && !DONE.has(cur0) && (l.sets.length || s.mode === 'work')) {
      practice.finishExercise(Date.now(), !!practice.nextExerciseId(exercisesOn(d)));
    }
    cleanLog(d); commit();
  },
  alldone(el) {
    const d = el.dataset.d, L = ensureLog(d), st = replay(d);
    delete L.status;
    exercisesOn(d).forEach(id => {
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
  async clearday(el) {
    const d = el.dataset.d;
    if (await confirmDialog({ icon: '🗑️', title: 'Clear this day?', html: `Everything logged on <b>${fmt(d)}</b> will be deleted.`, ok: 'Clear day', danger: true })) { delete S.logs[d]; commit(); }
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
    if (saveBody($('bDate').value, bodyValues('b_'))) commit();
  },
  /* ----- body check-in (📏 on the practice bar, or Progress) ----- */
  'checkin-open'() { ui.finishAfter = false; openCheckin(); },
  'checkin-close'() { ui.finishAfter = false; closeCheckin(); },
  'checkin-save'() {
    const n = saveBody($('ci_date').value, bodyValues('ci_'));
    if (!n) { const m = document.querySelector('#checkinSheet .ci-msg'); if (m) m.textContent = 'Fill in at least one value.'; return; }
    const go = ui.finishAfter;
    ui.finishAfter = false;
    closeCheckin(); commit();
    /* Opened by Finish: carry on finishing (it reminds you of whatever is still due). */
    if (go && practice.session()) click['sess-finish']();
  },
  delbody(el) { S.body = S.body.filter(b => b.d !== el.dataset.d); commit(); },

  'date-open'(el) { openCalendar(el); },

  testalarm() { unlockAudio(); alarm(); },

  kcaladj(el) { S.settings.kcalAdj = Number(S.settings.kcalAdj || 0) + Number(el.dataset.n); commit(); },
  kcalreset() { S.settings.kcalAdj = 0; commit(); },

  /* ----- practice session (timers) ----- */
  /** Starts with the warm-up countdown (exercise 0). */
  'sess-start'(el) {
    ui.sel = el.dataset.d; ui.week = mondayOf(ui.sel);
    practice.startSession(el.dataset.d); commit(); focusActive();
  },
  /** Start this exercise: an exercise not started yet in this practice starts its first set right away
      (Resume, on one already finished, only makes it active again). */
  'sess-activate'(el) {
    const id = el.dataset.id, fresh = practice.notStarted(id);
    activate(id);
    if (fresh) startSet();
    commit(); focusActive();
  },
  'sess-startset'() { startSet(); commit(); },
  /** Ending the last planned set finishes the exercise (rest before the next one, marked Done); any other set
      starts the rest between sets. */
  'sess-endset'() {
    const s = practice.session(); if (!s || !s.ex) return;
    if (practice.onLastSet(practice.baseSets(s.d, s.ex))) finishActive(); else practice.endSet();
    commit();
  },
  /** ＋ / − on an exercise's number of sets in this practice. */
  'sess-sets'(el) {
    const s = practice.session(); if (!s) return;
    practice.changeSets(el.dataset.id, Number(el.dataset.n), practice.baseSets(s.d, el.dataset.id));
    commit();
  },
  /** ↩ One more set on a finished exercise: reopen it and start the set (the rest so far counts as between sets). */
  'sess-more'(el) {
    const s = practice.session(); if (!s) return;
    const id = el.dataset.id || s.ex;
    practice.reopen(id, practice.baseSets(s.d, id));
    startSet();
    commit(); focusActive();
  },
  'sess-rest-set'() { practice.startRest('rest-set'); commit(); },
  'sess-rest-ex'() { practice.startRest('rest-ex'); commit(); },
  /** Marks it Done too; no rest before the next exercise when there is none left. */
  'sess-finish-ex'() { finishActive(); commit(); },
  /** Next exercise (also "Warmed up" on the warm-up): ends the rest or warm-up, highlights the next one, scrolls to it and starts its first set. */
  'sess-next'() {
    const s = practice.session(); if (!s) return;
    const next = practice.nextExerciseId(exercisesOn(s.d));
    if (!next) return;
    activate(next);
    startSet();
    ui.sel = s.d; ui.week = mondayOf(s.d);
    commit(); focusActive();
  },
  'sess-goto'() {
    const s = practice.session(); if (!s) return;
    ui.sel = s.d; ui.week = mondayOf(s.d);
    setTab('plan'); focusActive();
  },
  /** Finishing needs a result (Done, Skipped…) on every exercise: until then it shows the first one left. */
  async 'sess-finish'() {
    const s = practice.session(); if (!s) return;
    const left = unmarkedIds(s.d);
    if (left.length) {
      ui.sel = s.d; ui.week = mondayOf(s.d);
      if (ui.tab !== 'plan') setTab('plan'); else render();
      const card = document.querySelector(`.ex[data-ex="${left[0]}"]`);
      if (card) { card.classList.add('ex-need'); setTimeout(() => card.classList.remove('ex-need'), 2400); }
      focusCard(`.ex[data-ex="${left[0]}"]`);
      return;
    }
    /* A body check-in that is due is only a reminder: it has to be taken in the morning, so it can wait. */
    const due = checkinDue().map(x => x.f.n);
    const answer = await openDialog({
      icon: '🏁', title: 'Finish this practice?',
      html: due.length ? `<div class="callout swap"><p>📏 <b>Body check-in due:</b> ${due.join(', ')}.</p>
        Measure <b>tomorrow morning, before eating or drinking</b>. Put a note on your phone now, then log it in Progress.</div>` : '',
      buttons: [{ v: 'cancel', label: 'Keep training' },
        ...(due.length ? [{ v: 'measure', label: '📏 Log it now' }] : []),
        { v: 'ok', label: due.length ? 'Finish, measure tomorrow' : 'Finish', cls: 'primary', focus: true }]
    });
    if (practice.session() !== s) return;
    if (answer === 'measure') { ui.finishAfter = true; openCheckin(); return; }
    if (answer !== 'ok') return;
    const d = s.d, summary = practice.finishSession();
    ensureLog(d).practice = summary;
    commit();
  },

  export() {
    const blob = new Blob([serialize(S)], { type: 'application/json' });
    const u = URL.createObjectURL(blob), a = document.createElement('a');
    a.href = u; a.download = `thor-plan-backup-${TODAY}.json`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(u), 1000);
  },
  async reset() {
    if (await confirmDialog({ icon: '⚠️', title: 'Reset everything?', html: 'This deletes <b>all</b> logs, weigh-ins and settings. Export a backup first if unsure.', ok: 'Delete everything', danger: true })) { resetState(); render(); }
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
  /** Progress tab, time per exercise: tick exercises to estimate a custom practice (nothing is saved). */
  tpick(el) {
    const box = el.closest('[data-tpick]'); if (!box) return;
    const picked = [...box.querySelectorAll('input[data-act="tpick"]:checked')];
    const sum = picked.reduce((a, i) => a + Number(i.dataset.sec), 0), rest = Number(box.dataset.rest) || 0;
    const sec = picked.length ? sum + (picked.length - 1) * rest : 0, out = box.querySelector('.tpick-total');
    if (out) out.textContent = picked.length ? `${picked.length} exercise${picked.length === 1 ? '' : 's'}: ~${practice.clock(sec)} (+ ${S.settings.warmupMin || 10} min warm-up)` : 'Tick exercises to estimate a practice.';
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
  /** Fixed dumbbell pairs: '5, 8' -> [5, 8]. */
  pairs(el) { S.settings.dbPairs = [...new Set(el.value.split(/[,;\s]+/).map(Number).filter(n => n > 0))].sort((a, b) => a - b); save(); },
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
      try { importState(JSON.parse(r.result)); render(); alertDialog({ icon: '✅', title: 'Backup imported' }); }
      catch (err) { alertDialog({ icon: '⚠️', title: 'Import failed', html: 'That file is not a valid backup.' }); }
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
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && checkinOpen() && !dialogOpen()) click['checkin-close']();
    /* Non-button elements acting as buttons (role="button", e.g. the header's Sessions done) work with the keyboard too. */
    const el = e.target;
    if ((e.key === 'Enter' || e.key === ' ') && el.getAttribute && el.getAttribute('role') === 'button' && el.dataset.act) { e.preventDefault(); click[el.dataset.act]?.(el); }
  });
  document.addEventListener('change', e => {
    const el = e.target, a = el.dataset && el.dataset.act;
    if (a) change[a]?.(el);
  });
}
