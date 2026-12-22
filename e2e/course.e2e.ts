import { test, expect } from './fixtures';
import { readDemoPayload, visualDemoFilePath } from './demo-data';
import { expectPageFitsViewport } from './layout-assertions';

for (const width of [390, 1280]) {
  test(`revisits a changing course without daily scoring at ${width}px`, async ({ page }, testInfo) => {
    test.setTimeout(60_000);
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ colorScheme: width === 390 ? 'light' : 'dark', reducedMotion: 'reduce' });
    await page.clock.setFixedTime(new Date('2026-08-03T11:00:00Z'));
    const demo = readDemoPayload(visualDemoFilePath);
    const payload = {
      ...demo,
      weeklyReviews: [],
      monthlyReviews: [],
      dailyEntries: [],
      results: [{ date: '2026-08-11', area: 'sport', title: 'Пробежал пять километров', note: '', createdAt: '2026-08-11T18:00:00Z' }],
      lifeEvents: [
        { date: '2026-08-12', type: 'event', title: 'Получил ключи', note: '', createdAt: '2026-08-12T10:00:00Z' },
        { date: '2026-08-20', type: 'insight', title: 'На работу удобнее ездить на автобусе', note: '', createdAt: '2026-08-20T10:00:00Z' },
      ],
      settings: { ...demo.settings, activeFocusTitle: '', focusReviewDate: '', focusOutcomeCriterion: '' },
    };
    await page.goto('/settings');
    const input = page.locator('input[type=file]');
    await input.setInputFiles({ name: 'course.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(payload)) });
    await expect(input).toHaveValue('');
    await page.goto('/today');
    await expect(page.locator('#goal-actions')).toHaveCount(0);
    await page.getByRole('link', { name: 'Ориентиры', exact: true }).click();
    const button = (name: string) => page.getByRole('button', { name, exact: true });
    await button('Записать ориентиры').click();
    await page.locator('#course-focus').fill('Найти новую работу');
    await page.locator('#course-protect').fill('Оставлять субботу свободной');
    await expect(page.getByText(/Черновик сохранён/)).toBeVisible();
    await page.reload();
    await button('Продолжить черновик').click();
    await expect(page.locator('#course-focus')).toHaveValue('Найти новую работу');
    await page.locator('#course-direction').fill('Жить рядом с близкими и чаще бывать за городом.');
    await page.locator('#course-character').fill('Хочу оставаться любознательным и держать слово.');
    await page.locator('summary').filter({ hasText: 'Конкретная цель' }).click();
    await page.locator('#course-goal').fill('Подготовить портфолио');
    await button('Сохранить ориентиры').click();
    await expect(page.locator('.course-line')).toHaveCount(1);
    await button('Исправить текст').click();
    await page.locator('#course-focus').fill('Поиск работы');
    await button('Сохранить исправление').click();
    await expect(page.locator('.course-reading')).toContainText('Поиск работы');
    await expect(page.locator('.course-line')).toHaveCount(1);
    await page.clock.setFixedTime(new Date('2026-08-12T11:00:00Z'));
    await button('Пересмотреть ориентиры').click();
    await page.locator('#course-focus').fill('Подготовка к переезду');
    await page.locator('#course-change').selectOption('achieved');
    await page.locator('#course-reason').fill('Готово портфолио');
    await button('Сохранить ориентиры').click();
    await expect(page.locator('.course-line')).toHaveCount(2);
    await page.clock.setFixedTime(new Date('2026-08-30T11:00:00Z'));
    await button('Пересмотреть ориентиры').click();
    await page.locator('#course-focus').fill('Обустройство на новом месте');
    await button('Сохранить ориентиры').click();
    await expect(page.locator('.course-line')).toHaveCount(3);
    await expectPageFitsViewport(page);
    await page.setViewportSize({
      width,
      height:
        Math.ceil(await page.locator('.course-page').evaluate((element) => element.getBoundingClientRect().bottom + window.scrollY)) + 120,
    });
    await expect(page.getByText('Ориентиры сохранены', { exact: true })).toHaveCount(0, { timeout: 8500 });
    await page.screenshot({ path: testInfo.outputPath('course.png'), fullPage: true });
    await page.setViewportSize({ width, height: 900 });
    await page.locator('#course-on').fill('2026-08-10');
    await expect(page.locator('.course-reading')).toContainText('Поиск работы');
    await page.getByRole('link', { name: 'Записи за этот период' }).click();
    await expect(page.getByLabel('По дату', { exact: true })).toHaveValue('2026-08-11');
    await expectPageFitsViewport(page);
    await page.getByRole('button', { name: /Сбросить даты/ }).click();
    await expect(page.getByLabel('По дату', { exact: true })).toHaveValue('');
    await page.goto('/month?month=2026-08-01');
    await page.getByText('Что было для меня важно').click();
    await expect(page.locator('.course-review article')).toHaveCount(3);
    const periods = page.locator('.course-review article');
    await expect(periods.first()).toContainText('Пробежал пять километров');
    await expect(periods.first()).not.toContainText('Получил ключи');
    await expect(periods.nth(1)).toContainText('Получил ключи');
    await expect(periods.nth(1)).toContainText('На работу удобнее');
    await expect(periods.last()).not.toContainText('Получил ключи');
    await expectPageFitsViewport(page);
    await page.locator('.course-review').screenshot({ path: testInfo.outputPath('month-focus.png') });
    await page.locator('#month-impression').fill('Весь месяц ушёл на переезд');
    await periods
      .nth(1)
      .getByRole('link', { name: /К записям за период/ })
      .click();
    await expect(page.getByLabel('С даты', { exact: true })).toHaveValue('2026-08-12');
    await expect(page.getByLabel('По дату', { exact: true })).toHaveValue('2026-08-29');
    await page.goBack();
    await expect(page.locator('#month-impression')).toHaveValue('Весь месяц ушёл на переезд');
    await expect(page.locator('#month-focus, .month-review-context')).toHaveCount(0);
    await page.getByRole('button', { name: 'Сохранить обзор месяца', exact: true }).click();
    await expect(page.getByText('Итог месяца сохранён', { exact: true })).toBeVisible();
    await page.reload();
    await expect(page.getByRole('button', { name: 'Редактировать обзор' })).toBeVisible();
    await page.locator('#month-review .course-review > details > summary').press('Enter');
    await expect(periods.nth(1)).toContainText('Получил ключи');
    await expect(page.locator('#month-impression')).toHaveCount(0);
    await page.goto('/trends');
    await page.locator('.history-timeline__type-filter select').selectOption('course');
    await expect(page.locator('.history-timeline__item--course')).toHaveCount(3);
    await page.getByRole('link', { name: 'Цель достигнута', exact: true }).click();
    await expect(page.locator('.course-reading')).toContainText('Подготовка к переезду');
    await page.goto('/more');
    await page.getByRole('searchbox').fill('Готово портфолио');
    await page.locator('.journal-entry-link').first().click();
    await expect(page.locator('.course-reading')).toContainText('Подготовка к переезду');
    await page.goto('/today');
    await expect(page.locator('#goal-actions')).toHaveCount(0);
  });
}

