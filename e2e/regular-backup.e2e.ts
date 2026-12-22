import { readCode, confirmSuffix, codeFromPdf } from './recovery-code';
import { openLegacyNote } from './legacy-note';
import { test, expect, type Page } from './fixtures';
import { expectPageFitsViewport } from './layout-assertions';
import { unlockDiary } from '../src/services/diaryProtection';
import { readFile } from 'node:fs/promises';

const password = 'Тест только для вымышленного дневника';
async function setup(page: Page) {
  await page.goto('/settings#backup-settings');
  const panel = page.locator('.regular');
  await panel.getByRole('button', { name: 'Сохранить копию' }).click();
  await panel.getByLabel('Придумайте пароль для копий').fill(password);
  await panel.getByLabel('Повторите пароль для копий').fill(password);
  await panel.getByRole('button', { name: 'Получить код для копий' }).click();
  await expect(panel.locator('.recovery-code')).toBeHidden();
  const pdf = page.waitForEvent('download');
  await panel.getByRole('button', { name: 'Скачать памятку в PDF' }).click();
  const sheet = await pdf;
  expect(sheet.suggestedFilename()).toMatch(/^trajectory-recovery-backups-.*[.]pdf$/);
  const bytes = await readFile(await sheet.path());
  expect(bytes.subarray(0, 5).toString()).toBe('%PDF-');
  await panel.getByText('Показать код', { exact: true }).click();
  const code = await readCode(panel);
  expect(codeFromPdf(bytes.toString())).toBe(code);
  expect(bytes.includes(password)).toBe(false);
  await panel.getByText('Показать код', { exact: true }).click();
  await panel.screenshot({ path: test.info().outputPath('code-instructions.png') });
  await confirmSuffix(panel, 'incorrect');
  await panel.getByRole('button', { name: 'Проверить код' }).click();
  await expect(panel.getByRole('status')).toContainText('Символы не совпадают');
  await confirmSuffix(panel, code);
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
  await page.getByLabel('Как часто делать копию').selectOption('7');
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
  await panel.getByLabel('Код для копий', { exact: true }).fill(recoveryCode);
  await panel.getByRole('button', { name: 'Проверить код' }).click();
  await expect(panel.getByRole('status')).toContainText('Код подходит');
  await panel.getByText(/Папка и напоминания|Напоминания и настройки/).click();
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
  await panel.getByText(/Папка и напоминания|Напоминания и настройки/).click();
  await panel.getByRole('button', { name: 'Сбросить настройки копий' }).click();
  await panel.getByRole('button', { name: 'Сбросить', exact: true }).click();
  await expect(panel.getByRole('button', { name: 'Сохранить копию' })).toBeVisible();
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
  await page.getByLabel('Как часто делать копию').selectOption('7');
  const panel = page.locator('.regular');
  await panel.getByRole('button', { name: 'Выбрать папку и включить' }).click();
  await expect(panel.getByText('Файл проверен')).toBeVisible();
  await expect(page.locator('#cloud-settings')).toContainText('Файл проверен');
  await expect(panel).toContainText('15 июля');
  await expect(panel.getByText('Папка для копий')).toBeVisible();
  await expect(panel.locator('.folder-row dd')).toHaveText('Траектория');
  await expect(page.getByRole('button', { name: 'Скачать копию без пароля' })).toBeHidden();
  await page.locator('#backup-settings').screenshot({ path: info.outputPath('backup-panel.png') });
  await panel.screenshot({ path: info.outputPath('directory.png') });
  await page.setViewportSize({ width: 390, height: 900 });
  await page.locator('#backup-settings').evaluate((element) => element.scrollIntoView({ block: 'center', behavior: 'instant' }));
  await page.locator('#backup-settings').screenshot({ path: info.outputPath('backup-phone.png') });
  await expectPageFitsViewport(page);
  await page.setViewportSize({ width: 1280, height: 950 });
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
  await page.getByLabel('Текст записи', { exact: true }).fill(text);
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
  await panel.getByText(/Папка и напоминания|Напоминания и настройки/).click();
  await panel.getByLabel('Напомнить проверить код').uncheck();
  await expect(panel.getByLabel('Напомнить проверить код')).not.toBeChecked();
  await expect(panel.getByRole('button', { name: 'Создать сейчас' })).toBeEnabled();
  await page.goto('/today');
  await expect(page.locator('.today-writing textarea')).toBeVisible();
  await expect(page.locator('.backup-notice')).toHaveCount(0);
});

test('downloads again after reopening without another password, code or schedule', async ({ page }, info) => {
  test.slow();
  await page.setViewportSize({ width: 360, height: 800 });
  await page.clock.setFixedTime(new Date('2026-07-08T12:00:00Z'));
  const code = await setup(page);
  const panel = page.locator('.regular');
  await expect(panel.getByLabel('Как часто делать копию')).toHaveValue('0');
  for (const name of ['Скачать первую копию', 'Скачать защищённую копию']) {
    const download = page.waitForEvent('download');
    await panel.getByRole('button', { name, exact: true }).click();
    const file = JSON.parse(await readFile(await (await download).path(), 'utf8'));
    for (const key of [{ password }, { recoveryCode: code }]) {
      await expect(unlockDiary(file, key, { purpose: 'backup' })).resolves.toMatchObject({ dailyEntries: [] });
    }
    await expect(panel.getByText('Скачивание начато')).toBeVisible();
    await page.reload();
    await expect(panel.getByLabel('Как часто напоминать')).toHaveValue('0');
    await expect(page.locator('#backup-settings input[type=password],#backup-settings code')).toHaveCount(0);
    await expect(page.getByText('Отдельный файл с другим паролем')).toHaveCount(0);
  }
  await expectPageFitsViewport(page);
  await panel.screenshot({ path: info.outputPath('manual.png') });
  await page.clock.setFixedTime(new Date('2026-11-08T12:00:00Z'));
  await page.goto('/today');
  await page.getByRole('button', { name: 'Пока пропустить' }).click();
  await expect(page.locator('.today-writing textarea')).toBeVisible();
  await expect(page.locator('.backup-notice')).toHaveCount(0);
});
