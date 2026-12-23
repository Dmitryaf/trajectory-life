import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium, expect } from '@playwright/test';
import { createServer } from 'vite';
import example from '../src/features/landing/example.json' with { type: 'json' };
import { buildDemoPayload } from './generate-test-user-data.mjs';

/* global Image, document, requestAnimationFrame, window */

const projectRoot = fileURLToPath(new URL('..', import.meta.url));
const outputDirectory = path.join(projectRoot, 'src', 'features', 'landing', 'assets');
const fixturePath = path.join(projectRoot, 'demo', 'generated', 'trajectory-landing.json');
const baseUrl = 'http://127.0.0.1:4174';
const exampleDate = '2026-08-26';
const exampleWeek = '2026-08-24';
const exampleMonth = '2026-08-01';
const exampleTime = '2026-08-26T12:00:00Z';
const completedPeriodTime = '2026-09-01T12:00:00Z';

const fixture = buildDemoPayload(exampleDate);
const exampleEntry = fixture.dailyEntries.find((entry) => entry.date === exampleDate);
if (!exampleEntry) {
  throw new Error('Example day is missing from the synthetic fixture');
}
exampleEntry.importantFact = '';
exampleEntry.lifeAreas = [];
exampleEntry.sleepNote = 'Проснулся до будильника. Ещё полчаса лежал, пытался уснуть.';
exampleEntry.contextFactors = [];
exampleEntry.contextFactorsRecorded = false;
exampleEntry.contextNote = '';
exampleEntry.specialDay = null;
exampleEntry.specialDayNote = '';
exampleEntry.recordedFields = exampleEntry.recordedFields.filter(
  (field) => !['contextFactors', 'contextNote', 'specialDay'].includes(field),
);
fixture.results = fixture.results.filter((item) => item.date !== exampleDate);
fixture.lifeEvents = fixture.lifeEvents.filter((item) => item.date !== exampleDate);
fixture.results.push({
  date: exampleDate,
  kind: 'entry',
  area: 'friends',
  title: '',
  note: example.day,
  createdAt: exampleDate + 'T20:00:00Z',
});
fixture.results.push({
  date: exampleDate,
  kind: 'entry',
  area: 'friends',
  title: '',
  note: 'Если договориться заранее, проще уйти с работы вовремя.',
  createdAt: exampleDate + 'T19:00:00Z',
});
fixture.courses = [
  {
    id: 'example-august',
    date: exampleMonth,
    createdAt: exampleMonth + 'T12:00:00Z',
    updatedAt: exampleMonth + 'T12:00:00Z',
    direction: 'Чаще видеться с друзьями',
    character: '',
    focus: 'Оставлять хотя бы один вечер в неделю свободным.',
    protect: 'Не засиживаться на работе до ночи.',
    goal: '',
    goalId: '',
    criterion: '',
    reviewDate: '',
    reason: '',
    closedGoal: null,
  },
];
const previousWeek = fixture.weeklyReviews.find((review) => review.weekStart === '2026-08-17');
if (previousWeek) {
  previousWeek.nextLever = '';
  previousWeek.ifThenPlan = '';
}
const previousMonth = fixture.monthlyReviews.find((review) => review.monthStart === '2026-07-01');
if (previousMonth) {
  previousMonth.nextFocus = '';
}
fixture.weeklyReviews.push({ weekStart: exampleWeek, updatedAt: completedPeriodTime, impression: example.week });
fixture.monthlyReviews.push({ monthStart: exampleMonth, updatedAt: completedPeriodTime, impression: example.month });

await mkdir(outputDirectory, { recursive: true });
await mkdir(path.dirname(fixturePath), { recursive: true });
await writeFile(fixturePath, JSON.stringify(fixture), 'utf8');
process.env.VITE_REQUIRE_AUTH = 'false';
process.env.VITE_ENABLE_SIGNUP = 'false';
process.env.VITE_PRODUCT_TELEMETRY_ENABLED = 'false';
process.env.VITE_FEEDBACK_ENABLED = 'false';

const server = await createServer({
  envFile: false,
  logLevel: 'error',
  server: { host: '127.0.0.1', port: 4174, strictPort: true },
});
await server.listen();

