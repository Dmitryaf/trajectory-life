import type { Locator } from '@playwright/test';
import { expect } from './fixtures';

export async function readCode(panel: Locator) {
  const field = panel.locator('.recovery-code');
  await expect(field).toBeVisible();
  const code = (await field.innerText()).replace(/\s/g, '');
  expect(code).toMatch(/^[a-zA-Z0-9+/]{43}$/);
  return code;
}

export async function confirmSuffix(panel: Locator, code: string) {
  await panel.getByLabel('Последние 4 символа кода').fill(code === 'incorrect' ? '!!!!' : code.slice(-4));
}

export function codeFromPdf(pdf: string) {
  return pdf.match(/BT \/Code 16 Tf 62 636 Td \(([a-zA-Z0-9+/ ]+)\) Tj ET/)?.[1]?.replaceAll(' ', '');
}
