/* NUTRITION tab: today's targets, auto-adjust advice, static meal guidance from data/content.json. */
import { D } from '../data.js';
import { S } from '../state.js';
import { TODAY } from '../util/dates.js';
import { $, esc, fill } from '../util/html.js';
import { latestKg } from '../domain/body.js';
import { adjustAdvice, targets } from '../domain/nutrition.js';
import { phaseOf } from '../domain/plan.js';

export function renderFood() {
  const p = phaseOf(TODAY), t = targets(p), adv = adjustAdvice(), s = S.settings, c = D.content;
  const phaseRows = D.phases.phases.map(ph => {
    const x = targets(ph);
    return `<tr${ph.id === p.id ? ' style="background:var(--panel2)"' : ''}><td><b style="color:${ph.color}">${ph.name}</b><br><small>weeks ${ph.from}–${ph.to}</small></td><td>${x.kcal}</td><td>${x.prot} g</td><td>${x.carbs} g</td><td>${x.fat} g</td><td>${esc(ph.food)}</td></tr>`;
  }).join('');
  $('tab-food').innerHTML = `
  ${fill(c.foodShort, { prot: t.prot })}
  <div class="grid2">
    <div class="card"><h2>Today's targets — <span style="color:${p.color}">${p.name}</span></h2>
      <div class="grid3" style="grid-template-columns:repeat(4,1fr)">
        <div><div class="kpi">${t.kcal}</div><small>kcal</small></div><div><div class="kpi">${t.prot}</div><small>g protein</small></div>
        <div><div class="kpi">${t.carbs}</div><small>g carbs</small></div><div><div class="kpi">${t.fat}</div><small>g fat</small></div></div>
      <p class="muted" style="font-size:.85rem">From ${latestKg()} kg, ${s.height} cm, ${s.age} y, ~5–6 sessions/week (maintenance ≈ ${t.tdee} kcal). ${s.heightSet ? '' : '<b class="warn">⚠ Height is a guess (175 cm) — set yours in Settings.</b>'} Manual adjustment: ${s.kcalAdj > 0 ? '+' : ''}${s.kcalAdj} kcal.</p>
      <p class="muted" style="font-size:.85rem">You don't need to count every day. Count for 1 week to learn what the portions look like, then just repeat the template.</p>
    </div>
    <div class="card" style="border-color:${adv.delta ? 'var(--warn)' : 'var(--ok)'}"><h2>${adv.delta ? '🔧 Adjust' : '✅ Auto-check'}</h2>
      <p>${esc(adv.txt)}</p>
      ${adv.delta ? `<button class="btn primary" data-act="kcaladj" data-n="${adv.delta}">Apply ${adv.delta > 0 ? '+' : ''}${adv.delta} kcal to my targets</button>` : ''}
      <button class="btn small" data-act="kcalreset">Reset adjustment</button>
      <p class="muted" style="font-size:.82rem;margin-top:8px">Uses your weigh-ins from the last 3 weeks (Progress tab).</p></div>
  </div>
  ${c.foodMeals}
  ${c.foodExampleDays}
  <div class="card"><h2>Targets per phase</h2><div class="tscroll"><table><tr><th>Phase</th><th>kcal</th><th>Protein</th><th>Carbs</th><th>Fat</th><th>Focus</th></tr>${phaseRows}</table></div>
   <p class="muted" style="font-size:.85rem">Calculated with your current weight; they move as your weight changes.</p></div>
  ${c.foodSupplements}`;
}
