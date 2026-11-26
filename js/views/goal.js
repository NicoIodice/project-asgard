/* GOAL & STATUS tab: where you are (dynamic) and where you want to be (static text in data/content.json). */
import { D } from '../data.js';
import { S } from '../state.js';
import { TODAY, fmt } from '../util/dates.js';
import { $, fill } from '../util/html.js';
import { byDate, latestKg } from '../domain/body.js';

export function renderGoal() {
  const s = S.settings, kg = latestKg(), lost = (s.aug1Kg - kg).toFixed(1);
  const h = s.height / 100, bmi = (kg / (h * h)).toFixed(1);
  const lastWaist = [...S.body].filter(b => typeof b.waist === 'number').sort(byDate).pop();
  const whr = lastWaist ? (lastWaist.waist / s.height) : null;
  const whrCell = whr
    ? `<b>${whr.toFixed(2)}</b> ${whr < 0.45 ? '<span class="ok">lean</span>' : whr < 0.5 ? '<span class="warn">OK — some fat to lose</span>' : '<span class="bad">fat loss first</span>'}`
    : '<span class="muted">log your waist in Progress</span>';
  $('tab-goal').innerHTML = `
  <div class="grid2">
    <div class="card"><h2>📍 Where you are (${fmt(TODAY, { day: 'numeric', month: 'long', year: 'numeric' })})</h2>
      <table>
        <tr><td>Age</td><td><b>${s.age}</b></td></tr>
        <tr><td>Weight</td><td><b>${kg} kg</b> <span class="ok">(−${lost} kg since 1 Aug: ${s.aug1Kg} kg)</span></td></tr>
        <tr><td>Height</td><td><b>${s.height} cm</b> ${s.heightSet ? '' : '<span class="warn">(guess — set it in Settings)</span>'} · BMI ${bmi}</td></tr>
        <tr><td>Waist / height</td><td>${whrCell}</td></tr>
        <tr><td>Background</td><td>Karate 20 years (from age 5), breaking 15 years, judo and swimming — <b>a lot of muscle memory</b>. You will respond fast.</td></tr>
        <tr><td>Training</td><td>Football Mon (1 h) · Tue rest or 30 min bike · 2 upper + 1–3 leg days</td></tr>
        <tr><td>Upper body</td><td>12 kg per dumbbell, 5–7 reps, 3 sets × 7–8 exercises (biceps, triceps, shoulders, chest) + couch dips</td></tr>
        <tr><td>Legs</td><td>18 kg on the long bar (9 kg per side), 6–8 reps: 2 squats, deadlift, calves, +1</td></tr>
        <tr><td>Food</td><td>Clean and varied; protein probably ~90–110 g/day (should be ~${Math.round(kg * 2)})</td></tr>
      </table></div>
    ${fill(D.content.goalTarget, { height: s.height })}
  </div>
  ${D.content.goalChanges}`;
}
