import { test, expect, saved, TODAY } from '../fixtures.js';

const cal = (page, name = 'Measured on') => page.getByRole('dialog', { name, exact: true });

test('check-in: pick an earlier day; the future is closed; Escape closes only the calendar', async ({ page, seed }) => {
  await seed();
  await page.evaluate(async () => (await import('/js/views/checkin.js')).openCheckin());
  const field = page.getByRole('button', { name: /^Measured on:/ });
  await field.click();
  await expect(cal(page).getByRole('button', { name: 'Wed, 16 Dec 2026' })).toBeFocused();
  await expect(cal(page).getByRole('button', { name: 'Thu, 17 Dec 2026' })).toBeDisabled();
  await expect(cal(page).getByRole('button', { name: 'Next month' })).toBeDisabled();
  await page.keyboard.press('Escape');
  await expect(cal(page)).toHaveCount(0);
  await expect(page.getByRole('dialog', { name: '📏 Body check-in' })).toBeVisible();

  await field.click();
  await cal(page).getByRole('button', { name: 'Tue, 15 Dec 2026' }).click();
  await expect(field).toContainText('15 Dec 2026');
  await page.locator('#ci_kg').fill('67.1');
  await page.getByRole('button', { name: 'Save check-in' }).click();
  expect((await saved(page)).body.find(b => b.d === '2026-12-15').kg).toBe(67.1);
});

test('Progress: keyboard and month buttons', async ({ page, seed }) => {
  await seed();
  await page.getByRole('button', { name: '📈 Progress' }).click();
  await page.getByRole('button', { name: /^Measured on:/ }).click();
  for (const k of ['ArrowRight', 'ArrowUp', 'Home', 'PageUp']) await page.keyboard.press(k);   // 16 (max) → 9 → Mon 7 → 7 Nov
  await expect(cal(page).getByRole('button', { name: 'Sat, 7 Nov 2026' })).toBeFocused();
  await cal(page).getByRole('button', { name: 'Previous month' }).click();
  await expect(cal(page)).toContainText('October 2026');
  await cal(page).getByRole('button', { name: 'Wed, 7 Oct 2026' }).press('Enter');
  await expect(page.locator('#bDate')).toHaveValue('2026-10-07');
  await page.getByRole('button', { name: /^Measured on:/ }).click();
  await cal(page).getByRole('button', { name: 'Today' }).click();
  await expect(page.locator('#bDate')).toHaveValue(TODAY);
});

test('Settings: the plan start is saved as the Monday of the day picked; no browser date field is left', async ({ page, seed }) => {
  await seed();
  await page.getByRole('button', { name: '⚙️ Settings' }).click();
  await page.getByRole('button', { name: /^Plan start:/ }).click();
  await cal(page, 'Plan start').getByRole('button', { name: 'Next month' }).click();   // opens on November
  await cal(page, 'Plan start').getByRole('button', { name: 'Wed, 9 Dec 2026' }).click();
  await expect(page.getByRole('button', { name: /^Plan start:/ })).toContainText('Mon, 7 Dec 2026');
  expect((await saved(page)).settings.start).toBe('2026-12-07');
  await expect(page.locator('input[type=date]')).toHaveCount(0);
});
