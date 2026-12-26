import { openLegacyNote, restoreTypedLine } from './legacy-note';
import { expect, test, type Page } from './fixtures';
import { readFile } from 'node:fs/promises';
import type { ExportPayload } from '../src/features/backup/snapshot';
import { demoFilePath } from './demo-data';
import { expectPageFitsViewport, expectVerticalSeparation, readLayoutBox } from './layout-assertions';

async function openComposer(page: Page) {
  await page.locator('.page--archive').waitFor();
  if (!(await page.locator('.journal-section-header__action button').count())) {
    const url = new URL(page.url());
    url.searchParams.set('create', '1');
    await page.goto(url.href);
  }
  const trigger = page.locator('.journal-section-header__action button');
  if ((await trigger.getAttribute('aria-expanded')) === 'false') {
    await trigger.click();
  }
  if ((await page.locator('.journal-title').getAttribute('open')) === null) {
    await page.locator('.journal-title > summary').click();
  }
}

test.use({ viewport: { width: 390, height: 844 }, isMobile: true });

test.beforeEach(async ({ page }) => {
  await page.goto('/settings');
  await page.locator('input[type="file"]').setInputFiles(demoFilePath);
  await expect(page.locator('input[type="file"]')).toHaveValue('');
});

test('keeps saved notes editable without a separate visibility switch', async ({ page }) => {
  const date = '2026-01-12';
  const entryUrl = `/today?date=${date}`;
  const text = 'Синтетическая заметка за выбранную дату';
  const editedText = 'Уточнённая заметка за выбранную дату';
  const note = page.getByRole('textbox', { name: 'Текст записи', exact: true });
  await page.goto(entryUrl);
  await openLegacyNote(page);
  await note.fill(text);
  await page.locator('.floating-save-button').click();
  await expect(page.getByText('День сохранён на устройстве', { exact: true })).toBeVisible();

  await page.goto('/settings#daily-blocks');
  await expect(page.getByRole('switch', { name: /Решение на неделю/ })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Обратная связь', exact: true })).toBeVisible();
  const visibility = page.getByRole('switch', { name: /Прежние заметки дня/ });
  await expect(visibility).toHaveCount(0);
  await page.goto(entryUrl);
  await expect(page.locator('.today-lines button.line-main')).toContainText(text);
  await expect(note).toHaveValue('');
  await expect(page.getByRole('button', { name: /^(Итог|Мысль|Событие)$/ })).toHaveCount(0);
  await expect(page.locator('.today-writing textarea')).toBeVisible();

  await page.goto('/more');
  await page.getByRole('searchbox').fill(text);
  await page.locator('.journal-entry-link').filter({ hasText: text }).click();
  await expect(page).toHaveURL(`${entryUrl}#day-note`);
  await expect(note).toHaveValue(text);
  await note.fill(editedText);
  await page.locator('.floating-save-button').click();
  await expect(page.getByText(/Запись за .* обновлена на устройстве/)).toBeVisible();

  await page.goto('/settings#data-settings');
  const download = page.waitForEvent('download');
  await page.getByText('Экспорт без пароля', { exact: true }).click();
  await page.getByRole('button', { name: 'Скачать копию без пароля', exact: true }).click();
  const backup = JSON.parse(await readFile((await (await download).path())!, 'utf8')) as ExportPayload;
  expect(backup.dailyEntries.find((entry) => entry.date === date)?.importantFact).toBe(editedText);

  await page.goto(entryUrl);
  await page.locator('.today-lines button.line-main').click();
  await expect(note).toHaveValue(editedText);
});

test('shows compact legacy and quick rows with separate actions and preserves the rest of the day', async ({ page }) => {
  test.slow();
  const url = '/today?date=2026-01-12';
  const text = 'По пути домой зашёл в книжный магазин. '.repeat(5);
  await page.goto(url);
  await openLegacyNote(page);
  await page.locator('#day-note textarea').fill(text.trim());
  const sleep = page.getByLabel('Заметка о сне', { exact: true });
  await sleep.fill('Сон не меняется');
  await page.getByRole('button', { name: 'Добавить область', exact: true }).click();
  await page.getByRole('group', { name: 'Области записи' }).getByRole('button', { name: /Спорт/ }).click();
  await page.locator('.floating-save-button').click();
  await expect(page.getByText('День сохранён на устройстве', { exact: true })).toBeVisible();
  await page.goto(url);
  const input = page.locator('.quick-line textarea');
  await input.fill('Прогулка вечером');
  await page.locator('.quick-line button[type=submit]').click();
  const rows = page.locator('.saved-line');
  await expect(rows).toHaveCount(2);
  const old = rows.filter({ hasText: 'книжный магазин' });
  for (const width of [1440, 360]) {
    await page.setViewportSize({ width, height: 850 });
    await expectPageFitsViewport(page, 'previous and new rows');
    const title = old.locator('.line-main > span');
    await expect(title).toHaveCSS('text-overflow', 'ellipsis');
    expect(await title.evaluate((el) => el.scrollWidth > el.clientWidth && el.clientWidth < 480)).toBe(true);
    for (const action of [/Редактировать/, /Удалить/]) {
      const buttons = rows.getByRole('button', { name: action });
      await expect(buttons).toHaveCount(2);
      const positions = await buttons.evaluateAll((els) => els.map((el) => el.getBoundingClientRect().x));
      expect(Math.abs(positions[0] - positions[1])).toBeLessThan(1);
    }
  }
  await old.getByRole('button', { name: /Редактировать/ }).click();
  await expect(page.locator('#day-note textarea')).toHaveValue(text.trim());
  await expect(page.locator('.note-areas__selected')).toContainText('Спорт');
  await page.getByRole('button', { name: 'К новой записи' }).click();
  await input.fill('Отдельный черновик');
  await expect(page.locator('.quick-line .line-status')).toContainText('Черновик сохранён');
  page.removeAllListeners('dialog');
  page.once('dialog', (d) => d.dismiss());
  await old.getByRole('button', { name: /Удалить/ }).click();
  await expect(old).toBeVisible();
  const confirmation = page.waitForEvent('dialog');
  page.once('dialog', (d) => d.accept());
  await old.getByRole('button', { name: /Удалить/ }).click();
  expect((await confirmation).message()).toContain('выбранные области дня');
  await expect(old).toHaveCount(0);
  await page.reload();
  await expect(rows).toHaveCount(1);
  await expect(rows).toContainText('Прогулка вечером');
  await expect(input).toHaveValue('Отдельный черновик');
  await expect(sleep).toHaveValue('Сон не меняется');
});

test('keeps the selected historical day for quick capture and finds the saved source through the journal', async ({ page }) => {
  // Exercises two independent saves, search, Back navigation and a fresh app load.
  test.slow();
  const day = '2026-01-12';
  for (const [path, kind] of [
    ['results', 'result'],
    ['events', 'event'],
  ] as const) {
    await page.goto(`/today?date=${day}`);
    const input = page.locator('.today-writing');
    await input.locator('textarea').fill(`Контрольная запись журнала ${path}`);
    await restoreTypedLine(page, kind);
    await input.locator('button[type=submit]').click();
    await expect(input.locator('textarea')).toHaveValue('');
    await expect(page.locator('.today-lines')).toContainText('Контрольная запись журнала ' + path);
  }
  await page.goto('/more');
  const search = page.getByRole('searchbox', { name: 'Поиск по всем записям' });
  await search.fill('Контрольная запись журнала');
  await expect(page.locator('.journal-entry-link')).toHaveCount(2);
  await page.getByRole('button', { name: 'Фильтры', exact: true }).click();
  await page.getByLabel('Тип записи').selectOption('result');
  const result = page.locator('.journal-entry-link');
  await expect(result).toHaveCount(1);
  await result.click();
  await expect(page).toHaveURL(/\/results\?entry=\d+$/);
  await expect(page.locator('.archive-entry')).toHaveCount(1);
  await expect(page.locator('.archive-entry')).toContainText('Без области');
  await expect(page.locator('.archive-entry')).toContainText('12 янв. 2026');
  await page.goBack();
  await expect(search).toHaveValue('Контрольная запись журнала');
  await expect(page.getByLabel('Тип записи')).toHaveValue('result');
  await result.click();
  await page.reload();
  await expect(page.locator('.archive-entry')).toContainText('Контрольная запись журнала results');
  await page.getByRole('link', { name: 'Все итоги' }).click();
  await expect(page.getByLabel('Тип записи')).toHaveValue('result');
  await page.goto('/events?entry=999999999');
  await expect(page.getByRole('heading', { name: 'Запись не найдена' })).toBeVisible();
});

test('reads existing entries and filters by kind without another composer', async ({ page }) => {
  await page.goto('/more');
  await expect(page.locator('.journal-collections,.result-composer')).toHaveCount(0);
  await page.getByRole('button', { name: 'Фильтры' }).click();
  for (const [name, label] of [
    ['Итоги', 'Итог'],
    ['События', 'Событие'],
  ]) {
    const filter = page.getByLabel('Тип записи');
    await filter.selectOption({ label: name });
    await expect(filter.locator('option:checked')).toHaveText(name);
    await expect(page.locator('.journal-entry-link').first()).toContainText(label);
  }
  await page.locator('.journal-entry-link').first().click();
  await expect(page.locator('.journal-section-header__action button')).toHaveCount(0);
  await expect(page.getByRole('button', { name: /Редактировать событие/ })).toBeVisible();
});

test('places both composer actions below focused notes with the same spacing', async ({ page }) => {
  // Both archive forms are loaded from scratch at each of four viewport widths.
  test.slow();
  for (const width of [390, 720, 721, 1440]) {
    await page.setViewportSize({ width, height: 844 });
    const layouts = [];
    for (const route of ['/results', '/events']) {
      await page.goto(route);
      await openComposer(page);
      const composer = page.locator('.archive-composer');
      const input = composer.locator('input[type="text"]');
      const note = composer.locator('textarea');
      const submit = composer.locator('.primary-button');
      await input.fill('');
      await note.fill('');
      await expect(submit).toBeDisabled();
      await input.fill('Проверка расположения действия');
      await note.fill('Длинная заметка для проверки роста поля и доступности кнопки. '.repeat(25));
      await note.focus();
      await expect(note).toBeFocused();
      const noteBox = await readLayoutBox(note, `${route} note at ${width}px`);
      const buttonBox = await readLayoutBox(submit, `${route} action at ${width}px`);
      expectVerticalSeparation(noteBox, buttonBox, 12, `${route} focus clearance at ${width}px`);
      expect(buttonBox.x).toBeCloseTo(noteBox.x, 0);
      layouts.push(buttonBox.y - noteBox.y - noteBox.height);
      await page.keyboard.press('Tab');
      await expect(submit).toBeFocused();
      await expect(submit).toBeEnabled();
      if (width <= 720) {
        await expect(page.locator('.bottom-nav')).toHaveCSS('pointer-events', 'none');
      }
      await expectPageFitsViewport(page, `${route} composer at ${width}px`);
      await expect(page.locator('.editor-draft-notice')).toContainText(/Черновик сохраняется|Восстановлен черновик/);
      if (width === 390 || width === 1440) {
        await composer.screenshot({ path: `qa/ui-polish-20261012/${route.slice(1)}-${width}.png` });
      }
      await page.locator('.journal-section-header__back').click();
      await page.waitForURL('**/more');
    }
    expect(layouts[0]).toBeCloseTo(layouts[1]!, 0);
  }
});

test('does not revive the removed journal modal or composer return from legacy queries', async ({ page }) => {
  await page.goto('/more?add=1');
  await expect(page.getByRole('searchbox', { name: 'Поиск по всем записям' })).toBeVisible();
  const feedback = page.getByRole('button', { name: 'Обратная связь', exact: true });
  await expect(feedback).toBeVisible();
  await expect(page.locator('a.more-card[href="/results"]')).toHaveCount(0);
  await expect(page.locator('a.more-card[href="/events"]')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Добавить запись' })).toHaveCount(0);
  await expect(page.getByRole('dialog', { name: 'Что хотите сохранить?' })).toHaveCount(0);

  for (const route of ['/results?compose=journal', '/events?compose=journal']) {
    await page.goto(route);
    await expect(page.locator('.page--archive')).toBeVisible();
    await expect(feedback).toBeVisible();
    await expect(page.locator('.journal-section-header__action button')).toHaveCount(0);
    await openComposer(page);
    await expect(page.locator('.archive-composer')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Отменить добавление' })).toHaveCount(0);
  }
});

test('keeps cancellation for the remaining archive edit scenarios', async ({ page }) => {
  page.removeAllListeners('dialog');
  page.on('dialog', (dialog) => dialog.accept());
  await page.goto('/results');
  await openComposer(page);
  const resultTitle = page.getByPlaceholder('Что вы сделали или какой результат получили');
  await page.getByRole('button', { name: 'Редактировать итог' }).first().click();
  await resultTitle.fill('Изменение, которое не нужно сохранять');
  await page.getByRole('button', { name: 'Отменить редактирование' }).click();
  await expect(resultTitle).toHaveValue('');
  await expect(page.getByText('Изменение, которое не нужно сохранять', { exact: true })).toHaveCount(0);

  await page.goto('/events');
  await openComposer(page);
  const eventTitle = page.getByPlaceholder('Короткое название');
  await page.getByRole('button', { name: 'Редактировать событие' }).first().click();
  await eventTitle.fill('Другое несохранённое изменение');
  await page.getByRole('button', { name: 'Отменить редактирование' }).click();
  await expect(eventTitle).toHaveValue('');
  await expect(page.getByText('Другое несохранённое изменение', { exact: true })).toHaveCount(0);
});

test('opens edits with Enter without saving on key release and returns focus after cancellation', async ({ page }) => {
  page.removeAllListeners('dialog');
  page.on('dialog', (dialog) => dialog.accept());
  for (const scenario of [
    { route: '/results', card: '.result-item', edit: 'Редактировать итог', toast: 'Итог обновлён' },
    { route: '/events', card: '.timeline-item', edit: 'Редактировать событие', toast: 'Событие обновлено' },
  ]) {
    await page.goto(scenario.route);
    const card = page.locator(scenario.card).first();
    const originalTitle = await card.locator('strong').first().innerText();
    const edit = card.getByRole('button', { name: scenario.edit });
    await expect(edit).toBeVisible();
    await edit.focus();
    await page.keyboard.press('Enter');
    const input = page.locator('.result-composer :is(textarea, input[type="text"]):focus');
    await expect(page.locator('.archive-add')).toBeVisible();
    await expect(input).toBeFocused();
    await expect(input).toBeInViewport();
    await expect(page.getByText(scenario.toast, { exact: true })).toHaveCount(0);
    await input.fill('Отменённое редактирование клавиатурой');
    await expect(card.locator('strong').first()).toHaveText(originalTitle);
    await page.getByRole('button', { name: 'Отменить редактирование' }).focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('.archive-add')).toBeHidden();
    await expect(edit).toBeFocused();
    await expect(edit).toBeInViewport();
    await expect(card.locator('strong').first()).toHaveText(originalTitle);
  }
});

test('shows direct delete buttons in both archives and requires confirmation', async ({ page }) => {
  page.removeAllListeners('dialog');
  for (const [route, selector, action, confirmation, toast] of [
    ['/results', '.result-item', 'Удалить итог', 'Удалить этот итог?', 'Итог удалён'],
    ['/events', '.timeline-item', 'Удалить событие', 'Удалить это событие?', 'Событие удалено'],
  ] as const) {
    await page.goto(route);
    const cards = page.locator(selector);
    const firstCard = cards.first();
    const remove = firstCard.getByRole('button', { name: action });
    await expect(remove).toBeVisible();
    const title = await firstCard.locator('strong').innerText();
    const original = cards.filter({ has: page.getByText(title, { exact: true }) });
    await remove.click();
    await expect(original).toBeVisible();

    page.once('dialog', async (dialog) => {
      expect(dialog.message()).toBe(confirmation);
      await dialog.accept();
    });
    await remove.click();
    await expect(page.getByText(toast, { exact: true })).toBeVisible();
    await expect(original).toHaveCount(0);
  }
});

test('contains the longest supported journal titles without shrinking primary actions', async ({ page }) => {
  await page.goto('/results');
  await openComposer(page);
  await page.getByPlaceholder('Что вы сделали или какой результат получили').fill('И'.repeat(160));
  await page.getByRole('button', { name: 'Добавить итог' }).click();
  await expect(page.getByText('Итог добавлен', { exact: true })).toBeVisible();
  await expectPageFitsViewport(page, 'result with a maximum-length title');

  await page.goto('/events');
  await openComposer(page);
  await page.getByPlaceholder('Короткое название').fill('С'.repeat(140));
  await page.locator('.result-composer .primary-button').click();
  await expect(page.getByText('Событие добавлено', { exact: true })).toBeVisible();
  await expectPageFitsViewport(page, 'event with a maximum-length title');
});

test('shows note disclosure only for measured overflow at mobile and desktop widths', async ({ page }) => {
  // Import, two saves and disclosure toggles at both widths exceeded 30s on hosted Mobile WebKit.
  test.slow();
  await page.goto('/results');
  await openComposer(page);
  const title = page.getByPlaceholder('Что вы сделали или какой результат получили');
  const note = page.locator('#result-note');

  await title.fill('Короткая заметка для проверки раскрытия');
  await note.fill('Короткий контекст.');
  await page.getByRole('button', { name: 'Добавить итог' }).click();
  await expect(page.getByText('Итог добавлен', { exact: true })).toBeVisible();

  await openComposer(page);
  await title.fill('Длинная заметка для проверки раскрытия');
  await note.fill('Подробный синтетический контекст результата. '.repeat(30));
  await page.getByRole('button', { name: 'Добавить итог' }).click();
  await expect(page.locator('.result-item').filter({ hasText: 'Длинная заметка для проверки раскрытия' })).toBeVisible();

  const shortCard = page.locator('.result-item').filter({ hasText: 'Короткая заметка для проверки раскрытия' });
  const longCard = page.locator('.result-item').filter({ hasText: 'Длинная заметка для проверки раскрытия' });

  for (const width of [390, 1280]) {
    await page.setViewportSize({ width, height: 844 });
    await expect(shortCard.getByRole('button', { name: 'Показать полностью' })).toHaveCount(0);

    const toggle = longCard.getByRole('button', { name: 'Показать полностью' });
    await expect(toggle).toBeVisible();
    await toggle.click();
    await expect(longCard.getByRole('button', { name: 'Свернуть' })).toBeVisible();
    await longCard.getByRole('button', { name: 'Свернуть' }).click();
    await expect(toggle).toBeVisible();
  }
});
