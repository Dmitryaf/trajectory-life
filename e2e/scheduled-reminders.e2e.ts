import { expect, test } from './fixtures';
import { expectPageFitsViewport } from './layout-assertions';
import { buildRepeatedUsePayload } from './demo-data';

test.use({ timezoneId: 'Asia/Yekaterinburg' });

test('configures all reminder schedules and opens the selected principle on a small screen', async ({ page }, info) => {
  await page.clock.setFixedTime(new Date('2026-10-28T03:30:00Z'));
  await page.setViewportSize({ width: 320, height: 844 });
  const payload = {
    ...buildRepeatedUsePayload('2026-10-28'),
    weeklyReviews: [{ weekStart: '2026-10-19', nextLever: 'Оставить время на главное' }],
    selfReminders: [
      {
        id: 'chosen-principle',
        category: 'principle',
        title: 'Вернуться к важному',
        text: 'Оставь время для решения, прежде чем начинать новые дела.',
        createdAt: '2026-10-26T12:00:00Z',
      },
    ],
  };
  await page.goto('/settings#backup-settings');
  await page.locator('#backup-settings input[type="file"]').setInputFiles({
    name: 'synthetic-reminders.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(payload)),
  });
  await expect(page.getByText('Резервная копия восстановлена на этом устройстве', { exact: true })).toBeVisible();
  await page.goto('/today');
  await page.locator('#weekly-decision summary').click();
  await page.getByRole('link', { name: 'Настроить напоминание', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Уведомления на этом устройстве' })).toBeVisible();
  await page.goto('/self-reminders#principle');
  await page.getByRole('link', { name: 'Настроить напоминание о принципе' }).click();
  await expect(page.getByRole('heading', { name: 'Уведомления на этом устройстве' })).toBeVisible();
  for (const name of ['Решение недели', 'Выбранный принцип', 'Недельный обзор', 'Месячный обзор']) {
    const checkbox = page.getByRole('checkbox', { name, exact: true });
    await expect(checkbox).not.toBeChecked();
    await checkbox.check();
    await page.getByLabel('Время для «' + name + '»', { exact: true }).fill('08:30');
  }
  await page.getByLabel('День недели').selectOption('3');
  await page.getByRole('combobox', { name: 'Принцип', exact: true }).selectOption({ label: 'Вернуться к важному' });
  await page.getByRole('checkbox', { name: 'Звук в открытом приложении' }).check();
  await page.getByRole('button', { name: 'Сохранить', exact: true }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Настройки сохранены.' })).toBeVisible();
  await expectPageFitsViewport(page, 'all four reminder schedules');
  await page.screenshot({ path: info.outputPath('reminder-settings-320.png'), fullPage: true, animations: 'disabled' });

  await page.reload();
  await expect(page.getByRole('checkbox', { name: 'Месячный обзор' })).toBeChecked();
  await expect(page.getByLabel('Время для «Месячный обзор»', { exact: true })).toHaveValue('08:30');
  await expect(page.getByRole('checkbox', { name: 'Звук в открытом приложении' })).toBeChecked();
  await page.setViewportSize({ width: 1440, height: 960 });
  await expectPageFitsViewport(page, 'desktop reminder settings');
  await page.screenshot({ path: info.outputPath('reminder-settings-1440.png'), fullPage: true, animations: 'disabled' });

  await page.goto('/today');
  const principle = page.getByRole('region', { name: 'Вернуться к важному' });
  await expect(principle).toContainText('Оставь время для решения');
  await principle.getByRole('link', { name: 'Перечитать полностью' }).click();
  await expect(page).toHaveURL(/\/self-reminders\?entry=/);
  await page.goto('/today');
  await principle.getByRole('button', { name: 'Скрыть на сегодня' }).click();
  await expect(principle).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole('region', { name: 'Текущий план недели' })).toBeVisible();
  await expect(principle).toHaveCount(0);
  await page.goto('/today?reminder=principle#selected-principle');
  await expect(principle).toBeVisible();
});