const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, locale: 'ru-RU' });
  await page.route('**/*', (route) => (new URL(route.request().url()).hostname === '127.0.0.1' ? route.continue() : route.abort()));
  page.on('dialog', (dialog) =>
    dialog.message().startsWith('Заменить текущие записи и настройки данными из файла') ? dialog.accept() : dialog.dismiss(),
  );
  await page.clock.setFixedTime(new Date(exampleTime));
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(`${baseUrl}/settings`);
  await page.locator('input[type="file"]').setInputFiles(fixturePath);
  await page.getByText('Резервная копия восстановлена на этом устройстве', { exact: true }).waitFor();

  const captures = [
    {
      route: '/today',
      selector: '.page--today',
      file: 'today.webp',
      field: '.today-lines a:first-child span',
      value: example.day,
    },
    {
      route: `/week?week=${exampleWeek}`,
      selector: '.page--week',
      file: 'week.webp',
      time: completedPeriodTime,
      scroll: '.review-period-navigation',
      field: '#week-review .reading p',
      value: example.week,
    },
    {
      route: `/month?month=${exampleMonth}`,
      selector: '.page--month',
      file: 'month.webp',
      time: completedPeriodTime,
      scroll: '.review-period-navigation',
      field: '#month-review .reading p',
      value: example.month,
    },
    {
      route: '/trends',
      selector: '.page--trends',
      file: 'history.webp',
      chart: true,
      scroll: '.trends-metric-details',
    },
    { route: '/more', selector: '.page--journal', file: 'journal.webp' },
    { route: '/settings', selector: '#daily-blocks', file: 'settings.webp' },
  ];

  for (const capture of captures) {
    for (const viewport of [
      { width: 390, height: 844 },
      { width: 1200, height: 780 },
    ]) {
      await page.setViewportSize(viewport);
      await page.clock.setFixedTime(new Date(capture.time ?? exampleTime));
      await page.mouse.move(0, 0);
      await page.goto(`${baseUrl}${capture.route}`);
      await page.locator(capture.selector).waitFor();
      if (capture.field) {
        await page.waitForFunction(
          ([selector, value]) => {
            const field = document.querySelector(selector);
            return (field?.value ?? field?.textContent) === value;
          },
          [capture.field, capture.value],
        );
      }
      // Dismiss the optional hint through the demo UI to show the weekly context.
      const dismiss = page.locator('.ai-analysis-nudge').getByRole('button', { name: 'Больше не показывать подсказку', exact: true });
      if (capture.route === '/today' && (await dismiss.isVisible())) {
        await dismiss.click();
        await page.locator('.ai-analysis-nudge').waitFor({ state: 'hidden' });
      }
      if (capture.file === 'today.webp') {
        await page.locator('.today-writing .area-choice').waitFor();
        await expect(page.locator('.today-lines strong')).toHaveText(['Запись', 'Запись']);
      }
      if (capture.file === 'week.webp') {
        await page.locator('.dates button').first().waitFor();
      }
      if (capture.file === 'month.webp') {
        await page.locator('.area-list button').first().waitFor();
      }
      if (capture.file === 'journal.webp') {
        await showFavorite(page);
      }
      if (capture.chart) {
        await page.locator('.trends-metric-details .echart-panel canvas').first().waitFor();
      }
      await page.evaluate(async () => {
        await document.fonts.ready;
        await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        window.scrollTo(0, 0);
      });
      if (capture.scroll && (capture.chart || viewport.width === 390)) {
        await page.locator(capture.scroll).evaluate((element) => element.scrollIntoView({ block: 'start' }));
        await page.evaluate((offset) => window.scrollBy(0, -offset), viewport.width > 720 ? 96 : 16);
      }
      if (capture.file === 'today.webp' && viewport.width === 390) {
        await page
          .locator('.cabin-scene')
          .first()
          .evaluate((element) => element.scrollIntoView({ block: 'start' }));
      }
      const png = await page.screenshot({ type: 'png', animations: 'disabled', caret: 'hide' });
      const filename = viewport.width === 390 ? capture.file : capture.file.replace('.webp', '-desktop.webp');
      await writeWebp(page, png, filename, 0.66);
      if (capture.file === 'week.webp' && viewport.width === 390) {
        const preview = page.locator('#week-review .reading');
        await preview.evaluate((element) => element.scrollIntoView({ block: 'center' }));
        await writeWebp(
          page,
          await preview.screenshot({ type: 'png', animations: 'disabled', caret: 'hide' }),
          'review-preview.webp',
          0.84,
        );
      }
    }
  }
} finally {
  await browser.close();
  await server.close();
}

async function showFavorite(page) {
  const search = page.getByRole('searchbox');
  await search.fill('после работы');
  await search.blur();
  await page.locator('.journal-entry-link').first().waitFor();
  const bookmark = page.locator('.journal-row button').first();
  if ((await bookmark.getAttribute('aria-pressed')) !== 'true') {
    await bookmark.press('Enter');
    await page.locator('.journal-row button[aria-pressed=true]').first().waitFor();
    await bookmark.blur();
  }
}

async function writeWebp(page, png, filename, quality) {
  const webpDataUrl = await page.evaluate(
    async ({ base64, quality, filename }) => {
      const image = new Image();
      image.src = `data:image/png;base64,${base64}`;
      await image.decode();
      const canvas = document.createElement('canvas');
      canvas.width = image.naturalWidth;
      canvas.height = image.naturalHeight;
      canvas.getContext('2d')?.drawImage(image, 0, 0);
      // Preserve the full viewport and favour text clarity within the landing screen budget.
      const maxBytes = filename === 'settings-desktop.webp' ? 34 * 1024 : 38 * 1024;
      const prefix = 'data:image/webp;base64,';
      for (let percent = Math.round(quality * 100); percent >= 30; percent -= 3) {
        const encoded = canvas.toDataURL('image/webp', percent / 100);
        if (encoded.startsWith(prefix) && (encoded.length - prefix.length) * 0.75 <= maxBytes) {
          return encoded;
        }
      }
      throw new Error('Unable to capture an appropriately sized WebP preview');
    },
    { base64: png.toString('base64'), quality, filename },
  );
  await writeFile(path.join(outputDirectory, filename), Buffer.from(webpDataUrl.split(',')[1], 'base64'));
}

console.log('Landing media captured from deterministic synthetic product data.');
