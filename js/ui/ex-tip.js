/* Photo tooltip: hovering (or focusing, or tapping on a phone) an element with data-tip-ex="<exercise id>" shows the
   exercise's start / end photos in a floating card next to it. Every tooltip has the same size: two 3:2 frames
   (portrait photos are shown whole inside them, not cropped). One element is reused; photos load on first hover. */
import { D } from '../data.js';
import { esc } from '../util/html.js';

let tip = null, current = null, shownOn = null;

function show(row) {
  const id = row.dataset.tipEx, ex = D.exercises[id];
  if (!ex || !ex.images || !ex.images.length) return hide();
  if (!tip) { tip = document.createElement('div'); tip.id = 'exTip'; tip.setAttribute('role', 'tooltip'); document.body.appendChild(tip); }
  if (current !== id) {
    current = id;
    tip.className = ex.imgTall ? 'tall' : '';
    tip.innerHTML = `<b>${esc(ex.n)}</b><div class="tip-imgs">${ex.images.slice(0, 2).map((src, i) =>
      `<figure><img src="${esc(src)}" alt="${esc(ex.n)} — ${i ? 'end' : 'start'} position" decoding="async"><figcaption>${i ? 'End' : 'Start'}</figcaption></figure>`).join('')}</div>`;
  }
  tip.hidden = false;
  shownOn = row;
  /* Beside the row, kept inside the window: below it if there is room, else above. */
  const r = row.getBoundingClientRect(), w = tip.offsetWidth, h = tip.offsetHeight, m = 8;
  const left = Math.min(Math.max(m, r.left + 40), window.innerWidth - w - m);
  const top = r.bottom + h + m < window.innerHeight ? r.bottom + 4 : Math.max(m, r.top - h - 4);
  tip.style.left = left + 'px'; tip.style.top = top + 'px';
}

function hide() { if (tip) tip.hidden = true; shownOn = null; }

/** On scroll: a row still under a mouse pointer keeps its tooltip, moved along with it (scrolling the page with the
    wheel while pointing at the table); anything else (a phone, the pointer elsewhere) hides it. */
const canHover = () => window.matchMedia('(hover: hover)').matches;
function onScroll() {
  if (shownOn && shownOn.isConnected && canHover() && shownOn.matches(':hover')) show(shownOn); else hide();
}

export function bindExerciseTips() {
  document.addEventListener('mouseover', e => { const row = e.target.closest('[data-tip-ex]'); if (row) show(row); else hide(); });
  document.addEventListener('focusin', e => { const row = e.target.closest('[data-tip-ex]'); if (row) show(row); else hide(); });
  document.addEventListener('scroll', onScroll, { passive: true, capture: true });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') hide(); });
}
