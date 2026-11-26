/* Re-renders the header plus the active tab. Only the visible tab is rendered. */
import { ui } from './ui-state.js';
import { renderHeader } from './views/header.js';
import { renderPlan } from './views/plan.js';
import { renderProgress } from './views/progress.js';
import { renderFood } from './views/food.js';
import { renderGoal } from './views/goal.js';
import { renderLib } from './views/library.js';
import { renderGear } from './views/gear.js';
import { renderSettings } from './views/settings.js';

const VIEWS = { plan: renderPlan, progress: renderProgress, food: renderFood, goal: renderGoal, lib: renderLib, gear: renderGear, settings: renderSettings };

export function render() {
  renderHeader();
  VIEWS[ui.tab]();
}

export { renderHeader, renderPlan };
