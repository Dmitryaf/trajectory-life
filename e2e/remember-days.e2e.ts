import { test, expect } from './fixtures';
import { expectPageFitsViewport } from './layout-assertions';

for (const width of [390, 1280]) {
  test('recalls a single day and reads it in the journal at ' + width, async ({ page }, info) => {
    test.slow();
    await page.clock.setFixedTime(new Date('2026-07-08T12:00:00.000Z'));
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ colorScheme: width === 390 ? 'light' : 'dark', reducedMotion: 'reduce' });
    await page.goto('/today');
    await page.getByText('Другие способы начать').click();
    const start = page.getByRole('button', { name: 'Вспомнить последние дни' });
    await expect(start).toBeVisible();
    await page.screenshot({ path: info.outputPath('start.png') });
    await start.click();
    const days = page.getByRole('group', { name: 'Выберите день' });
    await expect(days.getByRole('button')).toHaveCount(21);
    await days.getByRole('button', { name: /30 июня/ }).click();
    await expect(page.getByLabel('Дата записи')).toHaveValue('2026-06-30');
    await expectPageFitsViewport(page);
    const note = page.getByLabel('Заметка дня', { exact: true });
    const text = 'После работы созвонились с Димой. Два часа болтали.';
    await note.fill(text);
    await page.screenshot({ path: info.outputPath('remember.png'), fullPage: true });
    await page.getByRole('button', { name: 'Сохранить день' }).click();
    await expect(days.getByRole('button', { name: /30 июня.*есть запись/ })).toBeVisible();
    await page.reload();
    await expect(note).toHaveValue(text);
    await page.getByRole('link', { name: 'Открыть мою историю', exact: true }).click();
    await expect(page.locator('.journal-entry-link')).toHaveCount(1);
    await expect(page.locator('.journal-entry-link')).toContainText(text);
  });
}

test('keeps the unfinished first review while revisiting onboarding', async ({ page }) => {
  test.slow();
  await page.goto('/today');
  await page.getByText('Другие способы начать').click();
  await page.locator('.first-use-retrospective > summary').click();
  await page.getByRole('button', { name: 'Начать обзор' }).click();
  const field = page.getByLabel('По одному пункту в строке');
  await field.fill('Опять начал плавать');
  const nav = page.getByRole('navigation', { name: 'Основная навигация' });
  await nav.getByRole('link', { name: 'Моя история' }).click();
  await expect(page.locator('#journal-feed-title')).toBeVisible();
  const reviewDraft = () =>
    page.evaluate(async () => {
      const db = await new Promise<IDBDatabase>((resolve, reject) => {
        const open = indexedDB.open('trajectory');
        open.onsuccess = () => resolve(open.result);
        open.onerror = () => reject(open.error);
      });
      try {
        return await new Promise<string[]>((resolve, reject) => {
          const request = db.transaction('editorDrafts').objectStore('editorDrafts').getAll();
          request.onsuccess = () => resolve(request.result.filter((row) => row.key.startsWith('first-use:')).map((row) => row.value));
          request.onerror = () => reject(request.error);
        });
      } finally {
        db.close();
      }
    });
  const expected = [JSON.stringify(['Опять начал плавать'])];
  expect(await reviewDraft()).toEqual(expected);
  await page.goto('/settings');
  await page.getByRole('link', { name: 'Познакомиться с дневником' }).click();
  await page.getByText('Другие способы начать').waitFor();
  if (!(await page.getByRole('button', { name: 'Вспомнить последние дни' }).isVisible())) {
    await page.getByText('Другие способы начать').click();
  }
  await page.getByRole('button', { name: 'Вспомнить последние дни' }).click();
  await expect(page.locator('.recent-days')).toBeVisible();
  expect(await reviewDraft()).toEqual(expected);
  await page.getByLabel('Заметка дня', { exact: true }).fill('После бассейна поехал домой на автобусе.');
  await page.getByRole('button', { name: 'Сохранить день' }).click();
  await expect(page.locator('.days .recorded')).toHaveCount(1);
  await page.getByRole('link', { name: 'Открыть мою историю', exact: true }).click();
  await expect(page.locator('.journal-entry-link')).toHaveCount(1);
  await nav.getByRole('link', { name: 'Сегодня' }).click();
  await expect(field).toHaveValue('Опять начал плавать');
});

