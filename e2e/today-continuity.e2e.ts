import { expect, test } from './fixtures';
import { visualDemoFilePath } from './demo-data';

test.use({ reducedMotion: 'reduce', viewport: { width: 390, height: 844 } });

test('keeps the first note in place during typing and shows a single invitation after saving', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-12T10:00:00Z'));
  await page.goto('/today');
  await page.getByRole('button', { name: 'Пока пропустить' }).click();
  const note = page.getByRole('textbox', { name: 'Заметка дня' });
  await expect(note).toBeVisible();
  const top = await note.evaluate((node) => node.getBoundingClientRect().top);
  await note.fill('Прогулка по набережной');
  await expect(page.getByText('Черновик сохранён на этом устройстве', { exact: false })).toBeVisible();
  expect(await note.evaluate((node) => node.getBoundingClientRect().top)).toBeCloseTo(top, 0);
  await page.getByRole('button', { name: 'Сохранить день', exact: true }).click();
  await expect(page.getByRole('link', { name: /Вспомнить неделю/ })).toBeVisible();
  await expect(page.getByLabel('Первый обзор недели')).toHaveCount(0);
  await expect(note).toBeInViewport({ ratio: 1 });
  await page.getByRole('button', { name: /Скрыть предложение «Вспомнить неделю/ }).click();
  await page.reload();
  await expect(note).toHaveValue('Прогулка по набережной');
  await expect(page.getByLabel('Первый обзор недели')).toHaveCount(0);
});

test('opens the incorrect weight even after collapsing, then shows selected fields directly', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-08-26T10:00:00Z'));
  await page.goto('/settings');
  const file = page.locator('input[type=file]');
  await file.setInputFiles(visualDemoFilePath);
  await expect(file).toHaveValue('');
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
  await page.getByText('Показывать сразу', { exact: true }).click();
  await page.getByRole('checkbox', { name: 'Питание и вес', exact: true }).check();
  await page.getByRole('checkbox', { name: 'Сон и состояние', exact: true }).uncheck();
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
