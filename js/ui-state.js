/* Transient UI state (not persisted): active tab, selected day, visible week. */
import { S } from './state.js';
import { TODAY, mondayOf } from './util/dates.js';

/* libView: 'lib' (exercise library) or 'history' (training history) on the Exercises tab; histType: its filter.
   finishAfter: the check-in sheet was opened by Finish, so saving it carries on finishing the practice. */
export const ui = { tab: 'plan', sel: '', week: '', libView: 'lib', histType: 'all', finishAfter: false };

export function initUi() {
  ui.sel = TODAY < S.settings.start ? S.settings.start : TODAY;
  ui.week = mondayOf(ui.sel);
}
