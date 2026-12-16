/* Entry point: load data, restore saved state, wire up tabs and actions, render. */
import { loadData } from './data.js';
import { initState } from './state.js';
import { initUi } from './ui-state.js';
import { render, setTab } from './render.js';
import { startTicker } from './views/session.js';
import { bindActions } from './actions.js';
import { bindExerciseTips } from './ui/ex-tip.js';
import { $, showError } from './util/html.js';

function bindTabs() {
  $('tabs').addEventListener('click', e => {
    const b = e.target.closest('button[data-tab]');
    if (!b) return;
    setTab(b.dataset.tab);
  });
}

(async function start() {
  try {
    await loadData();
    await initState();
    initUi();
    bindTabs();
    bindActions();
    bindExerciseTips();
    render();
    startTicker();
  } catch (err) {
    showError(err);
  }
})();
