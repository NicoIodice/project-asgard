/* SVG body map (front + back) with main / secondary muscles highlighted, plus muscle chips and legend. */
import { D } from '../data.js';

function figure(view, P, Sx, h, label) {
  const { neutral, deco, views } = D.bodyMap;
  const parts = views[view].map(({ name, muscles, path }) => {
    const c = muscles.some(k => P.has(k)) ? ' mp' : muscles.some(k => Sx.has(k)) ? ' ms' : '';
    return `<path class="m${c}" d="${path}"><title>${name}</title></path>`;
  }).join('');
  const half = parts + neutral.half + (view === 'front' ? neutral.front : '');
  const w = Math.round(h * 200 / 450);
  return `<svg class="body" viewBox="0 0 200 450" width="${w}" height="${h}" role="img" aria-label="${view} view">` +
    neutral.center + `<g>${half}</g><g transform="matrix(-1 0 0 1 200 0)">${half}</g><path class="deco" d="${deco[view]}"/>` +
    (label ? `<text x="100" y="446">${view === 'front' ? 'FRONT' : 'BACK'}</text>` : '') + '</svg>';
}

/** prim / sec: arrays of muscle ids; h: height in px; label: show FRONT/BACK captions. */
export function bodyMap(prim, sec, h, label) {
  const P = new Set(prim), Sx = new Set((sec || []).filter(m => !P.has(m)));
  return `<div style="display:flex;gap:${h > 150 ? 14 : 4}px">${figure('front', P, Sx, h, label)}${figure('back', P, Sx, h, label)}</div>`;
}

export const LEGEND = '<div class="legend"><span><i style="background:var(--mp)"></i>Main muscles</span><span><i style="background:var(--ms)"></i>Also working</span><span><i style="background:var(--muscle)"></i>Not targeted</span></div>';

/** Chips for main (p) and secondary (x) muscles; with `dedupe`, secondary ones already in `p` are skipped. */
export function muscleChips(p, x, dedupe = false) {
  const names = D.muscles;
  const sec = dedupe ? x.filter(m => !p.includes(m)) : x;
  return p.map(m => `<span class="chip p">${names[m]}</span>`).join('') + sec.map(m => `<span class="chip s">${names[m]}</span>`).join('');
}
