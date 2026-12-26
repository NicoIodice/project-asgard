/* A practice from start to finish on today's Upper A, through the UI only, with the clock moved by hand. */
import { test, expect, saved, SEED, TODAY } from '../fixtures.js';

const bar = page => page.locator('#sessionBar');
const card = (page, id) => page.locator(`.ex[data-ex="${id}"]`);

test('sets, rests, last set finishing the exercise, Done ↔ finish, check-in, finish', async ({ page, seed }) => {
  await seed({ ...SEED, body: [] });                             // no measurements yet: the check-in will be due

  await page.getByRole('button', { name: '▶ Start practice' }).click();
  await expect(bar(page)).toContainText('Warming up');
  await expect(bar(page).getByRole('button', { name: /Check-in/ })).toBeVisible();   // due: 📏 shows

  await page.clock.fastForward('05:00');
  await page.getByRole('button', { name: /Warmed up: start Dumbbell floor press/ }).click();
  const press = card(page, 'db_floor_press');
  await expect(press).toHaveClass(/ex-working/);

  /* sets 1 and 2 rest between sets; set 3 of 3 finishes the exercise */
  for (const n of [1, 2]) {
    await page.clock.fastForward('00:40');
    await press.getByRole('button', { name: `■ End set ${n}` }).click();
    await expect(bar(page)).toContainText('Resting between sets');
    await page.clock.fastForward('01:30');
    await press.getByRole('button', { name: `▶ Start set ${n + 1} of 3` }).click();
  }
  await page.clock.fastForward('00:40');
  await press.getByRole('button', { name: '■ End set 3 · finish exercise' }).click();
  await expect(bar(page)).toContainText('Resting before next exercise');
  await expect(press.locator('.logrow .o[data-s="done"]')).toHaveClass(/on/);     // marked Done by finishing

  /* next exercise: pressing Done during its first set finishes it */
  await page.getByRole('button', { name: /Next: One-arm dumbbell row/ }).first().click();
  const row = card(page, 'db_row');
  await expect(row).toHaveClass(/ex-working/);
  await page.clock.fastForward('00:40');
  await row.locator('.logrow .o[data-s="done"]').click();
  await expect(bar(page)).toContainText('Resting before next exercise');
  await expect(row.getByRole('button', { name: /One more set/ })).toBeVisible();

  /* Finish: locked until every exercise has a result, then reminds of the check-in without requiring it */
  await expect(bar(page).getByRole('button', { name: /Finish · 6 to mark/ })).toBeVisible();
  await page.getByRole('button', { name: '✅ Mark the rest as done' }).click();
  const ask = page.getByRole('alertdialog', { name: 'Finish this practice?' });
  await bar(page).getByRole('button', { name: '🏁 Finish' }).click();
  await expect(ask).toContainText('Weight, Waist, Arm, Chest, Thigh');
  await ask.getByRole('button', { name: '📏 Log it now' }).click();
  const sheet = page.getByRole('dialog', { name: '📏 Body check-in' });
  await expect(sheet).toBeVisible();
  await page.locator('#ci_kg').fill('67.8');
  await page.getByRole('button', { name: 'Save check-in' }).click();
  await expect(sheet).toHaveCount(0);
  await expect(ask).toContainText('due: Waist, Arm, Chest, Thigh.');   // carries on finishing, 4 still due
  await ask.getByRole('button', { name: 'Keep training' }).click();
  await bar(page).getByRole('button', { name: /Check-in/ }).click();
  for (const [k, v] of [['waist', '81'], ['arm', '32.5'], ['chest', '96'], ['thigh', '55']]) await page.locator(`#ci_${k}`).fill(v);
  await page.getByRole('button', { name: 'Save check-in' }).click();
  await expect(bar(page).getByRole('button', { name: /Check-in/ })).toHaveCount(0);   // nothing due: 📏 gone
  await bar(page).getByRole('button', { name: '🏁 Finish' }).click();
  await expect(ask).not.toContainText('check-in');               // nothing due: a plain question
  await ask.getByRole('button', { name: 'Finish', exact: true }).click();

  await expect(bar(page)).toBeHidden();
  const s = await saved(page);
  expect(s.session).toBeNull();
  expect(s.logs[TODAY].practice.sets).toBe(4);
  expect(s.logs[TODAY].practice.ex.db_floor_press.sets).toBe(3);
  expect(s.body.find(b => b.d === TODAY)).toMatchObject({ kg: 67.8, waist: 81, arm: 32.5, chest: 96, thigh: 55 });
  await expect(page.locator('#dayDetail')).toContainText('⏱ Practice');
});

