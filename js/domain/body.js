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
