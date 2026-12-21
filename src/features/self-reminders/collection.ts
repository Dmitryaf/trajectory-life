import { isActiveReminder, principleGroups, type SelfReminder, type SelfReminderCategory } from '@/model/selfReminder';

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

const groupOptions = [...principleGroups, { value: undefined, label: 'Без группы' }] as const;

export function groupPrinciples(principles: readonly SelfReminder[]) {
  return groupOptions
    .map((group) => ({
      ...group,
      reminders: principles.filter((reminder) => reminder.principleGroup === group.value).sort(compareReminders),
    }))
    .filter((group) => group.reminders.length);
}
