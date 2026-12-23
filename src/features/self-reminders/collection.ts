import { isActiveReminder, type SelfReminder, type SelfReminderCategory } from '@/model/selfReminder';

export function compareReminders(left: SelfReminder, right: SelfReminder): number {
  const unordered = Number.POSITIVE_INFINITY;
  return (
    Number(Boolean(right.pinned)) - Number(Boolean(left.pinned)) ||
    (left.order ?? unordered) - (right.order ?? unordered) ||
    right.createdAt.localeCompare(left.createdAt) ||
    left.id.localeCompare(right.id)
  );
}

export function activeReminders(reminders: readonly SelfReminder[], category?: SelfReminderCategory): SelfReminder[] {
  return reminders.filter((reminder) => isActiveReminder(reminder) && (!category || reminder.category === category)).sort(compareReminders);
}

export function principlePeers(reminders: readonly SelfReminder[], pinned: boolean, section?: string) {
  return activeReminders(reminders, 'principle').filter((item) => Boolean(item.pinned) === pinned && item.section === section);
}