test('saves different memories in any order, with or without a question', async ({ page }, info) => {
  test.setTimeout(120000);
  await page.clock.setFixedTime(new Date('2026-07-08T12:00:00.000Z'));
  await page.setViewportSize({ width: 320, height: 780 });
  await page.goto('/today');
  await page.getByText('Другие способы начать').waitFor();
  if (!(await page.getByRole('button', { name: 'Вспомнить последние дни' }).isVisible())) {
    await page.getByText('Другие способы начать').click();
  }
  await page.getByRole('button', { name: 'Вспомнить последние дни' }).click();
  const note = page.getByLabel('Заметка дня', { exact: true });
  await note.fill('Вечером пересматривал старый сериал');
  await page.getByText('Подсказать вопрос').click();
  const prompt = page.locator('.recall-question p');
  await expect(prompt).toHaveText('Что вы делали вечером?');
  await page.getByRole('button', { name: 'Другой вопрос' }).click();
  await expect(prompt).toHaveText('С кем разговаривали в тот день?');
  await page.getByText('Скрыть вопрос').click();
  await expect(prompt).toBeHidden();
  await expect(note).toHaveValue('Вечером пересматривал старый сериал');
  await page.getByRole('button', { name: 'Сохранить день' }).click();
  await expect(page.locator('.days .recorded')).toHaveCount(1);
  await expectPageFitsViewport(page);
  for (const [kind, day, date, body] of [
    ['Итог', /23 июня/, '2026-06-23', 'Собрал шкаф в прихожей'],
    ['Мысль', /3 июля/, '2026-07-03', 'Хочу попробовать бегать утром'],
    ['Событие', /19 июня/, '2026-06-19', 'Пришёл первый заказ'],
  ] as const) {
    await page.locator('.days').getByRole('button', { name: day }).click();
    await page.getByRole('link', { name: kind, exact: true }).click();
    const result = kind === 'Итог';
    await expect(page.getByLabel(result ? 'Дата итога' : 'Дата события')).toHaveValue(date);
    await page.locator(result ? '#result-note' : '#event-note').fill(body);
    await page
      .getByRole('button', { name: result ? 'Добавить итог' : 'Добавить запись', exact: true })
      .first()
      .click();
    await expect(page.locator('.days .recorded[aria-pressed=true]')).toHaveAccessibleName(day);
    await expect(page.getByLabel('Дата записи')).toHaveValue(date);
  }
  await expect(page.locator('.days .recorded')).toHaveCount(4);
  await page.getByRole('button', { name: 'Раньше', exact: true }).click();
  await expect(page.getByLabel('Дата записи')).toHaveValue('2026-06-17');
  await expect(note).toHaveValue('');
  await page.getByRole('button', { name: 'Последние дни', exact: true }).click();
  await page
    .locator('.days')
    .getByRole('button', { name: /7 июля/ })
    .click();
  await page.reload();
  await expect(note).toHaveValue('Вечером пересматривал старый сериал');
  await page.screenshot({ path: info.outputPath('memories.png'), fullPage: true });
  await page.getByRole('link', { name: 'Открыть мою историю', exact: true }).click();
  const entries = page.locator('.journal-entry-link');
  await expect(entries).toHaveCount(4);
  await expect(entries.filter({ hasText: 'бегать утром' })).toContainText('Мысль');
  await expect(entries.filter({ hasText: 'первый заказ' })).toContainText('Событие');
  await expect(entries.filter({ hasText: 'Собрал шкаф' })).toContainText('Итог');
});
