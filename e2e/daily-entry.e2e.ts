import { openLegacyNote } from './legacy-note';
import { expect, test, type Page } from './fixtures';
import { readFile } from 'node:fs/promises';
import type { ExportPayload } from '../src/features/backup/snapshot';
import { expectPageFitsViewport, readLayoutBox } from './layout-assertions';

test.use({ viewport: { width: 390, height: 844 }, isMobile: true });

async function openDailyEntry(page: Page) {
  await page.goto('/today');
  const introClose = page.getByRole('button', { name: 'Закрыть объяснение' });
  if (await introClose.isVisible()) {
    await introClose.click();
  }
  const startToday = page.getByRole('button', { name: 'Пока пропустить' });
  await expect(startToday).toBeVisible();
  await startToday.click();
  await expect(page.locator('.entry-date-control')).toBeVisible();
}

async function enableAdditionalBlocks(page: Page, mode: 'show' | 'fold') {
  await page.getByRole('link', { name: 'Настроить главную', exact: true }).click();
  for (const label of ['Физическая активность', 'Питание и вес']) {
    const choice = page.locator('#daily-blocks select[aria-label$="' + label + '"]');
    await expect(choice).toHaveValue('hide');
    await choice.selectOption(mode);
    await expect(choice).toHaveValue(mode);
  }
  await page.goto('/today');
  await expect(page.locator('.today-writing textarea')).toBeVisible();
}

async function selectEntryDate(page: Page, value: string) {
  const dateInput = page.getByLabel('Дата записи');
  await dateInput.evaluate((input, nextValue) => {
    const dateField = input as HTMLInputElement;
    dateField.value = nextValue;
    dateField.dispatchEvent(new Event('change', { bubbles: true }));
  }, value);
  await expect(dateInput).toHaveValue(value);
}

async function openAdditionalBlocks(page: Page) {
  const groups = page.locator('.daily-additional-blocks');
  await page.locator('.checkin-grid').waitFor();
  for (const disclosure of await groups.all()) {
    if (!(await disclosure.evaluate((el) => (el as HTMLDetailsElement).open))) {
      await disclosure.locator('summary').click();
    }
    await expect(disclosure).toHaveAttribute('open', '');
  }
}

