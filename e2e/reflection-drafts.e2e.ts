import { expect, test, type Page } from './fixtures';
import { readDemoPayload } from './demo-data';
import { expectPageFitsViewport, expectSamePosition, readDocumentLayoutBox } from './layout-assertions';

async function seed(
  page: Page,
  entries: Array<{ date: string; importantFact?: string }> = [],
  journal: Partial<Pick<ReturnType<typeof readDemoPayload>, 'results' | 'lifeEvents'>> = {},
) {
  const payload = {
    ...readDemoPayload(),
    dailyEntries: entries,
    results: [],
    lifeEvents: [],
    weeklyReviews: [],
    monthlyReviews: [],
    ...journal,
  };
  await page.clock.setFixedTime(new Date('2026-11-14T12:00:00Z'));
  await page.goto('/settings');
  await page
    .locator('input[type="file"]')
    .setInputFiles({ name: 'synthetic-journal.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(payload)) });
  await expect(page.locator('input[type="file"]')).toHaveValue('');
}

for (const [period, query, label, storedTable, saveLabel] of [
  ['week', 'week=2026-11-02', 'Как прошла эта неделя?', 'weeklyReviews', 'Сохранить обзор'],
  ['month', 'month=2026-10-01', 'Как прошёл этот месяц?', 'monthlyReviews', 'Сохранить обзор месяца'],
] as const) {
  test(`saves a standalone ${period} impression and keeps the draft when revisiting period records`, async ({ page }, testInfo) => {
    const recordTitle = 'Запись выбранного периода';
    await seed(page, [], {
      results: [{ date: '2026-11-05', area: 'career', title: recordTitle, note: '', createdAt: '2026-11-05T12:00:00Z' }],
      lifeEvents: [{ date: '2026-10-16', type: 'insight', title: recordTitle, note: '', createdAt: '2026-10-16T12:00:00Z' }],
    });
    const field = page.getByLabel(label, { exact: false });
    for (const width of [390, 1280]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(`/${period}?${query}#${period}-review`);
      const initial = width === 390 ? '' : 'Было время выдохнуть. 390';
      const text = `Было время выдохнуть. ${width}`;
      await expect(field).toHaveValue(initial);
      await field.fill(text);
      if (period === 'month') {
        await page.locator('.sources > .view-all').click();
        await expect(page.locator('.sources-read')).toBeFocused();
      } else {
        await expect(field).toBeInViewport();
        await expect(page.locator('.sources-read')).toBeVisible();
        await page.locator('.sources-read').scrollIntoViewIfNeeded();
      }
      const recordList = page.locator(`#${period}-journal`);
      await expect(recordList.getByRole('article').getByText(recordTitle, { exact: true })).toBeInViewport();
      await expect(field).toHaveValue(text);
      await expectPageFitsViewport(page, `${period} review at ${width}px`);
      await page.locator('.period-impression').screenshot({ path: testInfo.outputPath(`${period}-${width}.png`) });
      await page.getByLabel('Предыдущий период').click();
      await expect(page.locator('.sources > .view-all,.sources-read')).toHaveCount(0);
      await page.getByLabel('Следующий период').click();
      await expect(field).toHaveValue(text);
      await page.getByRole('button', { name: saveLabel, exact: true }).click();
      await expect.poll(() => records(page, storedTable)).toMatchObject([{ impression: text }]);
      await expect.poll(() => records(page, 'editorDrafts')).toEqual([]);
      expect(await records(page, 'dailyEntries')).toEqual([]);
    }
    if (period === 'week') {
      await page.goto('/month?month=2026-11-01');
      await expect(page.locator('.month-week-reviews')).toContainText('Было время выдохнуть. 1280');
    }
  });
}

async function records(page: Page, table: string) {
  return page.evaluate(
    (name) =>
      new Promise<Array<Record<string, unknown>>>((resolve, reject) => {
        const open = indexedDB.open('trajectory');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const db = open.result;
          const request = db.transaction(name).objectStore(name).getAll();
          request.onsuccess = () => {
            resolve(request.result);
            db.close();
          };
          request.onerror = () => {
            reject(request.error);
            db.close();
          };
        };
      }),
    table,
  );
}

test('keeps an independent new journal draft when another tab saves its own', async ({ page, context }) => {
  await page.goto('/results?create=1');
  const second = await context.newPage();
  await second.goto('/results?create=1');
  const firstNote = page.locator('.archive-composer textarea');
  const secondNote = second.locator('.archive-composer textarea');
  await firstNote.fill('Итог из первой вкладки');
  await expect.poll(() => records(page, 'editorDrafts')).toHaveLength(1);
  await secondNote.fill('Черновик из второй вкладки');
  await expect.poll(() => records(page, 'editorDrafts')).toHaveLength(2);

  await page.getByRole('button', { name: 'Добавить итог', exact: true }).click();
  await expect(page.getByText('Итог добавлен', { exact: true })).toBeVisible();
  await second.reload();
  await expect(secondNote).toHaveValue('Черновик из второй вкладки');
  expect(await records(page, 'editorDrafts')).toHaveLength(1);
  await second.close();
});

test('a stale daily editor requires a choice before replacing the persisted entry', async ({ page, context }) => {
  const date = '2026-11-14';
  await seed(page, [{ date, importantFact: 'Исходный текст' }]);
  await page.goto(`/today?date=${date}#day-note`);
  const other = await context.newPage();
  await other.clock.setFixedTime(new Date('2026-11-14T12:00:00Z'));
  await other.goto(`/today?date=${date}#day-note`);
  const note = other.getByLabel('Текст записи');
  await expect(note).toHaveValue('Исходный текст');
  await page.getByLabel('Текст записи').fill('Первая версия');
  await page.getByRole('button', { name: 'Сохранить изменения' }).click();
  await expect(page.getByText(/обновлена на устройстве/)).toBeVisible();
  await note.fill('Вторая версия');
  await other.getByRole('button', { name: 'Сохранить изменения' }).click();
  await expect(other.locator('.draft-conflict-notice')).toBeVisible();
  await expect(note).toHaveValue('Вторая версия');
  expect((await records(page, 'dailyEntries'))[0]?.importantFact).toBe('Первая версия');

  await other.getByRole('button', { name: 'Продолжить с черновиком' }).click();
  await other.getByRole('button', { name: 'Сохранить изменения' }).click();
  await expect(other.getByText(/обновлена на устройстве/)).toBeVisible();
  expect((await records(page, 'dailyEntries'))[0]?.importantFact).toBe('Вторая версия');
  await other.close();
});

for (const [route, other, table, saved] of [
  ['results', 'events', 'results', 'Итог добавлен'],
  ['events', 'results', 'lifeEvents', 'Событие добавлено'],
] as const) {
  test(`keeps the ${route} editor stable while autosaving without listing the active draft`, async ({ page }) => {
    await seed(page);
    for (const width of [390, 1280]) {
      await page.setViewportSize({ width, height: 844 });
      await page.goto(`/${route}?create=1`);
      const composer = page.locator('.archive-composer');
      const note = composer.locator('textarea');
      const notice = composer.locator('.editor-draft-notice');
      const controls = [note, composer.locator('.primary-button'), composer.locator('input[type="date"]'), page.locator('.archive-panel')];
      await expect(note).toHaveValue('');
      await expect(notice).toHaveText('Черновик сохраняется на этом устройстве.');
      const message = await notice.innerText();
      const before = await Promise.all(controls.map((control) => readDocumentLayoutBox(control, `${route} at ${width}px`)));
      for (const value of ['Новая запись', 'Новая запись с уточнением']) {
        await note.fill(value);
        await expect(notice).toHaveText(message);
        await expect
          .poll(async () => (await records(page, 'editorDrafts')).map((draft) => JSON.parse(String(draft.value)).note))
          .toEqual([value]);
        await expect(notice).toHaveText(message);
        for (const [index, control] of controls.entries()) {
          const context = `${route} control ${index + 1} at ${width}px`;
          expectSamePosition(before[index]!, await readDocumentLayoutBox(control, context), context);
        }
        await expect(composer.locator('.journal-drafts')).toHaveCount(0);
      }
      await expectPageFitsViewport(page, `${route} composer at ${width}px`);
      await composer.locator('.primary-button').click();
      await expect(note).toHaveValue('');
    }
  });

  test(`protects a text-only ${route} draft across navigation and reload, then clears it atomically`, async ({ page }) => {
    await seed(page, [{ date: '2026-11-12', importantFact: 'Предыдущая дневная запись' }]);
    await page.goto(`/${route}?create=1&date=2026-11-14`);
    await expect(page.locator('.archive-add')).toBeVisible();
    const note = page.locator('.archive-composer textarea');
    await note.fill('Текст без отдельного названия. '.repeat(12));
    await page.locator('.journal-section-header__back').click();
    await expect(page.locator('.page--journal')).toBeVisible();
    await expect.poll(() => records(page, 'editorDrafts')).toHaveLength(1);
    await page.goto(`/${other}`);
    await expect(
      page.getByRole('heading', { name: other === 'events' ? 'События и мысли' : 'Итоги', level: 1, exact: true }),
    ).toBeVisible();
    // The archive heading appears before WebKit finishes importing the header dialog.
    const feedback = page.getByRole('button', { name: 'Обратная связь', exact: true });
    await expect(feedback).toBeVisible();
    await page.goto(`/${route}`);
    await expect(note).toHaveValue('Текст без отдельного названия. '.repeat(12));
    await expect(page.getByText(/Восстановлен черновик/)).toBeVisible();
    await expect(feedback).toBeVisible();
    await page.reload();
    await expect(note).toHaveValue('Текст без отдельного названия. '.repeat(12));
    await expect.poll(() => records(page, table)).toEqual([]);
    await note.focus();
    await page.keyboard.press('Tab');
    await expect(page.locator('.archive-composer .primary-button')).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.getByText(saved, { exact: true })).toBeVisible();
    const contrast = await page
      .locator('[data-sonner-toast][data-type="success"]')
      .last()
      .evaluate((element) => {
        const style = getComputedStyle(element);
        const luminance = (color: string) =>
          color
            .match(/[\d.]+/g)!
            .slice(0, 3)
            .map(Number)
            .map((n) => {
              const v = n / 255;
              return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
            })
            .reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i]!, 0);
        const values = [luminance(style.color), luminance(style.backgroundColor)].sort((a, b) => b - a);
        return (values[0]! + 0.05) / (values[1]! + 0.05);
      });
    expect(contrast).toBeGreaterThanOrEqual(4.5);
    const stored = await records(page, table);
    expect(stored).toHaveLength(1);
    expect(stored[0]!.note).toBe('Текст без отдельного названия. '.repeat(12).trim());
    expect(String(stored[0]!.title).length).toBeLessThanOrEqual(route === 'results' ? 160 : 140);
    expect(await records(page, 'editorDrafts')).toEqual([]);
    await page.reload();
    // An empty document also satisfies all three negative assertions while WebKit is loading the archive.
    await expect(
      page.getByRole('heading', { name: route === 'events' ? 'События и мысли' : 'Итоги', level: 1, exact: true }),
    ).toBeVisible();
    await expect(page.locator('.journal-section-header__action button')).toHaveCount(0);
    await expect(page.locator('.archive-add')).toBeHidden();
    await expect(page.getByText(/Восстановлен черновик/)).toHaveCount(0);
    // The quick action must open an editor even after the archive has records.
    await page.goto(`/${route}?create=1&date=2026-11-14`);
    await expect(note).toBeVisible();
  });
}

