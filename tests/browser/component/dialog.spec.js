import { test, expect, saved, SEED, TODAY } from '../fixtures.js';

test.beforeEach(({ page }) => { page.on('dialog', d => { throw new Error('browser popup: ' + d.message()); }); });

test('confirm: button, Cancel, Escape and a tap outside', async ({ page, seed }) => {
  await seed();
  const open = () => page.evaluate(async () => { const m = await import('/js/ui/dialog.js'); window.answer = 'waiting'; m.confirmDialog({ title: 'Sure?', html: 'Really', danger: true }).then(v => { window.answer = v; }); });
  const dlg = page.getByRole('alertdialog', { name: 'Sure?' }), answer = () => page.evaluate(() => window.answer);
  await open();
  await expect(dlg.getByRole('button', { name: 'Cancel' })).toBeFocused();      // destructive: Enter does nothing bad
  await dlg.getByRole('button', { name: 'OK' }).click();
  await expect.poll(answer).toBe(true);
  for (const dismiss of [() => dlg.getByRole('button', { name: 'Cancel' }).click(), () => page.keyboard.press('Escape'), () => page.mouse.click(5, 5)]) {
    await open();
    await dismiss();
    await expect.poll(answer).toBe(false);
    await expect(dlg).toHaveCount(0);
  }
});

test('clear a day: asks first, then deletes only that day', async ({ page, seed }) => {
  await seed({ ...SEED, logs: { ...SEED.logs, [TODAY]: { type: 'upperA', ex: { db_row: { s: 'done', w: 10, r: 8 } } } } });
  const clear = page.locator('[data-act="clearday"]'), dlg = page.getByRole('alertdialog', { name: 'Clear this day?' });
  await clear.click();
  await dlg.getByRole('button', { name: 'Cancel' }).click();
  expect((await saved(page)).logs[TODAY]).toBeTruthy();
  await clear.click();
  await dlg.getByRole('button', { name: 'Clear day' }).click();
  await expect.poll(async () => Object.keys((await saved(page)).logs)).toEqual(Object.keys(SEED.logs));
});

test('import and reset use the app popups', async ({ page, seed }) => {
  await seed();
  await page.getByRole('button', { name: '⚙️ Settings' }).click();
  const file = (name, text) => ({ name, mimeType: 'application/json', buffer: Buffer.from(text) }), input = page.locator('[data-act="import"]');
  await input.setInputFiles(file('bad.json', '{}'));
  await page.getByRole('alertdialog', { name: 'Import failed' }).getByRole('button', { name: 'OK' }).click();
  await input.setInputFiles(file('good.json', JSON.stringify({ ...SEED, logs: {} })));
  await page.getByRole('alertdialog', { name: 'Backup imported' }).getByRole('button', { name: 'OK' }).click();
  expect((await saved(page)).logs).toEqual({});
  await page.getByRole('button', { name: 'Reset everything' }).click();
  await page.getByRole('alertdialog', { name: 'Reset everything?' }).getByRole('button', { name: 'Delete everything' }).click();
  await expect.poll(async () => (await saved(page)).body.length).toBe(2);       // back to defaults.json
});

test('scrollbars are the app\'s, on the page and inside it', async ({ page, seed }) => {
  await seed();
  const bar = sel => page.evaluate(s => getComputedStyle(document.querySelector(s), '::-webkit-scrollbar').width, sel);
  expect(await bar('html')).toBe('12px');
  expect(await bar('nav.tabs .wrap')).toBe('12px');
});
