import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { expect, test } from './fixtures';
import { expectPageFitsViewport } from './layout-assertions';

const require = createRequire(import.meta.url);
const axeSource = readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');

test.describe('public link previews', () => {
  test.use({ javaScriptEnabled: false });

  test('serves a generic diary cover and browser icons before the app starts', async ({ page }) => {
    await page.goto('/today?date=2026-10-25');
    const cover = page.locator('meta[property="og:image"]');
    await expect(page.locator('meta[property="og:url"]')).toHaveAttribute('content', 'https://trajectory-life.ru/');
    await expect(cover).toHaveAttribute('content', /^https:\/\/trajectory-life\.ru\/[a-z0-9-]+\.jpg$/);
    const url = new URL((await cover.getAttribute('content'))!);
    await expect(page.locator('meta[name="twitter:image"]')).toHaveAttribute('content', url.href);
    await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute('content', 'summary_large_image');
    await expect(page.locator('meta[property="og:image:alt"]')).toHaveAttribute('content', /Траектория/);
    const image = await page.request.get(new URL(url.pathname, page.url()).href);
    expect(image.headers()['content-type']).toContain('image/jpeg');
    for (const [sizes, mime] of [
      ['any', 'image/svg+xml'],
      ['32x32', 'image/png'],
      ['180x180', 'image/png'],
    ] as const) {
      const path = await page.locator(`link[sizes="${sizes}"]`).getAttribute('href');
      const icon = await page.request.get(new URL(path!, page.url()).href);
      expect(icon.headers()['content-type']).toContain(mime);
    }
  });
});

test('opens the landing from old diary guide bookmarks', async ({ page }) => {
  await page.goto('/guide.html');
  await expect(page).toHaveURL('/');
  await expect(page.locator('#example')).toBeVisible();
  await expect(page.locator('a[href="/guide.html"]')).toHaveCount(0);
});

test('keeps the public landing independent from authentication and product storage', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Из чего складывается ваша жизнь?' })).toBeVisible();
  await expect(page.locator('.app-shell')).toHaveCount(0);
  await expect(page.locator('a[href="/login"]')).toHaveCount(2);
  await page.getByRole('link', { name: 'Посмотреть примеры' }).click();
  await expect(page).toHaveURL(/#example$/);
  await expect(page.getByRole('heading', { name: 'Что записывать, если ничего особенного не произошло?' })).toBeInViewport();
  await page.getByRole('link', { name: 'Все возможности', exact: false }).click();
  await expect(page.locator('#features')).toBeInViewport();
  for (const name of ['Сегодня', 'Ориентиры', 'Моя история', 'Неделя и месяц', 'Наблюдения', 'Копии и внешний анализ']) {
    await expect(page.locator('#features').getByRole('heading', { name, exact: true })).toBeVisible();
  }
  await expect(page.getByRole('link', { name: 'Политика конфиденциальности', exact: true })).toHaveAttribute('href', '/data-policy');
  await expect(page.getByRole('link', { name: 'Условия использования', exact: true })).toHaveAttribute('href', '/terms');
  await expect(page).toHaveTitle('Траектория — личный дневник онлайн с обзорами недели и месяца');
  await expect(page.locator('meta[name="description"]')).toHaveAttribute(
    'content',
    /личный дневник на русском языке.*мысли, события и итоги дня.*сравнивайте недели и месяцы/,
  );

  const databases = await page.evaluate(async () =>
    typeof indexedDB.databases === 'function' ? (await indexedDB.databases()).map((database) => database.name) : [],
  );
  expect(databases.filter(Boolean)).toEqual([]);
  const loadedScripts = await page.evaluate(() => performance.getEntriesByType('resource').map((entry) => entry.name));
  expect(loadedScripts.some((url) => /analytics-charts|ProductShell|cloudSync/.test(url))).toBe(false);

  await page.reload();
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
});

test('opens the policy directly without authentication and preserves the legacy link', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: 'Политика конфиденциальности', exact: true }).click();
  await expect(page).toHaveURL(/\/data-policy$/);
  await expect(page.getByRole('heading', { name: 'Политика конфиденциальности', level: 1 })).toBeVisible();
  await expect(page).toHaveTitle('Политика конфиденциальности · Траектория');
  await expect(page.locator('#data-policy')).toContainText('Траектория — личный дневник');
  await expect(page.locator('#data-policy')).not.toContainText('Афонасенко');
  await expect(page.locator('#data-policy')).toContainText('Редакция от 21 декабря 2026 года');
  await expect(page.getByRole('heading', { name: 'Если вы ведёте дневник без регистрации' })).toBeVisible();
  await expect(page.getByRole('link', { name: /Приватность и защита данных/ })).toHaveAttribute('href', '/privacy');
  await expect(page.getByRole('link', { name: 'условий использования', exact: true })).toHaveAttribute('href', '/terms');
  await expect(page.getByRole('link', { name: 'trajectory-life@mail.ru' })).toHaveAttribute('href', 'mailto:trajectory-life@mail.ru');
  await expect(page.locator('.app-shell')).toHaveCount(0);
  await expect(page.locator('main details')).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Политика конфиденциальности', level: 1 })).toBeVisible();
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await expectPageFitsViewport(page, `data policy at ${width}px`);
  }
  const databases = await page.evaluate(async () =>
    typeof indexedDB.databases === 'function' ? (await indexedDB.databases()).map((database) => database.name) : [],
  );
  expect(databases.filter(Boolean)).toEqual([]);
  const loadedScripts = await page.evaluate(() => performance.getEntriesByType('resource').map((entry) => entry.name));
  expect(loadedScripts.some((url) => /ProductShell|cloudSync|installation/.test(url))).toBe(false);
  await page.getByRole('link', { name: 'На главную', exact: false }).click();
  await expect(page).toHaveURL(/\/$/);
  await page.goto('/#data-policy');
  await expect(page).toHaveURL(/\/data-policy$/);
});

