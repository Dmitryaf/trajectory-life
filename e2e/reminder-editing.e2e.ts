import { expect, test } from './fixtures';
import { expectPageFitsViewport } from './layout-assertions';
import { buildRepeatedUsePayload } from './demo-data';

test('keeps unsaved schedules while switching sections and creating the first principle', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 844 });
  await page.goto('/settings#reminder-settings');
  const form = page.locator('.reminder-settings');
  const weekly = form.getByRole('checkbox', { name: 'Недельный обзор' });
  const monthly = form.getByRole('checkbox', { name: 'Месячный обзор' });
  const enabled = form.getByRole('checkbox', { name: 'Выбранный принцип' });
  const save = form.getByRole('button', { name: 'Сохранить', exact: true });
  const status = form.getByRole('status');
  await weekly.check();
  await expect(save).toBeInViewport();
  await save.click();
  await expect(status).toHaveText('Настройки сохранены.');
  await monthly.check();
  await expect(status).toHaveText('Изменения не сохранены');
  await page.getByRole('button', { name: 'Дневник', exact: true }).click();
  await page.getByRole('button', { name: 'Уведомления', exact: true }).click();
  await expect(monthly).toBeChecked();
  await expect(status).toHaveText('Изменения не сохранены');
  await enabled.check();
  await expect(save).toBeDisabled();
  await form.getByRole('link', { name: /Добавьте принцип/ }).click();
  await page.getByRole('button', { name: /Добавить (вопрос|принцип)$/ }).click();
  await page.getByLabel('Текст записи').fill('Сначала перечитать');
  // The navigation must not intercept pointerup as the textarea loses focus.
  await page.getByRole('button', { name: 'Сохранить запись' }).click({ delay: 220 });
  await page.getByRole('link', { name: 'Настроить напоминание о принципе' }).click();
  await expect(enabled).toBeChecked();
  await expect(monthly).toBeChecked();
  await expect(weekly).toBeChecked();
  await expectPageFitsViewport(page, 'restored schedule draft');
  const principle = form.getByRole('combobox', { name: 'Принцип', exact: true });
  await principle.selectOption({ label: 'Сначала перечитать' });
  await save.click();
  await expect(status).toHaveText('Настройки сохранены.');
  await page.reload();
  await expect(monthly).toBeChecked();
  await expect(principle.locator('option:checked')).toHaveText('Сначала перечитать');
  await expect(save).toBeDisabled();
});

test('keeps pins in directions on desktop and mobile', async ({ page }) => {
  const createdAt = '2026-10-25T10:00:00Z';
  const example = { category: 'principle', createdAt, text: 'Оставить паузу после работы', principleGroup: 'practice', pinned: true };
  const payload = {
    ...buildRepeatedUsePayload('2026-10-28'),
    selfReminders: [
      { ...example, id: 'hidden', title: 'В архиве', archived: true },
      { ...example, id: 'visible', title: 'Сделать перерыв' },
      { ...example, id: 'ordinary', title: 'Прогуляться', principleGroup: 'foundation', pinned: false },
    ],
  };
  await page.clock.setFixedTime(new Date('2026-10-28T10:00:00Z'));
  await page.goto('/settings');
  await page.locator('input[type=file]').setInputFiles({
    name: 'pins.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(payload)),
  });
  await expect(page.getByText('Резервная копия восстановлена на этом устройстве', { exact: true })).toBeVisible();
  for (const width of [1440, 320]) {
    await page.setViewportSize({ width, height: 844 });
    await page.goto('/today');
    await expect(page.locator('.today-writing textarea')).toBeVisible();
    await expect(page.locator('.mobile-principles,.today-principles')).toHaveCount(0);
    // Let the lazy header finish loading before a full document navigation in WebKit.
    await expect(page.getByRole('button', { name: 'Обратная связь', exact: true })).toBeVisible();
    await page.goto('/self-reminders?entry=visible');
    await expect(page.getByText('Сделать перерыв', { exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Открепить' })).toBeVisible();
    await expectPageFitsViewport(page, 'pinned principles at ' + width);
    await expect(page.getByRole('button', { name: 'Обратная связь', exact: true })).toBeVisible();
  }
});

test('opens the selected principle in a schedule without saving it automatically', async ({ page }) => {
  await page.goto('/self-reminders#principle');
  await page.getByRole('button', { name: /Добавить (вопрос|принцип)$/ }).click();
  await page.getByLabel('Текст записи').fill('Отложить ответ до утра');
  await page.getByRole('button', { name: 'Сохранить запись' }).click();
  await page.getByText('Отложить ответ до утра', { exact: true }).click();
  await page.getByRole('link', { name: 'Настроить уведомление' }).click();
  const schedule = page.locator('.reminder-settings');
  await expect(schedule.getByRole('checkbox', { name: 'Выбранный принцип' })).toBeChecked();
  await expect(schedule.getByRole('combobox', { name: 'Принцип', exact: true }).locator('option:checked')).toHaveText(
    'Отложить ответ до утра',
  );
  await expect(schedule.getByRole('status')).toHaveText('Изменения не сохранены');
});
