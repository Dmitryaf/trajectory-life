import { expect, test } from './fixtures';

test('keeps text and area with the correct day and restores a separate thought draft', async ({ page }, info) => {
  await page.clock.setFixedTime(new Date('2026-12-12T10:00:00Z'));
  await page.goto('/today');
  await page.getByRole('button', { name: 'Пока пропустить' }).click();
  const field = page.locator('.today-writing textarea');
  const area = page.locator('.today-writing .area-choice');
  const chooseDay = async (value: string) => {
    await page.getByLabel('Дата записи').evaluate((input: HTMLInputElement, date) => {
      input.value = date;
      input.dispatchEvent(new Event('change', { bubbles: true }));
    }, value);
  };
  await expect(page.locator('#day-note')).toHaveCount(0);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ colorScheme: 'dark' });
  await area.press('Enter');
  await expect(page.getByRole('dialog', { name: 'Область жизни' })).toBeVisible();
  await expect(page.locator('.paper-menu label').nth(2)).toContainText('Чтение');
  await page.screenshot({ path: info.outputPath('areas.png') });
  await page.keyboard.press('Escape');
  await expect(area).toBeFocused();
  await area.press('Enter');
  await page.getByRole('radio', { name: 'Спорт', exact: true }).click();
  await field.fill('Сходил в бассейн');
  await chooseDay('2026-12-11');
  await expect(field).toHaveValue('');
  await page.getByRole('button', { name: 'Мысль', exact: true }).click();
  await field.fill('Хочу попробовать плавать по утрам');
  await chooseDay('2026-12-12');
  await expect(field).toHaveValue('Сходил в бассейн');
  await expect(area).toContainText('Спорт');
  await page.locator('.today-writing button[type=submit]').click();
  await expect(page.locator('.today-lines')).toContainText('Сходил в бассейн');
  await chooseDay('2026-12-11');
  await expect(field).toHaveValue('Хочу попробовать плавать по утрам');
  await expect(page.getByRole('button', { name: 'Мысль', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.today-lines')).toHaveCount(0);
});
