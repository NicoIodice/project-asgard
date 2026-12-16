/* Saved data: localStorage across reloads, and the local/progress.json sync with scripts/serve.py (the endpoint
   is replaced here by a route, so nothing is written to disk). */
import { test, expect, saved, SEED } from '../fixtures.js';

test('a result survives a reload', async ({ page, seed }) => {
  await seed();
  await page.locator('.ex[data-ex="db_row"] .logrow .o[data-s="skip"]').click();
  await page.reload();
  await expect(page.locator('.ex[data-ex="db_row"] .logrow .o[data-s="skip"]')).toHaveClass(/on/);
});

test('a newer progress file wins at startup; every save is written back to it', async ({ page, seed }) => {
  const file = structuredClone(SEED);
  file.savedAt = Date.parse('2026-12-16T17:00:00');
  file.logs['2026-12-15'] = { type: 'recovery', status: 'done', note: 'from the file' };
  const puts = [];
  await page.unroute('**/__progress');
  await page.route('**/__progress', async route => {
    if (route.request().method() === 'PUT') { puts.push(JSON.parse(route.request().postData())); return route.fulfill({ status: 204, headers: { 'X-Progress-File': '1' } }); }
    return route.fulfill({ status: 200, headers: { 'X-Progress-File': '1', 'Content-Type': 'application/json' }, body: JSON.stringify(file) });
  });
  await seed({ ...SEED, savedAt: Date.parse('2026-12-10T10:00:00') });
  expect((await saved(page)).logs['2026-12-15'].note).toBe('from the file');

  await page.locator('.ex[data-ex="db_row"] .logrow .o[data-s="skip"]').click();
  await page.clock.fastForward(1000);                              // writes 0.4 s after the last change
  await expect.poll(() => puts.length).toBeGreaterThan(0);
  const last = puts.at(-1);
  expect(last.logs['2026-12-16'].ex.db_row.s).toBe('skip');
  expect(Object.keys(last).slice(0, 3)).toEqual(['v', 'savedAt', 'settings']);
});
