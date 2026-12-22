import { expect, test } from './fixtures';
import { visualDemoFilePath } from './demo-data';

test.use({ reducedMotion: 'reduce', viewport: { width: 390, height: 844 } });

test('keeps the first note in place during typing and shows a single invitation after saving', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-12T10:00:00Z'));
  await page.goto('/today');
  await page.getByRole('button', { name: 'Пока пропустить' }).click();
  const note = page.locator('.today-writing textarea');
  await expect(note).toBeVisible();
  const top = await note.evaluate((node) => node.getBoundingClientRect().top);
  await note.fill('Прогулка по набережной');
  await expect(page.locator('.line-status').filter({ hasText: 'Черновик сохранён' })).toBeVisible();
  expect(await note.evaluate((node) => node.getBoundingClientRect().top)).toBeCloseTo(top, 0);
  await page.locator('.today-writing button[type=submit]').click();
  await expect(page.getByRole('link', { name: /Обзор недели/ })).toBeVisible();
  await expect(page.getByLabel('Первый обзор недели')).toHaveCount(0);
  await expect(note).toBeInViewport({ ratio: 1 });
  await page.getByRole('link', { name: /Обзор недели/ }).click();
  await page.getByRole('button', { name: /Скрыть ссылку.*следующей недели/ }).click();
  await page.getByRole('link', { name: 'Сегодня', exact: true }).click();
  await page.reload();
  await expect(page.locator('.today-lines')).toContainText('Прогулка по набережной');
  await expect(page.getByLabel('Первый обзор недели')).toHaveCount(0);
});

test('opens the incorrect weight even after collapsing, then shows selected fields directly', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-08-26T10:00:00Z'));
  await page.goto('/settings');
  const file = page.locator('input[type=file]');
  await file.setInputFiles(visualDemoFilePath);
  await expect(file).toHaveValue('');
  await page.getByRole('combobox', { name: /Сегодня.*Питание и вес/ }).selectOption('fold');
  await page.goto('/today');
  const more = page.locator('.daily-additional-blocks[data-block="nutrition"] > summary');
  const weight = page.getByLabel('Вес', { exact: true });
  await more.click();
  const original = await weight.inputValue();
  await weight.fill('8,2,1');
  await more.click();
  await page.locator('.floating-save-button').click();
  await expect(weight).toBeFocused();
  await expect(weight).toBeInViewport();
  await expect(page.locator('#nutrition [role=alert]')).toContainText('Введите вес');
  await weight.fill(original);
  await expect(page.locator('.floating-save-button')).toBeHidden();
  await page.goto('/settings');
  await page.getByRole('combobox', { name: /Сегодня.*Питание и вес/ }).selectOption('show');
  await page.getByRole('combobox', { name: /Сегодня.*Сон и состояние/ }).selectOption('fold');
  await page.goto('/today');
  await expect(weight).toBeVisible();
  await expect(weight).toHaveValue(original);
  await expect(page.locator('#sleep')).toBeHidden();
  await page.locator('.daily-additional-blocks[data-block="sleep"] > summary').click();
  await expect(page.locator('#sleep')).toBeVisible();
  await expect(page.locator('#weight-kg')).toHaveCount(1);
});

test('keeps the experiment link clear of the title at 320px', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-08-26T10:00:00Z'));
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto('/settings');
  const file = page.locator('input[type=file]');
  await file.setInputFiles(visualDemoFilePath);
  await expect(file).toHaveValue('');
  await page.goto('/today');
  expect(
    await page.locator('#experiment header').evaluate((header) => {
      const title = document.createRange();
      title.selectNodeContents(header.querySelector('h2')!);
      const text = title.getBoundingClientRect();
      const link = header.querySelector('a')!.getBoundingClientRect();
      return link.top >= text.bottom || link.left >= text.right;
    }),
  ).toBe(true);
});

test('keeps the three main sections in one row and restores the chosen area for an unfinished result', async ({ page }, info) => {
  await page.goto('/today');
  await page.getByRole('button', { name: 'Пока пропустить' }).click();
  const input = page.locator('.today-writing');
  await expect(input).toBeVisible();
  await expect(page.locator('#day-note')).toHaveCount(0);
  for (const width of [320, 390, 820, 980, 1440]) {
    await page.setViewportSize({ width, height: 920 });
    const nav = page.getByRole('navigation', { name: 'Основная навигация' });
    const items = nav.getByRole('link');
    await expect(items).toHaveText(['Сегодня', 'Ориентиры', 'Моя история']);
    const top = await items.evaluateAll((links) => links.map((item) => item.getBoundingClientRect().top));
    expect(Math.max(...top) - Math.min(...top)).toBeLessThan(2);
    expect(await nav.locator('small').evaluateAll((labels) => labels.every((label) => label.scrollWidth <= label.clientWidth))).toBe(true);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
    if (width === 390 || width === 1440) {
      await page.screenshot({ path: info.outputPath('today-' + width + '.png') });
    }
  }
  const area = input.getByRole('button', { name: /Область жизни/ });
  await area.click();
  const picked = await input.locator('dialog label').nth(1).innerText();
  await input.locator('dialog label').nth(1).click();
  await input.locator('textarea').fill('Сходил в бассейн после работы');
  await expect(input.locator('.line-status')).toContainText('Черновик сохранён');
  await page.reload();
  await expect(area).toContainText(picked);
  await input.locator('button[type=submit]').click();
  await expect(page.locator('.today-lines a')).toHaveCount(1);
  await page.locator('.today-lines a').click();
  await expect(page.locator('.archive-entry')).toContainText('Сходил в бассейн');
});
