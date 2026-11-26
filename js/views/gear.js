/* EQUIPMENT tab: what you own, heaviest loads your plates can make, shopping list. */
import { D } from '../data.js';
import { S } from '../state.js';
import { $, fill } from '../util/html.js';
import { maxLoad } from '../domain/plates.js';

export function renderGear() {
  const pl = S.settings.plates;
  const total = Object.entries(pl).reduce((a, [k, v]) => a + Number(k) * Number(v), 0);
  const maxDb = maxLoad('db2', 60), maxBar = maxLoad('bar', 120);
  $('tab-gear').innerHTML = `
  <div class="card"><h2>What you have</h2>
    <p>2 short bars (dumbbells), 1 long bar · plates: ${Object.entries(pl).filter(([, v]) => v > 0).map(([k, v]) => `${v} × ${k} kg`).join(', ')} = <b>${total} kg</b> · couch (dips, split squats, hip thrusts, rows) · yoga mat · chairs · stationary bike.</p>
    <div class="grid3">
      <div><small class="muted">Heaviest pair of dumbbells you can load</small><div class="kpi">${maxDb} kg</div><small>each</small></div>
      <div><small class="muted">Heaviest long bar you can load</small><div class="kpi">${maxBar} kg</div><small>plates only</small></div>
      <div><small class="muted">Note</small><p style="margin:0;font-size:.88rem">All weights in this plan count <b>plates only</b> (the way you count). Edit your plate inventory in Settings.</p></div>
    </div></div>
  ${fill(D.content.gearBuy, { maxDb, maxBar })}`;
}
