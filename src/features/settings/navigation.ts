export type SettingsGroup = 'daily' | 'data' | 'account';

export const settingsGroups: Array<{ id: SettingsGroup; label: string; hash: string }> = [
  { id: 'daily', label: 'Дневник', hash: 'daily-settings' },
  { id: 'data', label: 'Данные', hash: 'data-settings' },
  { id: 'account', label: 'Аккаунт', hash: 'account-settings' },
];

const dailySectionHashes = new Set([
  'daily-settings',
  'daily-blocks',
  'movement-options',
  'life-areas',
  'context-options',
  'work-settings',
  'nutrition-settings',
]);
const dataSectionHashes = new Set(['data-settings', 'backup-settings', 'cloud-settings']);

export function settingsGroupForHash(hash: string): SettingsGroup | null {
  const id = hash.replace(/^#/, '');
  if (dailySectionHashes.has(id)) {
    return 'daily';
  }
  if (dataSectionHashes.has(id)) {
    return 'data';
  }
  return id === 'account-settings' ? 'account' : null;
}
