import { test, expect } from '../fixtures.js';

test('header shortcut opens the history at the top, calendar first; a day opens in the Plan', async ({ page, seed }) => {
  await seed();
  await page.getByRole('button', { name: /Sessions done/ }).click();
  await expect(page.getByRole('group', { name: 'Exercises view' }).getByRole('button', { name: /History/ })).toHaveAttribute('aria-pressed', 'true');
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
  await expect(page.locator('.hcal')).toBeVisible();

  await page.locator('.hc[data-d="2026-12-08"]').click();
  await expect(page.locator('.hc-detail')).toContainText('Tuesday 8 December');
  await page.getByRole('button', { name: 'Open this day in the Plan →' }).click();
  await expect(page.locator('#dayDetail h2')).toContainText('Upper A');
  await expect(page.locator('#dayDetail')).toContainText('8 December 2026');
});

test('calendar ↔ list, month navigation and the day-type filter', async ({ page, seed }) => {
  await seed();
  await page.getByRole('button', { name: '📚 Exercises' }).click();
  await page.getByRole('button', { name: /📜 History/ }).click();
  await page.getByRole('button', { name: 'Previous month' }).click();
  await expect(page.locator('.hc-title')).toHaveText('November 2026');
  await page.getByRole('button', { name: 'Next month' }).click();
  await page.getByRole('button', { name: /Upper B/ }).click();
  await expect(page.locator('.hc.dim[data-d="2026-12-01"]')).toHaveCount(1);
  await page.getByRole('button', { name: '☰ List' }).click();
  await expect(page.locator('.hrow')).toHaveCount(2);
  await page.locator('[data-act="hist-type"][data-t="all"]').click();
  await expect(page.locator('.hrow')).toHaveCount(6);
});

test('Progress → Open history lands at the top of the page', async ({ page, seed }) => {
  await seed();
  await page.getByRole('button', { name: '📈 Progress' }).click();
  await page.getByRole('button', { name: '📜 Open history' }).scrollIntoViewIfNeeded();
  await page.getByRole('button', { name: '📜 Open history' }).click();
  await expect(page.locator('.hcal')).toBeVisible();
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
});
