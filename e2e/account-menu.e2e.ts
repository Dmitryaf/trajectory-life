import { expect, test } from './fixtures';
import { expectPageFitsViewport } from './layout-assertions';

for (const width of [390, 1440]) {
  test(`dismisses the account popup without losing the keyboard position at ${width}px`, async ({ page, browserName }, testInfo) => {
    const windowsWebKit = browserName === 'webkit' && process.platform === 'win32';
    if (windowsWebKit) {
      testInfo.annotations.push({
        type: 'coverage',
        description: 'Windows WebKit skips native links in Tab order; only link focus is programmatic.',
      });
    }
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ colorScheme: width === 390 ? 'dark' : 'light' });
    await page.goto('/e2e/fixtures/account-menu.html');
    await page.locator('main').evaluate((main) => main.setAttribute('data-cabin-atmosphere', ''));
    const trigger = page.getByLabel('Открыть меню аккаунта');
    const details = page.locator('details');
    const settings = page.getByRole('link', { name: 'Настройки', exact: true });
    await page.keyboard.press('Tab');
    await expect(page.locator('#before')).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(trigger).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(settings).toBeVisible();
    const contrast = () =>
      settings.evaluate((link) => {
        function luminance(color: string) {
          const [red, green, blue] = color
            .match(/\d+/g)!
            .slice(0, 3)
            .map((part) => {
              const channel = Number(part) / 255;
              return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
            });
          return red * 0.2126 + green * 0.7152 + blue * 0.0722 + 0.05;
        }
        const { color, backgroundColor } = getComputedStyle(link);
        const surface = backgroundColor === 'rgba(0, 0, 0, 0)' ? getComputedStyle(link.parentElement!).backgroundColor : backgroundColor;
        const ratio = luminance(color) / luminance(surface);
        return Math.max(ratio, 1 / ratio);
      });
    expect(await contrast()).toBeGreaterThanOrEqual(4.5);
    await expectPageFitsViewport(page, `account popup at ${width}px`);
    await page.screenshot({ path: testInfo.outputPath(`account-menu-${width}.png`), animations: 'disabled' });
    await page.keyboard.press('Tab');
    if (windowsWebKit) {
      await settings.focus();
    }
    await expect(settings).toBeFocused();
    await expect.poll(contrast).toBeGreaterThanOrEqual(4.5);
    await page.keyboard.press('Escape');
    await expect(details).not.toHaveAttribute('open');
    await expect(trigger).toBeFocused();

    await page.keyboard.press('Space');
    await page.keyboard.press('Tab');
    if (windowsWebKit) {
      await settings.focus();
    }
    await expect(settings).toBeFocused();
    await page.keyboard.press('Tab');
    const sync = page.getByRole('link', { name: 'Синхронизация', exact: true });
    if (windowsWebKit) {
      await sync.focus();
    }
    await expect(sync).toBeFocused();
    await expect(sync).toHaveAttribute('href', '/settings#cloud-settings');
    await page.keyboard.press('Tab');
    await expect(page.getByRole('button', { name: 'Выйти', exact: true })).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(page.locator('#after')).toBeFocused();
    await expect(details).not.toHaveAttribute('open');
    await trigger.click();
    await page.locator('#before').click();
    await expect(details).not.toHaveAttribute('open');
    await expect(page.locator('#sign-outs')).toHaveText('0');

    await trigger.click();
    await page.getByRole('button', { name: 'Выйти', exact: true }).click();
    await expect(page.locator('#sign-outs')).toHaveText('1');
    await expect(details).not.toHaveAttribute('open');
  });
}
