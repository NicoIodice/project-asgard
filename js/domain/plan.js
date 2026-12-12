/* Plan calendar: weeks, phases, deloads, which day type a date has, which exercises it contains. */
import { D } from '../data.js';
import { S } from '../state.js';
import { diffDays, weekdayIndex } from '../util/dates.js';

export const weekNo = d => Math.floor(diffDays(S.settings.start, d) / 7) + 1;
export const isDeload = d => D.phases.deloadWeeks.includes(weekNo(d));
export const dayType = d => S.overrides[d] || S.settings.template[weekdayIndex(d)];
export const dayTypeOf = id => D.dayTypes[id] || D.dayTypes.rest;
/** What a date is scheduled as before the user changes it: a default swap from defaults.json, else the weekly template. */
export const plannedType = d => (D.defaults.overrides || {})[d] || S.settings.template[weekdayIndex(d)];

/** Day types that can stand in for a planned type ("replaces" in day-types.json), as [id, type] pairs. */
export const swapOptions = planned => Object.entries(D.dayTypes).filter(([, t]) => (t.replaces || []).includes(planned));

/** The planned type a date was swapped away from (e.g. 'lowerA' for a knee-rest day), or null. */
export function swappedFrom(d) {
  const cur = dayType(d), planned = plannedType(d);
  return cur !== planned && (dayTypeOf(cur).replaces || []).includes(planned) ? planned : null;
}

/** Dates up to `until` that were swapped to a stand-in day, oldest first. */
export const swappedDays = until => Object.keys(S.overrides).filter(d => d <= until && swappedFrom(d)).sort();

export function phaseOf(d) {
  const w = weekNo(d);
  if (w < 1) return D.phases.before;
  return D.phases.phases.find(p => w >= p.from && w <= p.to) || D.phases.after;
}

/** A phase value may depend on the build strategy: { bulk: x, recomp: y }. */
const byMode = v => (v && !Array.isArray(v) && typeof v === 'object') ? v[S.settings.buildMode] : v;
export const phaseKcal = p => byMode(p.kcal) ?? D.phases.defaults.kcal;
export const phaseRate = p => byMode(p.rate) ?? D.phases.defaults.rate;

/** Exercise ids of a day type, resolving equipment-dependent swaps (pull-up bar, bench). With a date, a day type
    whose list changed ("history" in day-types.json: [{ until, exercises }], oldest first) gives the list that was
    in force on that date, so a change never rewrites days already done. */
export function dayExercises(typeId, settings = S.settings, date = null) {
  const t = D.dayTypes[typeId];
  if (!t || !t.exercises) return [];
  const old = date && (t.history || []).find(h => date <= h.until);
  return (old ? old.exercises : t.exercises).map(x => typeof x === 'string' ? x : (settings[x.flag] ? x.yes : x.no));
}

/** The exercises of a given date (its day type, as it was on that date). */
export const exercisesOn = (d, typeId = dayType(d)) => dayExercises(typeId, S.settings, d);

export const LIFT_TYPES = ['upperA', 'upperB', 'lowerA', 'lowerB', 'core'];

/** Every exercise in the plan plus any that appear in the logs. */
export function usedExercises() {
  const set = new Set();
  LIFT_TYPES.forEach(k => dayExercises(k).forEach(id => set.add(id)));
  Object.values(S.logs).forEach(L => Object.keys((L && L.ex) || {}).forEach(id => { if (D.exercises[id]) set.add(id); }));
  return [...set];
}
