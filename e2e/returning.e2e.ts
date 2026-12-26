import { test, expect, type Page } from './fixtures';
import { readDemoPayload, visualDemoFilePath } from './demo-data';

for (const [day, action, range] of [
  ['09', 'неделю', 'from=2026-09-07&to=2026-09-13'],
  ['22', 'месяц', 'from=2026-09-01&to=2026-09-30'],
]) {
  test('opens a past period without revealing text on Today ' + day, async ({ page }) => {
    await page.clock.setFixedTime(new Date('2027-09-' + day + 'T12:00:00Z'));
    await oldDiary(page);
    await expect(page.getByText(/Сходил в бассейн/)).toHaveCount(0);
    await page.getByRole('button', { name: /Воспоминания.*Год назад/ }).click();
    await page.getByRole('link', { name: 'Перечитать ' + action }).click();
    await expect(page).toHaveURL((url) => url.pathname === '/more' && url.search === '?' + range);
    await expect(page.getByRole('link', { name: /Сходил в бассейн/ })).toBeVisible();
  });
}

async function oldDiary(page: Page, withFocus = false, currentDay?: string) {
  const data = readDemoPayload(visualDemoFilePath);
  const date = currentDay ? '2025-10-31' : '2026-09-10';
  const createdAt = date + 'T10:00:00Z';
  const payload = {
    ...data,
    results: currentDay
      ? [
          { date: '2026-10-30', area: 'career', title: 'Начал проект', note: '', createdAt: '2026-10-30T12:00:00Z' },
          { date: currentDay, area: 'career', title: 'Закончил проект', note: '', createdAt: currentDay + 'T10:00:00Z' },
        ]
      : [],
    lifeEvents: currentDay
      ? [{ date: currentDay, type: 'insight', title: 'Хочу чаще плавать', note: '', createdAt: currentDay + 'T11:00:00Z' }]
      : [],
    weeklyReviews: [],
    monthlyReviews: [],
    courses: withFocus
      ? [
          {
            id: 'old-focus',
            date,
            createdAt,
            updatedAt: createdAt,
            focus: 'Ходить в бассейн по четвергам',
            direction: '',
            protect: '',
            character: '',
            reviewDate: '',
            goal: '',
            goalId: '',
            criterion: '',
            reason: '',
            closedGoal: null,
          },
        ]
      : [],
    settings: {
      ...data.settings,
      firstUse: { status: 'available', weekStart: '', periodEnd: '', lastStep: 'choice', overviewSeen: false, updatedAt: createdAt },
    },
    dailyEntries: [{ ...data.dailyEntries[0], date, importantFact: 'Сходил в бассейн с Сашей', updatedAt: createdAt }],
    selfReminders: [
      { id: 'sample-principle', category: 'principle', title: 'Оставлять время для себя', text: 'Вечера без работы', createdAt },
    ],
  };
  await page.goto('/settings');
  await page
    .locator('.backup-actions input[type=file]')
    .setInputFiles({ name: 'past.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(payload)) });
  await expect(page.getByText('Резервная копия восстановлена на этом устройстве', { exact: true })).toBeVisible();
  await page.goto('/today');
}

test('returns to today after a month without a queue of reviews', async ({ page }) => {
  test.slow();
  await page.setViewportSize({ width: 1280, height: 840 });
  await page.clock.setFixedTime(new Date('2026-10-10T12:00:00Z'));
  await oldDiary(page);
  const today = page.locator('.today-writing textarea');
  await expect(today).toHaveValue('');
  await expect(page.getByRole('complementary', { name: 'Мои принципы' })).toHaveCount(0);
  await expect(page.locator('.review-invitations,.yesterday-recovery,.first-use-card--available')).toHaveCount(0);
  await today.fill('Отоспался после смены');
  await page.locator('.today-writing button[type=submit]').click();
  await expect(page.locator('.today-lines')).toContainText('Отоспался после смены');
  await page.reload();
  await expect(page.locator('.today-lines')).toContainText('Отоспался после смены');
  await expect(page.locator('.review-invitations,.yesterday-recovery,.first-use-card--available')).toHaveCount(0);
});

for (const date of ['2026-09-17', '2026-10-10', '2027-03-10']) {
  test('returns to an ordinary day without a review backlog on ' + date, async ({ page }, info) => {
    await page.setViewportSize({ width: 390, height: 900 });
    await page.clock.setFixedTime(new Date(date + 'T12:00:00Z'));
    await oldDiary(page, true);
    const focus = page.locator('.focus-strip');
    if (date !== '2026-09-17') {
      await expect(page.locator('.memory-toggle')).toContainText(date === '2026-10-10' ? 'Месяц назад' : 'Полгода назад');
    }
    await expect(focus).toContainText('Раньше для меня было важно');
    await expect(page.locator('.review-invitations,.yesterday-recovery,.first-use-card--available')).toHaveCount(0);
    await expect(page.locator('.today-writing textarea')).toBeEmpty();
    await page.screenshot({ path: info.outputPath('return.png'), animations: 'disabled' });
    await focus.click();
    await expect(page.getByRole('button', { name: 'Изменить текущий фокус' })).toBeVisible();
    await page.goBack();
    await page.locator('.today-writing textarea').fill('Спал до десяти');
    await page.locator('.today-writing button[type=submit]').click();
    await expect(page.locator('.today-lines')).toContainText('Спал до десяти');
    await expect(page.locator('.review-invitations,.first-use-card--available')).toHaveCount(0);
  });
}

test('sets an old first review aside without discarding the draft', async ({ page }) => {
  test.slow();
  await page.clock.setFixedTime(new Date('2026-09-07T12:00:00Z'));
  await page.goto('/today');
  await page.getByText('Другие способы начать').click();
  await page.locator('.first-use-retrospective > summary').click();
  await page.getByRole('button', { name: 'Начать обзор' }).click();
  const field = page.getByLabel('По одному пункту в строке');
  await field.fill('Наконец сдал отчёт');
  await page.getByRole('navigation', { name: 'Основная навигация' }).getByRole('link', { name: 'Моя история' }).click();
  await expect(page.locator('#journal-feed-title')).toBeVisible();
  await page.clock.setFixedTime(new Date('2026-10-12T12:00:00Z'));
  await page.goto('/today');
  await expect(page.locator('.today-writing textarea')).toBeVisible();
  await page.getByRole('link', { name: 'Продолжить начатый обзор' }).click();
  await expect(field).toHaveValue('Наконец сдал отчёт');
});

test('only opens a live memory on request and keeps it out of the way when disabled', async ({ page }, info) => {
  test.slow();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.clock.setFixedTime(new Date('2026-10-10T12:00:00Z'));
  await oldDiary(page);
  const memory = page.getByRole('complementary', { name: 'Из дневника' });
  const open = memory.getByRole('button', { name: /Воспоминание/ });
  await expect(memory).not.toContainText('бассейн');
  await open.click();
  await expect(memory).toContainText('Сходил в бассейн с Сашей');
  await memory.screenshot({ path: info.outputPath('memory.png') });
  await memory.getByRole('link', { name: 'Открыть запись' }).click();
  const field = page.getByLabel('Текст записи', { exact: true });
  await expect(field).toHaveValue('Сходил в бассейн с Сашей');
  await field.fill('Плавали почти час');
  await page.locator('.floating-save-button').click();
  await expect(page.getByText(/обновлена на устройстве/)).toBeVisible();
  await page.goto('/today');
  await open.click();
  await expect(memory).toContainText('Плавали почти час');
  await expect(memory).not.toContainText('бассейн');
  await expect(memory.getByText('Отключить воспоминания')).toHaveCount(0);
  await page.goto('/settings');
  const preference = page.getByRole('switch', { name: /Воспоминания/ });
  await preference.click();
  await expect(preference).toHaveAttribute('aria-checked', 'false');
  await page.getByRole('link', { name: 'Сегодня', exact: true }).click();
  await expect(page.locator('.today-writing textarea')).toBeVisible();
  await expect(memory).toHaveCount(0);
  await page.reload();
  await expect(page.locator('.today-writing textarea')).toBeVisible();
  await expect(memory).toHaveCount(0);
  await page.goto('/settings');
  await preference.click();
  await expect(preference).toHaveAttribute('aria-checked', 'true');
  await page.getByRole('link', { name: 'Сегодня', exact: true }).click();
  await open.click();
  await memory.locator('summary').click();
  await memory.getByRole('button', { name: 'Скрыть сегодня' }).click();
  await expect(memory).toHaveCount(0);
  await page.goto('/more');
  await expect(page.locator('.journal-entry-link').filter({ hasText: 'Плавали почти час' })).toHaveCount(1);
});

for (const width of [390, 1440]) {
  test('highlights actionable Today rows and separates the memory from both reviews at ' + width + 'px', async ({ page }, info) => {
    const day = '2026-10-31';
    await page.clock.setFixedTime(new Date(day + 'T12:00:00Z'));
    await page.setViewportSize({ width, height: 844 });
    await page.emulateMedia({ colorScheme: width === 390 ? 'dark' : 'light', reducedMotion: 'reduce' });
    await oldDiary(page, true, day);
    const heading = page.locator('.cabin-heading');
    const memory = page.getByRole('button', { name: /Воспоминание.*Год назад/ });
    await expect(memory).toBeVisible();
    await expect(heading.locator('.diary-memory')).toHaveCount(0);
    await expect(page.locator('.today-writing textarea')).toBeInViewport();
    await expect(page.locator('.today-writing + .diary-memory')).toBeVisible();
    await expect(heading).not.toContainText('бассейн');
    await expect(heading.locator('.review-invitations a')).toHaveCount(2);
    await expect(page.locator('.mobile-principles,.today-principles')).toHaveCount(0);
    const ribbon = heading.locator('.review-invitations');
    const week = ribbon.getByRole('link', { name: /Обзор недели/ });
    await week.hover();
    await expect(week).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
    await expect(ribbon.locator('ul')).not.toHaveCSS('filter', 'none');
    await page.screenshot({ path: info.outputPath('combined.png') });
    for (const selector of ['.focus-strip', '.saved-line:first-child > a', '.saved-line:last-child > a']) {
      const row = page.locator(selector).first();
      await expect(row).toBeVisible();
      const background = () => row.evaluate((node) => getComputedStyle(node).backgroundColor);
      await page.mouse.move(0, 0);
      const initial = await background();
      await row.hover();
      await expect(row).toHaveCSS('text-decoration-line', 'none');
      await expect.poll(background).not.toBe(initial);
      await page.mouse.move(0, 0);
      await page.keyboard.press('Tab');
      await row.focus();
      await expect(row).toHaveCSS('outline-style', 'solid');
      await expect.poll(background).not.toBe(initial);
    }
    await memory.click();
    await expect(page.locator('.diary-memory')).toContainText('Сходил в бассейн с Сашей');
    await memory.click();
    await expect(page.locator('.diary-memory')).not.toContainText('Сходил в бассейн с Сашей');
  });
}
