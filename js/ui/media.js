/* Start / end photos of exercises and mobility moves (self-hosted in assets/, see scripts/fetch-images.mjs). */
import { D } from '../data.js';
import { esc } from '../util/html.js';

const POSITIONS = ['start position', 'end position'];

function mediaHTML(name, images, cls = '') {
  if (!images || !images.length) return '';
  // no visible caption; the position is only named in the alt text
  const pos = images.length === 1 ? ['hold'] : POSITIONS;
  return `<div class="ex-media${cls ? ' ' + cls : ''}">${images.map((src, i) =>
    `<figure><img src="${esc(src)}" alt="${esc(name)} — ${pos[i] || 'position'}" loading="lazy" decoding="async" width="425" height="283" onerror="this.closest('figure').hidden=true"></figure>`).join('')}</div>`;
}

export function exerciseMedia(id) {
  const ex = D.exercises[id];
  return mediaHTML(ex.n, ex.images, ex.imgTall ? 'tall' : '');
}

/** The 10-min mobility routine (data/mobility.json), with photos where available. */
export function mobilityRoutine() {
  return `<ol class="mobility">${Object.values(D.mobility).map(m =>
    `<li><b>${esc(m.n)}</b> ${esc(m.d)}${mediaHTML(m.n, m.images, 'sm')}` +
    `${m.photoNote && m.images ? `<div class="muted photo-note">${esc(m.photoNote)}</div>` : ''}</li>`).join('')}</ol>`;
}
