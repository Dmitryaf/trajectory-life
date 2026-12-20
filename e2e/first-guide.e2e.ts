import { text } from 'node:stream/consumers';
import { test, expect } from './fixtures';
import { expectPageFitsViewport } from './layout-assertions';
for (const width of [390, 1280]) {
  test('introduces an ordinary day without requiring an entry at ' + width, async ({ page }, info) => {
    test.setTimeout(60_000);
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: width === 390 ? 'light' : 'dark' });
    await page.goto('/today');
    await page.getByText('Другие способы начать').waitFor();
    await page.screenshot({ path: info.outputPath('welcome.png') });
    if (!(await page.getByRole('button', { name: 'Познакомиться с дневником' }).isVisible())) {
      await page.getByText('Другие способы начать').click();
    }
    await page.getByRole('button', { name: 'Познакомиться с дневником' }).click();
    const guide = page.locator('.diary-guide');
    const button = (name: string) => guide.getByRole('button', { name, exact: true });
    await button('Выбрать блоки дня').click();
    await expect(page).toHaveURL(/settings#daily-blocks/);
    await expect(page.getByRole('switch', { name: /Прежние заметки дня/ })).toBeVisible();
    await guide.getByText('Продолжить знакомство', { exact: false }).click();
    await expect(guide).toContainText('Как прошёл ваш день?');
    await expectPageFitsViewport(page);
    await page.screenshot({ path: info.outputPath('guide.png') });
    await button('Начать запись').click();
    const note = page.locator('.today-writing textarea');
    await expect(note).toBeFocused();
    await page.getByText('Не знаю, о чём написать', { exact: true }).click();
    await expect(page.locator('.note-ideas li')).toHaveCount(5);
    await expect(note).toHaveValue('');
    await note.fill('Ничего особенного. Вечером шёл дождь.');
    await expect(page.getByText(/Черновик сохранён/)).toBeVisible();
    await expect(guide).toContainText('Продолжить знакомство');
    await page.locator('.today-writing button[type=submit]').click();
    await expect(guide).toContainText('Что получилось?');
    await button('Дальше').click();
    await button('Открыть события и мысли').click();
    await page.locator('#event-note').fill('Вышел на остановку раньше.');
    await page.locator('.composer-actions .primary-button').first().click();
    await expect(guide).toContainText('Что вам сейчас важно?');
    await button('Открыть мои ориентиры').click();
    await expect(page.locator('.course-page')).toBeVisible();
    await guide.getByText('Продолжить знакомство', { exact: false }).click();
    for (const action of ['Открыть журнал', 'Посмотреть принципы и вопросы', 'Открыть динамику', 'Посмотреть эксперименты']) {
      await button(action).click();
      await guide.getByText('Продолжить знакомство', { exact: false }).click();
    }
    await button('Посмотреть неделю').click();
    await expect(page.locator('.page--week')).toBeVisible();
    await expect(guide).toHaveCount(0);
    await page.goto('/settings');
    await page.getByRole('link', { name: 'Познакомиться с дневником' }).click();
    await expect(page.getByRole('heading', { name: 'С чего начнём?' })).toBeVisible();
    if (!(await page.getByRole('button', { name: 'Познакомиться с дневником' }).isVisible())) {
      await page.getByText('Другие способы начать').click();
    }
    await page.getByRole('button', { name: 'Познакомиться с дневником' }).click();
    await button('Закончить знакомство').click();
    await page.reload();
    await expect(page.locator('.today-lines')).toContainText('Ничего особенного. Вечером шёл дождь.');
    await expect(guide).toHaveCount(0);
  });
}

test('offers the unified input when legacy notes are hidden', async ({ page }) => {
  await page.goto('/today');
  const start = page.getByRole('button', { name: 'Познакомиться с дневником' });
  if (!(await start.isVisible())) {
    await page.getByText('Другие способы начать').click();
  }
  await start.click();
  const guide = page.locator('.diary-guide');
  await guide.getByRole('button', { name: 'Выбрать блоки дня' }).click();
  const note = page.getByRole('switch', { name: /Прежние заметки дня/ });
  await note.click();
  await expect(note).not.toBeChecked();
  await guide.getByText('Продолжить знакомство', { exact: false }).click();
  await expect(guide).toContainText('Начать запись');
});

