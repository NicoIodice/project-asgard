import { test, expect, mount, TODAY } from '../fixtures.js';

/* The practice block of the One-arm dumbbell row card (3 sets), driven straight through the session domain. */
const card = m => m.sessionView.sessionCardHTML('2026-12-16', 'db_row', 3);

test.describe('exercise card during a practice', () => {
  test.beforeEach(async ({ seed }) => { await seed(); });

  test('third of three sets: ending it finishes the exercise; − cannot go below the sets done', async ({ page }) => {
    const cmp = await mount(page, m => {
      const P = m.session, t = Date.now();
      P.startSession('2026-12-16', t); P.activate('db_row', t);
      P.startSet(t + 1e3); P.endSet(t + 4e4); P.startSet(t + 7e4); P.endSet(t + 1e5); P.startSet(t + 1.3e5);
      return m.sessionView.sessionCardHTML('2026-12-16', 'db_row', 3);
    });
    await expect(cmp.getByRole('button', { name: /End set 3 · finish exercise/ })).toBeVisible();
    await expect(cmp.locator('.sets i')).toHaveCount(3);
    await expect(cmp.getByRole('button', { name: 'One set less' })).toBeDisabled();
    await expect(cmp.getByRole('button', { name: 'One more set' })).toBeEnabled();
  });

  test('＋ adds a set: the third one is no longer the last', async ({ page }) => {
    const cmp = await mount(page, m => {
      const P = m.session, t = Date.now();
      P.startSession('2026-12-16', t); P.activate('db_row', t);
      P.startSet(t + 1e3); P.endSet(t + 4e4); P.startSet(t + 7e4); P.endSet(t + 1e5); P.startSet(t + 1.3e5);
      P.changeSets('db_row', 1, 3);
      return m.sessionView.sessionCardHTML('2026-12-16', 'db_row', 3);
    });
    await expect(cmp.getByRole('button', { name: /^■ End set 3$/ })).toBeVisible();
    await expect(cmp.locator('.sets i')).toHaveCount(4);
    await expect(cmp.locator('.setctl')).toContainText('4 sets (+1)');
  });

  test('finished: rest before the next exercise, with ↩ One more set', async ({ page }) => {
    const cmp = await mount(page, m => {
      const P = m.session, t = Date.now();
      P.startSession('2026-12-16', t); P.activate('db_row', t); P.startSet(t + 1e3); P.finishExercise(t + 4e4, true);
      return m.sessionView.sessionCardHTML('2026-12-16', 'db_row', 3);
    });
    await expect(cmp).toContainText('rest before the next exercise');
    await expect(cmp.getByRole('button', { name: /Next: Seated dumbbell shoulder press/ })).toBeVisible();
    await expect(cmp.getByRole('button', { name: /One more set/ })).toBeVisible();
    await expect(cmp.locator('.setctl')).toHaveCount(0);
  });
});

test('TODAY in the fixtures is a Wednesday (Upper A)', () => { expect(new Date(TODAY + 'T12:00').getDay()).toBe(3); });
