import { D } from '../data.js';
import { S } from '../state.js';
import { TARGET_DATE } from '../config.js';
import { TODAY, diffDays } from '../util/dates.js';
import { $ } from '../util/html.js';
import { latestKg } from '../domain/body.js';
import { dayStatus } from '../domain/progression.js';
import { phaseOf, weekNo } from '../domain/plan.js';

export function renderHeader() {
  const w = weekNo(TODAY), p = phaseOf(TODAY), total = D.phases.totalWeeks;
  const toTarget = diffDays(TODAY, TARGET_DATE);
  const done = Object.keys(S.logs).filter(d => dayStatus(d) === 'done').length;
  $('hdrStats').innerHTML =
    `<div class="stat"><small>Week</small><b>${w < 1 ? '–' : Math.min(w, total)} / ${total}</b></div>` +
    `<div class="stat"><small>Phase</small><b style="color:${p.color}">${p.name}</b></div>` +
    `<div class="stat"><small>To 1 July</small><b>${toTarget > 0 ? toTarget + ' days' : '🏖️'}</b></div>` +
    `<div class="stat link" data-act="open-history" role="button" tabindex="0" title="Open the training history"><small>Sessions done ›</small><b>${done}</b></div>` +
    `<div class="stat"><small>Weight</small><b>${latestKg()} kg</b></div>`;
}