test('keeps separate edit drafts and requires an explicit choice before replacing a newer record', async ({ page }) => {
  await seed(page);
  await page.goto('/results?create=1');
  const note = page.locator('.archive-composer textarea');
  for (const text of ['Первая запись', 'Вторая запись']) {
    await note.fill(text);
    await page.getByRole('button', { name: 'Добавить итог', exact: true }).click();
    await expect(note).toHaveValue('');
  }
  const first = page.locator('.result-item').filter({ hasText: 'Первая запись' });
  const second = page.locator('.result-item').filter({ hasText: 'Вторая запись' });
  await first.locator('.archive-entry__actions summary').first().click();
  await first.getByLabel('Редактировать итог').click();
  await note.fill('Черновик первой записи');
  await second.locator('.archive-entry__actions summary').first().click();
  await second.getByLabel('Редактировать итог').click();
  await note.fill('Черновик второй записи');
  await page.locator('.journal-drafts > summary').click();
  await page.locator('.journal-drafts').getByRole('button', { name: 'Первая запись', exact: true }).click();
  await expect(note).toHaveValue('Черновик первой записи');
  await expect(page.locator('.journal-drafts button')).toHaveText(['Вторая запись']);
  const firstRecord = (await records(page, 'results')).find((item) => item.title === 'Первая запись')!;
  await page.evaluate(
    (record) =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open('trajectory');
        open.onsuccess = () => {
          const db = open.result;
          const tx = db.transaction('results', 'readwrite');
          tx.objectStore('results').put({ ...record, note: 'Более свежая версия' });
          tx.oncomplete = () => {
            db.close();
            resolve();
          };
          tx.onerror = () => {
            db.close();
            reject(tx.error);
          };
        };
      }),
    firstRecord,
  );
  await page.getByRole('button', { name: 'Сохранить итог', exact: true }).click();
  await expect(page.locator('.journal-conflict')).toBeVisible();
  expect((await records(page, 'results')).find((item) => item.id === firstRecord.id)?.note).toBe('Более свежая версия');
  await page.getByRole('button', { name: 'Сохранить мой вариант' }).click();
  await expect(page.locator('.journal-conflict')).toHaveCount(0);
  expect((await records(page, 'results')).find((item) => item.id === firstRecord.id)?.note).toBe('Черновик первой записи');
  expect(await records(page, 'editorDrafts')).toHaveLength(1);
  await page.goto('/results');
  await expect(note).toHaveValue('Черновик второй записи');
  await expect(page.getByRole('button', { name: 'Обратная связь', exact: true })).toBeVisible();
  await page.reload();
  await expect(note).toHaveValue('Черновик второй записи');
});

