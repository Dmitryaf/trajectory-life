import { readFile } from 'node:fs/promises';
import type { Locator } from '@playwright/test';
import { expect } from './fixtures';

export async function readCode(panel: Locator) {
  const downloaded = panel.page().waitForEvent('download');
  await panel.getByRole('button', { name: /Скачать памятку/ }).click();
  const pdf = await downloaded;
  const code = codeFromPdf((await readFile(await pdf.path())).toString());
  if (!code || !/^[a-zA-Z0-9+/]{43}$/.test(code)) {
    throw new Error('В PDF отсутствует полный код');
  }
  await expect(panel.getByLabel('Последние 4 символа кода')).toBeVisible();
  return code;
}

export async function confirmSuffix(panel: Locator, code: string) {
  await panel.getByLabel('Последние 4 символа кода').fill(code === 'incorrect' ? '!!!!' : code.slice(-4));
}

export function codeFromPdf(pdf: string) {
  return pdf.match(/BT \/Code 16 Tf 62 636 Td \(([a-zA-Z0-9+/ ]+)\) Tj ET/)?.[1]?.replaceAll(' ', '');
}
