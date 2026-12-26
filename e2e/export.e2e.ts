import type { Locator } from '@playwright/test';
import { expect, test, type Page } from './fixtures';
import { readFile } from 'node:fs/promises';
import { completedCrossMonthRange, demoFilePath } from './demo-data';

// Chromium uses the system clipboard, shared by parallel workers.
test.describe.configure({ mode: 'default' });
async function prepareClipboard(page: Page, browserName: string) {
  if (browserName !== 'webkit') {
    return;
  }

  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: {
        writeText(value: string) {
          (window as Window & { __copiedPrompt?: string }).__copiedPrompt = value;
          return Promise.resolve();
        },
      },
    });
  });
}

async function copyDiaryPrompt(panel: Locator, page: Page, browserName: string) {
  await panel.getByRole('button', { name: 'Скопировать инструкцию' }).click();
  const prompt = await page.evaluate((mocked) => {
    if (mocked) {
      return (window as Window & { __copiedPrompt?: string }).__copiedPrompt ?? '';
    }
    return navigator.clipboard.readText();
  }, browserName === 'webkit');

  expect(prompt).toMatch(/^Проанализируй записи из моего личного дневника «Траектория» за указанный период\./);
  expect(prompt).toContain('### Что важно увидеть');
  expect(prompt).toContain('### Как рассказывать');
  expect(prompt).toContain('### Правила анализа');
  expect(prompt).toContain('### Как осмысливать записи');
  expect(prompt).toContain('Заверши разбор одним содержательным вопросом');
  expect(prompt.endsWith('Не подводи меня к заранее определённому ответу.')).toBe(true);
  return prompt;
}

test('previews the weekly JSON and copies instructions that refer to the downloaded file', async ({ page, browserName }) => {
  await prepareClipboard(page, browserName);
  await page.goto('/settings');
  await page.locator('input[type="file"]').setInputFiles(demoFilePath);
  await expect(page.locator('input[type="file"]')).toHaveValue('');
  await page.goto('/week');
  await expect(page.getByRole('heading', { name: 'Итоги недели', exact: true })).toBeVisible();

  const disclosure = page.locator('#ai-analysis details > summary');
  for (let index = 0; index < 8 && (await disclosure.count()) === 0; index += 1) {
    await page.getByRole('button', { name: 'Предыдущий период' }).click();
  }

  await expect(disclosure).toHaveText('Подготовить записи для внешней нейросети');
  await disclosure.click();
  const exportPanel = page.locator('#ai-analysis .analysis-export');
  await expect(exportPanel.locator('.analysis-export__file strong')).toHaveText(/Данные · [\d,]+ КБ/);
  const preview = exportPanel.getByRole('textbox', { name: 'Вопрос и записи для чата' });
  await expect(preview).toHaveValue(/^Что повторялось/);
  const textDownload = page.waitForEvent('download');
  await exportPanel.getByRole('button', { name: 'Скачать текст' }).click();
  const textFile = await textDownload;
  expect(textFile.suggestedFilename()).toMatch(/\.txt$/);
  expect(await readFile((await textFile.path())!, 'utf8')).toBe(await preview.inputValue());
  const instruction = await copyDiaryPrompt(exportPanel, page, browserName);

  const downloadPromise = page.waitForEvent('download');
  await exportPanel.getByRole('button', { name: 'Скачать данные' }).click();
  const download = await downloadPromise;
  const downloadPath = await download.path();
  expect(downloadPath).not.toBeNull();
  const payload = JSON.parse(await readFile(downloadPath!, 'utf8')) as { period: string; entries: unknown[] };

  expect(download.suggestedFilename()).toMatch(/^trajectory-analysis-week-\d{4}-\d{2}-\d{2}-\d{4}-\d{2}-\d{2}\.json$/);
  expect(payload.period).toBe('week');
  expect(payload).toHaveProperty('coursePeriods', expect.any(Array));
  expect(instruction).toContain('coursePeriods');
  expect(payload).toHaveProperty('generatedAt');
  expect(payload).toHaveProperty('entries');
  expect(payload).toHaveProperty('settingsSnapshot');
  expect(instruction).toContain(download.suggestedFilename());
  await expect(exportPanel.locator('.analysis-export__counts div').filter({ hasText: 'Дневные записи' }).locator('dd')).toHaveText(
    String(payload.entries.length),
  );
});

