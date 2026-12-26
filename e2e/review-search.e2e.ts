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
    lifeEvents: [
      {
        id: 20,
        date: '2026-12-07',
        type: 'insight',
        title: 'Озеро утром',
        note: 'Тихий берег. '.repeat(60),
        createdAt: '2026-12-07T08:00:00Z',
      },
      { id: 21, date: '2026-12-07', type: 'event', title: 'Встреча на набережной', note: 'После обеда', createdAt: '2026-12-12T13:00:00Z' },
    ],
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

for (const [period, date] of [
  ['week', '2026-12-07'],
  ['month', '2026-12-01'],
] as const) {
  test(`reads a mixed ${period} in order and resumes at its source`, async ({ page }, info) => {
    await page.setViewportSize({ width: period === 'week' ? 390 : 1280, height: 844 });
    await page.emulateMedia({ colorScheme: period === 'week' ? 'light' : 'dark', reducedMotion: 'reduce' });
    await seed(page);
    await page.clock.setFixedTime(new Date('2026-12-31T12:00:00Z'));
    await page.goto(`/${period}?${period}=${date}`);
    if (period === 'month') {
      await page.locator('.sources > .view-all').click();
    }
    const reading = page.locator('.period-reading');
    await expect(reading.locator('article')).toHaveCount(6);
    await expect(reading.locator('article').first().locator('.entry')).toHaveText([/Озеро утром/, /Прогулка 1/, /Встреча на набережной/]);
    await reading.scrollIntoViewIfNeeded();
    await reading
      .locator('h3')
      .first()
      .evaluate((node) => node.scrollIntoView({ block: 'center' }));
    await expectPageFitsViewport(page);
    await page.screenshot({ path: info.outputPath('reading.png') });
    await reading.getByRole('button', { name: 'Показать полностью' }).first().click();
    await expect(reading.getByRole('button', { name: 'Свернуть' })).toBeVisible();
    const draft = page.locator('#' + period + '-impression');
    await draft.fill('Хочу сохранить эту мысль');
    const source = reading.locator('a[href="/results?entry=4"]');
    await source.click();
    await expect(page).toHaveURL(/results\?entry=4$/);
    await page.goBack();
    await expect(source).toBeFocused();
    await expect(source).toBeInViewport();
    await expect(draft).toHaveValue('Хочу сохранить эту мысль');
  });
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

  test(`returns to the selected ${period} record without losing the review draft`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 740 });
    await seed(page);
    await page.clock.setFixedTime(new Date('2026-12-31T12:00:00Z'));
    await page.goto(`/${period}?${period}=${date}#${period}-review`);
    const impression = page.locator(`#${period}-impression`);
    await impression.fill('Незаконченный обзор');
    if (period === 'month') {
      await page.locator('.sources > .view-all').click();
    }
    const entry = page.locator('.period-reading .entry').filter({ hasText: 'Прогулка 1' });
    await expect(entry).toContainText('Название места 1');
    await expectPageFitsViewport(page);
    const source = entry.locator('a');
    await source.click();
    await expect(page).toHaveURL(/\/results\?entry=1$/);
    await page.goBack();
    await expect(page.locator('.sources-read')).toBeVisible();
    await expect(source).toBeFocused();
    await expect(source).toBeInViewport();
    await expect(impression).toHaveValue('Незаконченный обзор');
  });
}

test('only reads archived weeks and months through field links, history and empty periods', async ({ page }) => {
  await seed(page);
  await page.clock.setFixedTime(new Date('2027-12-12T12:00:00Z'));
  for (const [period, anchor, field, text] of [
    ['week', '2026-11-30', 'impression', 'Видели северное сияние'],
    ['month', '2026-11-01', 'support', 'Сияние над рекой'],
  ] as const) {
    await page.goto(`/${period}?${period}=${anchor}#${period}-${field}`);
    await expect(page.locator('.reading')).toContainText(text);
    const padding = await page.locator('.reading').evaluate((el) => {
      const css = getComputedStyle(el);
      return Math.min(...[css.paddingTop, css.paddingBottom, css.paddingLeft, css.paddingRight].map((value) => parseFloat(value)));
    });
    expect(padding).toBeGreaterThanOrEqual(16);
    await expect(page.locator('.reading summary')).toHaveCount(0);
    await expect(page.locator('.reading')).toBeInViewport();
    await expect(page.locator('.period-review-save,.reading button,.review-jump,.period-impression')).toHaveCount(0);
    await page.goto(`/${period}?${period}=2026-12-07#${period}-review`);
    if (period === 'month') {
      await page.locator('.sources > .view-all').click();
    }
    await expect(page.locator('.period-reading')).toContainText('Прогулка 1');
    await expect(page.locator('.period-review-save,.review-jump,.period-impression')).toHaveCount(0);
    await expect(page.getByText(/появится в конце/)).toHaveCount(0);
  }
  await page.goto('/more');
  await page.getByRole('searchbox', { name: 'Поиск по всем записям' }).fill('Сияние над рекой');
  await page.locator('.journal-entry-link').filter({ hasText: 'Сияние над рекой' }).click();
  await expect(page.locator('.reading')).toContainText('Сияние над рекой');
  await expect(page.getByRole('button', { name: 'Редактировать обзор' })).toHaveCount(0);
});

test('leaves archived periods without losing an earlier draft or changing the saved text', async ({ page }) => {
  await seed(page);
  await page.goto('/week?week=2026-11-30#week-impression');
  const field = page.locator('#week-impression');
  await expect(field).toHaveValue('Видели северное сияние');
  await field.fill('Черновик о поездке');
  await expect(page.locator('.editor-draft-notice')).toContainText('Черновик сохранён');
  await page.clock.setFixedTime(new Date('2027-12-12T12:00:00Z'));
  await page.reload();
  await expect(page.locator('.reading')).toContainText('Видели северное сияние');
  await expect(page.locator('.reading')).not.toContainText('Черновик о поездке');
  await page.getByRole('button', { name: 'Предыдущий период' }).click();
  await expect(page).toHaveURL(/week=2026-11-23/);
  await page.getByRole('link', { name: 'Сегодня', exact: true }).click();
  await expect(page).toHaveURL(/\/today$/);
  await page.clock.setFixedTime(new Date('2026-12-12T12:00:00Z'));
  await page.goto('/week?week=2026-11-30#week-impression');
  await expect(field).toHaveValue('Черновик о поездке');
});
