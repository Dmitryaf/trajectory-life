import { openLegacyNote } from './legacy-note';
import { expect, test } from './fixtures';
import { visualDemoAnchor, visualDemoFilePath } from './demo-data';

test.use({ timezoneId: 'UTC' });

for (const reducedMotion of ['no-preference', 'reduce'] as const) {
  test(`daily note, keyboard scale and save follow motion preference: ${reducedMotion}`, async ({ page }) => {
    const reduced = reducedMotion === 'reduce';
    await page.emulateMedia({ reducedMotion, colorScheme: reduced ? 'light' : 'dark' });
    await page.setViewportSize({ width: reduced ? 320 : 1280, height: 800 });
    await page.clock.setFixedTime(new Date(`${visualDemoAnchor}T18:00:00Z`));
    await page.goto('/settings');
    await page.locator('input[type="file"]').setInputFiles(visualDemoFilePath);
    await expect(page.locator('input[type="file"]')).toHaveValue('');
    await page.goto('/today');

    await openLegacyNote(page);
    const note = page.getByLabel('Заметка дня', { exact: true });
    const entry = 'Прогулялся у озера';
    await note.fill(entry);
    await expect(note).toBeFocused();
    const button = page.locator('.floating-save-button');
    const status = page.locator('#daily-save-status');
    await expect(status).toHaveText('Сохраняю черновик…');
    const geometry = () => Promise.all([button.boundingBox(), button.locator('.save-arrow').boundingBox(), note.boundingBox()]);
    const initial = await geometry();
    await expect(status).toHaveText('Черновик сохранён на этом устройстве');
    expect(await geometry()).toEqual(initial);
    await note.press('End');
    await note.press('Space');
    await note.press('Backspace');
    await expect(note).toBeFocused();
    expect(await geometry()).toEqual(initial);
    const ink = page.locator('.note-ink');
    await expect(ink).toHaveCSS('stroke-dashoffset', '0px');
    const picker = page.getByRole('group', { name: 'Качество сна' });
    const marker = picker.locator('.scale-picker__marker');
    await picker.getByRole('button', { name: '1', exact: true }).click();
    const last = picker.getByRole('button', { name: '5', exact: true });
    await last.press('Space');
    await expect(last).toBeFocused();
    await expect(last).toHaveAttribute('aria-pressed', 'true');
    await expect
      .poll(() =>
        picker.evaluate((group) => {
          const active = group.querySelector('button[aria-pressed=true]')!.getBoundingClientRect();
          const mark = group.querySelector('.scale-picker__marker')!.getBoundingClientRect();
          return Math.abs(mark.left + mark.width / 2 - active.left - active.width / 2);
        }),
      )
      .toBeLessThan(1);
    const duration = await marker.evaluate((element) => parseFloat(getComputedStyle(element).transitionDuration));
    expect(duration > 0).toBe(!reduced);

    const seal = page.locator('.day-seal');
    await expect(seal).toHaveCount(0);
    await page.locator('.floating-save-button').click();
    await expect(seal).toHaveAttribute('aria-hidden', 'true');
    await expect(seal).toHaveCSS('pointer-events', 'none');
    const motion = await seal.evaluate((element) => getComputedStyle(element).animationName);
    expect(motion === 'none').toBe(reduced);
    await expect(page.locator('.floating-save-button')).toBeHidden();
    await page.reload();
    await expect(seal).toHaveCount(0);
    await expect(note).toHaveValue(entry);
    await expect(last).toHaveAttribute('aria-pressed', 'true');
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width);
  });
}
