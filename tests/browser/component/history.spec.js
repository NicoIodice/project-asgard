import { test, expect, mount, SEED, TODAY } from '../fixtures.js';

/* An extra, short Upper A practice on 14 Dec makes the Upper A average 53:20, so the three Upper A days land in
   all three bands: 55:00 usual, 1:05:00 long, 40:00 short. */
const STATE = structuredClone(SEED);
STATE.logs['2026-12-14'] = { ...structuredClone(SEED.logs['2026-12-01']), practice: { ...SEED.logs['2026-12-01'].practice, sec: 2400 } };

test.describe('training history', () => {
  test.beforeEach(async ({ seed }) => { await seed(STATE); });

  test('calendar: one month from Monday, logged days tinted with their length and marker', async ({ page }) => {
    const cmp = await mount(page, m => m.history.historyHTML());
    await expect(cmp.locator('.hc-title')).toHaveText('December 2026');
    await expect(cmp.locator('.hcal .hc')).toHaveCount(35);                 // 30 Nov → 3 Jan
    await expect(cmp.locator('.hc').first()).toHaveAttribute('data-d', '2026-11-30');
    const day = d => cmp.locator(`.hc[data-d="${d}"]`);
    await expect(day('2026-12-01')).toHaveClass(/logged st-done/);
    await expect(day('2026-12-01')).toContainText('55′');
    await expect(day('2026-12-01').locator('.dur-mark')).toHaveClass(/usual/);
    await expect(day('2026-12-08')).toContainText('1h05');
    await expect(day('2026-12-08').locator('.dur-mark')).toHaveClass(/long/);
    await expect(day('2026-12-14').locator('.dur-mark')).toHaveClass(/short/);
    await expect(day('2026-12-09')).toHaveClass(/st-missed/);
    await expect(day('2026-12-02')).toHaveClass(/unlogged/);
    await expect(day(TODAY)).toHaveClass(/today/);
    await expect(day('2026-12-17')).toHaveClass(/planned/);
    await expect(cmp.locator('.hc-nav')).toContainText('7 days logged · 5 timed');
  });

  test('cards: usual length per day type', async ({ page }) => {
    const cmp = await mount(page, m => m.history.historyHTML());
    await expect(cmp.locator('.htype').filter({ hasText: 'Upper A' }).locator('.kpi')).toHaveText('53:20');
    await expect(cmp.locator('.htype').filter({ hasText: 'Upper A' })).toContainText('3 practices · 40:00–1:05:00');
  });

  test('list: one row per logged day, newest first, with the same markers', async ({ page }) => {
    const cmp = await mount(page, m => { m.ui.ui.histView = 'list'; return m.history.historyHTML(); });
    await expect(cmp.locator('.hrow')).toHaveCount(7);
    await expect(cmp.locator('.hrow .hd').first()).toHaveText('Mon 14 Dec');
    await expect(cmp.locator('.hrow').filter({ hasText: 'Tue 8 Dec' })).toContainText('📝');
    await expect(cmp.locator('.hrow').filter({ hasText: 'Wed 9 Dec' })).toContainText('Missed');
  });

  test('a calendar day opens its breakdown', async ({ page }) => {
    const cmp = await mount(page, m => { m.ui.ui.histDay = '2026-12-08'; return m.history.historyHTML(); });
    const detail = cmp.locator('.hc-detail');
    await expect(detail).toContainText('Tuesday 8 December');
    await expect(detail).toContainText('Warm-up 10:00');
    await expect(detail.locator('.hex li')).toHaveCount(8);
    await expect(detail).toContainText('Slept badly');
  });
});
