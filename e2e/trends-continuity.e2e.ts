import { expect, test, type Page } from './fixtures';
import { buildDemoPayload } from '../scripts/generate-test-user-data.mjs';

const anchor = '2026-12-12';

async function openHistory(page: Page, payload: unknown) {
  await page.clock.setFixedTime(new Date(`${anchor}T12:00:00Z`));
  await page.goto('/settings');
  await page.locator('input[type="file"]').setInputFiles({
    name: 'timeline.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(payload)),
  });
  await expect(page.getByText('Резервная копия восстановлена на этом устройстве', { exact: true })).toBeVisible();
  await page.goto('/trends');
}

test('returns to the filtered result and chart after reading its source', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const data = buildDemoPayload(anchor);
  const note = 'Сегодня на прогулке заметил, что с каждым днём становится светлее. '.repeat(12);
  await openHistory(page, { ...data, results: data.results.map((result) => ({ ...result, note })) });
  const range = page.getByRole('button', { name: '6 месяцев' });
  await range.click();
  const chart = page.locator('.trends-metric-details');
  await expect(chart).toHaveAttribute('open', '');
  const energy = chart.getByRole('button', { name: 'Энергия' });
  await energy.click();

  const timeline = page.locator('.history-timeline');
  const type = timeline.getByLabel('Тип записи');
  const from = timeline.getByLabel('С какой даты');
  const to = timeline.getByLabel('По какую дату');
  await type.selectOption('result');
  await from.fill('2026-11-14');
  await to.fill(anchor);
  await timeline.getByRole('button', { name: 'Дальше' }).click();
  const pager = timeline.locator('.archive-pagination span');
  await expect(pager).toHaveText(/^2 из /);
  const row = timeline.locator('article').first();
  const toggle = row.getByRole('button', { name: 'Показать полностью' });
  await toggle.click();
  await expect(row.getByRole('button', { name: 'Свернуть' })).toHaveAttribute('aria-expanded', 'true');
  const link = row.getByRole('link');
  const href = await link.getAttribute('href');
  await link.evaluate((element) => element.scrollIntoView({ block: 'center' }));
  const top = await link.evaluate((element) => element.getBoundingClientRect().top);
  await link.click();
  await expect(page).toHaveURL(/\/results\?entry=/);
  await page.goBack();

  await expect(page).toHaveURL(/\/trends$/);
  await expect(range).toHaveAttribute('aria-pressed', 'true');
  await expect(energy).toBeVisible();
  await expect(energy).toHaveAttribute('aria-pressed', 'true');
  await expect(type).toHaveValue('result');
  await expect(from).toHaveValue('2026-11-14');
  await expect(to).toHaveValue(anchor);
  await expect(pager).toHaveText(/^2 из /);
  await expect(link).toHaveAttribute('href', href!);
  await expect(link).toBeFocused();
  await expect.poll(async () => Math.abs((await link.evaluate((element) => element.getBoundingClientRect().top)) - top)).toBeLessThan(2);
});

test('opens standalone impressions without any daily measurements', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  const data = buildDemoPayload(anchor);
  const updatedAt = '2026-12-02T12:00:00Z';
  const impressions = { week: 'Утром видели северное сияние. '.repeat(22), month: 'Ноябрь на реке' };
  await openHistory(page, {
    ...data,
    dailyEntries: [],
    lifeEvents: [],
    results: [],
    settings: { ...data.settings, experimentHistory: [] },
    weeklyReviews: [{ weekStart: '2026-11-16', impression: impressions.week, updatedAt }],
    monthlyReviews: [{ monthStart: '2026-11-01', impression: impressions.month, updatedAt }],
  });
  const timeline = page.locator('.history-timeline');
  await expect(timeline.locator('article')).toHaveCount(2);
  await expect(page.locator('.trends-metric-details')).toHaveCount(0);
  const type = timeline.getByLabel('Тип записи');
  await type.selectOption('impression');
  for (const period of ['week', 'month'] as const) {
    await timeline.locator(`a[href^="/${period}?"]`).click();
    const field = page.locator(`#${period}-impression`);
    await expect(field).toHaveValue(impressions[period]);
    await expect(field).toBeInViewport();
    await page.goBack();
    await expect(type).toHaveValue('impression');
  }
});

test('keeps the selected month and topic through history and the original record', async ({ page }, info) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
  await openHistory(page, buildDemoPayload(anchor));
  await page.getByRole('button', { name: '6 месяцев' }).click();
  await page.getByRole('button', { name: 'Темы записей' }).click();
  const topic = page.getByLabel('Тема записей');
  await topic.selectOption({ index: 1 });
  const chosen = await topic.inputValue();
  const month = page.getByLabel('Месяц наблюдений');
  const canvas = page.locator('.trend-metric-card canvas').first();
  await expect(canvas).toBeVisible();
  const width = await canvas.evaluate((el) => el.clientWidth);
  await canvas.click({ position: { x: 52 + (width - 76) * 0.25, y: 100 } });
  await expect(month).toHaveValue('2026-08');
  await month.selectOption('2026-11');
  await expect(page.locator('.trend-metric-card .echart-panel')).toBeVisible();
  await page.locator('.trend-metric-card').screenshot({ path: info.outputPath('observations.png') });
  await page.getByRole('link', { name: /Читать месяц/ }).click();
  await expect(page).toHaveURL(/month=2026-11/);
  const index = page.getByLabel('Неделя или обзор');
  await index.selectOption({ index: 1 });
  const link = page.locator('.month-records a').first();
  await link.click();
  await expect(page).not.toHaveURL(/trends/);
  await page.goBack();
  await expect(link).toBeVisible();
  await page.getByRole('link', { name: 'Наблюдения', exact: true }).click();
  await expect(month).toHaveValue('2026-11');
  await expect(topic).toHaveValue(chosen);
  await expect(page.getByRole('button', { name: '6 месяцев' })).toHaveAttribute('aria-pressed', 'true');
});
