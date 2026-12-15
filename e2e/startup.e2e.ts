import { expect, test } from './fixtures';

test('keeps the same opening screen until the product shell can check access', async ({ page }) => {
  let releaseMain!: () => void;
  let releaseShell!: () => void;
  const main = new Promise<void>((resolve) => {
    releaseMain = resolve;
  });
  const shell = new Promise<void>((resolve) => {
    releaseShell = resolve;
  });
  await page.route(
    (url) => url.pathname === '/src/main.ts',
    async (route) => {
      await main;
      await route.continue();
    },
  );
  await page.route('**/ui/ProductShell.vue*', async (route) => {
    await shell;
    await route.continue();
  });

  await page.setViewportSize({ width: 320, height: 568 });
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
  try {
    await page.goto('/today', { waitUntil: 'domcontentloaded' });
    const title = page.getByRole('heading', { name: 'Открываем дневник' });
    await expect(title).toBeVisible();
    const before = await title.boundingBox();
    await expect(page.locator('#app:not([data-v-app]) .startup-screen[data-cabin-atmosphere]')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBeLessThanOrEqual(568);
    releaseMain();
    await expect(page.locator('#app[data-v-app] .startup-screen')).toBeVisible();
    await expect(page.locator('.page--today, .bottom-nav')).toHaveCount(0);
    expect(await title.boundingBox()).toEqual(before);
  } finally {
    releaseMain();
    releaseShell();
  }
  await expect(page.locator('.page--today')).toBeVisible();
});

test.use({ allowedBrowserErrors: [/Failed to load resource/] });

test('keeps a recovery screen when the application module fails and retries the same route', async ({ page }) => {
  let unavailable = true;
  await page.route(
    (url) => url.pathname === '/src/main.ts',
    async (route) => {
      if (unavailable) {
        await route.abort('failed');
      } else {
        await route.continue();
      }
    },
  );
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/today');
  await expect(page.getByRole('status')).toContainText('Не удалось загрузить приложение');
  await expect(page.getByRole('heading', { name: 'Открываем дневник' })).toBeVisible();
  unavailable = false;
  const retry = page.getByRole('link', { name: 'Обновить страницу', exact: true });
  await retry.focus();
  await expect(retry).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/today$/);
  await expect(page.locator('.app-shell')).toBeVisible();
  await expect(page.locator('.startup-screen')).toHaveCount(0);
});