test('opens the terms without authentication or product storage at supported widths', async ({ page, browserName }, testInfo) => {
  await page.goto('/terms');
  await expect(page.getByRole('heading', { level: 1, name: 'Условия использования' })).toBeVisible();
  await expect(page).toHaveTitle('Условия использования · Траектория');
  await expect(page.locator('main')).toContainText('Редакция от 21 декабря 2026 года');
  await expect(page.locator('main')).toContainText('Пользоваться Траекторией можно с 13 лет.');
  await expect(page.locator('main')).not.toContainText('Афонасенко');
  await expect(page.locator('.app-shell')).toHaveCount(0);
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await expectPageFitsViewport(page, `terms at ${width}px`);
    if (browserName === 'chromium' && (width === 320 || width === 1440)) {
      await page.screenshot({ path: testInfo.outputPath(`terms-${width}.png`), fullPage: true, animations: 'disabled' });
    }
  }
  const loadedScripts = await page.evaluate(() => performance.getEntriesByType('resource').map((entry) => entry.name));
  expect(loadedScripts.some((url) => /ProductShell|cloudSync|installation/.test(url))).toBe(false);
  await page.getByRole('link', { name: 'Политике конфиденциальности' }).click();
  await expect(page).toHaveURL(/\/data-policy$/);
});

test('opens the existing product entry and preserves direct product and unknown routes', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: 'Войти в Траекторию' }).first().click();
  await expect(page).toHaveURL(/\/today$/);
  await expect(page.locator('.page--today')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Обратная связь', exact: true })).toBeVisible();

  await page.goto('/week');
  await expect(page.locator('.page--week')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Обратная связь', exact: true })).toBeVisible();
  await page.reload();
  await expect(page.locator('.page--week')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Обратная связь', exact: true })).toBeVisible();

  await page.goto('/missing-landing-route');
  await expect(page.getByRole('heading', { name: 'Такой страницы нет' })).toBeVisible();
  await page.getByRole('link', { name: 'Перейти к «Сегодня»' }).click();
  await expect(page).toHaveURL(/\/today$/);
  await expect(page.locator('.page--today')).toBeVisible();
});

test('keeps the landing readable and accessible across supported widths', async ({ page, browserName }, testInfo) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const width of [320, 360, 390, 720, 721, 768, 1280, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/');
    await expectPageFitsViewport(page, `landing at ${width}px`);
    await expect(page.locator('.landing-header').getByRole('link', { name: 'Войти', exact: true })).toBeVisible();
    await expect(page.locator('.landing-example__steps > li')).toHaveCount(4);
    await expect(page.locator('.landing-example')).toContainText('Вымышленный пример записей');
    const preview = page.getByRole('img', { name: /Фрагмент обзора недели/ });
    await preview.scrollIntoViewIfNeeded();
    await expect(preview).toHaveJSProperty('naturalWidth', 338);
    await expect(preview).toHaveJSProperty('naturalHeight', 158);
    await expect(preview).toHaveAttribute('width', '338');
    await expect(preview).toHaveAttribute('height', '158');
    if (width === 390 || width === 1440) {
      await page.getByRole('button', { name: 'Март', exact: true }).click();
      await expect(page.locator('.story-book')).toContainText('Полгода спустя');
      await page.getByRole('button', { name: 'Сентябрь', exact: true }).click();
      await expect(page.locator('.story-book')).toContainText('Записей нет');
    }
    await expect(page.getByRole('tab')).toHaveCount(6);
    const productLayout = await page.locator('#product').evaluate((section) => {
      const caption = section.querySelector('.landing-gallery__caption')!.getBoundingClientRect();
      const screen = section.querySelector('.landing-gallery__screen')!.getBoundingClientRect();
      return { captionBottom: caption.bottom, screenTop: screen.top };
    });
    expect(productLayout.screenTop).toBeGreaterThanOrEqual(productLayout.captionBottom - 1);
    for (const link of await page.locator('.landing-actions a').all()) {
      await expect(link).toHaveCSS('text-decoration-line', 'none');
    }
    if (browserName === 'chromium' && (width === 390 || width === 1440)) {
      for (const image of await page.locator('.landing-product img').all()) {
        await image.scrollIntoViewIfNeeded();
        await expect(image).toHaveJSProperty('naturalWidth', width === 390 ? 390 : 1200);
      }
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.screenshot({ path: testInfo.outputPath(`landing-${width}.png`), fullPage: true, animations: 'disabled' });
      if (width === 1440) {
        await page.locator('.landing-product').screenshot({ path: testInfo.outputPath('landing-gallery.png'), animations: 'disabled' });
      }
    }
  }

  if (browserName !== 'chromium') {
    return;
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.addScriptTag({ content: axeSource });
  const violations = await page.evaluate(async () => {
    const result = await window.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa'] } });
    return result.violations
      .filter((violation) => violation.impact === 'serious' || violation.impact === 'critical')
      .map((violation) => violation.id);
  });
  expect(violations).toEqual([]);
});

test('lets visitors browse every example with the keyboard without registering', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('tab', { name: 'Сегодня', exact: true }).focus();
  for (const title of ['Дневник', 'Неделя', 'Месяц', 'Наблюдения', 'Настройки', 'Сегодня']) {
    await page.keyboard.press('ArrowRight');
    const tab = page.getByRole('tab', { name: title, exact: true });
    await expect(tab).toBeFocused();
    await expect(tab).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByRole('tabpanel').getByRole('img')).toBeVisible();
  }
  await page.keyboard.press('End');
  await expect(page.getByRole('tab', { name: 'Настройки', exact: true })).toBeFocused();
  await page.keyboard.press('Home');
  await expect(page.getByRole('tab', { name: 'Сегодня', exact: true })).toBeFocused();
  await page.getByRole('button', { name: 'Предыдущий экран' }).click();
  await expect(page.getByRole('tab', { name: 'Настройки', exact: true })).toHaveAttribute('aria-selected', 'true');
  await page.getByRole('button', { name: 'Следующий экран' }).click();
  await expect(page.getByRole('tab', { name: 'Сегодня', exact: true })).toHaveAttribute('aria-selected', 'true');
});

