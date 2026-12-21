import assert from 'node:assert/strict';
import console from 'node:console';
import { pathToFileURL } from 'node:url';
import { chromium, webkit } from 'playwright';
import { expect } from '@playwright/test';
import './build.mjs';

for (const [engine, width, colorScheme] of [
  [chromium, 1280, 'light'],
  [chromium, 320, 'dark'],
  [webkit, 390, 'light'],
  [webkit, 768, 'dark'],
]) {
  const browser = await engine.launch();
  try {
    const page = await browser.newPage({
      viewport: { width, height: 820 },
      colorScheme,
      hasTouch: width < 800,
      reducedMotion: colorScheme === 'dark' ? 'reduce' : 'no-preference',
    });
    page.setDefaultTimeout(3500);
    const errors = [];
    page.on('pageerror', (err) => errors.push(err));
    await page.goto(pathToFileURL('.local/reading.html').href);
    const button = (name) => page.getByRole('button', { name });
    const dialog = page.locator('dialog');
    const week = button(/^Обзор недели/);
    const draft = page.locator('#draft');
    const daily = page.locator('#daily');
    await week.waitFor();
    await page.screenshot({ path: '.local/reading-' + width + '.png' });
    for (const control of [week, button(/^Обзор месяца/), button(/Год назад/)]) {
      const box = await control.boundingBox();
      assert(box.y + box.height < 820 && box.x >= 0 && box.x + box.width <= width);
    }
    assert(await page.evaluate(() => globalThis.document.documentElement.scrollWidth <= globalThis.innerWidth));
    await daily.fill('Утром был туман');
    if (width < 800) await week.tap();
    else await week.press('Enter');
    await dialog.waitFor();
    assert.equal(await dialog.locator('.day').count(), 6);
    await page.screenshot({ path: '.local/week-' + width + '.png' });
    await page.getByText('Читать дальше').click();
    await button('К черновику').click();
    await draft.fill('Стал замечать цвет воды');
    await page.evaluate(
      () => new Promise((resolve) => globalThis.requestAnimationFrame(() => globalThis.requestAnimationFrame(() => resolve()))),
    );
    const position = await dialog.evaluate((el) => el.scrollTop);
    await page.keyboard.press('Escape');
    await dialog.waitFor({ state: 'hidden' });
    assert.equal(await daily.inputValue(), 'Утром был туман');
    await button(/Год назад/).click();
    assert(await dialog.getByText('Первая вылазка').isVisible());
    await button(/^К «Сегодня»/).click();
    await week.click();
    assert.equal(await draft.inputValue(), 'Стал замечать цвет воды');
    await expect.poll(() => dialog.evaluate((el, y) => Math.abs(el.scrollTop - y), position)).toBeLessThan(3);
    await button('Сохранить обзор').click();
    assert.equal(await week.count(), 0);
    await button(/^Обзор месяца/).click();
    assert.equal(await draft.inputValue(), '');
    await button(/Скрыть ссылку/).click();
    assert.equal(await page.locator('.period').count(), 0);
    await button(/25–31 мая/).click();
    assert(await dialog.getByText('Стал замечать цвет воды').isVisible());
    await button(/^К «Сегодня»/).click();
    assert.equal(await page.locator('select,input[type=checkbox]').count(), 0);
    await page.goto(pathToFileURL('.local/reading.html').href + '?sparse');
    await week.click();
    assert.equal(await dialog.locator('.day').count(), 2);
    await button(/^К «Сегодня»/).click();
    await button('За полгода').click();
    assert(await dialog.getByText(/13 декабря/).isVisible());
    for (const [range, title, first, last] of [
      ['day', '31 мая 2025', false, false],
      ['week', '26 мая – 1 июня 2025', false, true],
      ['month', 'Май 2025', true, false],
    ]) {
      await page.goto(pathToFileURL('.local/reading.html').href + '?memory=' + range);
      await button(/Год назад/).click();
      assert.equal(await dialog.locator('h1').innerText(), title);
      assert(await dialog.getByText('Первая вылазка').isVisible());
      assert.equal(await dialog.getByText('У старого маяка').isVisible(), first);
      assert.equal(await dialog.getByText('Первый день лета').isVisible(), last);
      assert.equal(await dialog.getByText('У лодочной станции').count(), 0);
      assert.equal(await dialog.locator('form,textarea,.review').count(), 0);
      assert.equal(await dialog.getByRole('button', { name: /обзор|черновик/i }).count(), 0);
    }
    assert.deepEqual(errors, []);
    console.log(engine.name(), width, colorScheme, 'OK');
  } finally {
    await browser.close();
  }
}
