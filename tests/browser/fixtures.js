/* Shared setup for the browser tests.
   - The clock is frozen at NOW (a Wednesday, Upper A in the default template) and only moves when a test says so
     (page.clock.fastForward), so timers, rests and "today" are deterministic.
   - Every test seeds its own saved state into localStorage before the app loads (seed(), from SEED by default).
   - /__progress (the local/progress.json sync) answers as if there were no dev server, so tests never read or
     write a shared file; the sync test replaces that route with its own. */
import { test as base, expect } from '@playwright/test';

export const NOW = new Date('2026-12-16T18:00:00');
export const TODAY = '2026-12-16';
const KEY = 'thorPlan2027.v1';

const practice = (d, sec, ids) => {
  const start = new Date(`${d}T18:00:00`).getTime();
  return {
    start, end: start + sec * 1000, sec, work: Math.round(sec * 0.3), rest: Math.round(sec * 0.55), warm: 600,
    exercises: ids.length, sets: ids.length * 3,
    ex: Object.fromEntries(ids.map(id => [id, { sec: 280, sets: 3 }])),
    seg: [{ k: 'warmup', id: 'warmup', sec: 600 }, ...ids.flatMap(id => [{ k: 'work', id, sec: 40 }, { k: 'rest-set', id, sec: 30 }])]
  };
};
const done = ids => Object.fromEntries(ids.map(id => [id, { s: 'done', w: 10, r: 8 }]));
export const UPPER_A = ['db_floor_press', 'db_row', 'db_shoulder_press', 'feet_elev_pushup', 'lateral_raise', 'oh_triceps', 'couch_dips', 'plank'];
export const UPPER_B = ['db_bent_row', 'db_pullover', 'arnold_press', 'db_fly', 'rear_delt_fly', 'db_curl', 'hammer_curl', 'bar_shrug'];

/** Two weeks of history: Upper A 55:00 and 1:05:00 (average 1:00:00), Upper B 58:20 and 57:30, football done,
    recovery missed. Body: weight and all measurements taken on 14 Dec, so no check-in is due on 16 Dec. */
export const SEED = {
  v: 1,
  settings: { start: '2026-11-30' },
  logs: {
    '2026-12-01': { type: 'upperA', ex: done(UPPER_A), practice: practice('2026-12-01', 3300, UPPER_A) },
    '2026-12-04': { type: 'upperB', ex: done(UPPER_B), practice: practice('2026-12-04', 3500, UPPER_B) },
    '2026-12-07': { type: 'football', status: 'done' },
    '2026-12-08': { type: 'upperA', ex: done(UPPER_A), practice: practice('2026-12-08', 3900, UPPER_A), note: 'Slept badly' },
    '2026-12-09': { type: 'recovery', status: 'missed' },
    '2026-12-11': { type: 'upperB', ex: done(UPPER_B), practice: practice('2026-12-11', 3450, UPPER_B) }
  },
  body: [{ d: '2026-12-14', kg: 67.4, waist: 80, arm: 32, chest: 95, thigh: 54 }],
  session: null
};

export const test = base.extend({
  page: async ({ page }, use) => {
    await page.clock.install({ time: NOW });
    await page.route('**/__progress', route => route.fulfill({ status: 404, body: '{}' }));
    await use(page);
  },
  /** Opens the app with this saved state (deep-merged over nothing: give a whole state, or {} for a first visit). */
  seed: async ({ page }, use) => {
    await use(async (state = SEED) => {
      await page.addInitScript(([k, v]) => {
        if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); if (v) localStorage.setItem(k, v); else localStorage.removeItem(k); }
      }, [KEY, state ? JSON.stringify(state) : null]);
      await page.goto('/');
      await expect(page.locator('#hdrStats .stat').first()).toBeVisible();
    });
  }
});

/** Saved state as the app stored it. */
export const saved = page => page.evaluate(k => JSON.parse(localStorage.getItem(k)), KEY);

export { expect };

/** Component tests: renders the HTML a view function returns, on its own, in place of the page content (the app's
    CSS still applies). fn runs in the page and gets the app's modules: (m) => m.history.historyHTML(). */
export async function mount(page, fn) {
  await page.evaluate(async src => {
    const m = {
      state: await import('/js/state.js'), ui: await import('/js/ui-state.js'), data: await import('/js/data.js'),
      session: await import('/js/domain/session.js'), history: await import('/js/views/history.js'),
      sessionView: await import('/js/views/session.js'), checkin: await import('/js/views/checkin.js')
    };
    const html = await (0, eval)(`(${src})`)(m);
    document.querySelector('main').innerHTML = `<section class="tab on" id="cmp"><div class="card">${html ?? ''}</div></section>`;
  }, fn.toString());
  return page.locator('#cmp');
}
