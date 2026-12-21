const prefix = 'trajectory:protection-offer:';
const day = 86400000;

export function clearProtectionOffer(owner: string) {
  try {
    localStorage.removeItem(prefix + owner);
  } catch {
    // Optional hints must not prevent account removal.
  }
}

export function deferProtectionOffer(owner: string, encrypted: boolean, never: boolean, now = Date.now()) {
  try {
    localStorage.setItem(prefix + owner, (encrypted ? 'backup:' : 'cloud:') + (never ? 'never' : now + 30 * day));
  } catch {
    // Dismiss for this view even if the preference cannot be stored.
  }
}

// Called once on entry, never while rendering or on each keystroke.
export function claimProtectionOffer(owner: string, encrypted: boolean, now = Date.now()) {
  if (!owner || owner === 'local') {
    return false;
  }
  try {
    const saved = localStorage.getItem(prefix + owner);
    if (encrypted && !saved?.startsWith('backup:')) {
      localStorage.setItem(prefix + owner, 'backup:' + (now + 7 * day));
      return false;
    }
    const next = saved?.split(':')[1];
    if (next === 'never' || Number(next) > now) {
      return false;
    }
    deferProtectionOffer(owner, encrypted, false, now);
    return true;
  } catch {
    return false;
  }
}