test('includes daily reflections from an exact cross-month period', async ({ page, browserName }) => {
  await page.setViewportSize({ width: 320, height: 900 });
  await prepareClipboard(page, browserName);
  await page.goto('/settings');
  await page.locator('input[type="file"]').setInputFiles(demoFilePath);
  await expect(page.locator('input[type="file"]')).toHaveValue('');

  await page.goto('/settings#analysis-settings');
  await expect(page).toHaveURL(/\/trends#analysis-settings$/);
  await expect(page.locator('#analysis-period')).toHaveValue('custom');
  const range = completedCrossMonthRange();
  await page.getByLabel('Начало периода анализа').fill(range.start);
  const end = page.getByLabel('Конец периода анализа');
  await end.fill(range.end);
  await expect(end).toBeFocused();
  const exportPanel = page.locator('#analysis-settings .analysis-export');
  const downloadButton = exportPanel.getByRole('button', { name: 'Скачать данные' });
  // Hold through the navigation transition at the point where it would cover the download action.
  await downloadButton.evaluate((element) => {
    const bounds = element.getBoundingClientRect();
    window.scrollBy(0, bounds.top + bounds.height / 2 - (innerHeight - 24));
  });
  const downloadPromise = page.waitForEvent('download');
  await downloadButton.click({ delay: 220 });
  const download = await downloadPromise;
  const downloadPath = await download.path();
  const payload = JSON.parse(await readFile(downloadPath!, 'utf8')) as {
    period: string;
    start: string;
    end: string;
    entries: Array<{ date: string }>;
  };

  expect(download.suggestedFilename()).toBe(`trajectory-analysis-period-${range.start}-${range.end}.json`);
  expect(payload.period).toBe('range');
  expect(payload.start).toBe(range.start);
  expect(payload.end).toBe(range.end);
  expect(payload.entries.length).toBeGreaterThan(0);
  expect(payload.entries.every((entry) => entry.date >= payload.start && entry.date <= payload.end)).toBe(true);
  const preview = exportPanel.getByRole('textbox', { name: 'Вопрос и записи для чата' });
  await expect(preview).toHaveValue(/^Что повторялось/);
  const textDownload = page.waitForEvent('download');
  await exportPanel.getByRole('button', { name: 'Скачать текст' }).click();
  const textFile = await textDownload;
  expect(textFile.suggestedFilename()).toMatch(/\.txt$/);
  expect(await readFile((await textFile.path())!, 'utf8')).toBe(await preview.inputValue());
  const instruction = await copyDiaryPrompt(exportPanel, page, browserName);
  expect(instruction).toContain(`${range.start} — ${range.end}`);
  await expect(exportPanel.locator('.analysis-export__counts div').filter({ hasText: 'Дневные записи' }).locator('dd')).toHaveText(
    String(payload.entries.length),
  );
});

test('uses the same JSON preview and prompt on the monthly and trends pages', async ({ page, browserName }, testInfo) => {
  await prepareClipboard(page, browserName);
  await page.goto('/settings');
  await page.locator('input[type="file"]').setInputFiles(demoFilePath);
  await expect(page.getByText('Резервная копия восстановлена на этом устройстве', { exact: true })).toBeVisible();

  for (const [route, period] of [
    ['/month', 'month'],
    ['/trends', 'range'],
  ]) {
    await page.goto(route);
    const disclosure =
      route === '/trends'
        ? page.getByRole('button', { name: 'Записи для чата с нейросетью' })
        : page.locator('.period-analysis-card__external > summary');
    if (period === 'month') {
      await expect(disclosure).toHaveText('Подготовить записи для внешней нейросети');
    }
    await disclosure.click();
    const exportPanel = page.locator('.analysis-export');
    await expect(exportPanel).toHaveCount(1);
    await expect(exportPanel.getByRole('button', { name: 'Скачать данные' })).toBeVisible();
    const downloadPromise = page.waitForEvent('download');
    await exportPanel.getByRole('button', { name: 'Скачать данные' }).click();
    const download = await downloadPromise;
    const file = await readFile(await download.path());
    const payload = JSON.parse(file.toString('utf8')) as { period: string; weeklyReviews: unknown[] };
    const preview = exportPanel.getByRole('textbox', { name: 'Вопрос и записи для чата' });
    await expect(preview).toHaveValue(/^Что повторялось/);
    const textDownload = page.waitForEvent('download');
    await exportPanel.getByRole('button', { name: 'Скачать текст' }).click();
    const textFile = await textDownload;
    expect(textFile.suggestedFilename()).toMatch(/\.txt$/);
    expect(await readFile((await textFile.path())!, 'utf8')).toBe(await preview.inputValue());
    const instruction = await copyDiaryPrompt(exportPanel, page, browserName);
    expect(instruction).toContain(download.suggestedFilename());
    expect(payload.period).toBe(period);
    expect(payload.weeklyReviews.length).toBeGreaterThan(0);
    for (const width of [320, 1280]) {
      await page.setViewportSize({ width, height: 900 });
      expect(await exportPanel.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(true);
      await exportPanel.screenshot({ path: testInfo.outputPath(`analysis-${period}-${width}.png`), animations: 'disabled' });
    }
    if (route === '/month') {
      await page.getByRole('link', { name: 'Выбрать даты' }).click();
      await expect(page).toHaveURL(/\/trends#analysis-settings$/);
      await expect(page.locator('#analysis-period')).toHaveValue('custom');
    }
  }
});
