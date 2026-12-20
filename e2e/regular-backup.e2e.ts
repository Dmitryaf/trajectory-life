import { openLegacyNote } from './legacy-note';
import { test, expect, type Page } from './fixtures';
import { expectPageFitsViewport } from './layout-assertions';
import { unlockDiary } from '../src/services/diaryProtection';
import { readFile } from 'node:fs/promises';

const password = 'Тест только для вымышленного дневника';
async function setup(page: Page) {
  await page.goto('/settings#backup-settings');
  const panel = page.locator('.regular');
  await panel.getByRole('button', { name: 'Настроить копии' }).click();
  await panel.getByLabel('Пароль для регулярных копий').fill(password);
  await panel.getByLabel('Повторите пароль для копий').fill(password);
  await panel.getByRole('button', { name: 'Получить код для копий' }).click();
  await panel.getByText('Показать код для копий', { exact: true }).click();
  const code = await panel.locator('code').innerText();
  await panel.getByText('Показать код для копий', { exact: true }).click();
  await panel.getByLabel('Код для регулярных копий').fill('другой код');
  await panel.getByRole('button', { name: 'Проверить код' }).click();
  await expect(panel.getByRole('status')).toContainText('Код не подошёл');
  await panel.getByLabel('Код для регулярных копий').fill(code);
  await panel.getByRole('button', { name: 'Проверить код' }).click();
  await expect(panel.getByText('Первая копия', { exact: false })).toBeVisible();
  return code;
}

