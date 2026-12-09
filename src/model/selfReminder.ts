export const selfReminderCategories = [
  { value: 'principle', label: 'Принципы', placeholder: 'Чем вы хотите руководствоваться?' },
  { value: 'question', label: 'Вопросы к себе', placeholder: 'Какой вопрос стоит время от времени задавать себе?' },
  { value: 'lesson', label: 'Уроки прошлого', placeholder: 'Что произошло? Какой вывод пригодится в похожей ситуации?' },
] as const;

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

function normalizeReminderProperties(record: Record<string, unknown>, principle: boolean) {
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
    ...(principle && principleGroup ? { principleGroup } : {}),
    ...(principle && pinned ? { pinned } : {}),
    ...(archived ? { archived } : {}),
    ...(order !== undefined ? { order } : {}),
  };
}
