/* Calorie/macro targets and the weekly "eat more / less" advice. */
import { S } from '../state.js';
import { TODAY } from '../util/dates.js';
import { latestKg, trend } from './body.js';
import { phaseKcal, phaseOf, phaseRate } from './plan.js';

export function targets(p) {
  const s = S.settings, kg = latestKg();
  const bmr = 10 * kg + 6.25 * s.height - 5 * s.age + 5;
  const tdee = bmr * 1.55;
  const kcal = Math.round((tdee + phaseKcal(p) + Number(s.kcalAdj || 0)) / 10) * 10;
  const prot = Math.round(kg * p.prot), fat = Math.round(kg * 0.9), carbs = Math.max(0, Math.round((kcal - prot * 4 - fat * 9) / 4));
  return { kcal, prot, fat, carbs, tdee: Math.round(tdee) };
}

export function adjustAdvice() {
  const rate = trend(21), p = phaseOf(TODAY), [lo, hi] = phaseRate(p);
  if (rate == null) return { txt: 'Log at least 3 weigh-ins over 10+ days and the page will tell you whether to eat more or less.', delta: 0 };
  if (rate < lo) return { txt: `You're changing ${rate.toFixed(2)} kg/week — below the ${p.name} target (${lo} to ${hi}). Eat ~150 kcal more per day (e.g. +40 g rice or +1 tbsp peanut butter).`, delta: 150 };
  if (rate > hi) return { txt: `You're changing ${rate > 0 ? '+' : ''}${rate.toFixed(2)} kg/week — above the ${p.name} target (${lo} to ${hi}). Eat ~150 kcal less per day (e.g. half the nuts, no honey).`, delta: -150 };
  return { txt: `On track: ${rate > 0 ? '+' : ''}${rate.toFixed(2)} kg/week is inside the ${p.name} target (${lo} to ${hi}). Change nothing.`, delta: 0 };
}
