import { expect, type Page } from './fixtures';

// Existing journal links still open the saved daily editor, including historical drafts.
export async function openLegacyNote(page: Page) {
  await expect(page.locator('.page--today .checkin-grid')).toBeVisible();
  const url = new URL(page.url());
  url.hash = 'day-note';
  await page.goto(url.href);
  await expect(page.locator('#day-note textarea')).toBeVisible();
}
