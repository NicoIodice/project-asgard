/* Which weights the user's plates can make, and how to describe a load. */
import { S } from '../state.js';

/** Plates needed per side for total weight w. Returns { ok, txt }. */
export function loadPlan(type, w) {
  if (type === 'time') return { ok: true, txt: '' };
  if (type === 'bw') return { ok: true, txt: w > 0 ? `bodyweight + ${w} kg in a backpack` : 'bodyweight' };
  const sides = type === 'db2' ? 4 : 2;
  const per = w / 2, unit = Math.round(per * 2);
  if (w <= 0) return { ok: true, txt: 'empty bar' };
  if (Math.abs(per * 2 - unit) > 1e-9) return { ok: false, txt: "This weight can't be split evenly — use a multiple of 1 kg" };
  const sizes = Object.entries(S.settings.plates).map(([k, v]) => [Number(k), Math.floor(Number(v) / sides)])
    .filter(([k, c]) => k > 0 && c > 0).sort((a, b) => b[0] - a[0]);
  const res = [];
  const rec = (i, rem) => {
    if (rem === 0) return true;
    if (i >= sizes.length) return false;
    const [sz, max] = sizes[i], u = Math.round(sz * 2);
    for (let c = Math.min(max, Math.floor(rem / u)); c >= 0; c--) {
      for (let k = 0; k < c; k++) res.push(sz);
      if (rec(i + 1, rem - c * u)) return true;
      res.length -= c;
    }
    return false;
  };
  if (rec(0, unit)) return { ok: true, txt: `plates: ${res.join(' + ')} kg per side` + (type === 'db2' ? ' (on both dumbbells)' : '') };
  return { ok: false, txt: `⚠ ${per} kg per side${type === 'db2' ? ' on both dumbbells' : ''} is not possible with your plates — see Equipment` };
}

export const loadLabel = (t, w) =>
  t === 'db2' ? `${w} kg each dumbbell`
  : t === 'db1' ? `${w} kg dumbbell`
  : t === 'bar' ? `${w} kg on the long bar`
  : t === 'bw' ? (w > 0 ? `+${w} kg` : 'bodyweight')
  : '';

/** Heaviest weight (1 kg steps, up to `limit`) that the plates can load for a given type. */
export function maxLoad(type, limit) {
  let m = 0;
  for (let w = 2; w <= limit; w++) if (loadPlan(type, w).ok) m = w;
  return m;
}
