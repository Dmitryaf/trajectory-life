import { readCode, confirmSuffix, codeFromPdf } from './recovery-code';
import { readFile } from 'node:fs/promises';
import { test, expect, type Page } from './fixtures';
import { demoFilePath } from './demo-data';
import { expectPageFitsViewport } from './layout-assertions';

async function download(page: Page, name: string) {
  const visible = await page.getByRole('button', { name, exact: true }).isVisible();
  if (name === 'Скачать копию без пароля' && !visible) {
    await page.getByText('Экспорт без пароля', { exact: true }).click();
  }
  const wait = page.waitForEvent('download');
  await page.getByRole('button', { name, exact: true }).click();
  return readFile((await (await wait).path())!);
}

test('protects the diary and opens it in an independent profile with password or recovery code', async ({ page, browser, baseURL }) => {
  const password = 'Тест только для вымышленного дневника';
  await page.goto('/settings#backup-settings');
  const card = page.locator('#backup-settings');
  await card.locator('input[type=file]').setInputFiles(demoFilePath);
  await expect(page.getByText('Резервная копия восстановлена на этом устройстве', { exact: true })).toBeVisible();
  await page.goto('/more');
  const favorite = page.locator('.journal-row button').first();
  await favorite.click();
  await expect(favorite).toHaveAttribute('aria-pressed', 'true');
  await page.goto('/settings#backup-settings');
  const baseline = JSON.parse((await download(page, 'Скачать копию без пароля')).toString());
  expect(Object.keys(baseline.settings.journalFavorites)).toHaveLength(1);
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(card.getByText('Отдельный файл с другим паролем')).toHaveCount(0);
  await card.getByRole('button', { name: 'Сохранить копию' }).click();
  await expect(card.getByLabel('Придумайте пароль для копий')).toBeFocused();
  await expectPageFitsViewport(page);
  await card.getByLabel('Придумайте пароль для копий').fill(password);
  await card.getByLabel('Повторите пароль').fill('другая строка');
  await card.getByRole('button', { name: 'Получить код для копий' }).click();
  await expect(card.locator('.regular [role=status]')).toHaveText('Пароли не совпадают.');
  await card.getByLabel('Повторите пароль').fill(password);
  await card.getByRole('button', { name: 'Получить код для копий' }).click();
  await card.getByText('Показать код').click();
  const recoveryCode = await readCode(card);
  await expectPageFitsViewport(page);
  const cardText = (await download(page, 'Скачать памятку в PDF')).toString();
  expect(cardText.startsWith('%PDF-1.4')).toBe(true);
  expect(codeFromPdf(cardText)).toBe(recoveryCode);
  expect(cardText).not.toContain(password);
  expect(cardText).not.toContain('dailyEntries');
  await confirmSuffix(card, recoveryCode);
  await card.getByRole('button', { name: 'Проверить код' }).click();
  const buffer = await download(page, 'Скачать первую копию');
  for (const value of [password, recoveryCode, 'dailyEntries', 'weeklyReviews']) {
    expect(buffer.toString()).not.toContain(value);
  }
  await expect(card.locator('code')).toHaveCount(0);
  const second = await browser.newContext({ baseURL, colorScheme: 'dark', viewport: { width: 320, height: 740 } });
  try {
    const receiver = await second.newPage();
    await receiver.goto('/settings#backup-settings');
    const target = receiver.locator('#backup-settings');
    const input = target.locator('input[type=file]');
    const file = { name: 'protected.json', mimeType: 'application/json', buffer };
    const picker = receiver.waitForEvent('filechooser');
    await target.getByRole('button', { name: 'Выбрать файл', exact: true }).click();
    await (await picker).setFiles(file);
    await target.getByLabel('Пароль для копии').fill(password);
    receiver.once('dialog', async (dialog) => {
      expect(dialog.message()).toContain('Дней —');
      await dialog.dismiss();
    });
    await target.getByRole('button', { name: 'Открыть копию', exact: true }).click();
    await expect(target.getByText(/Файл открывается/)).toBeVisible();
    await input.setInputFiles(file);
    await target.getByLabel('Пароль для копии').fill('неверный пароль');
    await target.getByRole('button', { name: 'Открыть копию' }).click();
    await expect(target.getByRole('alert')).toBeVisible();
    await expectPageFitsViewport(receiver);
    await target.getByLabel('Пароль для копии').fill(password);
    let warning = '';
    receiver.once('dialog', async (dialog) => {
      warning = dialog.message();
      await dialog.dismiss();
    });
    await target.getByRole('button', { name: 'Открыть копию' }).click();
    await expect.poll(() => warning).toContain('Заменить текущие записи');
    await expect(target.getByText(/Файл открывается/)).toBeVisible();
    expect(JSON.parse((await download(receiver, 'Скачать копию без пароля')).toString()).dailyEntries).toHaveLength(0);
    await input.setInputFiles(file);
    await target.getByRole('button', { name: 'Использовать код восстановления' }).click();
    await target.getByLabel('Код восстановления').fill(recoveryCode);
    receiver.once('dialog', async (dialog) => {
      await dialog.accept();
    });
    await target.getByRole('button', { name: 'Открыть копию' }).click();
    await expect(receiver.getByText('Резервная копия восстановлена на этом устройстве', { exact: true })).toBeVisible();
    await receiver.reload();
    const restored = JSON.parse((await download(receiver, 'Скачать копию без пароля')).toString());
    expect(restored).toEqual({ ...baseline, exportedAt: expect.any(String) });
  } finally {
    await second.close();
  }
});
