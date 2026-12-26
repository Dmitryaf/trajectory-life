import { expect, test } from './fixtures';
import { expectPageFitsViewport } from './layout-assertions';
import { buildRepeatedUsePayload } from './demo-data';

test('organizes principles only on request and keeps the text after removing sections', async ({ page }, info) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/self-reminders#principle');
  const button = (name: string) => page.getByRole('button', { name, exact: true });
  const section = page.getByLabel('Название раздела');
  const save = button('Сохранить запись');
  await button('Добавить принцип').click();
  await page.getByLabel('Текст записи').fill('Сначала выслушать');
  await expect(section).toBeHidden();
  await page.getByText('Раздел', { exact: true }).click();
  await section.fill('Рабочее название');
  await section.clear();
  await expect(section).toBeVisible();
  await section.fill('Общение');
  await save.click();
  await button('Изменить раздел «Общение»').click();
  await page.getByLabel('Новое название').fill('Семья');
  await button('Переименовать').click();
  await expect(button('Изменить раздел «Семья»')).toBeVisible();
  await page.reload();
  await button('Добавить принцип').click();
  await page.getByLabel('Текст записи').fill('Выключить телефон');
  await button('Семья').click();
  await save.click();
  const group = page.locator('.reminder-group').filter({ hasText: 'Семья' });
  await expect(group).toContainText('Выключить телефон');
  await group.locator('summary').filter({ hasText: 'Сначала выслушать' }).click();
  await button('Редактировать').click();
  await section.fill('Друзья');
  await save.click();
  await expect(button('Изменить раздел «Друзья»')).toBeVisible();
  await expectPageFitsViewport(page, 'two named sections');
  await page.locator('.self-reminder-list').evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
  await page.locator('.self-reminder-list').screenshot({ path: info.outputPath('sections.png') });
  await button('Изменить раздел «Семья»').click();
  await button('Убрать раздел').click();
  await expect(page.getByRole('heading', { name: 'Без раздела' })).toBeVisible();
  await expect(page.locator('.self-reminder-list')).toContainText('Выключить телефон');
  await page.reload();
  await page.locator('.reminder-group summary').filter({ hasText: 'Сначала выслушать' }).click();
  await button('Редактировать').click();
  await button('Без раздела').click();
  await save.click();
  await expect(page.locator('.self-reminder-list h3')).toHaveCount(0);
  await expect(page.locator('.self-reminder-list summary')).toHaveCount(2);
});

test('keeps pins in directions on desktop and mobile', async ({ page }) => {
  const createdAt = '2026-10-25T10:00:00Z';
  const example = { category: 'principle', createdAt, text: 'Оставить паузу после работы', principleGroup: 'practice', pinned: true };
  const payload = {
    ...buildRepeatedUsePayload('2026-10-28'),
    selfReminders: [
      { ...example, id: 'hidden', title: 'В архиве', archived: true },
      { ...example, id: 'visible', title: 'Сделать перерыв' },
      { ...example, id: 'second-pin', title: 'Свериться с планом' },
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
    const controls = page.locator('.self-reminders__record-actions:visible').first();
    const icons = controls.locator('button[aria-label] svg');
    await expect(icons).toHaveCount(4);
    for (const icon of await icons.all()) {
      const offset = await icon.evaluate((node) => {
        const button = node.closest('button')!.getBoundingClientRect();
        const rect = node.getBoundingClientRect();
        return Math.max(
          Math.abs(rect.x + rect.width / 2 - button.x - button.width / 2),
          Math.abs(rect.y + rect.height / 2 - button.y - button.height / 2),
        );
      });
      expect(offset).toBeLessThan(1);
    }
    await expectPageFitsViewport(page, 'pinned principles at ' + width);
    await expect(page.getByRole('button', { name: 'Обратная связь', exact: true })).toBeVisible();
  }
});

test('keeps notification controls out of the principle list and card', async ({ page }) => {
  await page.goto('/self-reminders#principle');
  await page.getByRole('button', { name: /Добавить (вопрос|принцип)$/ }).click();
  await page.getByLabel('Текст записи').fill('Отложить ответ до утра');
  await page.getByRole('button', { name: 'Сохранить запись' }).click();
  await expect(page.getByText('Отложить ответ до утра', { exact: true })).toBeVisible();
  await expect(page.locator('a[href*="reminder-settings"]')).toHaveCount(0);
  await page.getByText('Отложить ответ до утра', { exact: true }).click();
  const actions = page.locator('.self-reminders__record-actions');
  await expect(actions.getByRole('button', { name: 'Редактировать' })).toBeVisible();
  await expect(actions.locator('a[href*="reminder-settings"]')).toHaveCount(0);
  await expect(actions.getByRole('button', { name: /уведомлен/i })).toHaveCount(0);
  await expect(page.getByRole('link', { name: /напоминание/i })).toHaveCount(0);
});
