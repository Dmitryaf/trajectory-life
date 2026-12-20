import { expect, test, type Page } from './fixtures';
import { readDemoPayload, visualDemoFilePath } from './demo-data';
import { expectPageFitsViewport } from './layout-assertions';

async function seed(page: Page) {
  await page.clock.setFixedTime(new Date('2026-12-12T12:00:00Z'));
  const demo = readDemoPayload(visualDemoFilePath);
  const payload = {
    ...demo,
    dailyEntries: [],
    results: Array.from({ length: 6 }, (_, index) => ({
      id: index + 1,
      area: 'career',
      date: `2026-12-${String(7 + index).padStart(2, '0')}`,
      title: `Прогулка ${index + 1}`,
      note: `Название места ${index + 1}`,
      createdAt: '2026-12-12T11:00:00Z',
    })),
    lifeEvents: [],
    weeklyReviews: [{ weekStart: '2026-11-30', impression: 'Видели северное сияние' }],
    monthlyReviews: [{ monthStart: '2026-11-01', support: 'Сияние над рекой' }],
    settings: {
      ...demo.settings,
      experimentHistory: (demo.settings.experimentHistory as Record<string, unknown>[]).map((record) => ({
        ...record,
        conclusion: 'Запомнил сияние в небе',
      })),
    },
  };
  await page.goto('/settings');
  const input = page.locator('input[type="file"]');
  await input.setInputFiles({ name: 'review-search.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(payload)) });
  await expect(input).toHaveValue('');
}

test('finds saved reflections and experiment conclusions, then restores the selected match on Back', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await seed(page);
  await page.goto('/more');
  const search = page.getByRole('searchbox', { name: 'Поиск по всем записям' });
  await search.fill('сияние');
  await expect(page.locator('.journal-entry-link')).toHaveCount(3);
  await page.getByRole('button', { name: 'Фильтры', exact: true }).click();
  for (const [type, field, text] of [
    ['week', '#week-impression', 'Видели северное сияние'],
    ['month', '#month-support', 'Сияние над рекой'],
    ['experiment', '.experiment-period-card[open]', 'Запомнил сияние в небе'],
  ] as const) {
    await page.getByLabel('Тип записи').selectOption(type);
    const source = page.locator('.journal-entry-link').filter({ hasText: text });
    await source.click();
    await expect(page.locator(field)).toBeInViewport();
    if (type === 'experiment') {
      await expect(page.locator(field)).toContainText(text);
    } else {
      await expect(page.locator(field)).toHaveValue(text);
    }
    expect(decodeURIComponent(page.url())).not.toContain('сияние');
    await page.goBack();
    await expect(search).toHaveValue('сияние');
    await expect(page.getByLabel('Тип записи')).toHaveValue(type);
    await expect(source).toBeFocused();
  }
});

for (const [period, date, label] of [
  ['week', '2026-12-07', 'недели'],
  ['month', '2026-12-01', 'месяца'],
] as const) {
  test(`keeps the ${period} save button under the pointer when the draft is written`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 740 });
    await page.clock.install({ time: new Date('2026-12-31T12:00:00Z') });
    await page.goto(`/${period}?${period}=${date}#${period}-review`);
    const save = page.locator('.period-review-save');
    await expect(save).toBeVisible();
    await page.clock.pauseAt(new Date('2026-12-31T12:01:00Z'));
    await page.locator(`#${period}-impression`).fill('Заметил первый снег');
    await save.evaluate((button) => button.scrollIntoView({ block: 'center', behavior: 'instant' }));
    const before = (await save.boundingBox())!;
    await page.mouse.move(before.x + before.width / 2, before.y + before.height / 2);
    await page.mouse.down();
    await page.clock.runFor(500);
    await expect(page.locator('.editor-draft-notice')).toContainText('Черновик сохранён');
    const after = (await save.boundingBox())!;
    await page.mouse.up();
    expect(after.y).toBeCloseTo(before.y, 0);
    await expect(save).toHaveAttribute('data-state', 'saved');
    const saved = (await save.boundingBox())!;
    expect(saved.y).toBeCloseTo(before.y, 0);
    expect([saved.x, saved.width, saved.height]).toEqual([before.x, before.width, before.height]);
    await expect(page.getByText(period === 'week' ? 'Обзор недели сохранён' : 'Итог месяца сохранён', { exact: true })).toBeVisible();
  });

  test(`returns to the open ${period} record on page two without losing the review draft`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 740 });
    await seed(page);
    await page.clock.setFixedTime(new Date('2026-12-31T12:00:00Z'));
    await page.goto(`/${period}?${period}=${date}#${period}-review`);
    const impression = page.locator(`#${period}-impression`);
    await impression.fill('Незаконченный обзор');
    await page.getByRole('link', { name: `Посмотреть записи ${label}` }).click();
    const pages = page.getByRole('navigation', { name: `Страницы итогов ${label}` });
    await pages.getByRole('button', { name: 'Дальше' }).click();
    const entry = page.locator('.period-record-preview details');
    await entry.locator('summary').press('Enter');
    await expect(entry).toHaveAttribute('open', '');
    await expect(entry.locator('p')).toHaveText('Название места 1');
    await expectPageFitsViewport(page);
    const source = entry.getByRole('link', { name: 'Открыть запись' });
    await source.click();
    await expect(page).toHaveURL(/\/results\?entry=1$/);
    await page.goBack();
    await expect(pages).toContainText('2 из 2');
    await expect(source).toBeFocused();
    await expect(source).toBeInViewport();
    await expect(impression).toHaveValue('Незаконченный обзор');
  });
}