for (const period of ['week', 'month'] as const) {
  test(`restores and saves an empty completed ${period} review without inventing daily records`, async ({ page }) => {
    await seed(page, []);
    await page.goto(`/${period}`);
    await page.getByLabel('Предыдущий период').click();
    const field = page.locator('#' + period + '-impression');
    await expect(field).toBeVisible();
    await expect(page.locator(`#${period}-impression`)).toBeVisible();
    await expect(page.locator('.period-impression a')).toHaveCount(0);
    await page.screenshot({ path: `qa/drafts-20261114/empty-${period}.png`, fullPage: true, animations: 'disabled' });
    await field.fill(`Вспомнил ${period} без ежедневных отметок`);
    await page.getByLabel('Следующий период').click();
    await page.getByLabel('Предыдущий период').click();
    await expect(field).toHaveValue(`Вспомнил ${period} без ежедневных отметок`);
    await page.reload();
    await expect(field).toHaveValue(`Вспомнил ${period} без ежедневных отметок`);
    await page.getByRole('button', { name: period === 'week' ? 'Сохранить обзор' : 'Сохранить обзор месяца', exact: true }).click();
    await expect(page.getByText(period === 'week' ? 'Обзор недели сохранён' : 'Итог месяца сохранён', { exact: true })).toBeVisible();
    expect(await records(page, 'dailyEntries')).toEqual([]);
    expect(await records(page, period === 'week' ? 'weeklyReviews' : 'monthlyReviews')).toHaveLength(1);
    expect(await records(page, 'editorDrafts')).toEqual([]);
    if (period === 'week') {
      await page.goto('/month');
      await expect(page.locator('.month-week-reviews')).toContainText('Вспомнил week без ежедневных отметок');
      await page.locator('.month-week-reviews a').click();
      await expect(page.locator('.reading')).toContainText('Вспомнил week без ежедневных отметок');
      await page.getByRole('button', { name: 'Редактировать обзор' }).click();
      await expect(field).toHaveValue('Вспомнил week без ежедневных отметок');
    }
  });
}