test('a due check-in is optional: finish now, measure tomorrow', async ({ page, seed }) => {
  await seed({ ...SEED, body: [] });
  await page.getByRole('button', { name: '▶ Start practice' }).click();
  await page.getByRole('button', { name: '✅ Mark the rest as done' }).click();
  await bar(page).getByRole('button', { name: '🏁 Finish' }).click();
  const ask = page.getByRole('alertdialog', { name: 'Finish this practice?' });
  await expect(ask).toContainText('tomorrow morning, before eating or drinking');
  await page.keyboard.press('Escape');                           // dismissed: still practising
  await expect(ask).toHaveCount(0);
  await expect(bar(page)).toBeVisible();

  await bar(page).getByRole('button', { name: '🏁 Finish' }).click();
  await ask.getByRole('button', { name: 'Finish, measure tomorrow' }).click();
  await expect(bar(page)).toBeHidden();
  const s = await saved(page);
  expect(s.logs[TODAY].practice).toBeTruthy();
  expect(s.body).toEqual([]);
  await page.getByRole('button', { name: '📈 Progress' }).click();
  await expect(page.locator('#tab-progress')).toContainText('Due now');    // still asked for afterwards
});

test('plank: the get-ready time set in Settings runs before the hold', async ({ page, seed }) => {
  await seed();
  await page.getByRole('button', { name: '⚙️ Settings' }).click();
  const prep = page.getByLabel('Get ready for a plank');
  await expect(prep).toHaveValue('5');
  await expect(page.getByLabel('Switch sides (side plank)')).toHaveValue('5');
  await prep.fill('8');
  await prep.press('Tab');
  await page.getByRole('button', { name: '📅 Plan' }).click();
  await page.getByRole('button', { name: '▶ Start practice' }).click();
  await card(page, 'plank').getByRole('button', { name: '▶ Start this exercise' }).click();
  const hold = card(page, 'plank').locator('.hold');
  await page.clock.fastForward(6000);
  await expect(hold).toContainText(/Get ready 0:0[12]/);
  await page.clock.fastForward(3000);
  await expect(hold).toContainText('Hold');
});

test('Missed reps during the last set only logs it: the set keeps running, a second tap undoes it', async ({ page, seed }) => {
  await seed();
  await page.getByRole('button', { name: '▶ Start practice' }).click();
  await page.getByRole('button', { name: /Warmed up/ }).click();
  const press = card(page, 'db_floor_press'), res = s => press.locator(`.logrow .o[data-s="${s}"]`);
  await expect(press).toContainText('rest 30 s');
  for (const n of [1, 2]) {
    await press.getByRole('button', { name: `■ End set ${n}` }).click();
    await press.getByRole('button', { name: `▶ Start set ${n + 1} of 3` }).click();
  }
  const endLast = press.getByRole('button', { name: '■ End set 3 · finish exercise' });

  await res('partial').click();                                  // pressed by mistake during the last set
  await expect(res('partial')).toHaveClass(/on/);
  await expect(endLast).toBeVisible();                           // still on set 3
  await expect(bar(page)).not.toContainText('Resting');
  await res('partial').click();                                  // undo: no result at all
  await expect(res('partial')).not.toHaveClass(/on/);
  await expect(res('done')).not.toHaveClass(/on/);
  await expect(endLast).toBeVisible();

  await res('hard').click();                                     // Hard does not finish it either
  await expect(endLast).toBeVisible();
  await endLast.click();                                         // the last set finishes it, keeping Hard
  await expect(bar(page)).toContainText('Resting before next exercise');
  await expect(res('hard')).toHaveClass(/on/);
  expect((await saved(page)).logs[TODAY].ex.db_floor_press.s).toBe('hard');
});

test('＋ during a set adds one; − back to three', async ({ page, seed }) => {
  await seed();
  await page.getByRole('button', { name: '▶ Start practice' }).click();
  await page.getByRole('button', { name: /Warmed up/ }).click();
  const press = card(page, 'db_floor_press');
  await press.getByRole('button', { name: 'One more set' }).click();
  await expect(press.locator('.setctl')).toContainText('4 sets (+1)');
  await expect(press.getByRole('button', { name: '■ End set 1' })).toBeVisible();
  await press.getByRole('button', { name: 'One set less' }).click();
  await expect(press.locator('.setctl')).toContainText('3 sets');
});

test('a running practice survives a reload', async ({ page, seed }) => {
  await seed();
  await page.getByRole('button', { name: '▶ Start practice' }).click();
  await page.getByRole('button', { name: /Warmed up/ }).click();
  await page.reload();
  await expect(card(page, 'db_floor_press')).toHaveClass(/ex-working/);
  await expect(bar(page)).toContainText('Dumbbell floor press');
});
