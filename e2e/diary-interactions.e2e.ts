import { expect, test } from './fixtures';
import { readDemoPayload, visualDemoFilePath } from './demo-data';
import { expectPageFitsViewport, expectSamePosition, expectVerticalSeparation, readLayoutBox } from './layout-assertions';

for (const width of [320, 390, 1440]) {
  test(`keeps reminder filters in place while switching long lists at ${width}px`, async ({ page }) => {
    const selfReminders = ['principle', 'question', 'lesson'].flatMap((category) =>
      Array.from({ length: 16 }, (_, index) => ({
        category,
        id: `${category}-${index}`,
        title: `Пример ${index}`,
        text: 'Текст напоминания',
        createdAt: '2026-10-12T10:00:00Z',
      })),
    );
    await page.setViewportSize({ width, height: 840 });
    await page.goto('/settings');
    await page.locator('input[type=file]').setInputFiles({
      name: 'reminders.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify({ ...readDemoPayload(visualDemoFilePath), selfReminders })),
    });
    await expect(page.locator('input[type=file]')).toHaveValue('');
    await page.goto('/self-reminders');
    const views = page.getByRole('group', { name: 'Состояние напоминаний' });
    const categories = page.getByRole('navigation', { name: 'Категории напоминаний' });
    await expect(views).toBeVisible();
    const initial = await readLayoutBox(views, 'states');
    expectVerticalSeparation(initial, await readLayoutBox(categories, 'filters'), 16, 'separate control groups');
    const questions = categories.getByRole('link', { name: 'Вопросы к себе' });
    const position = await readLayoutBox(questions, 'questions');
    await expect(questions).toHaveCSS('text-decoration-line', 'none');
    await questions.click();
    await expect(page.getByRole('heading', { name: 'Вопросы к себе' })).toBeVisible();
    await expect(questions).toHaveAttribute('aria-current', 'page');
    await page.evaluate(() => new Promise(requestAnimationFrame));
    expectSamePosition(position, await readLayoutBox(questions, 'selected filter'), 'selected filter');
    await categories.getByText('Уроки прошлого').click();
    await views.getByText('Архив').click();
    await expect(page.getByText('В архиве этой категории пока пусто.')).toBeVisible();
    await views.getByText('Актуальные').click();
    await expect(page.getByRole('heading', { name: 'Уроки прошлого' })).toBeVisible();
    expectSamePosition(initial, await readLayoutBox(views, 'states after selection'), 'states');
    await expectPageFitsViewport(page, 'reminder collection');
  });
}

test('switches settings in place and keeps keyboard selection visible', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 640 });
  await page.goto('/settings');
  const reminders = page.locator('.settings-nav').getByText('Напоминания');
  await reminders.focus();
  await page.evaluate(() => window.scrollTo(0, 60));
  const before = await readLayoutBox(reminders, 'settings tab');
  await reminders.press('Enter');
  await expect(reminders).toHaveAttribute('aria-current', 'page');
  await expect(reminders).toBeFocused();
  expectSamePosition(before, await readLayoutBox(reminders, 'active settings tab'), 'settings tab');
});

for (const reducedMotion of ['no-preference', 'reduce'] as const) {
  test(`keeps controls still and restores focus after a dialog with ${reducedMotion}`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion });
    await page.goto('/settings');
    const feedback = page.getByRole('button', { name: 'Обратная связь' });
    await expect(feedback).toBeVisible();
    const before = await readLayoutBox(feedback, 'feedback trigger');
    await feedback.hover();
    await feedback.evaluate(async (button) => Promise.all(button.getAnimations().map((effect) => effect.finished)));
    expectSamePosition(before, await readLayoutBox(feedback, 'hovered trigger'), 'feedback trigger', 0);
    await feedback.focus();
    await feedback.press('Enter');
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await expect(dialog.locator('textarea')).toBeFocused();
    const motion = await dialog.evaluate((panel) => getComputedStyle(panel).transitionDuration);
    expect(motion === '0s').toBe(reducedMotion === 'reduce');
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(feedback).toBeFocused();
  });
}
