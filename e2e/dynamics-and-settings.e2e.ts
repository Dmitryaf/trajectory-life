import { expect, test } from './fixtures';
import { readFile } from 'node:fs/promises';
import { readDemoPayload, visualDemoFilePath } from './demo-data';
import { expectPageFitsViewport } from './layout-assertions';

test('persists area selection independently of an unsaved nutrition criterion', async ({ page }) => {
  await page.goto('/settings#nutrition-settings');
  const criterion = page.locator('#nutrition-criterion');
  await criterion.fill('Синтетический критерий');
  await page.getByRole('button', { name: 'Настроить области' }).click();
  const lifeArea = page.locator('#life-areas').getByRole('button', { name: /Семья/ });
  const original = await lifeArea.getAttribute('aria-pressed');
  await lifeArea.click();
  await expect(page.getByText('Области сохранены', { exact: true })).toBeVisible();
  await expect(criterion).toHaveValue('Синтетический критерий');
  await page.reload();
  await page.getByRole('button', { name: 'Настроить области' }).click();
  await expect(lifeArea).toHaveAttribute('aria-pressed', original === 'true' ? 'false' : 'true');
  await expect(criterion).toHaveValue('');
});

test('configures an activity from Today and preserves its recorded history after hiding it', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/today');
  const start = page.getByRole('button', { name: 'Пока пропустить' });
  await expect(start).toBeVisible();
  await start.click();
  await expect(page.locator('#movement')).toHaveCount(0);
  await page.getByRole('link', { name: 'Настроить главную', exact: true }).click();
  const movement = page.getByRole('combobox', { name: /Сегодня.*Физическая активность/ });
  await expect(movement).toHaveValue('hide');
  await movement.selectOption('show');
  await expect(movement).toHaveValue('show');
  await page.goBack();
  const openBlocks = async () => {
    await expect(page.getByRole('heading', { name: 'Физическая активность' })).toBeVisible();
  };
  await openBlocks();
  const activity = page.locator('#movement');
  await activity.getByRole('link', { name: 'Настроить' }).click();
  await expect(page).toHaveURL(/\/settings#movement-options$/);
  const options = page.locator('#movement-options-panel');
  await expect(options).toBeVisible();
  const visibility = page.getByRole('combobox', { name: /Сегодня.*Физическая активность/ });
  await expect(visibility).toHaveValue('show');
  await options.getByLabel('Добавить свой вариант').fill('Плавание');
  await options.getByRole('button', { name: 'Добавить', exact: true }).click();
  await expect(page.getByText('Варианты активности сохранены', { exact: true })).toBeVisible();
  await page.goBack();
  const activityChoice = activity.getByRole('button', { name: 'Плавание' });
  await openBlocks();
  await activityChoice.click();
  await page.locator('.floating-save-button').click();
  await expect(page.getByText('День сохранён на устройстве', { exact: true })).toBeVisible();

  await activity.getByRole('link', { name: 'Настроить' }).click();
  await options.getByRole('button', { name: 'Убрать Плавание из ежедневной записи' }).click();
  await expect(options.getByRole('button', { name: 'Вернуть Плавание в ежедневную запись' })).toBeVisible();
  await expect(visibility).toBeEnabled();
  await visibility.selectOption('hide');
  await expect(visibility).toHaveValue('hide');
  await expectPageFitsViewport(page);
  await page.reload();
  await expect(visibility).toHaveValue('hide');
  await page.getByRole('button', { name: 'Данные', exact: true }).click();
  const downloading = page.waitForEvent('download');
  await page.getByText('Экспорт без пароля', { exact: true }).click();
  await page.getByRole('button', { name: 'Скачать копию без пароля', exact: true }).click();
  const download = await downloading;
  const payload = JSON.parse(await readFile((await download.path())!, 'utf8'));
  const swimming = payload.settings.customActivityOptions.find((option: { label: string }) => option.label === 'Плавание');
  expect(swimming.archived).toBe(true);
  expect(payload.dailyEntries).toEqual(expect.arrayContaining([expect.objectContaining({ activities: [swimming.id] })]));
});

test('links observations to their original month and keeps export collapsed across periods', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-11-14T12:00:00Z'));
  await page.goto('/trends');
  await expect(page.getByRole('heading', { name: 'Моя история', exact: true })).toBeVisible();
  await expect(page.getByText('За этот период пока нет записей')).toBeVisible();
  const exportToggle = page.getByRole('button', { name: 'Записи для чата с нейросетью' });
  await expect(exportToggle).toHaveCount(0);
  const demo = readDemoPayload();
  const updatedAt = '2026-11-13T12:00:00Z';
  const month = {
    monthStart: '2026-04-01',
    mainPattern: 'Наблюдение без решения',
    support: '',
    obstacle: '',
    courseChange: '',
    nextFocus: '',
    ifThenPlan: '',
    updatedAt,
  };
  await page.goto('/settings');
  await page.locator('input[type="file"]').setInputFiles({
    name: 'reviews.json',
    mimeType: 'application/json',
    buffer: Buffer.from(
      JSON.stringify({
        ...demo,
        dailyEntries: [],
        lifeEvents: [],
        results: [],
        weeklyReviews: [],
        monthlyReviews: [month],
        settings: { ...demo.settings, experimentHistory: [] },
      }),
    ),
  });
  await expect(page.getByText('Резервная копия восстановлена на этом устройстве', { exact: true })).toBeVisible();
  await page.goto('/trends');
  await expect(page.getByText('За этот период пока нет записей')).toBeVisible();
  await page.getByRole('button', { name: '12 месяцев' }).click();
  const row = page.locator('.history-timeline__item--observation');
  await expect(row).toContainText('Наблюдение месяца');
  await expect(row).toContainText('Обновлено');
  await expect(page.locator('.history-timeline__item--decision')).toHaveCount(0);
  await expect(exportToggle).toHaveAttribute('aria-expanded', 'false');
  await exportToggle.click();
  await expect(page.locator('#analysis-period option:checked')).toHaveText('Период наблюдений (12 мес.)');
  await row.getByRole('link', { name: month.mainPattern }).click();
  await expect(page).toHaveURL(/\/month\?month=2026-04-01#month-review$/);
});

