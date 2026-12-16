import { test, expect, SEED } from '../fixtures.js';

test('body check-in sheet: everything due without a baseline', async ({ page, seed }) => {
  await seed({ ...SEED, body: [] });
  await page.evaluate(async () => (await import('/js/views/checkin.js')).openCheckin());
  const sheet = page.locator('#checkinSheet');
  await expect(sheet.getByRole('dialog', { name: '📏 Body check-in' })).toBeVisible();
  await expect(sheet.locator('.ci-field.is-due')).toHaveCount(5);
  await expect(sheet.locator('.ci-field').first()).toContainText('no baseline yet');
  await page.keyboard.press('Escape');
  await expect(sheet).toBeHidden();
});

test('body check-in sheet: nothing due shows when each one comes back', async ({ page, seed }) => {
  await seed();
  await page.evaluate(async () => (await import('/js/views/checkin.js')).openCheckin());
  const sheet = page.locator('#checkinSheet');
  await expect(sheet).toContainText('Nothing due');
  await expect(sheet.locator('.ci-field.is-due')).toHaveCount(0);
  const field = k => sheet.locator('.ci-field', { has: page.locator(`#ci_${k}`) });
  await expect(field('kg')).toContainText('next on 21 Dec');      // weekly
  await expect(field('waist')).toContainText('next on 28 Dec');   // every 2 weeks
  await expect(field('arm')).toContainText('next on 11 Jan');     // every 4 weeks
});