for (const width of [390, 1440]) {
  test(`loads all diary gallery images at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    const preview = page.getByRole('img', { name: /^Фрагмент обзора недели/ });
    await preview.scrollIntoViewIfNeeded();
    await expect(preview).toHaveJSProperty('naturalWidth', 338);
    for (const title of ['Сегодня', 'Дневник', 'Неделя', 'Месяц', 'Наблюдения', 'Настройки']) {
      await page.getByRole('tab', { name: title, exact: true }).click();
      const image = page.getByRole('tabpanel').getByRole('img', { name: title + ' — экран Траектории с примером заполнения' });
      await expect(image).toHaveJSProperty('complete', true);
      await expect(image).toHaveJSProperty('naturalWidth', width === 390 ? 390 : 1200);
      await expectPageFitsViewport(page, `${title} gallery at ${width}px`);
    }
  });
}

test.describe('image load recovery', () => {
  test.use({ allowedBrowserErrors: [/Failed to load resource.*503|503.*Service Unavailable/] });
  test('retries a failed image without losing the selected screen', async ({ page }) => {
    let failImage = true;
    await page.route('**/*.webp*', async (route) => {
      if (route.request().resourceType() === 'image' && failImage) {
        await route.fulfill({ status: 503, contentType: 'image/webp', body: '' });
      } else {
        await route.continue();
      }
    });
    await page.goto('/');
    await page.getByRole('tabpanel').evaluate((panel) => panel.scrollIntoView({ block: 'start', behavior: 'instant' }));
    await expect(page.getByText('Не удалось загрузить изображение.', { exact: false })).toBeVisible();
    failImage = false;
    await page.getByRole('button', { name: 'Попробовать ещё раз', exact: true }).click();
    const image = page.getByRole('tabpanel').getByRole('img');
    await expect(image).toHaveJSProperty('complete', true);
    await expect.poll(() => image.evaluate((element) => (element as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
    await expect(page.getByRole('tab', { name: 'Сегодня', exact: true })).toHaveAttribute('aria-selected', 'true');
  });
});

test('explains account and device protection before login', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await page.goto('/');
  const footer = page.getByRole('contentinfo');
  await expect(footer.locator('strong')).toHaveText('Траектория');
  await expect(footer.getByRole('link')).toHaveCount(2);
  await expect(page.locator('#privacy')).toContainText('Чтобы открыть зашифрованную копию, введите пароль или код восстановления');
  const link = page.getByRole('link', { name: 'Приватность и защита данных' });
  await link.focus();
  await link.press('Enter');
  await expect(page).toHaveURL(/\/privacy$/);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Где хранятся записи?' })).toBeVisible();
  await expect(page.getByRole('main')).toContainText('только в этом браузере');
  await expect(page.getByRole('main')).toContainText('восстановить записи и настройки на новом');
  await expect(page.getByRole('main')).toContainText('заменят текущие записи, настройки и черновики');
  await expect(page.getByRole('link', { name: 'Политика конфиденциальности' })).toHaveAttribute('href', '/data-policy');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.getByRole('link', { name: /На главную/ }).click();
  await expect(page).toHaveURL(/\/$/);
});
