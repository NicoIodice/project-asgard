/* Start / end photos of an exercise (self-hosted in assets/exercises, see scripts/fetch-images.mjs). */
import { D } from '../data.js';
import { esc } from '../util/html.js';

const CAPTIONS = ['Start', 'End'];

export function exerciseMedia(id) {
  const ex = D.exercises[id];
  if (!ex.images || !ex.images.length) return '';
  return `<div class="ex-media">${ex.images.map((src, i) =>
    `<figure><img src="${esc(src)}" alt="${esc(ex.n)} — ${CAPTIONS[i] || 'position'}" loading="lazy" decoding="async" width="425" height="283" onerror="this.closest('figure').hidden=true">` +
    `<figcaption>${CAPTIONS[i] || ''}</figcaption></figure>`).join('')}</div>`;
}
