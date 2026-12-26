import { expect, test } from './fixtures';

test('keeps text and area with the correct day and restores a separate plain draft', async ({ page }, info) => {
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
  await expect(page.getByRole('button', { name: /^(Итог|Мысль|Событие)$/ })).toHaveCount(0);
  await expect(page.locator('#nutrition, #movement, .today-principles, .mobile-principles')).toHaveCount(0);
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
  await expect(area).toContainText('Область');
  await field.fill('Хочу попробовать плавать по утрам');
  await chooseDay('2026-12-12');
  await expect(field).toHaveValue('Сходил в бассейн');
  await expect(area).toContainText('Спорт');
  await page.locator('.today-writing button[type=submit]').click();
  await expect(page.locator('.today-lines')).toContainText('Сходил в бассейн');
  await expect(page.locator('.today-lines strong')).toHaveText('Запись');
  await expect(page.getByRole('button', { name: 'Продолжить вчерашний черновик' })).toBeVisible();
  await chooseDay('2026-12-11');
  await expect(field).toHaveValue('Хочу попробовать плавать по утрам');
  await expect(area).toContainText('Область');
  await expect(page.locator('.today-lines')).toHaveCount(0);
});

test('keeps new writing unclassified across editing and search', async ({ page }) => {
  await page.goto('/today');
  await page.getByRole('button', { name: 'Пока пропустить' }).click();
  const field = page.locator('.today-writing textarea');
  await field.fill('Озеро у дома');
  const actions = page.locator('.today-writing .line-tools');
  await expect(actions.getByRole('button')).toHaveCount(2);
  await expect(actions.getByRole('button', { name: /Область жизни/ })).toBeVisible();
  await expect(actions.getByRole('button', { name: 'Записать', exact: true })).toBeEnabled();
  await page.locator('.quick-line button[type=submit]').click();
  const row = page.locator('.today-lines a');
  await expect(row).toContainText('Запись');
  await page.reload();
  await row.click();
  await page.getByRole('button', { name: 'Редактировать запись' }).click();
  await expect(page.locator('.archive-entry')).toBeHidden();
  await expect(page.getByText('Выбранная запись')).toBeHidden();
  await page.locator('#result-note').fill('Смотрел на воду');
  await page.getByRole('button', { name: 'Сохранить изменения', exact: true }).click();
  await expect(page.getByText('Запись обновлена', { exact: true })).toBeVisible();
  await page.goto('/more');
  await page.getByRole('searchbox').fill('Смотрел на воду');
  await expect(page.locator('.journal-entry-link')).toHaveCount(1);
  await expect(page.locator('.journal-entry-link')).toContainText('Запись');
  await page.goto('/today');
  await expect(page.locator('.today-lines a')).toContainText('Смотрел на воду');
});

test('edits and deletes on Today without losing another draft', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/today');
  await page.getByRole('button', { name: 'Пока пропустить' }).click();
  await expect(page.getByRole('heading', { name: 'Что хочется записать?' })).toBeVisible();
  const field = page.locator('.today-writing .quick-line textarea');
  await field.fill('Утром ' + 'выпал снег '.repeat(22));
  await page.locator('.quick-line button[type=submit]').click();
  const row = page.locator('.saved-line');
  await expect(row).toBeVisible();
  expect(await row.locator('a > span').evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(true);
  await field.fill('Другой черновик');
  const dialog = page.getByRole('dialog', { name: 'Редактировать запись' });
  await row.getByRole('button', { name: /Редактировать/ }).click();
  await dialog.getByRole('textbox').fill('Отмена правки');
  await dialog.getByText('Отмена').click();
  await expect(row).toContainText('Утром');
  await row.getByRole('button', { name: /Редактировать/ }).click();
  await dialog.getByRole('textbox').fill('Вечером потеплело');
  await dialog.getByText('Сохранить').click();
  await expect(row).toContainText('Вечером потеплело');
  await expect(field).toHaveValue('Другой черновик');
  page.removeAllListeners('dialog');
  page.once('dialog', (d) => d.dismiss());
  await row.getByRole('button', { name: /Удалить/ }).click();
  await expect(row).toBeVisible();
  page.once('dialog', (d) => d.accept());
  await row.getByRole('button', { name: /Удалить/ }).click();
  await expect(row).toHaveCount(0);
  await expect(field).toHaveValue('Другой черновик');
  await page.reload();
  await expect(field).toHaveValue('Другой черновик');
  await expect(row).toHaveCount(0);
});

test('reads the last line and returns to search after deleting its only result', async ({ page }) => {
  await page.goto('/today');
  await page.getByRole('button', { name: 'Пока пропустить' }).click();
  const field = page.locator('.today-writing textarea');
  await field.fill('Утром шёл дождь. '.repeat(60) + 'Вечером появилась радуга.');
  await page.locator('.today-writing button[type=submit]').click();
  await expect(page.locator('.saved-line')).toBeVisible();
  await page.goto('/more');
  await page.getByRole('searchbox').fill('радуга');
  await page.locator('.journal-entry-link').click();
  await expect(page.locator('.selected-note')).toContainText('появилась радуга.');
  await expect(page.getByRole('button', { name: 'Показать полностью' })).toHaveCount(0);
  page.removeAllListeners('dialog');
  page.once('dialog', (d) => d.accept());
  await page
    .locator('.archive-entry__actions')
    .getByRole('button', { name: /Удалить/ })
    .click();
  await expect(page.getByRole('searchbox')).toHaveValue('радуга');
  await expect(page.locator('.journal-entry-link')).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole('searchbox')).toBeVisible();
  await expect(page.getByText('Запись не найдена')).toHaveCount(0);
});

test('opens the picker from either side of the date field and preserves the date on cancel', async ({ page }) => {
  await page.addInitScript(() => {
    HTMLInputElement.prototype.showPicker = function () {
      this.dataset.picks = String(Number(this.dataset.picks ?? 0) + 1);
    };
  });
  await page.goto('/today');
  await page.getByRole('button', { name: 'Пока пропустить' }).click();
  const button = page.getByRole('button', { name: 'Выбрать дату записи' });
  const input = page.locator('.entry-date-control input');
  const initial = await input.inputValue();
  await button.click({ position: { x: 10, y: 15 } });
  await expect(input).toHaveAttribute('data-picks', '1');
  await button.locator('svg').click();
  await expect(input).toHaveAttribute('data-picks', '2');
  await expect(input).toHaveValue(initial);
  await page.goto('/results?create=1');
  const date = page.locator('.archive-add input[type=date]').first();
  await date.click({ position: { x: 12, y: 12 } });
  await expect(date).toHaveAttribute('data-picks', '1');
  await date.evaluate((e: HTMLInputElement) => {
    e.readOnly = true;
  });
  await date.click();
  await expect(date).toHaveAttribute('data-picks', '1');
});