test('finishes the introduction without writing and can restart from settings', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto('/today');
  if (!(await page.getByRole('button', { name: 'Познакомиться с дневником' }).isVisible())) {
    await page.getByText('Другие способы начать').click();
  }
  await page.getByRole('button', { name: 'Познакомиться с дневником' }).click();
  const tour = page.locator('.diary-guide');
  for (const name of [
    'Что оставить на «Сегодня»?',
    'Как прошёл ваш день?',
    'Что получилось?',
    'Что хочется запомнить?',
    'Что вам сейчас важно?',
    'Где найти свои записи?',
    'К чему хочется возвращаться?',
    'Что изменилось со временем?',
    'Что попробовать?',
  ]) {
    await expect(tour.getByRole('heading', { name })).toBeFocused();
    await expectPageFitsViewport(page);
    await tour.getByRole('button', { name: 'Дальше' }).click();
  }
  await expect(page.getByRole('button', { name: 'Обратная связь', exact: true })).toBeVisible();
  await tour.getByRole('button', { name: 'Готово' }).click();
  await expect(tour).toHaveCount(0);
  await page.reload();
  await expect(page.locator('.today-writing textarea')).toHaveValue('');
  await expect(page.locator('.floating-save-button')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Обратная связь', exact: true })).toBeVisible();
  await page.goto('/more');
  await expect(page.locator('#journal-feed-title')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Обратная связь', exact: true })).toBeVisible();
  await expect(page.locator('.journal-entry-link')).toHaveCount(0);
  await page.goto('/settings');
  await page.getByRole('link', { name: 'Познакомиться с дневником' }).click();
  await expect(page.getByRole('heading', { name: 'С чего начнём?' })).toBeVisible();
  if (!(await page.getByRole('button', { name: 'Познакомиться с дневником' }).isVisible())) {
    await page.getByText('Другие способы начать').click();
  }
  await page.getByRole('button', { name: 'Познакомиться с дневником' }).click();
  await expect(tour.getByRole('heading')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(tour).toHaveCount(0);
  await page.goto('/settings');
  await page.getByRole('link', { name: 'Открыть главную страницу' }).click();
  await expect(page.getByRole('link', { name: 'В дневник', exact: true })).toBeVisible();
  await page.getByRole('link', { name: 'Посмотреть примеры' }).click();
  await expect(page).toHaveURL(/#example$/);
  await page.getByRole('link', { name: 'Вернуться в дневник' }).click();
  await expect(page.locator('.page--today')).toBeVisible();
});

test('fits the first entry and keeps the submit action steady on a narrow phone', async ({ page }, info) => {
  await page.setViewportSize({ width: 320, height: 780 });
  await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: 'dark' });
  await page.goto('/today');
  const submit = page.locator('.quick-line button[type=submit]');
  await expect(submit).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  await expectPageFitsViewport(page);
  const position = await submit.boundingBox();
  await page.screenshot({ path: info.outputPath('narrow.png'), animations: 'disabled' });
  await page.getByLabel('Текст записи', { exact: true }).fill('Погулял');
  await expect(page.locator('.quick-line')).toContainText('Черновик сохранён');
  expect(await submit.boundingBox()).toEqual(position);
  await expectPageFitsViewport(page);
});
test('finds a first thought from a restored draft after three weeks without entries or goals', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-07-08T12:00:00Z'));
  await page.goto('/today');
  await page.getByLabel('День первой записи').selectOption('2026-07-07');
  const kinds = page.getByRole('group', { name: 'Вид записи' });
  const thought = kinds.getByRole('button', { name: 'Мысль', exact: true });
  await kinds.getByRole('button', { name: 'Событие', exact: true }).click();
  await expect(page.getByLabel('Текст записи', { exact: true })).toHaveAttribute('placeholder', /позвал/);
  await thought.press('Enter');
  const field = page.getByLabel('Текст записи', { exact: true });
  await expect(field).toBeEmpty();
  await expect(field).toHaveAttribute('placeholder', /гулять/);
  await field.fill('Надо чаще выходить гулять');
  await kinds.getByRole('button', { name: 'Итог', exact: true }).click();
  await expect(field).toHaveValue('Надо чаще выходить гулять');
  await thought.click();
  await expect(page.locator('.quick-line')).toContainText('Черновик сохранён');
  await page.reload();
  await expect(field).toHaveValue('Надо чаще выходить гулять');
  await expect(thought).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Записать', exact: true }).click();
  await expect(page.getByLabel('Дата записи', { exact: true })).toHaveValue('2026-07-07');
  await expect(page.locator('.day-record')).toHaveCount(0);
  await page.goto('/more');
  await page.getByRole('searchbox').fill('Надо чаще выходить гулять');
  await expect(page.locator('.journal-entry-link').first()).toContainText('Мысль');

  await page.clock.setFixedTime(new Date('2026-07-29T12:00:00Z'));
  await page.goto('/trends');
  const source = page.locator('.history-source').filter({ hasText: 'Надо чаще выходить гулять' });
  await expect(source).toBeVisible();
  await source.click();
  await expect(page).toHaveURL(/\/events/);
  await page.goto('/settings#backup-settings');
  const pending = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Скачать копию без пароля', exact: true }).click();
  const stream = await (await pending).createReadStream();
  const data = JSON.parse(await text(stream));
  expect(data.dailyEntries).toEqual([]);
  expect(data.results).toEqual([]);
  expect(data.courses ?? []).toEqual([]);
  expect(data.lifeEvents).toEqual([expect.objectContaining({ date: '2026-07-07', type: 'insight' })]);
});