test('changes only the current focus and keeps the previous direction and goal', async ({ page }) => {
  await page.goto('/course');
  await page.getByRole('button', { name: 'Записать ориентиры' }).click();
  await page.locator('#course-direction').fill('Чаще бывать с друзьями');
  await page.locator('#course-focus').fill('Готовиться к старту');
  await page.getByText('Конкретная цель', { exact: true }).click();
  await page.locator('#course-goal').fill('Пробежать 5 км');
  await page.getByRole('button', { name: 'Сохранить ориентиры' }).click();
  await page.getByRole('button', { name: 'Изменить текущий фокус' }).click();
  await expect(page.locator('#course-goal')).toHaveCount(0);
  await page.locator('#course-focus').fill('Взять отпуск');
  await page.getByRole('button', { name: 'Сохранить ориентиры' }).click();
  await expect(page.locator('.course-line')).toHaveCount(2);
  for (const text of ['Взять отпуск', 'Чаще бывать с друзьями', 'Пробежать 5 км']) {
    await expect(page.locator('.course-reading')).toContainText(text);
  }
  await page.goto('/today');
  await expect(page.locator('.focus-strip')).toContainText('Взять отпуск');
  await page.goto('/settings#daily-blocks');
  const focus = page.getByRole('switch', { name: /Текущий фокус/ });
  await focus.click();
  await expect(focus).toHaveAttribute('aria-checked', 'false');
  await page.reload();
  await expect(focus).toHaveAttribute('aria-checked', 'false');
  await expect(page.getByRole('switch', { name: /Решение на неделю/ })).toHaveAttribute('aria-checked', 'true');
  await page.goto('/today');
  await expect(page.locator('.today-writing')).toBeVisible();
  await expect(page.locator('.focus-strip')).toHaveCount(0);
  await page.goto('/course');
  await expect(page.locator('.course-reading')).toContainText('Взять отпуск');
});
