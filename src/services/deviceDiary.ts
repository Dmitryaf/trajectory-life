// The document chooses one database before the first store or SDK is created.
// Crossing the boundary always uses a full navigation, never an auth fallback.
export const devicePath = typeof window !== 'undefined' && window.location.pathname.startsWith('/device/');
const marker = 'trajectory:device-diary:enabled';
export function hasConfiguredEntry(url: string | undefined, key: string | undefined) {
  if (!url || !key?.trim()) {
    return false;
  }
  try {
    const target = new URL(url);
    return target.protocol === 'https:' || (target.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(target.hostname));
  } catch {
    return false;
  }
}
export const deviceAvailable = hasConfiguredEntry(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_ANON_KEY);
export const deviceDiary = devicePath && deviceAvailable;

export function alreadyStarted() {
  try {
    return localStorage.getItem(marker) === '1';
  } catch {
    return false;
  }
}
export function rememberDeviceChoice() {
  if (!deviceDiary) {
    return;
  }
  try {
    localStorage.setItem(marker, '1');
  } catch {
    /* The choice will be prompted again at next launch. */
  }
}

const backupOffer = 'trajectory:device-diary:backup-offer';
export function recordDeviceUse() {
  if (!deviceDiary) {
    return;
  }
  try {
    if (!localStorage.getItem(backupOffer)) {
      localStorage.setItem(backupOffer, String(Date.now()));
    }
  } catch {
    /* Optional local hint. */
  }
}
export function backupOfferDue() {
  if (!deviceDiary) {
    return false;
  }
  try {
    const start = Number(localStorage.getItem(backupOffer));
    return start > 0 && Date.now() - start >= 30 * 86400000;
  } catch {
    return false;
  }
}
export function dismissBackupOffer() {
  if (!deviceDiary) {
    return;
  }
  try {
    localStorage.setItem(backupOffer, 'done');
  } catch {
    /* Storage may be unavailable. */
  }
}
