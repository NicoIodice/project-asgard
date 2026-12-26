/* Body check-in sheet: weight, waist and measurements, each asked at its own interval (Settings). Opened from the
   practice bar (📏), from Finish or from Progress; always optional, a practice can be finished without it. Rendered only when
   opened, never by render(), so a re-render while it is open does not wipe what is being typed. */
import { TODAY, addDays, fmt } from '../util/dates.js';
import { $, esc } from '../util/html.js';
import { checkinStatus } from '../domain/body.js';
import { dateField } from '../ui/calendar.js';

const short = { day: 'numeric', month: 'short' };

function fieldHTML({ f, last, first, every, left }) {
  const due = left <= 0;
  const when = !every ? '<span class="muted">not asked (Settings)</span>'
    : due ? `<span class="pill due">due${last ? '' : ' · first one'}</span>`
    : `<span class="muted">next on ${fmt(addDays(TODAY, left), short)}</span>`;
  const delta = last && first && first.d !== last.d ? last.v - first.v : null;
  const lastTxt = last ? `last ${last.v} ${f.unit} on ${fmt(last.d, short)}${delta != null ? ` · ${delta >= 0 ? '+' : ''}${Math.round(delta * 10) / 10} ${f.unit} since ${fmt(first.d, short)}` : ''}` : 'no baseline yet';
  return `<div class="ci-field${due ? ' is-due' : ''}">
      <label><span class="ci-name">${f.n}</span> <input type="number" inputmode="decimal" step="${f.step}" min="0" id="ci_${f.k}" placeholder="${last ? last.v : f.unit}"> ${f.unit}</label>
      <div class="ci-meta">${when} · <span class="muted">${lastTxt}</span></div>
      <div class="ci-hint muted">${esc(f.hint)}${every ? ` · every ${every === 7 ? 'week' : every % 7 === 0 ? `${every / 7} weeks` : `${every} days`}` : ''}</div></div>`;
}

export function openCheckin() {
  const box = $('checkinSheet'), st = checkinStatus(), due = st.filter(x => x.left <= 0);
  box.innerHTML = `<div class="ci-backdrop" data-act="checkin-close"></div>
    <div class="ci-sheet card" role="dialog" aria-modal="true" aria-labelledby="ciTitle">
      <div class="row"><h2 id="ciTitle" style="margin:0">📏 Body check-in</h2><button class="btn small right" data-act="checkin-close" aria-label="Close">✕</button></div>
      <p class="muted" style="font-size:.85rem;margin:6px 0 10px">${due.length
        ? `<b>${due.map(x => x.f.n).join(', ')}</b> ${due.length === 1 ? 'is' : 'are'} due. Best taken in the morning, before eating or drinking: fill in what you measured, the rest can wait.`
        : 'Nothing due. Anything you fill in is saved anyway.'}</p>
      <div class="row" style="margin-bottom:8px">Measured on ${dateField({ id: 'ci_date', value: TODAY, max: TODAY, label: 'Measured on' })}</div>
      <div class="ci-fields">${[...due, ...st.filter(x => x.left > 0)].map(fieldHTML).join('')}</div>
      <div class="row" style="margin-top:12px"><button class="btn primary" data-act="checkin-save">Save check-in</button>
        <span class="ci-msg muted" style="font-size:.85rem"></span></div>
    </div>`;
  box.hidden = false;
  document.body.classList.add('ci-open');
  const first = box.querySelector('.is-due input') || box.querySelector('input[type=number]');
  if (first) first.focus({ preventScroll: true });
}

export function closeCheckin() {
  const box = $('checkinSheet');
  box.hidden = true; box.innerHTML = '';
  document.body.classList.remove('ci-open');
}

export const checkinOpen = () => !$('checkinSheet').hidden;