test('opens the archived experiment and its week even outside the longest comparison range', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2028-09-20T12:00:00Z'));
  const demo = readDemoPayload(visualDemoFilePath);
  const [experiment] = demo.settings.experimentHistory as [{ id: string; title: string }];
  await page.goto('/settings');
  await page.locator('input[type="file"]').setInputFiles(visualDemoFilePath);
  await expect(page.getByText('Резервная копия восстановлена на этом устройстве', { exact: true })).toBeVisible();
  await page.goto('/trends');
  const archiveEntry = page.locator('.period-empty-guide').getByRole('link', { name: 'Завершённые эксперименты' });
  await expect(archiveEntry).toHaveClass(/\bsecondary-button\b/);
  await archiveEntry.click();
  await expect(page).toHaveURL(/\/trends#experiments$/);
  await expect(page.getByRole('heading', { name: 'Завершённые эксперименты' })).toBeVisible();
  const back = page.getByRole('link', { name: 'Вернуться к периоду' });
  await expect(back).toBeVisible();
  // Read both viewport coordinates in the same frame while the anchor scrolls.
  const gap = await back.evaluate((link) => {
    const panel = document.getElementById('experiments')!;
    return panel.getBoundingClientRect().top - link.getBoundingClientRect().bottom;
  });
  expect(gap).toBeGreaterThanOrEqual(12);
  const link = page.getByRole('link', { name: experiment.title, exact: true });
  await expect(link).toBeVisible();
  await page.goto(`/trends#experiment-${experiment.id}`);
  await link.click();
  await expect(page.locator('.week-data-details')).toHaveAttribute('open', '');
  const record = page.locator('.experiment-period-card').filter({ hasText: experiment.title });
  await expect(record).toHaveAttribute('open', '');
});

test('combines timeline filters and returns to the first page when they change', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-06T12:00:00Z'));
  await page.setViewportSize({ width: 390, height: 844 });
  const demo = readDemoPayload();
  const updatedAt = '2026-12-05T12:00:00Z';
  const payload = {
    ...demo,
    dailyEntries: [],
    weeklyReviews: [],
    monthlyReviews: [{ monthStart: '2026-11-01', mainPattern: 'Ноябрьское наблюдение', updatedAt }],
    results: [{ date: '2026-11-15', area: 'career', title: 'Итог в середине ноября', note: '', createdAt: updatedAt }],
    lifeEvents: [
      ...Array.from({ length: 11 }, (_, i) => ({
        date: '2026-12-04',
        type: 'event',
        title: `Событие декабря ${i + 1}`,
        note: '',
        createdAt: updatedAt,
      })),
      { date: '2026-11-15', type: 'event', title: 'Событие в середине ноября', note: '', createdAt: updatedAt },
      { date: '2026-09-10', type: 'event', title: 'Событие до выбранного периода', note: '', createdAt: updatedAt },
    ],
    settings: { ...demo.settings, experimentHistory: [] },
  };
  await page.goto('/settings');
  await page.locator('input[type="file"]').setInputFiles({
    name: 'timeline.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(payload)),
  });
  await expect(page.getByText('Резервная копия восстановлена на этом устройстве', { exact: true })).toBeVisible();
  await page.goto('/trends');

  const timeline = page.locator('.history-timeline');
  const rows = timeline.locator('article');
  const pager = timeline.getByRole('navigation', { name: 'Страницы ленты изменений' });
  const type = timeline.getByRole('combobox', { name: 'Тип записи' });
  const from = timeline.getByLabel('С какой даты');
  const to = timeline.getByLabel('По какую дату');
  await pager.getByRole('button', { name: 'Дальше' }).click();
  await expect(pager).toContainText('2 из 2');
  await type.selectOption('event');
  await expect(pager).toContainText('1 из 2');
  await from.fill('2026-11-15');
  await to.fill('2026-11-15');
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).toContainText('Событие в середине ноября');
  await expect(pager).toHaveCount(0);
  await type.selectOption('observation');
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).toContainText('Ноябрьское наблюдение');
  await expect(rows.first().getByRole('link')).toHaveAttribute('href', '/month?month=2026-11-01#month-review');

  await type.selectOption('decision');
  await expect(timeline.getByText('По этим фильтрам записей нет', { exact: true })).toBeVisible();
  await to.fill('2026-11-14');
  await expect(timeline.getByText('Дата «По» раньше даты «С»', { exact: true })).toBeVisible();
  await timeline.getByRole('button', { name: 'Сбросить фильтры' }).click();
  await expect(rows).toHaveCount(10);
  await expect(pager).toContainText('1 из 2');
  await expect(timeline).not.toContainText('Событие до выбранного периода');
  await page.getByRole('button', { name: 'Записи для чата с нейросетью' }).click();
  await expect(page.locator('#analysis-period')).toHaveValue('current');
  await expect(page.locator('#analysis-period option:checked')).toHaveText('Период наблюдений (3 мес.)');
  await expectPageFitsViewport(page);
});
