import { restoreTypedLine } from './legacy-note';
import { test, expect } from './fixtures';
import { demoFilePath } from './demo-data';

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/settings#backup-settings');
  await page.locator('input[type=file]').setInputFiles(demoFilePath);
  await expect(page.getByText('Резервная копия восстановлена на этом устройстве', { exact: true })).toBeVisible();
});
test('keeps the original month, page and keyboard position when returning from a record', async ({ page }) => {
  await page.goto('/trends');
  await page.getByRole('link', { name: 'Дневник', exact: true }).click();
  await page.getByRole('link', { name: 'Календарь', exact: true }).click();
  await page.getByRole('button', { name: 'Предыдущий месяц' }).click();
  const weeks = page.getByLabel('Неделя или обзор');
  await expect(weeks).toBeVisible();
  const key = await weeks.locator('option').nth(2).getAttribute('value');
  await weeks.selectOption(key!);
  const records = page.locator('.month-records a');
  await expect(records.first()).toBeVisible();
  const next = page.getByRole('button', { name: 'Дальше →' });
  if (await next.isVisible()) {
    await next.click();
  }
  const first = records.first();
  const dest = await first.getAttribute('href');
  await first.click();
  await expect(page).not.toHaveURL(/trends\?month=/);
  await page.goBack();
  await expect(weeks).toHaveValue(key!);
  await expect(first).toHaveAttribute('href', dest!);
  await expect(first).toBeFocused();
});
test('a new thought does not take over a pending event draft', async ({ page }) => {
  await page.goto('/events?create=1');
  await page.locator('#event-note').fill('Незаконченная запись о встрече');
  await page.locator('#event-note').blur();
  await page.getByRole('link', { name: 'Сегодня', exact: true }).press('Enter');
  await expect(page.locator('.today-writing')).toBeVisible();
  await page.goto('/events?create=1&kind=thought');
  await expect(page.locator('select.journal-kind')).toHaveValue('insight');
  await expect(page.locator('#event-note')).toBeEmpty();
  // WebKit can cancel the lazy header import if the next document opens as soon as the editor appears.
  await expect(page.getByRole('button', { name: 'Обратная связь', exact: true })).toBeVisible();
  await page.goto('/events?create=1');
  await expect(page.locator('#event-note')).toHaveValue('Незаконченная запись о встрече');
});

test('a previous thought draft remains a thought when opened from the journal', async ({ page }) => {
  await page.goto('/today');
  const input = page.locator('.today-writing');
  await input.locator('textarea').fill('Думаю сменить маршрут на работу');
  await restoreTypedLine(page, 'thought');
  await expect(input.locator('.previous-kind')).toContainText('Мысль');
  await input.locator('button[type=submit]').click();
  await expect(page.getByText('Мысль добавлена', { exact: true })).toBeVisible();
  await page.goto('/more');
  await page.getByRole('searchbox').fill('Думаю сменить маршрут');
  await expect(page.locator('.journal-entry-link').first()).toContainText('Мысль');
});
test.describe('mocked support outage', () => {
  test.use({ allowedBrowserErrors: [/Failed to load resource: the server responded with a status of 503/] });
  test('feedback stays readable and cannot lose edits while pending', async ({ page }) => {
    let resolve!: () => void;
    const held = new Promise<void>((r) => (resolve = r));
    await page.route('**/api/feedback', async (r) => {
      await held;
      await r.fulfill({ status: 503, json: { error: 'Повторите позже' } });
    });
    await page.getByRole('button', { name: 'Обратная связь', exact: true }).click();
    const text = page.locator('#feedback-message');
    await text.fill('Не видно кнопку');
    await page.getByRole('button', { name: 'Отправить', exact: true }).click();
    try {
      await expect(text).not.toBeEditable();
    } finally {
      resolve();
    }
    await expect(text).toBeEditable();
    await expect(text).toHaveValue('Не видно кнопку');
  });
});

test('keeps focus clear of the mobile navigation in both directions', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'Native WebKit tab order differs on Windows');
  await page.goto('/events?create=1');
  const row = page.locator('.timeline-item').first();
  await row.waitFor();
  await row.locator('.archive-entry__actions summary').click();
  await row.locator('.archive-entry__actions button').first().focus();
  for (const key of ['Tab', 'Tab', 'Shift+Tab', 'Shift+Tab']) {
    await page.keyboard.press(key);
    await expect
      .poll(() =>
        page.evaluate(() => {
          const box = document.activeElement!.getBoundingClientRect();
          const panel = document.querySelector('.bottom-nav')!.getBoundingClientRect();
          return box.bottom <= panel.top && box.top >= 0;
        }),
      )
      .toBe(true);
  }
});

test('keeps links above the bottom bar while tabbing through period materials', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'Native WebKit keyboard traversal differs by OS');
  test.slow();
  for (const path of ['/week', '/month', '/trends']) {
    await page.goto(path);
    await page.locator('.period-nav,.range-tabs').first().waitFor();
    for (let step = 0; step < 56; step++) {
      await page.keyboard.press('Tab');
      const state = await page.evaluate(
        () =>
          new Promise<string>((resolve) =>
            requestAnimationFrame(() => {
              const el = document.activeElement;
              if (!el || el === document.body || el.closest('.bottom-nav')) {
                return resolve('done');
              }
              const nav = document.querySelector<HTMLElement>('.bottom-nav')!;
              const rect = el.getBoundingClientRect();
              const behind =
                rect.top + rect.height / 2 >= nav.getBoundingClientRect().top && getComputedStyle(nav).pointerEvents !== 'none';
              resolve(behind ? el.tagName + ' ' + el.className : 'visible');
            }),
          ),
      );
      if (state === 'done') {
        break;
      }
      expect(state, path + ' tab stop ' + step).toBe('visible');
    }
  }
});