test('shows text-only monthly memories, opens their source dates and restores daily drafts', async ({ page }) => {
  const text = 'Важный разговор, который хочется запомнить. '.repeat(30).trim();
  await seed(page, [{ date: '2026-11-12', importantFact: text }]);
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/month');
    await page.locator('.sources > .view-all').click();
    const card = page.locator('.period-reading');
    await expect(card).toContainText(text);
    await card.getByRole('button', { name: 'Показать полностью' }).click();
    await expectPageFitsViewport(page, `monthly text at ${width}`);
    await page.screenshot({ path: `qa/drafts-20261114/month-notes-${width}.png`, fullPage: true, animations: 'disabled' });
    await card.getByRole('link').click();
    await expect(page.getByLabel('Дата записи', { exact: true })).toHaveValue('2026-11-12');
    await expect(page.getByLabel('Текст записи')).toHaveValue(width === 390 ? text : 'Черновик дневной заметки');
    await page.getByLabel('Текст записи').fill('Черновик дневной заметки');
    await expect(page.getByText(/Черновик сохранён на этом устройстве|Восстановлены несохранённые изменения/)).toBeVisible();
  }
});

test('falls back to today for invalid or future source dates', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-11-14T12:00:00Z'));
  for (const date of ['2026-02-30', '2099-01-01', 'bad']) {
    await page.goto(`/today?date=${date}#day-note`);
    await expect(page.getByLabel('Дата записи', { exact: true })).toHaveValue('2026-11-14');
    // Let the lazy header finish loading before the next navigation cancels its requests in WebKit.
    await expect(page.getByRole('button', { name: 'Обратная связь', exact: true })).toBeVisible();
  }
});
