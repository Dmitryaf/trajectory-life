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

// Reproduce a line saved before the Today type controls were retired.
export async function restoreTypedLine(page: Page, kind: 'result' | 'event' | 'thought') {
  await expect(page.locator('.line-status')).toContainText('Черновик сохранён');
  await page.evaluate(
    (type) =>
      new Promise<void>((resolve, reject) => {
        const request = indexedDB.open('trajectory');
        request.onerror = () => reject(request.error);
        request.onsuccess = () => {
          const db = request.result;
          const tx = db.transaction('editorDrafts', 'readwrite');
          const table = tx.objectStore('editorDrafts');
          const rows = table.getAll();
          rows.onsuccess = () => {
            const row = rows.result.find((item) => item.key.startsWith('line:'));
            if (!row) {
              tx.abort();
              return;
            }
            row.value = JSON.stringify({ ...JSON.parse(row.value), kind: type });
            table.put(row);
          };
          tx.oncomplete = () => {
            db.close();
            resolve();
          };
          tx.onabort = () => {
            db.close();
            reject(tx.error);
          };
        };
      }),
    kind,
  );
  await page.reload();
  await expect(page.locator('.previous-kind')).toBeVisible();
}
