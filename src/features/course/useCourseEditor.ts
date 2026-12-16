import { computed, ref, watch, onBeforeUnmount } from 'vue';
import { useAppStore } from '@/stores/app';
import { initialCourse, type CourseText, type CourseVersion } from '@/model/course';
import { editorDraftKey } from '@/model/editorDraft';
import { todayKey } from '@/services/dates';
import { plainCopy } from '@/services/plain';
import { useEditorDraft } from '../editor-drafts/useEditorDraft';
import { setSyncEditorDirty } from '../sync/editing';

export type GoalChange = 'keep' | 'achieved' | 'stopped' | 'replaced';
type Answer = CourseText & { reason: string; change: GoalChange };
function answer(course: CourseText, reason = ''): Answer {
  const { direction, character, focus, protect, goal, criterion, reviewDate } = course;
  return { direction, character, focus, protect, goal, criterion, reviewDate, reason, change: 'keep' };
}
function prepareAnswer(input: Answer, original: CourseText, correct: boolean) {
  const { change, ...fields } = input;
  for (const key of Object.keys(fields) as (keyof typeof fields)[]) {
    fields[key] = fields[key].trim();
  }
  if (change === 'achieved' || change === 'stopped') {
    fields.goal = '';
  }
  if (!fields.goal) {
    fields.criterion = '';
  }
  if (!correct && change === 'keep' && JSON.stringify(answer(fields)) === JSON.stringify(answer(original))) {
    throw new Error('В ориентирах пока нет изменений.');
  }
  if (correct && (change !== 'keep' || Boolean(fields.goal) !== Boolean(original.goal))) {
    throw new Error('Чтобы изменить состав целей, выберите «Пересмотреть ориентиры».');
  }
  if (original.goal && !fields.goal && change === 'keep') {
    throw new Error('Выберите, чем завершилась цель.');
  }
  if (change === 'replaced' && !fields.goal) {
    throw new Error('Введите новую цель.');
  }
  return fields;
}

export function reviseCourse(
  input: Answer,
  previous: CourseVersion | null,
  original: CourseText,
  correct: boolean,
  date: string,
): CourseVersion {
  const fields = prepareAnswer(input, original, correct);
  if (!correct && fields.reviewDate && fields.reviewDate === original.reviewDate && fields.reviewDate <= date) {
    fields.reviewDate = '';
  }
  const updatedAt = new Date().toISOString();
  if (correct && previous) {
    return { ...previous, ...fields, updatedAt };
  }
  const stamp = new Date(Math.max(Date.now(), Date.parse(previous?.createdAt ?? '') + 1 || 0)).toISOString();
  const oldId = previous?.goalId || (original.goal ? crypto.randomUUID() : '');
  let goalId = '';
  if (fields.goal) {
    goalId = oldId && input.change !== 'replaced' ? oldId : crypto.randomUUID();
  }
  return {
    ...fields,
    id: crypto.randomUUID(),
    date,
    createdAt: stamp,
    updatedAt: stamp,
    goalId,
    closedGoal: input.change === 'keep' ? null : { id: oldId, title: original.goal, outcome: input.change },
  };
}

export function useCourseEditor(previous: CourseVersion | null, correct: boolean) {
  const store = useAppStore();
  const expected = ref(plainCopy(previous));
  const original = ref<CourseText>(previous ? plainCopy(previous) : initialCourse(store.settings));
  const start = () => answer(original.value, correct ? expected.value?.reason : '');
  const form = ref(start());
  const value = () => JSON.stringify(form.value);
  const dirty = computed(() => value() !== JSON.stringify(start()));
  const key = computed(() => editorDraftKey(correct ? 'course:fix:' + previous?.id : 'course:revise'));
  const saving = ref(false);
  const error = ref('');
  const draft = useEditorDraft({
    key,
    dirty,
    value,
    baseline: () => JSON.stringify({ expected: expected.value, original: original.value }),
    restore(text, base) {
      const saved = JSON.parse(base);
      const input = JSON.parse(text);
      if (!saved.original || !input || !Object.keys(start()).every((k) => typeof input[k] === 'string')) {
        throw new Error('Повреждён черновик');
      }
      expected.value = saved.expected;
      original.value = saved.original;
      form.value = input;
    },
    reset() {
      form.value = start();
    },
  });
  draft.restore();
  watch(dirty, (v) => setSyncEditorDirty('course', v), { immediate: true, flush: 'sync' });
  onBeforeUnmount(() => setSyncEditorDirty('course', false));
  async function save() {
    if (saving.value) {
      return false;
    }
    saving.value = true;
    error.value = '';
    try {
      const version = reviseCourse(form.value, expected.value, original.value, correct, todayKey());
      await draft.flush();
      if (!draft.currentOwner()) {
        return false;
      }
      await store.saveCourse(version, expected.value, key.value);
      draft.suspended.value = true;
      form.value = start();
      draft.saved();
      draft.suspended.value = false;
      return true;
    } catch (e) {
      error.value =
        e instanceof Error &&
        (e.message.startsWith('Ориентиры') ||
          e.message.startsWith('В ориентирах') ||
          e.message.startsWith('Чтобы') ||
          e.message.startsWith('Выберите') ||
          e.message.startsWith('Введите'))
          ? e.message
          : 'Не удалось сохранить ориентиры. Текст остался в форме.';
      return false;
    } finally {
      saving.value = false;
    }
  }
  async function cancel() {
    if (dirty.value && !window.confirm('Отменить изменения и удалить этот черновик?')) {
      return false;
    }
    if (!(await draft.discard())) {
      return false;
    }
    draft.suspended.value = true;
    form.value = start();
    draft.suspended.value = false;
    return true;
  }
  return { original, form, dirty, saving, error, save, cancel, notice: draft.notice, draftError: draft.error, retry: draft.flush };
}
