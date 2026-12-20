import { expect, test } from './fixtures';

test('keeps text and area with the correct day and restores a separate thought draft', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-12T10:00:00Z'));
  await page.goto('/today');
  await page.getByRole('button', { name: 'Пока пропустить' }).click();
  const field = page.locator('.today-writing textarea');
  const area = page.locator('.today-writing select');
  const chooseDay = async (value: string) => {
    await page.getByLabel('Дата записи').evaluate((input: HTMLInputElement, date) => {
      input.value = date;
      input.dispatchEvent(new Event('change', { bubbles: true }));
    }, value);
  };
  await expect(page.locator('#day-note')).toHaveCount(0);
  await area.selectOption('sport');
  await field.fill('Сходил в бассейн');
  await chooseDay('2026-12-11');
  await expect(field).toHaveValue('');
  await page.getByRole('button', { name: 'Мысль', exact: true }).click();
  await field.fill('Хочу попробовать плавать по утрам');
  await chooseDay('2026-12-12');
  await expect(field).toHaveValue('Сходил в бассейн');
  await expect(area).toHaveValue('sport');
  await page.locator('.today-writing button[type=submit]').click();
  await expect(page.locator('.today-lines')).toContainText('Сходил в бассейн');
  await chooseDay('2026-12-11');
  await expect(field).toHaveValue('Хочу попробовать плавать по утрам');
  await expect(page.getByRole('button', { name: 'Мысль', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.today-lines')).toHaveCount(0);
});
