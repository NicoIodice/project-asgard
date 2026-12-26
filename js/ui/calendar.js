/* Date field with the app's own calendar, instead of <input type="date">. The field is a button showing the date plus
   a hidden input holding it as YYYY-MM-DD: read that one by its id; it fires "change" (data-act) when a day is picked.
   Keyboard: arrows move by day / week, Page Up / Down by month, Home / End to Monday / Sunday, Enter picks, Escape closes. */
import { D } from '../data.js';
import { TODAY, addDays, fmt, iso, mondayOf, parse, weekdayIndex } from '../util/dates.js';
import { esc } from '../util/html.js';

const shown = d => fmt(d, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });

/** label: accessible name. max: last day that can be picked. act: change action run on a pick. */
export const dateField = ({ id = '', value, label, max = '', act = '' }) => `<span class="datefield">
  <button type="button" class="btn datebtn" data-act="date-open" data-label="${esc(label)}" aria-haspopup="dialog" aria-label="${esc(label)}: ${shown(value)}"><span class="date-txt">${shown(value)}</span> <span aria-hidden="true">📅</span></button>
  <input type="hidden"${id ? ` id="${id}"` : ''} value="${value}"${max ? ` data-max="${max}"` : ''}${act ? ` data-act="${act}"` : ''}></span>`;

/** Same day n months away; the last day of that month when it is shorter (31 Jan → 28 Feb). */
export function addMonths(d, n) {
  const x = parse(d), last = new Date(x.getFullYear(), x.getMonth() + n + 1, 0);
  return iso(new Date(last.getFullYear(), last.getMonth(), Math.min(x.getDate(), last.getDate())));
}

function calendarHTML(cur, sel, max) {
  const month = cur.slice(0, 7), from = mondayOf(month + '-01'), off = d => !!max && d > max;
  const cells = [...Array(42)].map((_, i) => {   // always 6 weeks, so the popup keeps its size
    const d = addDays(from, i);
    return `<button type="button" class="cal-d${d.startsWith(month) ? '' : ' out'}${d === sel ? ' sel' : ''}" data-d="${d}" tabindex="${d === cur ? 0 : -1}"
      aria-label="${shown(d)}" aria-pressed="${d === sel}"${d === TODAY ? ' aria-current="date"' : ''}${off(d) ? ' disabled' : ''}>${Number(d.slice(8))}</button>`;
  }).join('');
  const nav = (n, txt, name, stop) => `<button type="button" class="btn small" data-n="${n}" aria-label="${name}"${stop ? ' disabled' : ''}>${txt}</button>`;
  return `<div class="cal-in"><div class="cal-nav">${nav(-1, '◀', 'Previous month')}
      <b aria-live="polite">${fmt(cur, { month: 'long', year: 'numeric' })}</b>${nav(1, '▶', 'Next month', off(addMonths(month + '-01', 1)))}</div>
    <div class="cal-grid">${D.weekdays.map(w => `<span class="cal-wd">${w}</span>`).join('')}${cells}</div>
    <div class="cal-foot"><button type="button" class="btn small" data-d="${TODAY}"${off(TODAY) ? ' disabled' : ''}>Today</button></div></div>`;
}

/** Below the field, above it when there is no room, always inside the window. */
function place(box, anchor) {
  const a = anchor.getBoundingClientRect(), w = box.offsetWidth, h = box.offsetHeight, W = document.documentElement.clientWidth;
  const top = a.bottom + 6 + h <= innerHeight - 8 ? a.bottom + 6 : a.top - 6 - h;
  box.style.left = `${Math.max(8, Math.min(a.left, W - w - 8))}px`;
  box.style.top = `${Math.max(8, Math.min(top, innerHeight - h - 8))}px`;
}

/** Opens the calendar of a dateField() button. */
export function openCalendar(btn) {
  const input = btn.parentElement.querySelector('input'), max = input.dataset.max || '';
  const box = document.createElement('dialog');
  const clamp = d => (max && d > max ? max : d);
  let cur = clamp(input.value);
  const draw = (focus = `.cal-d[data-d="${cur}"]`) => {
    box.innerHTML = calendarHTML(cur, input.value, max);
    const el = box.querySelector(focus);
    (el && !el.disabled ? el : box.querySelector('.cal-d[tabindex="0"]')).focus();
  };
  box.className = 'dlg cal';
  box.setAttribute('aria-label', btn.dataset.label);
  box.addEventListener('click', e => {
    if (e.target === box) { box.close(); return; }
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.n) { cur = clamp(addMonths(cur, Number(b.dataset.n))); draw(`[data-n="${b.dataset.n}"]`); return; }
    const changed = b.dataset.d !== input.value;
    input.value = b.dataset.d;
    btn.querySelector('.date-txt').textContent = shown(input.value);
    btn.setAttribute('aria-label', `${btn.dataset.label}: ${shown(input.value)}`);
    box.close();
    if (changed) input.dispatchEvent(new Event('change', { bubbles: true }));
  });
  box.addEventListener('keydown', e => {
    if (!e.target.matches('.cal-d')) return;
    const to = {
      ArrowLeft: () => addDays(cur, -1), ArrowRight: () => addDays(cur, 1), ArrowUp: () => addDays(cur, -7), ArrowDown: () => addDays(cur, 7),
      PageUp: () => addMonths(cur, -1), PageDown: () => addMonths(cur, 1), Home: () => mondayOf(cur), End: () => addDays(cur, 6 - weekdayIndex(cur))
    }[e.key];
    if (!to) return;
    e.preventDefault();
    cur = clamp(to()); draw();
  });
  box.addEventListener('close', () => box.remove());
  document.body.append(box);
  box.showModal();
  draw();
  place(box, btn);
}
