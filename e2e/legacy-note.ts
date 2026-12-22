import { expect, type Page } from './fixtures';

// Existing journal links still open the saved daily editor, including historical drafts.
export async function openLegacyNote(page: Page) {
  await expect(page.locator('.page--today .checkin-grid')).toBeVisible();
  // Seed the previous format only in the isolated local profile. No new day editor creates this field.
  const day = await page.locator('.entry-date-control input').inputValue();
  await page.evaluate(async (date) => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const req = indexedDB.open('trajectory');
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    try {
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(['dailyEntries', 'dailyEntryDrafts'], 'readwrite');
        tx.oncomplete = () => resolve();
        tx.onabort = () => reject(tx.error);
        const existing = tx.objectStore('dailyEntries').get(date);
        existing.onsuccess = () => {
          if (existing.result?.importantFact || existing.result?.lifeAreas?.length) {
            return;
          }
          const drafts = tx.objectStore('dailyEntryDrafts');
          const draft = drafts.get(date);
          draft.onsuccess = () => {
            if (!draft.result) {
              drafts.add({
                date,
                entry: { ...existing.result, date, importantFact: 'Прежний текст' },
                updatedAt: new Date().toISOString(),
              });
            }
          };
        };
      });
    } finally {
      db.close();
    }
  }, day);
  await page.reload();
  const url = new URL(page.url());
  url.hash = 'day-note';
  await page.goto(url.href);
  await expect(page.locator('#day-note textarea')).toBeVisible();
}
