/* Entry point: load data, restore saved state, wire up tabs and actions, render. */
import { loadData } from './data.js';
import { initState } from './state.js';
import { initUi, ui } from './ui-state.js';
import { render } from './render.js';
import { bindActions } from './actions.js';
import { $, showError } from './util/html.js';

function bindTabs() {
  $('tabs').addEventListener('click', e => {
    const b = e.target.closest('button[data-tab]');
    if (!b) return;
    ui.tab = b.dataset.tab;
    document.querySelectorAll('#tabs button').forEach(x => x.classList.toggle('on', x === b));
    document.querySelectorAll('section.tab').forEach(s => s.classList.toggle('on', s.id === 'tab-' + ui.tab));
    render();
  });
}

(async function start() {
  try {
    await loadData();
    initState();
    initUi();
    bindTabs();
    bindActions();
    render();
  } catch (err) {
    showError(err);
  }
})();
