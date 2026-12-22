import { openLegacyNote } from './legacy-note';
import { expect, test, type Page } from './fixtures';
import { resolve } from 'node:path';
import { visualDemoAnchor, visualDemoFilePath, emptyPeriodDate } from './demo-data';

const visualStylePath = resolve(process.cwd(), 'e2e/visual-regression.css');

test.use({ timezoneId: 'UTC' });

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' });
  await page.clock.setFixedTime(new Date(`${visualDemoAnchor}T12:00:00.000Z`));
  await page.goto('/settings');
  await page.locator('input[type="file"]').setInputFiles(visualDemoFilePath);
  await expect(page.locator('input[type="file"]')).toHaveValue('');
  await page.goto('/today');
  await page.locator('.page--today').waitFor();
  await page.evaluate(() => document.fonts.ready);
});

async function expectTodayScreenshot(page: Page, name: string) {
  const platformSnapshotName = name.replace(/\.png$/, `-${process.platform}.png`);
  await expect.soft(page).toHaveScreenshot(platformSnapshotName, {
    animations: 'disabled',
    caret: 'hide',
    maxDiffPixelRatio: 0.03,
    stylePath: visualStylePath,
  });
}

async function stabilizeTodayScreenshot(page: Page) {
  await page.locator('.entry-date-control__trigger > span').evaluate((date) => date.classList.add('visual-dynamic-text'));
  await page
    .locator('.review-nudge, .recovery-nudge, .today-pulse')
    .evaluateAll((sections) => sections.forEach((section) => section.classList.add('visual-calendar-dependent')));
}

test('keeps Today visually stable across its critical states', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/today');
  await page.locator('.page--today').waitFor();
  await stabilizeTodayScreenshot(page);
  await expectTodayScreenshot(page, 'today-mobile-with-goal.png');

  await expect(page.locator('#goal-actions')).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Ориентиры', exact: true })).toBeVisible();
  await page.locator('.past-goal summary').click();
  await expect(page.locator('.past-goal')).toContainText('Подготовить короткий доклад');
  await expectTodayScreenshot(page, 'today-mobile-without-goal.png');

  await page.setViewportSize({ width: 768, height: 1024 });
  await page.getByLabel('Дата записи').fill(emptyPeriodDate(visualDemoFilePath));
  await page.locator('.page--today > .page-heading h1').evaluate((heading) => heading.classList.add('visual-dynamic-text'));
  await openLegacyNote(page);
  await page.getByLabel('Текст записи', { exact: true }).fill('Проверка новой записи на планшете');
  await expect(page.getByText('Черновик сохранён на этом устройстве', { exact: false })).toBeVisible();
  await page.evaluate(() => window.scrollTo(0, 0));
  await expectTodayScreenshot(page, 'today-tablet-new-dirty-entry.png');

  await page.setViewportSize({ width: 1280, height: 720 });
  await expect
    .poll(() =>
      page.evaluate(() => {
        const input = document.querySelector('#day-note textarea')!.getBoundingClientRect();
        const save = document.querySelector('.floating-save-button')!.getBoundingClientRect();
        return input.bottom <= save.top && input.top >= 0;
      }),
    )
    .toBe(true);
  await expectTodayScreenshot(page, 'today-desktop-daily-summary.png');
});
