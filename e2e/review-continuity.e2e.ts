import { expect, test } from './fixtures';
import { readDemoPayload, visualDemoFilePath } from './demo-data';
import { expectPageFitsViewport } from './layout-assertions';
import { emptyMonthlyReview, emptyWeeklyReview } from '../src/model/reviews';

for (const width of [390, 1440]) {
  test(`returns weekly reflections to the month at ${width}px`, async ({ page }, testInfo) => {
    await page.clock.setFixedTime(new Date('2026-08-30T12:00:00.000Z'));
    await page.setViewportSize({ width, height: 900 });
    const payload = readDemoPayload(visualDemoFilePath);
    payload.dailyEntries = [];
    payload.results = [];
    payload.lifeEvents = [];
    payload.monthlyReviews = [];
    payload.weeklyReviews = [
      { ...emptyWeeklyReview('2026-07-27'), support: 'Помогла встреча с друзьями' },
      {
        ...emptyWeeklyReview('2026-08-17'),
        nextLever: 'Оставить больше свободного времени',
        previousPlanOutcome: 'Удалось отдохнуть. ' + 'Важная подробность недели. '.repeat(30),
        support: 'Встречи с друзьями',
        obstacle: 'Позднее завершение работы',
        stateContext: 'Неделя с поездкой и непривычным расписанием',
        ifThenPlan: 'Если устану, оставлю вечер свободным',
        highlights: ['Разговор, который хотелось запомнить', 'Прогулка после поездки'],
        results: ['Закончил книгу', 'Разобрал фотографии', 'Вернулся к плаванию'],
      },
    ];
    await page.goto('/settings');
    await page
      .locator('input[type="file"]')
      .setInputFiles({ name: 'reflections.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(payload)) });
    await expect(page.locator('input[type="file"]')).toHaveValue('');
    await page.goto('/month');
    const weeks = page.locator('.month-week-reviews');
    await expect(weeks.getByRole('heading', { name: 'Недели месяца' })).toBeVisible();
    await expect(weeks.locator('.excerpt')).toHaveCount(2);
    await expect(weeks.locator('a[href="/week?week=2026-08-01#week-review"]')).toBeVisible();
    await expectPageFitsViewport(page);
    await weeks.screenshot({ path: testInfo.outputPath('weekly-reflections.png'), animations: 'disabled' });
    await weeks.locator('a[href="/week?week=2026-08-17#week-review"]').click();
    await expect(page).toHaveURL(/week\?week=2026-08-17#week-review/);
    await expect(page.locator('#week-review')).toContainText('Оставить больше свободного времени');
    await page.getByRole('button', { name: 'Редактировать обзор' }).click();
    await expect(page.locator('#week-decision')).toHaveValue('Оставить больше свободного времени');
    await expectPageFitsViewport(page);
  });
}

test('offers the five newest active principles once after saving a week', async ({ page }, info) => {
  await page.clock.setFixedTime(new Date('2026-08-23T12:00:00Z'));
  if (info.project.name === 'webkit') {
    await page.setViewportSize({ width: 390, height: 844 });
  }
  const payload = { ...readDemoPayload(visualDemoFilePath), weeklyReviews: [], courses: [], selfReminders: [] as unknown[] };
  payload.settings.activeFocusTitle = 'Вечерние прогулки';
  payload.selfReminders = Array.from({ length: 7 }, (_, index) => ({
    id: 'p' + index,
    category: 'principle',
    text: 'Принцип ' + index,
    createdAt: '2026-08-0' + (index + 1) + 'T12:00:00Z',
    order: index,
    archived: index === 6,
  }));
  await page.goto('/settings');
  const input = page.locator('input[type="file"]');
  await input.setInputFiles({ name: 'week.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(payload)) });
  await expect(input).toHaveValue('');
  await page.goto('/week?week=2026-08-17');
  const invite = page.locator('.weekly-reading');
  await page.locator('#week-impression').fill('Неделя прошла спокойно');
  await expect(invite).toHaveCount(0);
  await page.getByRole('button', { name: 'Сохранить обзор', exact: true }).click();
  await invite.locator('summary').click();
  await expect(invite).toContainText('Вечерние прогулки');
  await expect(invite.locator('li')).toHaveText([5, 4, 3, 2, 1].map((n) => 'Принцип ' + n));
  await expectPageFitsViewport(page);
  await invite.screenshot({ path: info.outputPath('principles.png') });
  await invite.getByRole('button', { name: 'Пропустить' }).click();
  await expect(invite).toHaveCount(0);
  await page.reload();
  await page.getByRole('button', { name: 'Редактировать обзор' }).click();
  await page.locator('#week-impression').fill('Много гулял');
  await page.getByRole('button', { name: 'Сохранить обзор', exact: true }).click();
  await expect(page.getByText('Обзор недели сохранён', { exact: true })).toBeVisible();
  await expect(invite).toHaveCount(0);
});

test('carries the outgoing Sunday plan into Monday and supports a text-only review', async ({ page }, info) => {
  await page.clock.setFixedTime(new Date('2026-08-23T12:00:00.000Z'));
  const payload = readDemoPayload(visualDemoFilePath);
  payload.dailyEntries = [{ date: '2026-08-23', importantFact: 'Запомнился разговор' }];
  payload.results = [];
  payload.lifeEvents = [];
  payload.weeklyReviews = [];
  payload.monthlyReviews = [];
  await page.goto('/settings');
  await page
    .locator('input[type="file"]')
    .setInputFiles({ name: 'text-diary.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(payload)) });
  await expect(page.locator('input[type="file"]')).toHaveValue('');
  await page.goto('/today');
  await page.getByRole('link', { name: /Обзор недели/ }).click();
  await expect(page).toHaveURL(/week\?week=2026-08-17/);
  await expect(page.locator('.review-cue')).toHaveCount(0);
  await expect(page.locator('.review-cue-empty')).toHaveCount(0);
  await expect(page.locator('#week-context, #week-plan')).toHaveCount(0);
  await page.getByText('Решение на следующую неделю', { exact: true }).click();
  await page.getByLabel('Что продолжить или изменить на следующей неделе?').fill('Если устану, выйду на прогулку');
  await page.getByRole('button', { name: 'Сохранить обзор', exact: true }).click();
  await expect(page.getByText('Обзор недели сохранён', { exact: true })).toBeVisible();
  await page.clock.setFixedTime(new Date('2026-08-24T12:00:00.000Z'));
  await page.goto('/today');
  await expect(page.getByRole('link', { name: /Обзор недели/ })).toHaveCount(0);
  const plan = page.getByRole('region', { name: 'Текущий план недели' });
  await expect(plan).toContainText('Если устану, выйду на прогулку');
  await expect(plan).toContainText('24 авг.');
  await expect(plan.locator('summary')).toContainText('На этой неделе для меня важно');
  await plan.locator('summary').click();
  await plan.getByRole('link', { name: 'Из обзора прошлой недели' }).click();
  await expect(page).toHaveURL(/week\?week=2026-08-17#week-review/);
  await page.clock.setFixedTime(new Date('2026-08-30T12:00:00Z'));
  await page.goto('/week?week=2026-08-24');
  const previous = page.locator('.previous-plan');
  await expect(previous).toBeVisible();
  await expect(previous).toContainText('Если устану, выйду на прогулку');
  await expect(page.locator('#week-decision')).toBeHidden();
  await page.locator('#week-impression').fill('Вечерами гулял, а в выходные отсыпался.');
  await page.locator('#week-review').screenshot({ path: info.outputPath('week-writing.png'), animations: 'disabled' });
  await page.getByRole('button', { name: 'Сохранить обзор', exact: true }).click();
  await expect(page.getByText('Обзор недели сохранён', { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.locator('#week-review')).toContainText('Вечерами гулял');
});
test('keeps a boundary week, its monthly focus and its draft across scale changes, Back and reload', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-11-14T12:00:00Z'));
  const payload = {
    ...readDemoPayload(visualDemoFilePath),
    monthlyReviews: [{ ...emptyMonthlyReview('2026-10-01'), nextFocus: 'Гулять в ноябре' }],
    weeklyReviews: [{ ...emptyWeeklyReview('2026-10-26'), support: 'Прогулки на воздухе' }],
  };
  await page.goto('/settings');
  await page
    .locator('input[type="file"]')
    .setInputFiles({ name: 'periods.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(payload)) });
  await expect(page.locator('input[type="file"]')).toHaveValue('');
  await page.goto('/month?month=2026-11-01');
  await page.locator('.month-week-reviews a').first().click();
  await expect(page).toHaveURL(/week\?week=2026-11-01#week-review$/);
  await page.getByRole('button', { name: 'Редактировать обзор' }).click();
  const decision = page.getByLabel('Что продолжить или изменить на следующей неделе?');
  await expect(page.getByText('Гулять в ноябре', { exact: true })).toHaveCount(0);
  if (!(await decision.isVisible())) {
    await page.getByText('Решение на следующую неделю', { exact: true }).click();
  }
  await page.getByText('Что продолжить или изменить на следующей неделе?', { exact: true }).click();
  await expect(decision).toBeFocused();
  await decision.fill('Проверить один новый маршрут');
  const tabs = page.getByRole('navigation', { name: 'Период обзора' });
  await tabs.getByRole('link', { name: 'Месяц' }).click();
  await expect(page).toHaveURL(/month\?month=2026-11-01$/);
  await page.goBack();
  await expect(decision).toHaveValue('Проверить один новый маршрут');
  await page.getByLabel('Предыдущий период').click();
  await expect(page).toHaveURL(/week\?week=2026-10-25$/);
  await page.reload();
  await expect(decision).toBeEmpty();
  await page.goBack();
  await expect(decision).toHaveValue('Проверить один новый маршрут');
  await page.getByRole('button', { name: 'К текущей неделе' }).click();
  await expect(page).toHaveURL(/week\?week=2026-11-14$/);
});

for (const [period, begin, end] of [
  ['week', '2026-08-03', '2026-08-09'],
  ['month', '2026-08-01', '2026-08-31'],
]) {
  test('offers only dates from the empty ' + period, async ({ page }) => {
    await page.clock.setFixedTime(new Date('2026-09-12T12:00:00Z'));
    await page.goto('/' + period + '?' + period + '=' + begin);
    const days = page.locator('#' + period + '-date');
    await expect(days.locator('option').nth(1)).toHaveAttribute('value', begin!);
    await expect(days.locator('option').last()).toHaveAttribute('value', end!);
    await days.selectOption('2026-08-07');
    await page.getByRole('link', { name: 'Перейти к записи за день' }).click();
    await expect(page).toHaveURL(/today\?date=2026-08-07$/);
  });
}
