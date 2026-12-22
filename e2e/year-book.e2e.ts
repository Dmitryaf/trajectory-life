import { test, expect, type Page } from './fixtures';
import { readDemoPayload, visualDemoFilePath } from './demo-data';
import { expectPageFitsViewport } from './layout-assertions';

async function seedMonth(page: Page) {
  await page.clock.setFixedTime(new Date('2026-07-30T12:00:00Z'));
  const entry = (date: string, focus: string) => ({
    id: date,
    date,
    createdAt: date + 'T12:00:00Z',
    updatedAt: date + 'T12:00:00Z',
    direction: '',
    character: '',
    focus,
    protect: '',
    goal: '',
    criterion: '',
    reviewDate: '',
    reason: '',
    goalId: '',
    closedGoal: null,
  });
  const data = readDemoPayload(visualDemoFilePath);
  const payload = {
    ...data,
    results: [
      { date: '2026-07-14', area: 'career', title: 'Закрыл оставшиеся задачи перед отпуском', note: '', createdAt: '2026-07-14T10:00:00Z' },
    ],
    lifeEvents: [
      {
        type: 'insight',
        date: '2026-07-17',
        title: 'Оказывается, вполне могу не проверять рабочие чаты вечером.',
        note: '',
        createdAt: '2026-07-17T12:00:00Z',
      },
    ],
    weeklyReviews: [{ weekStart: '2026-07-13', impression: 'Первую половину недели заканчивал работу. В пятницу уехали за город.' }],
    monthlyReviews: [{ monthStart: '2026-07-01', impression: 'Думал, что не успею закончить ремонт до отпуска. Успел.' }],
    dailyEntries: [
      { date: '2025-03-20', importantFact: 'Посадили яблоню' },
      { date: '2026-07-12', importantFact: 'Вместе с Сашей повесили последние две полки. Ели пиццу на полу.' },
    ],
    courses: [
      entry('2026-05-01', 'Закончить ремонт'),
      entry('2026-07-05', 'Доделать кухню'),
      entry('2026-07-19', 'Провести отпуск с семьёй'),
    ],
    selfReminders: [],
    settings: { ...data.settings, experimentHistory: [], journalFavorites: { 'day:2025-03-20': true } },
  };
  await page.goto('/settings');
  await page
    .locator('.backup-actions input[type=file]')
    .setInputFiles({ name: 'year.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(payload)) });
  await expect(page.getByText('Резервная копия восстановлена на этом устройстве', { exact: true })).toBeVisible();
  await page.goto('/trends');
  await page.getByRole('link', { name: 'Дневник', exact: true }).click();
  await page.getByRole('link', { name: 'Календарь', exact: true }).click();
  await expect(page).toHaveURL(/trends\?month=2026-07/);
  await expect(page.getByRole('heading', { name: 'Июль 2026' })).toBeVisible();
}

test('marks records by hand and reads favorites, reviews and changes for the selected year', async ({ page }, info) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await seedMonth(page);
  const mark = page.locator('.month-records').getByRole('button', { name: /Избранное.*Вместе с Сашей/ });
  await expect(mark).toHaveAttribute('aria-pressed', 'false');
  await mark.press('Enter');
  await expect(mark).toHaveAttribute('aria-pressed', 'true');
  await page.reload();
  await expect(mark).toHaveAttribute('aria-pressed', 'true');
  const year = page.getByRole('navigation', { name: 'Чтение за год' });
  await expectPageFitsViewport(page);
  await page.screenshot({ path: info.outputPath('summer.png'), animations: 'disabled', fullPage: true });
  await page.getByRole('button', { name: /^январь/ }).click();
  await expect(page.getByRole('heading', { name: 'Январь 2026' })).toBeVisible();
  await page.screenshot({ path: info.outputPath('winter.png'), animations: 'disabled' });
  await year.getByRole('link', { name: 'Обзоры' }).click();
  const rows = page.locator('.journal-entry-link');
  await expect(rows).toHaveCount(2);
  await page.goBack();
  await expect(year.getByRole('link', { name: 'Обзоры' })).toBeFocused();
  await year.getByRole('link', { name: 'Изменения ориентиров' }).click();
  await expect(rows).toHaveCount(3);
  await page.goBack();
  await year.getByRole('link', { name: 'Избранное' }).click();
  await expect(rows).toHaveCount(1);
  await expect(rows).toContainText('последние две полки');
  await rows.click();
  await expect(page.getByLabel('Текст записи', { exact: true })).toHaveValue(/Ели пиццу/);
  await page.goBack();
  await expect(rows).toBeFocused();
  await page.getByRole('button', { name: /Избранное.*Вместе с Сашей/ }).click();
  await expect(rows).toHaveCount(0);
  await page.reload();
  await expect(page.getByText(/Здесь пока нет избранных/)).toBeVisible();
  await page.getByRole('button', { name: /Сбросить даты/ }).click();
  await expect(rows).toHaveCount(1);
  await expect(rows).toContainText('Посадили яблоню');
});

test('preserves search through the calendar and a month review', async ({ page }) => {
  await seedMonth(page);
  const query = page.getByRole('searchbox');
  await query.fill('последние две полки');
  await expect(page.getByRole('link', { name: /последние две полки/ })).toBeVisible();
  await expect(page.locator('.month-paper')).toHaveCount(0);
  await page.locator('.diary-periods summary').click();
  await page.getByRole('link', { name: 'Обзор месяца', exact: true }).click();
  await expect(page).toHaveURL(/month\?month=2026-07-01/);
  await page.goBack();
  await expect(query).toHaveValue('последние две полки');
  await query.clear();
  await expect(page.locator('.month-paper')).toBeVisible();
});

test('reads one month with several changes of direction', async ({ page }, info) => {
  test.slow();
  await page.setViewportSize({ width: 1280, height: 940 });
  await seedMonth(page);
  await page.goto('/more?month=2026-07');
  await expect(page).toHaveURL(/trends\?month=2026-07/);
  await expect(page.locator('.month-course a')).toHaveCount(3);
  await expect(page.locator('.month-records a')).toHaveCount(5);
  await expectPageFitsViewport(page);
  await page.screenshot({ path: info.outputPath('july.png'), animations: 'disabled' });
  const view = await page.evaluateHandle(() => document);
  await page.getByRole('link', { name: /Доделать кухню/ }).click();
  await expect(page).toHaveURL(/version=2026-07-05/);
  await expect(page.locator('.course-reading')).toContainText('Доделать кухню');
  expect(await view.evaluate((previous) => previous === document)).toBe(true);
  await view.dispose();
  await page.goBack();
  await page.getByRole('link', { name: /последние две полки/ }).click();
  await expect(page.getByLabel('Текст записи', { exact: true })).toHaveValue(/Ели пиццу на полу/);
});

for (const width of [320, 820, 1280]) {
  test('turns the year with the keyboard at ' + width, async ({ page }, info) => {
    test.slow();
    await page.setViewportSize({ width, height: 912 });
    const reduce = width === 320;
    await page.emulateMedia({ reducedMotion: reduce ? 'reduce' : 'no-preference', colorScheme: width === 820 ? 'dark' : 'light' });
    await seedMonth(page);
    const buttons = page.getByRole('group', { name: 'Месяцы года' });
    const selected = buttons.locator('button[aria-pressed=true]');
    await expect(buttons.getByRole('button')).toHaveCount(12);
    await expectPageFitsViewport(page);
    await page.screenshot({ path: info.outputPath('year-' + width + '.png') });
    await selected.focus();
    await page.keyboard.press('ArrowLeft');
    await expect(selected).toHaveAccessibleName('июнь');
    await expect(selected).toBeFocused();
    await expect(page.getByText('За этот месяц нет записей.')).toBeVisible();
    await expect(page.locator('.month-course')).toContainText('Закончить ремонт');
    await expect(page.locator('.month-course')).not.toContainText('Доделать кухню');
    await buttons.getByRole('button', { name: 'январь' }).click();
    await expect(page.locator('.cabin-horizon')).toHaveAttribute('data-season', 'winter');
    await expectPageFitsViewport(page);
    await page.screenshot({ path: info.outputPath('winter-' + width + '.png'), animations: 'disabled' });
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Январь 2026' })).toBeVisible();
    await expect(page.locator('.month-course')).toHaveCount(0);
    await page.getByRole('button', { name: 'Следующий месяц' }).click();
    await expect(selected).toHaveAccessibleName('февраль');
    if (reduce) {
      expect(await page.locator('.month-paper').evaluate((el) => el.getAnimations().length)).toBe(0);
    }
    await page.getByRole('link', { name: 'Записи месяца' }).click();
    await expect(page.locator('#journal-feed-title')).toBeVisible();
  });
}

test('stops a running page turn when hidden', async ({ page }) => {
  test.slow();
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await seedMonth(page);
  await page.evaluate(() => {
    const animate = Element.prototype.animate;
    Object.defineProperty(Element.prototype, 'animate', {
      value: function (this: Element, ...args: Parameters<Element['animate']>) {
        const animation = animate.apply(this, args);
        if (this.matches('.month-paper')) {
          animation.pause();
        }
        return animation;
      },
    });
  });
  await page.getByRole('button', { name: 'январь' }).click();
  const running = () => page.locator('.month-paper').evaluate((el) => el.getAnimations().length);
  await expect.poll(running).toBe(1);
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { value: true, configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await expect.poll(running).toBe(0);
  await expect(page.locator('.cabin-horizon')).toHaveAttribute('data-paused', 'true');
});

test('shows only three recent changes and compares the selected version across the year boundary', async ({ page }, info) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const data = readDemoPayload(visualDemoFilePath);
  const courses = Array.from({ length: 11 }, (_, i) => {
    const date = i === 0 ? '2025-12-24' : '2026-01-' + String(i).padStart(2, '0');
    return {
      id: date,
      date,
      createdAt: date + 'T12:00:00Z',
      updatedAt: date + 'T12:00:00Z',
      direction: '',
      character: '',
      focus: i === 0 ? 'Освоить новую профессию' : 'Разобрать тему ' + i,
      protect: '',
      goal: '',
      criterion: '',
      reviewDate: '',
      reason: '',
      goalId: '',
      closedGoal: null,
    };
  });
  await page.goto('/settings');
  await page
    .locator('input[type=file]')
    .setInputFiles({ name: 'course.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ ...data, courses })) });
  await expect(page.getByText('Резервная копия восстановлена на этом устройстве', { exact: true })).toBeVisible();
  await page.goto('/course');
  await expect(page.locator('.course-line')).toHaveCount(3);
  await page.getByRole('link', { name: /Вся история/ }).click();
  await expect(page.locator('.course-line')).toHaveCount(8);
  await page.getByRole('link', { name: /Раньше/ }).click();
  await expect(page.locator('.course-line')).toHaveCount(3);
  await page.getByRole('combobox', { name: 'Год', exact: true }).selectOption('2025');
  await expect(page.locator('.course-line')).toHaveCount(1);
  await page.getByRole('combobox', { name: 'Год', exact: true }).selectOption('2026');
  await page.getByRole('link', { name: /Раньше/ }).click();
  await page.locator('.course-line').last().click();
  await page.locator('.compare-course summary').click();
  await expect(page.locator('.compare-course')).toContainText('Освоить новую профессию');
  await expect(page.locator('.compare-course')).toContainText('Разобрать тему 1');
  await expectPageFitsViewport(page);
  await page.screenshot({ path: info.outputPath('comparison.png') });
});