test('reminds about downloads and checks the same code after a restart', async ({ page }, info) => {
  test.slow();
  await page.setViewportSize({ width: 390, height: 850 });
  await page.clock.setFixedTime(new Date('2026-07-08T12:00:00Z'));
  await page.addInitScript(() => Object.defineProperty(window, 'showDirectoryPicker', { value: undefined }));
  const recoveryCode = await setup(page);
  const panel = page.locator('.regular');
  const file = page.waitForEvent('download');
  await panel.getByRole('button', { name: 'Скачать и включить напоминания' }).click();
  const contents = await readFile(await (await file).path(), 'utf8');
  expect(contents.includes(recoveryCode)).toBe(false);
  await expect(unlockDiary(JSON.parse(contents), { recoveryCode }, { purpose: 'backup' })).resolves.toMatchObject({ dailyEntries: [] });
  await expect(panel.getByText('Скачивание начато')).toBeVisible();
  await expect(panel.getByText('Файл проверен')).toHaveCount(0);
  const overview = page.locator('#cloud-settings');
  await expect(overview).toContainText('Начато скачивание');
  await expect(overview).not.toContainText('Файл проверен');
  await expect(overview).not.toContainText(recoveryCode);
  await overview.scrollIntoViewIfNeeded();
  await page.screenshot({ path: info.outputPath('protection.png') });
  await page.reload();
  await panel.getByRole('button', { name: 'Проверить код' }).click();
  await panel.getByLabel('Код для регулярных копий').fill(recoveryCode);
  await panel.getByRole('button', { name: 'Проверить код' }).click();
  await expect(panel.getByRole('status')).toContainText('Код подходит');
  await panel.getByLabel('Как часто').selectOption('14');
  await expect(panel).toContainText('22 июля');
  await expectPageFitsViewport(page);
  await panel.screenshot({ path: info.outputPath('download.png') });
  await page.clock.setFixedTime(new Date('2026-07-23T12:00:00Z'));
  await page.goto('/today');
  await page.getByRole('button', { name: 'Пока пропустить' }).click();
  await page.getByRole('button', { name: 'Завтра', exact: true }).click();
  await expect(page.locator('.backup-notice')).toHaveCount(0);
  await page.reload();
  // Absence is meaningful only after the diary and lazy header have mounted.
  await expect(page.locator('.today-writing textarea')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Обратная связь', exact: true })).toBeVisible();
  await expect(page.locator('.backup-notice')).toHaveCount(0);
  await page.goto('/settings#backup-settings');
  await panel.getByRole('button', { name: 'Отключить регулярные копии' }).click();
  await panel.getByRole('button', { name: 'Отключить', exact: true }).click();
  await expect(panel.getByRole('button', { name: 'Настроить копии' })).toBeVisible();
});

test('writes verified independent files in an isolated browser directory without duplicates', async ({
  page,
  browserName,
  context,
}, info) => {
  test.skip(browserName !== 'chromium', 'Requires Chromium file system handles');
  test.slow();
  await context.addInitScript(() => {
    Object.defineProperty(window, 'showDirectoryPicker', {
      value: async () => (await navigator.storage.getDirectory()).getDirectoryHandle('Траектория', { create: true }),
    });
  });
  const start = new Date('2026-07-08T12:00:00Z');
  await page.clock.setFixedTime(start);
  await page.goto('/today');
  await page.getByRole('button', { name: 'Пока пропустить' }).click();
  await expect(page.locator('.today-writing textarea')).toBeVisible();
  const recoveryCode = await setup(page);
  const panel = page.locator('.regular');
  await panel.getByRole('button', { name: 'Выбрать папку и включить' }).click();
  await expect(panel.getByText('Файл проверен')).toBeVisible();
  await expect(page.locator('#cloud-settings')).toContainText('Файл проверен');
  await expect(panel).toContainText('15 июля');
  await panel.screenshot({ path: info.outputPath('directory.png') });
  const files = () =>
    page.evaluate(async () => {
      const directory = await (await navigator.storage.getDirectory()).getDirectoryHandle('Траектория');
      const contents: string[] = [];
      for await (const handle of (directory as FileSystemDirectoryHandle & { values(): AsyncIterable<FileSystemFileHandle> }).values()) {
        contents.push(await (await handle.getFile()).text());
      }
      return contents;
    });
  const original = await files();
  expect(original).toHaveLength(1);
  await page.goto('/today');
  const text = 'Зашёл за посылкой после работы';
  await openLegacyNote(page);
  await page.getByLabel('Заметка дня', { exact: true }).fill(text);
  await page.locator('.floating-save-button').click();
  await expect(page.getByText('День сохранён на устройстве', { exact: true })).toBeVisible();
  const other = await context.newPage();
  const next = new Date('2026-07-16T12:00:00Z');
  await other.clock.setFixedTime(next);
  await page.clock.setFixedTime(next);
  await Promise.all([page.goto('/settings#backup-settings'), other.goto('/settings#backup-settings')]);
  await expect(panel).toContainText('23 июля');
  await expect(other.locator('.regular')).toContainText('23 июля');
  const updated = await files();
  expect(updated).toHaveLength(2);
  expect(updated.includes(original[0]!)).toBe(true);
  const latest = updated.find((s) => !original.includes(s))!;
  expect(latest.includes(text)).toBe(false);
  await expect(unlockDiary(JSON.parse(latest), { recoveryCode }, { purpose: 'backup' })).resolves.toMatchObject({
    dailyEntries: [{ importantFact: text }],
  });
  await other.close();
  await page.clock.setFixedTime(new Date('2026-07-25T12:00:00Z'));
  await page.reload();
  await expect(panel).toContainText('Без изменений');
  expect(await files()).toHaveLength(2);
  await page.clock.setFixedTime(new Date('2026-10-12T12:00:00Z'));
  await page.goto('/today');
  await expect(page.locator('.backup-notice')).toContainText('код восстановления');
  await page.locator('.backup-notice a').click();
  await panel.getByLabel('Напомнить проверить код').uncheck();
  await expect(panel.getByLabel('Напомнить проверить код')).not.toBeChecked();
  await expect(panel.getByRole('button', { name: 'Создать сейчас' })).toBeEnabled();
  await page.goto('/today');
  await expect(page.locator('.today-writing textarea')).toBeVisible();
  await expect(page.locator('.backup-notice')).toHaveCount(0);
});
