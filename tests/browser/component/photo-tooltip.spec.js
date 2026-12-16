import { test, expect, mount } from '../fixtures.js';

test('time per exercise: hovering a row shows its photos, every tooltip the same size', async ({ page, seed }) => {
  await seed();
  const tall = await page.evaluate(async () => Object.entries((await import('/js/data.js')).D.exercises).find(([, e]) => e.imgTall)?.[0]);
  const cmp = await mount(page, m => m.history.timingHTML());
  const tip = page.locator('#exTip');

  await cmp.locator('tr[data-tip-ex="db_row"]').hover();
  await expect(tip).toBeVisible();
  await expect(tip).toContainText('One-arm dumbbell row');
  await expect(tip.locator('img')).toHaveCount(2);
  await expect(tip.locator('figcaption')).toHaveText(['Start', 'End']);
  const a = await tip.boundingBox();

  await cmp.locator('tr[data-tip-ex="lateral_raise"]').hover();
  await expect(tip).toContainText('Lateral raise');
  expect(await tip.boundingBox()).toMatchObject({ width: a.width, height: a.height });

  if (tall && await cmp.locator(`tr[data-tip-ex="${tall}"]`).count()) {
    await cmp.locator(`tr[data-tip-ex="${tall}"]`).hover();
    await expect(tip).toHaveClass(/tall/);
    expect(await tip.boundingBox()).toMatchObject({ width: a.width, height: a.height });
  }

  await page.mouse.move(0, 0);
  await expect(tip).toBeHidden();
});
