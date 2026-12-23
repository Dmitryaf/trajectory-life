export const selfReminderCategories = [
  { value: 'principle', label: 'Принципы', placeholder: 'Не оценивай свою жизнь по отдельным дням.' },
  {
    value: 'question',
    label: 'Вопросы к себе',
    placeholder: 'Насколько востребованы мои знания и в каком направлении мне стоит развиваться?',
  },
  // Older exports and drafts can still carry this value. Keep the original text and type on round-trip.
  { value: 'lesson', label: 'Прежние записи', placeholder: '' },
] as const;

export const editableCategories = selfReminderCategories.filter((item) => item.value !== 'lesson');
export type SelfReminderCategory = (typeof selfReminderCategories)[number]['value'];
export const principleGroups = [
  { value: 'foundation', label: 'Основополагающие принципы' },
  { value: 'practice', label: 'Принципы повседневной жизни' },
  { value: 'foresight', label: 'Принципы предусмотрительности' },
] as const;
export type PrincipleGroup = (typeof principleGroups)[number]['value'];
export type SelfReminderText = {
  category: SelfReminderCategory;
  title?: string;
  text: string;
  section?: string;
  principleGroup?: PrincipleGroup;
  pinned?: boolean;
  archived?: boolean;
  order?: number;
};
export type SelfReminder = SelfReminderText & { id: string; createdAt: string };

export function isPrincipleGroup(value: unknown): value is PrincipleGroup {
  return principleGroups.some((group) => group.value === value);
}

export function isActiveReminder(reminder: SelfReminder): boolean {
  return !reminder.archived;
}

export function normalizeSelfReminder(value: unknown): SelfReminder {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error('Некорректная запись в напоминаниях себе');
  }
  const record = value as Record<string, unknown>;
  const { id, category, title, text, createdAt } = record;
  const categoryOption = selfReminderCategories.find((option) => option.value === category);
  const timestamp = typeof createdAt === 'string' ? Date.parse(createdAt) : NaN;
  if (typeof id !== 'string' || !id.trim() || !categoryOption || typeof text !== 'string' || !text.trim() || !Number.isFinite(timestamp)) {
    throw new Error('Некорректная запись в напоминаниях себе');
  }
  if (title !== undefined && typeof title !== 'string') {
    throw new Error('Некорректный заголовок напоминания');
  }
  const heading = title?.trim();
  return {
    id: id.trim(),
    category: categoryOption.value,
    text: text.trim(),
    createdAt: new Date(timestamp).toISOString(),
    ...(heading ? { title: heading } : {}),
    ...normalizeReminderProperties(record, categoryOption.value === 'principle'),
  };
}

function normalizeSection(value: unknown) {
  if (value === undefined) {
    return '';
  }
  if (typeof value !== 'string' || value.length > 80) {
    throw new Error('Некорректное название раздела');
  }
  return value.trim();
}

function normalizeReminderProperties(record: Record<string, unknown>, principle: boolean) {
  const section = normalizeSection(record.section);
  const { principleGroup, pinned, archived, order } = record;
  if (
    (principleGroup !== undefined && !isPrincipleGroup(principleGroup)) ||
    (pinned !== undefined && typeof pinned !== 'boolean') ||
    (archived !== undefined && typeof archived !== 'boolean') ||
    (order !== undefined && (typeof order !== 'number' || !Number.isSafeInteger(order) || order < 0))
  ) {
    throw new Error('Некорректные свойства напоминания');
  }
  return {
    ...(principle && section ? { section } : {}),
    ...(principle && principleGroup ? { principleGroup } : {}),
    ...(principle && pinned ? { pinned } : {}),
    ...(archived ? { archived } : {}),
    ...(order !== undefined ? { order } : {}),
  };
}
