/* Transient UI state (not persisted): active tab, selected day, visible week. */
import { S } from './state.js';
import { TODAY, mondayOf } from './util/dates.js';

export const ui = { tab: 'plan', sel: '', week: '' };

export function initUi() {
  ui.sel = TODAY < S.settings.start ? S.settings.start : TODAY;
  ui.week = mondayOf(ui.sel);
}
