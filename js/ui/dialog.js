/* The app's own popups, instead of the browser's confirm() / alert(). Built on <dialog>, which gives the focus trap,
   Escape and a place above everything else (check-in sheet, practice bar). They don't block the page like the
   browser's do: the practice timers keep running, so callers await the answer. */
import { esc } from '../util/html.js';

let seq = 0;

/** Shows a popup and resolves with the v of the button pressed, or null when dismissed (Escape, tap outside).
    html: trusted markup (esc() anything typed by the user). buttons: [{ v, label, cls?, focus? }], in reading order. */
export function openDialog({ icon = '', title, html = '', buttons }) {
  const id = `dlg${++seq}`, box = document.createElement('dialog');
  box.className = 'dlg';
  box.setAttribute('role', 'alertdialog');
  box.setAttribute('aria-labelledby', `${id}t`);
  if (html) box.setAttribute('aria-describedby', `${id}b`);
  box.innerHTML = `<div class="dlg-in">
      <h2 id="${id}t">${icon ? `<span aria-hidden="true">${icon}</span> ` : ''}${esc(title)}</h2>
      ${html ? `<div id="${id}b" class="dlg-body">${html}</div>` : ''}
      <div class="dlg-btns">${buttons.map(b => `<button type="button" class="btn ${b.cls || ''}" data-v="${esc(b.v)}"${b.focus ? ' autofocus' : ''}>${esc(b.label)}</button>`).join('')}</div></div>`;
  return new Promise(resolve => {
    box.addEventListener('click', e => {
      const b = e.target.closest('button[data-v]');
      if (b) box.close(b.dataset.v);
      else if (e.target === box) box.close('');   // .dlg-in fills the box, so this is the backdrop
    });
    box.addEventListener('close', () => { box.remove(); resolve(box.returnValue || null); });
    document.body.append(box);
    box.showModal();
  });
}

/** Yes / no question; resolves true or false. danger: red button, and Cancel has the focus. */
export const confirmDialog = ({ ok = 'OK', cancel = 'Cancel', danger = false, ...o }) => openDialog({
  ...o, buttons: [{ v: 'cancel', label: cancel, focus: danger }, { v: 'ok', label: ok, cls: danger ? 'danger' : 'primary', focus: !danger }]
}).then(v => v === 'ok');

/** A message with one button. */
export const alertDialog = o => openDialog({ ...o, buttons: [{ v: 'ok', label: 'OK', cls: 'primary', focus: true }] });

export const dialogOpen = () => !!document.querySelector('dialog.dlg[open]');
