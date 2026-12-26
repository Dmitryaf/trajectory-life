import { expect, test } from './fixtures';
import { expectPageFitsViewport } from './layout-assertions';
import { buildRepeatedUsePayload } from './demo-data';

test.use({ timezoneId: 'Asia/Yekaterinburg' });

test('hides schedules and leaves existing device preferences untouched', async ({ page }) => {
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
  const key = 'trajectory:scheduled-reminders:v1:local';
  const saved = JSON.stringify({
    principleId: 'chosen-principle',
    schedules: { principle: { enabled: true, time: '08:00' } },
    sound: true,
  });
  await page.evaluate(({ key, saved }) => localStorage.setItem(key, saved), { key, saved });
  await page.goto('/today?reminder=principle#selected-principle');
  await page.locator('#weekly-decision summary').click();
  await expect(page.getByRole('link', { name: 'Из обзора прошлой недели' })).toBeVisible();
  await expect(page.locator('a[href*="reminder-settings"], #selected-principle, .selected-principle')).toHaveCount(0);
  await page.goto('/settings#reminder-settings');
  await expect(page.locator('#daily-settings')).toBeVisible();
  await expect(page.locator('.settings-nav')).not.toContainText('Уведомления');
  await expect(page.locator('#reminder-settings, .reminder-settings')).toHaveCount(0);
  await expectPageFitsViewport(page, 'settings without notification schedules');
  expect(await page.evaluate((key) => localStorage.getItem(key), key)).toBe(saved);
});
