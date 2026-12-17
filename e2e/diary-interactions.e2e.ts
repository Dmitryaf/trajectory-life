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
    await expect(categories.getByRole('link')).toHaveText(['Принципы', 'Вопросы к себе']);
    await categories.getByText('Принципы', { exact: true }).click();
    await views.getByText('Архив').click();
    await expect(page.getByText('В архиве этой категории пока пусто.')).toBeVisible();
    await views.getByText('Актуальные').click();
    const earlier = page.locator('#lesson');
    await expect(earlier.getByRole('heading', { name: 'Прежние записи' })).toBeVisible();
    expectSamePosition(initial, await readLayoutBox(views, 'states after selection'), 'states');
    await earlier.locator('summary').first().click();
    await expect(earlier.getByText('Текст напоминания', { exact: true }).first()).toBeVisible();
    await expectPageFitsViewport(page, 'reminder collection');
  });
}

test('switches settings in place and keeps keyboard selection visible', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 640 });
  await page.goto('/settings');
  const reminders = page.locator('.settings-nav').getByText('Уведомления');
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

for (const reducedMotion of ['no-preference', 'reduce'] as const) {
  test(`acknowledges a filtered thought without moving the archive with ${reducedMotion}`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.emulateMedia({ reducedMotion });
    await page.goto('/events?create=1');
    const filter = page.getByRole('searchbox', { name: 'Поиск по событиям' });
    await filter.fill('другой заголовок');
    await page.locator('#event-note').fill('Смотрел, как на реке тает лёд.');
    await page.locator('.journal-title summary').click();
    await page.locator('select.journal-kind').selectOption('insight');
    await expect(page.locator('[data-mark]')).toHaveCount(0);
    await page.locator('.archive-composer .primary-button').click();
    const toast = page.locator('[data-sonner-toast]').filter({ hasText: 'Мысль добавлена' });
    const mark = toast.locator('[data-mark="thought"]');
    await expect(mark).toBeVisible();
    await expect(mark).toHaveAttribute('aria-hidden', 'true');
    const name = await mark.evaluate((el) => getComputedStyle(el).animationName);
    expect(name === 'none').toBe(reducedMotion === 'reduce');
    const icon = await readLayoutBox(mark, 'thought');
    const message = await readLayoutBox(toast.getByText('Мысль добавлена', { exact: true }), 'confirmation');
    expect(icon.x + icon.width).toBeLessThan(message.x);
    await expect(filter).toHaveValue('другой заголовок');
    await expect(page.locator('.timeline-item')).toHaveCount(0);
    await filter.clear();
    await expect(page.locator('.timeline-item')).toHaveCount(1);
    await expect(page.locator('.timeline-item [data-mark]')).toHaveCount(0);
    const results = page.locator('.archive-navigation a[href="/results"]');
    await results.focus();
    await results.press('Enter');
    await expect(page.locator('.archive-navigation [aria-current="page"] [data-bookmark="/results"]')).toBeVisible();
    await expectPageFitsViewport(page, 'journal bookmark');
  });
}
