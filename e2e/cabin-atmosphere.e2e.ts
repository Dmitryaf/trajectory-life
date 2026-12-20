import { openLegacyNote } from './legacy-note';
import { expect, test } from './fixtures';
import { visualDemoAnchor, visualDemoFilePath } from './demo-data';

test.use({ timezoneId: 'UTC' });

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
  await page.clock.setFixedTime(new Date(`${visualDemoAnchor}T18:00:00Z`));
  await page.goto('/settings');
  await page.locator('input[type="file"]').setInputFiles(visualDemoFilePath);
  await expect(page.locator('input[type="file"]')).toHaveValue('');
});

test('cabin follows the record date without changing the saved note workflow', async ({ page }) => {
  await page.goto('/today');
  const scene = page.locator('.cabin-scene');
  const artwork = scene.locator('canvas').first();
  const ambient = scene.locator('.cabin-scene__motion');
  const pixels = (selector: typeof artwork) =>
    selector.evaluate((canvas: HTMLCanvasElement) => {
      const bytes = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height).data;
      return bytes.reduce((hash, byte) => Math.imul(hash ^ byte, 16777619), 2166136261);
    });
  await expect(scene).toHaveAttribute('aria-hidden', 'true');
  expect(await page.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches)).toBe(true);
  const summer = await pixels(artwork);
  await expect
    .poll(async () => {
      const still = await pixels(ambient);
      await page.waitForTimeout(425);
      return (await pixels(ambient)) === still;
    })
    .toBe(true);
  // The date picker commits on change. Desktop WebKit can leave a filled field uncommitted.
  await page.getByLabel('Дата записи').evaluate((element: HTMLInputElement) => {
    element.value = '2026-02-25';
    element.dispatchEvent(new Event('change', { bubbles: true }));
  });
  await expect(page.locator('.cabin-heading h1')).toContainText('февраля');
  await expect.poll(() => pixels(artwork)).not.toBe(summer);
  const winter = await pixels(artwork);
  await openLegacyNote(page);
  await page.locator('#day-note textarea').fill('Синтетическая запись для проверки');
  expect(await pixels(artwork)).toBe(winter);
  await expect(page.locator('.floating-save-button')).toBeVisible();
});

test('the themed routes fit a narrow screen and navigation gives the focused note space', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 });
  for (const [path, title] of [
    ['/week', 'Неделя'],
    ['/month', 'Месяц'],
    ['/more', 'Журнал'],
    ['/trends', 'Динамика'],
    ['/results', 'Итоги'],
    ['/events', 'События и мысли'],
    ['/self-reminders', 'Принципы и мысли для себя'],
    ['/settings', 'Настройки'],
    ['/today/experiment', 'Личный эксперимент'],
    ['/today', 'Сегодня'],
  ]) {
    await page.goto(path);
    await expect(page.getByRole('heading', { name: title, exact: true, level: 1 })).toBeVisible();
    await expect(page.locator('.cabin-scene canvas').first()).toBeVisible();
    expect(await page.evaluate(() => getComputedStyle(document.documentElement).colorScheme)).toBe('dark');
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  }
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  const nav = page.locator('.bottom-nav');
  const navY = (await nav.boundingBox())!.y;
  const form = (await page.locator('.checkin-grid').boundingBox())!;
  expect(form.y + form.height).toBeLessThanOrEqual(navY);
  await page.setViewportSize({ width: 320, height: 465 });
  await openLegacyNote(page);
  const note = page.locator('#day-note textarea');
  await note.fill('Первая строка.\nПоследняя строка демонстрационной записи.');
  await expect(nav).toHaveCSS('opacity', '0');
  await expect(nav).toHaveCSS('pointer-events', 'none');
  const bounds = (await note.boundingBox())!;
  const save = (await page.locator('.floating-save-button').boundingBox())!;
  expect(bounds.y + bounds.height).toBeLessThan(save.y);
});

test('panorama stays outside the notebook, shifts on scroll and rests while writing', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('/today');
  const backdrop = page.locator('.cabin-horizon');
  const bank = backdrop.locator('.shoreline');
  await expect(backdrop).toHaveAttribute('aria-hidden', 'true');
  await expect(backdrop).toHaveAttribute('data-paused', 'true');
  await expect(backdrop).toHaveAttribute('data-phase', 'evening');
  await expect(backdrop).toHaveCSS('pointer-events', 'none');
  await page.emulateMedia({ reducedMotion: 'no-preference', colorScheme: 'dark' });
  await page.getByRole('button', { name: 'Остановить движение пейзажа' }).click();
  await expect(backdrop).toHaveAttribute('data-paused', 'true');
  await page.getByRole('button', { name: 'Оживить пейзаж' }).click();
  await expect(backdrop).toHaveAttribute('data-paused', 'false');
  const shift = () => bank.evaluate((node) => getComputedStyle(node).transform);
  const initial = await shift();
  await page.evaluate(() => window.scrollTo(0, 320));
  await expect.poll(shift).not.toBe(initial);
  await page.locator('.today-writing textarea').focus();
  await expect(backdrop).toHaveAttribute('data-paused', 'true');
  await expect(backdrop.locator('.glow').first()).toHaveCSS('animation-play-state', 'paused');
  await page.locator('.today-writing textarea').blur();
  await expect(backdrop).toHaveAttribute('data-paused', 'false');
  await page.getByRole('link', { name: 'Журнал', exact: true }).click();
  await expect(page.locator('.page--journal')).toBeVisible();
  await expect(backdrop).toHaveCount(1);
  await page.getByRole('link', { name: 'Открыть настройки' }).click();
  await expect(page.locator('.page--settings')).toBeVisible();
  await expect(backdrop).toHaveCount(1);
  await expect(backdrop).toHaveAttribute('data-paused', 'true');
});
