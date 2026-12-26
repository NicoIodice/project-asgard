/* Body-weight series: latest weight, sorted entries, weekly trend. */
import { S } from '../state.js';
import { TODAY, addDays, diffDays } from '../util/dates.js';

export const byDate = (a, c) => (a.d < c.d ? -1 : 1);
export const weighIns = () => S.body.filter(b => typeof b.kg === 'number').sort(byDate);

export function latestKg() {
  const b = weighIns();
  return b.length ? b[b.length - 1].kg : S.settings.startKg;
}

/** Least-squares slope in kg/week over the last `days` days, or null if there is not enough data. */
export function trend(days) {
  const since = addDays(TODAY, -days);
  const pts = weighIns().filter(b => b.d >= since && b.d <= TODAY);
  if (pts.length < 3 || diffDays(pts[0].d, pts[pts.length - 1].d) < 10) return null;
  const xs = pts.map(b => diffDays(pts[0].d, b.d)), ys = pts.map(b => b.kg);
  const mx = xs.reduce((a, b) => a + b) / xs.length, my = ys.reduce((a, b) => a + b) / ys.length;
  let num = 0, den = 0;
  xs.forEach((x, i) => { num += (x - mx) * (ys[i] - my); den += (x - mx) ** 2; });
  return den ? num / den * 7 : null;
}

/* ---------- body check-in: what to measure, and how often ---------- */
/** Fields of a body entry. every: the setting holding how many days between two of them (0 = never asked). */
export const BODY_FIELDS = [
  { k: 'kg', n: 'Weight', unit: 'kg', step: 0.1, every: 'weighEvery', def: 7, hint: 'average of this week\'s morning weigh-ins (after the toilet, before food)' },
  { k: 'waist', n: 'Waist', unit: 'cm', step: 0.5, every: 'waistEvery', def: 14, hint: 'tape at the navel, relaxed, after a normal breath out' },
  { k: 'arm', n: 'Arm', unit: 'cm', step: 0.5, every: 'measureEvery', def: 28, hint: 'right arm flexed, widest point' },
  { k: 'chest', n: 'Chest', unit: 'cm', step: 0.5, every: 'measureEvery', def: 28, hint: 'at nipple height, arms down, after a normal breath out' },
  { k: 'thigh', n: 'Thigh', unit: 'cm', step: 0.5, every: 'measureEvery', def: 28, hint: 'right thigh, widest point, standing relaxed' }
];

export const everyDays = f => { const v = Number(S.settings[f.every]); return Number.isFinite(v) && v >= 0 ? v : f.def; };

/** Latest and first entry (up to today) that has this field: { d, v } or null. */
export function lastValue(k, until = TODAY) {
  const e = S.body.filter(b => typeof b[k] === 'number' && b.d <= until).sort(byDate).pop();
  return e ? { d: e.d, v: e[k] } : null;
}
export function firstValue(k) {
  const e = S.body.filter(b => typeof b[k] === 'number').sort(byDate)[0];
  return e ? { d: e.d, v: e[k] } : null;
}

/** Status of each field: { f, last, first, every, left } — left: days until it is due again (≤ 0: due now). */
export function checkinStatus() {
  return BODY_FIELDS.map(f => {
    const last = lastValue(f.k), every = everyDays(f);
    const left = !every ? Infinity : last ? every - diffDays(last.d, TODAY) : 0;
    return { f, last, first: firstValue(f.k), every, left };
  });
}

/** Fields due today (finishing a practice reminds you of them; it never waits for them). */
export const checkinDue = () => checkinStatus().filter(x => x.left <= 0);

/** Merge measured values ({ kg: 70.2, arm: 33 }) into the entry of date d. Returns how many were stored. */
export function saveBody(d, vals) {
  const ok = Object.entries(vals).filter(([, v]) => typeof v === 'number' && v > 0 && Number.isFinite(v));
  if (!d || !ok.length) return 0;
  let e = S.body.find(b => b.d === d);
  if (!e) { e = { d }; BODY_FIELDS.forEach(f => { e[f.k] = null; }); S.body.push(e); }
  ok.forEach(([k, v]) => { e[k] = v; });
  return ok.length;
}
