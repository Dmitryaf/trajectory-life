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
  const startToday = page.getByRole('button', { name: 'Начать с сегодняшнего дня' });
  await expect(startToday).toBeVisible();
  await startToday.click();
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
  const disclosure = page.locator('.daily-additional-blocks');
  await expect(disclosure).toBeVisible();
  if (!(await disclosure.evaluate((element) => (element as HTMLDetailsElement).open))) {
    await disclosure.locator('summary').click();
  }
  await expect(disclosure).toHaveAttribute('open', '');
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

    const note = page.getByLabel('Короткое пояснение');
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

for (const width of [390, 1440]) {
  test(`keeps compact home controls and the daily note prominent without losing a draft at ${width}px`, async ({ page }, testInfo) => {
    await page.clock.setFixedTime(new Date('2026-07-21T12:00:00.000Z'));
    await page.setViewportSize({ width, height: 900 });
    await openDailyEntry(page);
    const today = await page.getByLabel('Дата записи').inputValue();
    await selectEntryDate(page, addDays(today, -1));
    await page.getByLabel('Заметка дня', { exact: true }).fill('Синтетическая вчерашняя запись');
    await page.locator('.floating-save-button').click();
    await expect(page.getByText('День сохранён на устройстве', { exact: true })).toBeVisible();
    await selectEntryDate(page, today);
    await expect(page.getByLabel('Первый обзор недели', { exact: true })).toBeVisible();
    await page.getByLabel('Первый обзор недели', { exact: true }).locator('summary').click();
    await page.getByRole('button', { name: 'Больше не показывать', exact: true }).click();

    const settings = page.getByRole('link', { name: 'Настроить главную' });
    await expect(settings).toBeVisible();
    await expect(page.getByLabel('Пульс недели', { exact: true })).toHaveCount(0);
    const headerBox = await readLayoutBox(page.locator('.page--today > .page-heading'), 'today heading');
    const settingsBox = await readLayoutBox(settings, 'home settings action');
    const dateBox = await readLayoutBox(page.locator('.entry-date-control'), 'date action');
    const quickBox = await readLayoutBox(page.locator('.quick-capture'), 'quick journal actions');
    const noteBox = await readLayoutBox(page.locator('.form-card--daily-summary'), 'daily note');
    expect(settingsBox.height).toBeGreaterThanOrEqual(44);
    expect(settingsBox.y).toBeGreaterThanOrEqual(headerBox.y);
    expect(settingsBox.y + settingsBox.height).toBeLessThanOrEqual(headerBox.y + headerBox.height);
    const toolsBesideDate = settingsBox.x >= dateBox.x + dateBox.width + 8;
    const toolsBelowDate = settingsBox.y >= dateBox.y + dateBox.height;
    expect(toolsBesideDate || toolsBelowDate, 'settings never overlap the date picker').toBe(true);
    expect(headerBox.height).toBeLessThan(width === 390 ? 350 : 260);
    expect(quickBox.y + quickBox.height).toBeLessThanOrEqual(noteBox.y);
    expect(noteBox.y + noteBox.height).toBeLessThan(650);
    const quickLinks = page.locator('.quick-capture a');
    const firstQuick = await readLayoutBox(quickLinks.nth(0), 'first quick action');
    const secondQuick = await readLayoutBox(quickLinks.nth(1), 'second quick action');
    expect(Math.abs(firstQuick.y - secondQuick.y)).toBeLessThanOrEqual(1);
    expect(await settings.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(true);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    const screenshotPath = testInfo.outputPath(`today-context-${width}px.png`);
    await page.screenshot({ path: screenshotPath });
    await testInfo.attach(`today-context-${width}px`, { path: screenshotPath, contentType: 'image/png' });

    await page.getByLabel('Заметка дня', { exact: true }).fill('Несохранённый черновик перед настройками');
    await expect(page.locator('.floating-save-button')).toBeVisible();
    await settings.click();
    await expect(page).toHaveURL(/\/settings#daily-blocks$/);
    await page.goto('/today');
    await expect(page.getByLabel('Заметка дня', { exact: true })).toHaveValue('Несохранённый черновик перед настройками');
    await expect(page.getByText('Восстановлены несохранённые изменения', { exact: false })).toBeVisible();
    await page.locator('.floating-save-button').click();
    await expect(page.getByText('День сохранён на устройстве', { exact: true })).toBeVisible();
    await page.reload();
    await expect(page.getByLabel('Заметка дня', { exact: true })).toHaveValue('Несохранённый черновик перед настройками');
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

test('keeps iPhone text and the current-goal placeholder inside their blocks', async ({ page }) => {
  await openDailyEntry(page);
  await page.getByRole('button', { name: 'Выбрать цель' }).first().click();

  const criterion = page.getByLabel('Что считать шагом к цели');
  const placeholderOverflow = await criterion.evaluate((field) => field.scrollHeight - field.clientHeight);
  expect(placeholderOverflow).toBeLessThanOrEqual(2);

  await page.setViewportSize({ width: 844, height: 390 });
  await page.goto('/settings#daily-settings');
  await expect(page.getByRole('heading', { name: 'Настройки' })).toBeVisible();
  await expect(page.getByRole('switch', { name: /Физическая активность/ })).toBeVisible();
  await expectPageFitsViewport(page);
});

test('moves mobile navigation away while a form field is being edited', async ({ page }) => {
  await openDailyEntry(page);
  const navigation = page.locator('.bottom-nav');
  const note = page.getByPlaceholder('Например: после прогулки стало легче собраться с мыслями');

  await note.focus();
  await expect(navigation).toHaveCSS('opacity', '0');
  await expect(navigation).toHaveCSS('pointer-events', 'none');

  await note.blur();
  await expect(navigation).toHaveCSS('opacity', '1');
});

test('keeps the core entry before keyboard-accessible additional blocks', async ({ page }) => {
  await openDailyEntry(page);
  const noteHeading = page.locator('.form-card--daily-summary h2');
  const headingBox = await noteHeading.boundingBox();
  const navigationBox = await page.locator('.bottom-nav').boundingBox();
  expect(headingBox).not.toBeNull();
  expect(navigationBox).not.toBeNull();
  expect(headingBox!.y).toBeLessThan(navigationBox!.y);

  const disclosure = page.locator('.daily-additional-blocks');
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
  test.slow();
  await openDailyEntry(page);
  const floatingSave = page.locator('.floating-save-button');
  await expect(floatingSave).toBeHidden();

  await page.getByPlaceholder('Например: после прогулки стало легче собраться с мыслями').fill('Проверка мобильного сохранения');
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
  await expect(page.getByPlaceholder('Например: после прогулки стало легче собраться с мыслями')).toHaveValue(
    'Проверка мобильного сохранения',
  );
  await expect(page.getByText('Восстановлены несохранённые изменения', { exact: false })).toBeVisible();

  await page.getByRole('button', { name: 'Выбрать цель' }).first().click();
  await page.getByLabel('Что хотите изменить или закончить').fill('Подготовить релиз');
  await page.getByLabel('Как понять, что получилось').fill('Пройти проверку основного сценария');
  await page.getByLabel('Что считать шагом к цели').fill('Проверенный сценарий на staging');
  await page.getByRole('button', { name: 'Сохранить цель' }).click();
  await expect(page.getByLabel('Текущая цель')).toContainText('Подготовить релиз');
  await expect(page.getByPlaceholder('Например: после прогулки стало легче собраться с мыслями')).toHaveValue(
    'Проверка мобильного сохранения',
  );

  await floatingSave.click();
  await expect(page.getByText('День сохранён на устройстве', { exact: true })).toBeVisible();
  await expect(floatingSave).toBeHidden();

  await openAdditionalBlocks(page);
  const weight = page.getByLabel('Вес');
  await weight.fill('88,2');
  const additionalBlocks = page.locator('.daily-additional-blocks');
  await additionalBlocks.locator('summary').click();
  await expect(additionalBlocks).not.toHaveAttribute('open', '');
  await expect(floatingSave).toContainText('Сохранить изменения');
  await floatingSave.click();
  await expect(page.getByText(/Запись за .* обновлена на устройстве/)).toBeVisible();
  await page.reload();
  await openAdditionalBlocks(page);
  await expect(weight).toHaveValue('88.2');
});

test('keeps a long current goal contained and does not dismiss an edited dialog on a stray pointer gesture', async ({ page }) => {
  test.slow();
  await openDailyEntry(page);
  await page.getByRole('button', { name: 'Выбрать цель' }).first().click();

  const dialog = page.getByRole('dialog', { name: 'Над чем вы сейчас работаете' });
  const titleInput = page.getByLabel('Что хотите изменить или закончить');
  const longGoal = 'ц'.repeat(100);
  await titleInput.fill(longGoal);

  const closeButton = page.getByRole('button', { name: 'Закрыть выбор цели' });
  const closeIcon = closeButton.locator('svg');
  await expect(closeIcon).toBeVisible();
  const closeButtonBox = await closeButton.boundingBox();
  const closeIconBox = await closeIcon.boundingBox();
  expect(closeButtonBox).not.toBeNull();
  expect(closeIconBox).not.toBeNull();
  expect(closeButtonBox!.width).toBeGreaterThanOrEqual(44);
  expect(closeButtonBox!.height).toBeGreaterThanOrEqual(44);
  expect(Math.abs(closeButtonBox!.x + closeButtonBox!.width / 2 - (closeIconBox!.x + closeIconBox!.width / 2))).toBeLessThanOrEqual(1);
  expect(Math.abs(closeButtonBox!.y + closeButtonBox!.height / 2 - (closeIconBox!.y + closeIconBox!.height / 2))).toBeLessThanOrEqual(1);

  const dialogBox = await dialog.boundingBox();
  expect(dialogBox).not.toBeNull();
  await page.mouse.move(dialogBox!.x + dialogBox!.width / 2, dialogBox!.y + 20);
  await page.mouse.down();
  await page.mouse.move(5, 5);
  await page.mouse.up();

  await expect(dialog).toBeVisible();
  await expect(titleInput).toHaveValue(longGoal);
  await page.getByRole('button', { name: 'Сохранить цель' }).click();

  const summary = page.getByLabel('Текущая цель');
  await expect(summary).toContainText(longGoal);
  await summary.getByRole('button', { name: 'Изменить' }).click();
  await page.locator('.goal-dialog-backdrop').click({ position: { x: 5, y: 5 } });
  await expect(dialog).toBeHidden();

  const assertContained = async () => {
    const layout = await summary.evaluate((element) => {
      const title = element.querySelector('.form-card__heading p')!;
      const action = element.querySelector('button')!;
      const summaryBox = element.getBoundingClientRect();
      const titleBox = title.getBoundingClientRect();
      const actionBox = action.getBoundingClientRect();
      return {
        summaryOverflow: element.scrollWidth - element.clientWidth,
        titleOverlapsAction:
          titleBox.left < actionBox.right &&
          titleBox.right > actionBox.left &&
          titleBox.top < actionBox.bottom &&
          titleBox.bottom > actionBox.top,
        titleLeft: titleBox.left - summaryBox.left,
        titleRight: summaryBox.right - titleBox.right,
        actionLeft: actionBox.left - summaryBox.left,
        actionRight: summaryBox.right - actionBox.right,
      };
    });
    expect(layout.summaryOverflow).toBeLessThanOrEqual(1);
    expect(layout.titleOverlapsAction).toBe(false);
    expect(layout.titleLeft).toBeGreaterThanOrEqual(-1);
    expect(layout.titleRight).toBeGreaterThanOrEqual(-1);
    expect(layout.actionLeft).toBeGreaterThanOrEqual(-1);
    expect(layout.actionRight).toBeGreaterThanOrEqual(-1);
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

  await page.getByPlaceholder('Например: после прогулки стало легче собраться с мыслями').fill('Проверка safe area');
  const saveBox = await page.locator('.floating-save-button').boundingBox();
  expect(saveBox).not.toBeNull();
  expect(saveBox!.x).toBeGreaterThanOrEqual(18);
  expect(saveBox!.x + saveBox!.width).toBeLessThanOrEqual(390 - 18);
  expect(saveBox!.y + saveBox!.height).toBeLessThan(navigationBox!.y);

  await page.getByRole('button', { name: 'Выбрать цель' }).click();
  await emulateSafeViewport(page, { top: 24, right: 18, bottom: 34, left: 18 }, 520);
  const goalBackdrop = page.locator('.goal-dialog-backdrop');
  const goalDialog = page.getByRole('dialog', { name: 'Над чем вы сейчас работаете' });
  const backdropBox = await goalBackdrop.boundingBox();
  const goalDialogBox = await goalDialog.boundingBox();
  expect(backdropBox).not.toBeNull();
  expect(goalDialogBox).not.toBeNull();
  expect(backdropBox!.height).toBeCloseTo(520, 0);
  expect(goalDialogBox!.y).toBeGreaterThanOrEqual(24);
  expect(goalDialogBox!.y + goalDialogBox!.height).toBeLessThanOrEqual(520);
  expect(await goalDialog.evaluate((dialog) => parseFloat(getComputedStyle(dialog).paddingBottom))).toBeGreaterThanOrEqual(56);
  await expect(page.getByRole('button', { name: 'Закрыть выбор цели' })).toBeVisible();
  await goalDialog.evaluate((dialog) => dialog.scrollTo({ top: dialog.scrollHeight }));
  const goalSaveBox = await page.getByRole('button', { name: 'Сохранить цель' }).boundingBox();
  expect(goalSaveBox).not.toBeNull();
  expect(goalSaveBox!.y + goalSaveBox!.height).toBeLessThanOrEqual(520 - 34);
  await page.getByRole('button', { name: 'Закрыть выбор цели' }).click();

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

  const note = page.getByPlaceholder('Например: после прогулки стало легче собраться с мыслями');
  await note.fill('Запись за выбранную дату');
  await page.locator('.floating-save-button').click();
  await expect(page.getByText('День сохранён на устройстве', { exact: true })).toBeVisible();

  await selectEntryDate(page, today!);
  await expect(note).toHaveValue('');
  await selectEntryDate(page, pastDateKey);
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
    await page.locator('.page-heading').getByRole('link', { name: 'Эксперименты', exact: true }).click();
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
    const startToday = page.getByRole('button', { name: 'Начать с сегодняшнего дня' });
    if (await startToday.isVisible()) {
      await startToday.click();
    }
    await expect(page.locator('.daily-additional-blocks')).not.toHaveAttribute('open', '');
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
    await expect(card.getByRole('link', { name: 'Завершённые эксперименты в Динамике (1)' })).toHaveAttribute(
      'href',
      '/trends#experiments',
    );
    await page.goto('/settings#data-settings');
    const downloadPromise = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Скачать копию', exact: true }).click();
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
    await page.getByRole('link', { name: 'Динамика', exact: true }).click();
    const history = page.locator('.history-timeline__item--experiment');
    await expect(history).toContainText('Эксперимент больше не актуален');
    await expect(history).toContainText('Условие выполнено в 1 из 1 отмеченных дней');
  });
}

test('shows a scheduled experiment with its dates but without a daily observation', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await openDailyEntry(page);
  const today = (await page.getByLabel('Дата записи').getAttribute('max'))!;
  await page.getByRole('link', { name: 'Эксперименты', exact: true }).click();
  const card = page.locator('.settings-card--experiment');
  await card.getByRole('checkbox', { name: 'Включить эксперимент' }).check();
  await card.getByLabel('Что хотите попробовать').fill('Читать перед сном');
  await card.locator('input[type="date"]').nth(0).fill(addDays(today, 1));
  await card.locator('input[type="date"]').nth(1).fill(addDays(today, 7));
  await card.getByRole('button', { name: 'Запланировать эксперимент' }).click();
  await expect(page.getByText('Эксперимент сохранён', { exact: true })).toBeVisible();
  await page.getByRole('link', { name: 'Вернуться к ежедневной записи' }).click();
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
    const startToday = page.getByRole('button', { name: 'Начать с сегодняшнего дня' });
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
  await lockedCard.locator('input[type="date"]').nth(1).fill(extendedEnd);
  await lockedCard.getByRole('button', { name: 'Продлить эксперимент' }).click();
  await expect(page.getByText('Эксперимент продлён', { exact: true })).toBeVisible();

  await page.locator('.bottom-nav a[href="/week"]').click();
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