function addDays(dateKey: string, amount: number): string {
  const date = new Date(`${dateKey}T12:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + amount);
  return date.toISOString().slice(0, 10);
}

function startOfWeek(dateKey: string): string {
  const date = new Date(`${dateKey}T12:00:00.000Z`);
  const weekday = date.getUTCDay() || 7;
  return addDays(dateKey, 1 - weekday);
}

for (const width of [390, 1440]) {
  test(`keeps field focus in the product palette without clipping at ${width}px`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width, height: 900 });
    await openDailyEntry(page);
    await enableAdditionalBlocks(page, 'show');

    const note = page.getByLabel('Заметка о сне', { exact: true });
    await note.click();
    await expect(note).toBeFocused();
    await expect(note).toHaveCSS('outline-color', 'rgb(25, 121, 92)');
    await expect(note).toHaveCSS('outline-width', '2px');
    await note.press('Shift+Tab');
    await page.keyboard.press('Tab');
    await expect(note).toBeFocused();
    await expect(note).toHaveCSS('outline-style', 'solid');
    await page.screenshot({ path: testInfo.outputPath('note-focus.png') });

    const duration = page.locator('.duration-field').first();
    const hours = duration.getByRole('spinbutton', { name: 'Часы' });
    const minutes = duration.getByRole('spinbutton', { name: 'Минуты' });
    await hours.click();
    await expect(hours).toBeFocused();
    await expect(hours).toHaveCSS('outline-style', 'none');
    await expect(duration).toHaveCSS('outline-color', 'rgb(25, 121, 92)');
    await expect(duration).toHaveCSS('outline-width', '2px');
    await hours.press('Tab');
    await expect(minutes).toBeFocused();
    await expect(minutes).toHaveCSS('outline-style', 'none');
    await expect(duration).toHaveCSS('outline-style', 'solid');
    await minutes.press('Tab');
    await expect(duration).toHaveCSS('outline-style', 'none');
    await expect(duration).toHaveCSS('box-shadow', 'none');

    await openAdditionalBlocks(page);
    const weight = page.getByLabel('Вес', { exact: true });
    const control = page.locator('.number-field');
    await weight.fill('89.4');
    await expect(weight).toBeFocused();
    await expect(weight).toHaveCSS('outline-style', 'none');
    await expect(control).toHaveCSS('border-color', 'rgb(101, 185, 154)');
    await expect(control).toHaveCSS('outline-color', 'rgb(25, 121, 92)');
    await expect(control).toHaveCSS('outline-width', '2px');
    await weight.press('Shift+Tab');
    await page.keyboard.press('Tab');
    await expect(weight).toBeFocused();
    await expect(control).toHaveCSS('outline-style', 'solid');
    await expect(control).not.toHaveCSS('box-shadow', 'none');
    await page.screenshot({ path: testInfo.outputPath('weight-focus.png') });

    await weight.press('Tab');
    await expect(weight).not.toBeFocused();
    await expect(control).toHaveCSS('outline-style', 'none');
    await expect(control).toHaveCSS('box-shadow', 'none');
  });
}

async function emulateSafeViewport(
  page: Page,
  insets: { top: number; right: number; bottom: number; left: number },
  viewportHeight: number,
) {
  await page.evaluate(
    ({ top, right, bottom, left, height }) => {
      const root = document.documentElement.style;
      root.setProperty('--safe-top', `${top}px`);
      root.setProperty('--safe-right', `${right}px`);
      root.setProperty('--safe-bottom', `${bottom}px`);
      root.setProperty('--safe-left', `${left}px`);
      root.setProperty('--viewport-height', `${height}px`);
    },
    { ...insets, height: viewportHeight },
  );
}

async function openReturningDay(page: Page, width: number) {
  await page.clock.setFixedTime(new Date('2026-07-21T12:00:00.000Z'));
  await page.setViewportSize({ width, height: 900 });
  await openDailyEntry(page);
  const today = await page.getByLabel('Дата записи').inputValue();
  await selectEntryDate(page, addDays(today, -1));
  await openLegacyNote(page);
  await page.getByLabel('Текст записи', { exact: true }).fill('Синтетическая вчерашняя запись');
  await page.locator('.floating-save-button').click();
  await expect(page.getByText('День сохранён на устройстве', { exact: true })).toBeVisible();
  await selectEntryDate(page, today);
  await expect(page.getByLabel('Первый обзор недели', { exact: true })).toBeVisible();
  await page.getByLabel('Первый обзор недели', { exact: true }).locator('summary').click();
  await page.getByRole('button', { name: 'Больше не показывать', exact: true }).click();

  const settings = page.getByRole('link', { name: 'Настроить главную' });
  await expect(settings).toBeVisible();
  return settings;
}
for (const width of [390, 1440]) {
  test(`keeps compact home controls and the writing field prominent at ${width}px`, async ({ page }, testInfo) => {
    const settings = await openReturningDay(page, width);
    await expect(page.getByLabel('Пульс недели', { exact: true })).toHaveCount(0);
    const headerBox = await readLayoutBox(page.locator('.page--today > .page-heading'), 'today heading');
    const settingsBox = await readLayoutBox(settings, 'home settings action');
    const dateBox = await readLayoutBox(page.locator('.entry-date-control'), 'date action');
    const quickBox = await readLayoutBox(page.locator('.today-writing .line-tools'), 'quick journal actions');
    const noteBox = await readLayoutBox(page.locator('.today-writing textarea'), 'journal input');
    expect(settingsBox.height).toBeGreaterThanOrEqual(44);
    expect(settingsBox.y).toBeGreaterThanOrEqual(headerBox.y);
    expect(settingsBox.y + settingsBox.height).toBeLessThanOrEqual(headerBox.y + headerBox.height);
    const toolsBesideDate = settingsBox.x >= dateBox.x + dateBox.width + 8;
    const toolsBelowDate = settingsBox.y >= dateBox.y + dateBox.height;
    expect(toolsBesideDate || toolsBelowDate, 'settings never overlap the date picker').toBe(true);
    expect(headerBox.height).toBeLessThan(width === 390 ? 350 : 260);
    expect(noteBox.y + noteBox.height).toBeLessThanOrEqual(quickBox.y);
    expect(noteBox.y + noteBox.height).toBeLessThan(650);
    const quickLinks = page.locator('.today-writing .line-tools > button');
    const firstQuick = await readLayoutBox(quickLinks.nth(0), 'first quick action');
    const secondQuick = await readLayoutBox(quickLinks.nth(1), 'second quick action');
    expect(Math.abs(firstQuick.y - secondQuick.y)).toBeLessThanOrEqual(1);
    expect(await settings.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(true);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    const screenshotPath = testInfo.outputPath(`today-context-${width}px.png`);
    await page.screenshot({ path: screenshotPath });
    await testInfo.attach(`today-context-${width}px`, { path: screenshotPath, contentType: 'image/png' });
  });

  test(`restores the draft after leaving for home settings at ${width}px`, async ({ page }) => {
    test.slow();
    const settings = await openReturningDay(page, width);
    await openLegacyNote(page);
    await page.getByLabel('Текст записи', { exact: true }).fill('Несохранённый черновик перед настройками');
    await expect(page.locator('.floating-save-button')).toBeVisible();
    await settings.click();
    await expect(page).toHaveURL(/\/settings#daily-blocks$/);
    await page.goto('/today');
    await expect(page.getByLabel('Текст записи', { exact: true })).toHaveValue('Несохранённый черновик перед настройками');
    await expect(page.getByText('Восстановлены несохранённые изменения', { exact: false })).toBeVisible();
    await page.locator('.floating-save-button').click();
    await expect(page.getByText('День сохранён на устройстве', { exact: true })).toBeVisible();
    await page.reload();
    await page.locator('.today-lines button.line-main').click();
    await expect(page.getByLabel('Текст записи', { exact: true })).toHaveValue('Несохранённый черновик перед настройками');
    await expect(page.locator('.floating-save-button')).toBeHidden();
  });
}

test('uses the full visible date control as the pointer and keyboard target', async ({ page }) => {
  test.slow();
  await openDailyEntry(page);

  const control = page.locator('.entry-date-control');
  const trigger = page.getByRole('button', { name: 'Выбрать дату записи' });
  const [controlBox, triggerBox] = await Promise.all([control.boundingBox(), trigger.boundingBox()]);
  expect(controlBox).not.toBeNull();
  expect(triggerBox).not.toBeNull();
  expect(triggerBox!.x).toBeCloseTo(controlBox!.x, 0);
  expect(triggerBox!.y).toBeCloseTo(controlBox!.y, 0);
  expect(triggerBox!.width).toBeCloseTo(controlBox!.width, 0);
  expect(triggerBox!.height).toBeCloseTo(controlBox!.height, 0);
  expect(triggerBox!.height).toBeGreaterThanOrEqual(44);

  await trigger.focus();
  await expect(trigger).toBeFocused();
  await trigger.evaluate((element) => {
    element.addEventListener('click', () => element.setAttribute('data-click-observed', 'true'), { once: true });
  });
  await trigger.click({ position: { x: 2, y: 2 } });
  await expect(trigger).toHaveAttribute('data-click-observed', 'true');
});

test('keeps native mobile date and time inputs inside their cards', async ({ page }) => {
  test.slow();
  await openDailyEntry(page);

  const sleepCard = page.locator('.form-card--sleep');
  const timeInputs = sleepCard.locator('input[type="time"]');
  await expect(timeInputs).toHaveCount(2);

  const overflow = await sleepCard.evaluate((card) => {
    const cardBox = card.getBoundingClientRect();
    return Array.from(card.querySelectorAll<HTMLInputElement>('input[type="time"]')).filter((input) => {
      const box = input.getBoundingClientRect();
      return box.left < cardBox.left + 12 || box.right > cardBox.right - 12;
    }).length;
  });
  expect(overflow).toBe(0);

  await page.goto('/settings#experiment-settings');
  await expect(page).toHaveURL(/\/today\/experiment$/);
  const experimentCard = page.locator('.settings-card--experiment');
  await expect(experimentCard.getByRole('region', { name: 'Условия и даты' })).toBeVisible();
  await expect(experimentCard.locator('input[type="date"]').first()).toBeVisible();
  const dateOverflow = await experimentCard.evaluate((card) => {
    const cardBox = card.getBoundingClientRect();
    return Array.from(card.querySelectorAll<HTMLInputElement>('input[type="date"]')).filter((input) => {
      const box = input.getBoundingClientRect();
      return box.left < cardBox.left + 12 || box.right > cardBox.right - 12;
    }).length;
  });
  expect(dateOverflow).toBe(0);
});

test('does not move the daily form while a native time picker is active', async ({ page }) => {
  await openDailyEntry(page);

  const timeInput = page.getByLabel('Лёг спать');
  const sleepCard = page.locator('.form-card--sleep');
  await timeInput.focus();
  const initialTop = (await sleepCard.boundingBox())?.y;
  expect(initialTop).toBeDefined();

  await timeInput.evaluate((input) => {
    const field = input as HTMLInputElement;
    field.value = '23:00';
    field.dispatchEvent(new Event('input', { bubbles: true }));
  });

  await expect(page.locator('.entry-change-notice')).toBeHidden();
  await expect(page.locator('.floating-save-button')).toBeHidden();
  expect((await sleepCard.boundingBox())?.y).toBeCloseTo(initialTop!, 0);

  await timeInput.blur();
  await expect(page.locator('.entry-change-notice')).toBeVisible();
  await expect(page.locator('.floating-save-button')).toBeVisible();
});

test('keeps the course text inside a phone viewport', async ({ page }) => {
  await openDailyEntry(page);
  await page.getByRole('link', { name: 'Ориентиры', exact: true }).click();
  await page.getByRole('button', { name: 'Записать ориентиры' }).click();
  await page.getByText('Конкретная цель', { exact: true }).click();
  await page.locator('#course-goal').fill('Найти работу');
  const criterion = page.locator('#course-criterion');
  const placeholderOverflow = await criterion.evaluate((field) => field.scrollHeight - field.clientHeight);
  expect(placeholderOverflow).toBeLessThanOrEqual(2);

  await page.getByRole('button', { name: 'Сохранить ориентиры' }).click();
  await expect(page.locator('.course-reading')).toBeVisible();
  await page.setViewportSize({ width: 844, height: 390 });
  await page.goto('/settings#daily-settings');
  await expect(page.getByRole('heading', { name: 'Настройки' })).toBeVisible();
  await expect(page.getByRole('combobox', { name: /Сегодня.*Физическая активность/ })).toBeVisible();
  await expectPageFitsViewport(page);
});

test('moves mobile navigation away while a form field is being edited', async ({ page }) => {
  await openDailyEntry(page);
  const navigation = page.locator('.bottom-nav');
  const note = page.locator('.today-writing textarea');

  await note.focus();
  await expect(navigation).toHaveCSS('opacity', '0');
  await expect(navigation).toHaveCSS('pointer-events', 'none');

  await note.blur();
  await expect(navigation).toHaveCSS('opacity', '1');
});

test('keeps the core entry before keyboard-accessible additional blocks', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('trajectory:daily-layout:local', '["sleep"]'));
  await openDailyEntry(page);
  await enableAdditionalBlocks(page, 'fold');
  const noteHeading = page.locator('.today-writing h2');
  const headingBox = await noteHeading.boundingBox();
  const navigationBox = await page.locator('.bottom-nav').boundingBox();
  expect(headingBox).not.toBeNull();
  expect(navigationBox).not.toBeNull();
  expect(headingBox!.y).toBeLessThan(navigationBox!.y);

  const disclosure = page.locator('.daily-additional-blocks[data-block="movement"]');
  const summary = disclosure.locator('summary');
  await expect(disclosure).not.toHaveAttribute('open', '');
  await summary.focus();
  await page.keyboard.press('Enter');
  await expect(disclosure).toHaveAttribute('open', '');
  await expect(page.locator('#movement')).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(disclosure).not.toHaveAttribute('open', '');
});

test('saves a dirty daily entry from the mobile action', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('trajectory:daily-layout:local', '["sleep"]'));
  test.slow();
  await openDailyEntry(page);
  await enableAdditionalBlocks(page, 'fold');
  const floatingSave = page.locator('.floating-save-button');
  await expect(floatingSave).toBeHidden();

  await openLegacyNote(page);
  await page.getByLabel('Текст записи', { exact: true }).fill('Проверка мобильного сохранения');
  await expect(floatingSave).toBeVisible();
  await expect(floatingSave).toHaveCSS('position', 'fixed');
  await expect(async () => {
    const saveBox = await floatingSave.boundingBox();
    const navigationBox = await page.locator('.bottom-nav').boundingBox();
    expect(saveBox).not.toBeNull();
    expect(navigationBox).not.toBeNull();
    expect(saveBox!.y + saveBox!.height).toBeLessThan(navigationBox!.y);
  }).toPass({ timeout: 3_000 });

  await expect(page.getByText('Черновик сохранён на этом устройстве', { exact: false })).toBeVisible();
  await page.reload();
  await expect(page.getByLabel('Текст записи', { exact: true })).toHaveValue('Проверка мобильного сохранения');
  await expect(page.getByText('Восстановлены несохранённые изменения', { exact: false })).toBeVisible();

  await page.getByRole('link', { name: 'Ориентиры', exact: true }).click();
  await page.getByRole('button', { name: 'Записать ориентиры' }).click();
  await page.getByText('Конкретная цель', { exact: true }).click();
  await page.locator('#course-goal').fill('Подготовить релиз');
  await page.locator('#course-criterion').fill('Пройти проверку основного сценария');
  await page.getByRole('button', { name: 'Сохранить ориентиры' }).click();
  await expect(page.locator('.course-reading')).toBeVisible();
  await expect(page.locator('.course-reading')).toContainText('Подготовить релиз');
  await page.goBack();
  await expect(page.getByLabel('Текст записи', { exact: true })).toHaveValue('Проверка мобильного сохранения');

  await floatingSave.click();
  await expect(page.getByText('День сохранён на устройстве', { exact: true })).toBeVisible();
  await expect(floatingSave).toBeHidden();

  await openAdditionalBlocks(page);
  const weight = page.getByLabel('Вес');
  await weight.fill('88,2');
  const additionalBlocks = page.locator('.daily-additional-blocks[data-block="nutrition"]');
  await additionalBlocks.locator('summary').click();
  await expect(additionalBlocks).not.toHaveAttribute('open', '');
  await expect(floatingSave).toContainText('Сохранить изменения');
  await floatingSave.click();
  await expect(page.getByText(/Запись за .* обновлена на устройстве/)).toBeVisible();
  await page.reload();
  await openAdditionalBlocks(page);
  await expect(weight).toHaveValue('88.2');
});

test('keeps long goals readable at each width and with zoom', async ({ page }) => {
  test.slow();
  await openDailyEntry(page);
  await page.getByRole('link', { name: 'Ориентиры', exact: true }).click();
  await page.getByRole('button', { name: 'Записать ориентиры' }).click();
  await page.getByText('Конкретная цель', { exact: true }).click();
  const title = 'ДлиннаяЦель'.repeat(12);
  await page.locator('#course-goal').fill(title);
  await page.getByRole('button', { name: 'Сохранить ориентиры' }).click();
  await expect(page.locator('.course-reading')).toBeVisible();
  const assertContained = async () => {
    await expect(page.locator('.course-reading')).toContainText(title);
    await expectPageFitsViewport(page);
  };

  for (const viewport of [
    { width: 320, height: 720 },
    { width: 390, height: 844 },
    { width: 768, height: 1024 },
    { width: 1280, height: 720 },
  ]) {
    await page.setViewportSize(viewport);
    await assertContained();
  }

  await page.setViewportSize({ width: 1280, height: 720 });
  await page.evaluate(() => {
    document.documentElement.style.zoom = '2';
  });
  await assertContained();
});

test('keeps navigation, fixed actions and dialogs inside safe areas and a reduced visual viewport', async ({ page }) => {
  await openDailyEntry(page);
  for (const viewport of [
    { width: 320, height: 720 },
    { width: 390, height: 844 },
    { width: 768, height: 1024 },
  ]) {
    await page.setViewportSize(viewport);
    await emulateSafeViewport(page, { top: 24, right: 18, bottom: 34, left: 18 }, viewport.height);
    await page.evaluate(() => window.scrollTo(0, 0));

    const brandBox = await page.locator('.brand').boundingBox();
    const navigationBox = await page.locator('.bottom-nav').boundingBox();
    expect(brandBox).not.toBeNull();
    expect(navigationBox).not.toBeNull();
    expect(brandBox!.y).toBeGreaterThanOrEqual(24);
    expect(navigationBox!.x).toBeGreaterThanOrEqual(18);
    expect(navigationBox!.x + navigationBox!.width).toBeLessThanOrEqual(viewport.width - 18);
    expect(navigationBox!.y + navigationBox!.height).toBeLessThanOrEqual(viewport.height - 34);
  }

  await page.setViewportSize({ width: 390, height: 844 });
  await emulateSafeViewport(page, { top: 24, right: 18, bottom: 34, left: 18 }, 844);
  const navigationBox = await page.locator('.bottom-nav').boundingBox();
  expect(navigationBox).not.toBeNull();

  await openLegacyNote(page);
  await emulateSafeViewport(page, { top: 24, right: 18, bottom: 34, left: 18 }, 844);
  await page.getByLabel('Текст записи', { exact: true }).fill('Проверка safe area');
  const saveBox = await page.locator('.floating-save-button').boundingBox();
  expect(saveBox).not.toBeNull();
  expect(saveBox!.x).toBeGreaterThanOrEqual(18);
  expect(saveBox!.x + saveBox!.width).toBeLessThanOrEqual(390 - 18);
  expect(saveBox!.y + saveBox!.height).toBeLessThan(navigationBox!.y);

  await expect(page.getByRole('link', { name: 'Ориентиры', exact: true })).toBeVisible();

  await page.setViewportSize({ width: 844, height: 390 });
  await emulateSafeViewport(page, { top: 0, right: 44, bottom: 21, left: 44 }, 390);
  await page.locator('.app-header').getByRole('button', { name: 'Обратная связь' }).click();
  const feedbackDialog = page.getByRole('dialog', { name: 'Написать в поддержку' });
  const feedbackBox = await feedbackDialog.boundingBox();
  expect(feedbackBox).not.toBeNull();
  expect(feedbackBox!.x).toBeGreaterThanOrEqual(44);
  expect(feedbackBox!.x + feedbackBox!.width).toBeLessThanOrEqual(844 - 44);
  expect(feedbackBox!.y + feedbackBox!.height).toBeLessThanOrEqual(390 - 21);
  await expect(page.getByRole('button', { name: 'Закрыть форму' })).toBeVisible();

  const widths = await page.evaluate(() => ({
    content: document.documentElement.scrollWidth,
    viewport: document.documentElement.clientWidth,
  }));
  expect(widths.content).toBeLessThanOrEqual(widths.viewport);
});

test('selects and preserves a past daily entry on mobile', async ({ page }) => {
  await openDailyEntry(page);
  const dateInput = page.getByLabel('Дата записи');
  const today = await dateInput.getAttribute('max');
  expect(today).not.toBeNull();
  await expect(page.locator('.entry-date-control')).toContainText(today!.split('-').reverse().join('.'));
  const dateControlBox = await page.locator('.entry-date-control').boundingBox();
  expect(dateControlBox).not.toBeNull();
  expect(dateControlBox!.width).toBeGreaterThanOrEqual(132);
  const pastDate = new Date(`${today}T12:00:00`);
  pastDate.setDate(pastDate.getDate() - 1);
  const pastDateKey = pastDate.toISOString().slice(0, 10);

  await selectEntryDate(page, pastDateKey);
  await expect(page.getByRole('heading', { name: 'Сегодня', exact: true })).toBeHidden();

  await openLegacyNote(page);
  const note = page.getByLabel('Текст записи', { exact: true });
  await note.fill('Запись за выбранную дату');
  await page.locator('.floating-save-button').click();
  await expect(page.getByText('День сохранён на устройстве', { exact: true })).toBeVisible();

  await selectEntryDate(page, today!);
  await expect(note).toHaveValue('');
  await selectEntryDate(page, pastDateKey);
  await page.locator('.today-lines button.line-main').click();
  await expect(note).toHaveValue('Запись за выбранную дату');
});

for (const width of [390, 1440]) {
  test(`completes an experiment early and preserves its observations at ${width}px`, async ({ page }, testInfo) => {
    // Covers creation, a daily observation, completion, reload and a backup round trip.
    test.slow();
    await page.setViewportSize({ width, height: 900 });
    await openDailyEntry(page);
    const today = (await page.getByLabel('Дата записи').getAttribute('max'))!;

    await expect(page.getByRole('link', { name: 'Начать эксперимент', exact: true })).toHaveCount(0);
    await page.locator('.bottom-nav a[href="/course"]').click();
    await page.getByRole('link', { name: 'Эксперименты', exact: true }).click();
    await expect(page).toHaveURL(/\/today\/experiment$/);
    const card = page.locator('.settings-card--experiment');
    await card.getByRole('checkbox', { name: 'Включить эксперимент' }).check();
    await card.getByLabel('Что хотите попробовать').fill('Не читать новости вечером');
    await card.locator('input[type="date"]').nth(0).fill(today);
    await card.locator('input[type="date"]').nth(1).fill(addDays(today, 14));
    await card.getByRole('button', { name: 'Начать эксперимент' }).click();
    await expect(page.getByText('Эксперимент сохранён', { exact: true })).toBeVisible();

    await page.goto('/today');
    await expect(page.getByLabel('Дата записи')).toHaveAttribute('max', today);
    const startToday = page.getByRole('button', { name: 'Пока пропустить' });
    if (await startToday.isVisible()) {
      await startToday.click();
    }
    await expect(page.locator('.daily-additional-blocks')).toHaveCount(0);
    await expect(page.locator('#experiment')).toBeVisible();
    await page.locator('#experiment').getByRole('button', { name: 'Да', exact: true }).click();
    await page.getByLabel('Что помогло или помешало?').fill('Стало проще засыпать');
    await page.locator('.floating-save-button').click();
    await expect(page.getByText('День сохранён на устройстве', { exact: true })).toBeVisible();

    await page.locator('#experiment').getByRole('link', { name: 'Открыть эксперимент' }).click();
    await expect(page).toHaveURL(/\/today\/experiment$/);
    await expect(card.getByLabel('Что хотите попробовать')).toHaveAttribute('readonly', '');
    await card.getByLabel('Что вы заметили?').fill('Эксперимент больше не актуален');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
    const saveBox = await readLayoutBox(card.getByRole('button', { name: 'Сохранить настройки' }), 'Save experiment');
    const completeBox = await readLayoutBox(
      card.getByRole('button', { name: 'Завершить эксперимент', exact: true }),
      'Complete experiment',
    );
    const actionGap = Math.max(completeBox.x - saveBox.x - saveBox.width, completeBox.y - saveBox.y - saveBox.height);
    expect(actionGap, 'Experiment actions stay separated both in a row and when wrapped').toBeGreaterThanOrEqual(12);
    await card.screenshot({ path: testInfo.outputPath('early-completion.png') });
    await card.getByRole('button', { name: 'Завершить эксперимент', exact: true }).click();
    await expect(page.getByText('Эксперимент добавлен в историю', { exact: true })).toBeVisible();

    await page.reload();
    await expect(card.getByRole('checkbox', { name: 'Включить эксперимент' })).not.toBeChecked();
    await expect(card.getByRole('link', { name: 'Завершённые эксперименты в наблюдениях (1)' })).toHaveAttribute(
      'href',
      '/trends#experiments',
    );
    // The eagerly rendered experiment card can precede the lazy header after a reload.
    await expect(page.getByRole('button', { name: 'Обратная связь', exact: true })).toBeVisible();
    await page.goto('/settings#data-settings');
    const downloadPromise = page.waitForEvent('download');
    await page.getByText('Экспорт без пароля', { exact: true }).click();
    await page.getByRole('button', { name: 'Скачать копию без пароля', exact: true }).click();
    const download = await downloadPromise;
    const backupPath = (await download.path())!;
    const backup = JSON.parse(await readFile(backupPath, 'utf8')) as ExportPayload;
    expect(backup.settings.experimentHistory).toHaveLength(1);
    expect(backup.settings.experimentHistory[0]).toMatchObject({
      startDate: today,
      endDate: today,
      conclusion: 'Эксперимент больше не актуален',
    });
    expect(backup.dailyEntries).toEqual([
      expect.objectContaining({
        experimentId: backup.settings.experimentHistory[0]!.id,
        experimentCompleted: true,
        experimentNote: 'Стало проще засыпать',
      }),
    ]);

    await page.locator('input[type="file"]').setInputFiles({
      name: 'early-experiment-backup.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(backup)),
    });
    await expect(page.getByText('Резервная копия восстановлена на этом устройстве', { exact: true })).toBeVisible();
    await page.getByRole('link', { name: 'Моя история', exact: true }).click();
    await page.getByRole('link', { name: 'Наблюдения', exact: true }).click();
    const history = page.locator('.history-timeline__item--experiment');
    await expect(history).toContainText('Эксперимент больше не актуален');
    await expect(history).toContainText('Условие выполнено в 1 из 1 отмеченных дней');
  });
}

test('shows a scheduled experiment with its dates but without a daily observation', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await openDailyEntry(page);
  const today = (await page.getByLabel('Дата записи').getAttribute('max'))!;
  await page.locator('.bottom-nav a[href="/course"]').click();
  await page.getByRole('link', { name: 'Эксперименты', exact: true }).click();
  const card = page.locator('.settings-card--experiment');
  await card.getByRole('checkbox', { name: 'Включить эксперимент' }).check();
  await card.getByLabel('Что хотите попробовать').fill('Читать перед сном');
  await card.locator('input[type="date"]').nth(0).fill(addDays(today, 1));
  await card.locator('input[type="date"]').nth(1).fill(addDays(today, 7));
  await card.getByRole('button', { name: 'Запланировать эксперимент' }).click();
  await expect(page.getByText('Эксперимент сохранён', { exact: true })).toBeVisible();
  await page.getByRole('link', { name: 'Сегодня', exact: true }).click();
  const scheduled = page.getByRole('region', { name: 'Запланированный эксперимент' });
  await expect(scheduled).toContainText('Читать перед сном');
  await expect(scheduled).toContainText(/С .+ по .+/);
  await expect(scheduled.getByRole('link', { name: 'Открыть эксперимент' })).toBeVisible();
  await expect(page.getByLabel('Что помогло или помешало?')).toBeHidden();
  await expectPageFitsViewport(page, 'scheduled experiment at 320px');
});

test('keeps one experiment identity while extending it across weekly slices', async ({ page }) => {
  test.slow();
  await openDailyEntry(page);
  const today = await page.getByLabel('Дата записи').getAttribute('max');
  expect(today).not.toBeNull();
  const currentWeekStart = startOfWeek(today!);
  const previousWeekStart = addDays(currentWeekStart, -7);
  const previousEntryDate = addDays(previousWeekStart, 2);
  const extendedEnd = addDays(today!, 5);

  await page.goto('/settings#experiment-settings');
  const settingsCard = page.locator('.settings-card--experiment');
  await settingsCard.getByRole('checkbox', { name: 'Включить эксперимент' }).check();
  await settingsCard.getByLabel('Что хотите попробовать').fill('Начинать важное действие сразу');
  const dates = settingsCard.locator('input[type="date"]');
  await dates.nth(0).fill(previousEntryDate);
  await dates.nth(1).fill(today!);
  await settingsCard.getByRole('button', { name: 'Начать эксперимент' }).click();
  await expect(page.getByText('Эксперимент сохранён', { exact: true })).toBeVisible();

  const saveExperimentDay = async (date: string, answer: 'Да' | 'Нет', note: string) => {
    if (new URL(page.url()).pathname !== '/') {
      await page.goto('/today');
    }
    await selectEntryDate(page, date);
    const startToday = page.getByRole('button', { name: 'Пока пропустить' });
    if (await startToday.isVisible()) {
      await startToday.click();
    }
    const experimentCard = page.locator('#experiment');
    await expect(experimentCard).toBeVisible();
    await experimentCard.getByRole('button', { name: answer, exact: true }).click();
    await experimentCard.getByLabel('Что помогло или помешало?').fill(note);
    const saveButton = page.locator('.floating-save-button');
    await saveButton.click();
    await expect(page.getByText('День сохранён на устройстве', { exact: true })).toBeVisible();
  };

  await saveExperimentDay(previousEntryDate, 'Нет', 'В прошлой неделе долго готовился');
  await saveExperimentDay(today!, 'Да', 'Сегодня начал сразу');

  await page.goto('/settings#experiment-settings');
  const lockedCard = page.locator('.settings-card--experiment');
  await expect(lockedCard.getByLabel('Что хотите попробовать')).toHaveAttribute('readonly', '');
  await expect(lockedCard.locator('input[type="date"]').nth(0)).toBeDisabled();
  await expect(lockedCard.getByRole('heading', { name: 'Условия и даты' })).toBeVisible();
  await expect(lockedCard.getByLabel('Что хотите попробовать')).toBeVisible();
  await lockedCard.locator('input[type="date"]').nth(1).fill(extendedEnd);
  await lockedCard.getByRole('button', { name: 'Продлить эксперимент' }).click();
  await expect(page.getByText('Эксперимент продлён', { exact: true })).toBeVisible();

  await page.locator('.bottom-nav a[href="/more"]').click();
  await page.locator('.diary-periods summary').press('Enter');
  await page.getByRole('link', { name: 'Обзор недели', exact: true }).click();
  await expect(page).toHaveURL(/\/week/);
  const currentCard = page.locator('.experiment-period-card');
  await expect(currentCard).toContainText('Идёт сейчас');
  await expect(currentCard).toContainText('За неделю: получилось · 1');
  await expect(currentCard).toContainText('За весь период: получилось 1, не получилось 1');
  await expect(currentCard).toContainText('Заметки этой недели · 1');

  await page.getByRole('button', { name: 'Предыдущий период' }).click();
  const previousCard = page.locator('.experiment-period-card');
  await expect(previousCard).toContainText('Шёл в эту неделю');
  await expect(previousCard).toContainText('Не получилось · 1');
  await expect(previousCard).toContainText('Заметки этой недели · 1');
});

test('keeps a sleep note without measurements across drafts, backup, journal and trends', async ({ page }) => {
  await openDailyEntry(page);
  const note = page.getByLabel('Заметка о сне', { exact: true });
  const text = 'Проснулся от шума во дворе, потом опять уснул.';
  await note.fill(text);
  await expect(page.getByText('Черновик сохранён', { exact: false }).first()).toBeVisible();
  await page.reload();
  await expect(note).toHaveValue(text);
  await page.locator('.floating-save-button').click();
  await expect(page.getByText('День сохранён на устройстве', { exact: true })).toBeVisible();
  await page.goto('/settings#data-settings');
  const download = page.waitForEvent('download');
  await page.getByText('Экспорт без пароля', { exact: true }).click();
  await page.getByRole('button', { name: 'Скачать копию без пароля', exact: true }).click();
  const path = await (await download).path();
  const payload = JSON.parse(await readFile(path, 'utf8')) as ExportPayload;
  expect(payload.dailyEntries[0]).toMatchObject({ sleepNote: text, sleepMinutes: null, energy: null, recordedFields: ['sleepNote'] });
  await page.locator('input[type=file]').setInputFiles(path);
  await expect(page.getByText('Резервная копия восстановлена на этом устройстве', { exact: true })).toBeVisible();
  await page.goto('/more');
  await page.getByRole('searchbox').fill('шума во дворе');
  await page.getByRole('link', { name: /Заметка о сне/ }).click();
  await expect(note).toHaveValue(text);
  await page.goto('/trends');
  await page.getByText('Заметки о сне · 1', { exact: true }).click();
  await expect(page.getByText(text, { exact: true })).toBeVisible();
});

test('saves several day areas without text and restores their journal filter', async ({ page }) => {
  await openDailyEntry(page);
  await expect(page.locator('#day-conditions')).toHaveCount(0);
  await openLegacyNote(page);
  await page.locator('#day-note textarea').fill('');
  await expect(page.locator('#daily-save-status')).toContainText('Черновик сохранён');
  const add = page.getByRole('button', { name: 'Добавить область', exact: true });
  await add.click();
  const areas = page.getByRole('group', { name: 'Области записи' });
  await areas.getByRole('button', { name: /Спорт/ }).click();
  await areas.getByRole('button', { name: /Друзья/ }).click();
  await page.getByRole('button', { name: 'Свернуть области' }).click();
  await expect(page.locator('.note-areas__selected')).toContainText('Спорт');
  await page.locator('.floating-save-button').click();
  await expect(page.getByText('День сохранён на устройстве', { exact: true })).toBeVisible();
  await page.goto('/more');
  await page.getByRole('button', { name: 'Фильтры', exact: true }).click();
  const filter = page.getByRole('combobox', { name: 'Область', exact: true });
  await filter.selectOption('sport');
  await expect(page.getByRole('link', { name: /Запись.*Друзья/ })).toBeVisible();
  await filter.selectOption('finance');
  await expect(page.getByRole('status')).toContainText('Найдено записей: 0');
  await filter.selectOption('friends');
  await page.getByRole('link', { name: /Запись.*Спорт/ }).click();
  await expect(page.locator('.note-areas__selected')).toContainText('Друзья');
  await page.goBack();
  await expect(filter).toHaveValue('friends');
});
