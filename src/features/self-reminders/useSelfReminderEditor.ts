import { computed, onBeforeUnmount, ref, shallowRef, watch } from 'vue';
import { notifyReminderAdded } from '@/features/journal/notifyJournalAdded';
import { editorDraftKey } from '@/model/editorDraft';
import {
  isPrincipleGroup,
  normalizeSelfReminder,
  selfReminderCategories,
  type PrincipleGroup,
  type SelfReminder,
  type SelfReminderText,
} from '@/model/selfReminder';
import { notifySaved, notifyUnknownError } from '@/services/notifications';
import { plainCopy } from '@/services/plain';
import { useAppStore } from '@/stores/app';
import { useEditorDraft } from '../editor-drafts/useEditorDraft';
import { JournalChangedError } from '../journal/version';
import { setSyncEditorDirty } from '../sync/editing';

const editorId = 'self-reminder';
type ReminderForm = Required<Pick<SelfReminderText, 'category' | 'title' | 'text' | 'section'>> & { principleGroup: PrincipleGroup | '' };
const emptyForm: ReminderForm = { category: 'principle', title: '', text: '', section: '', principleGroup: '' };

export function useSelfReminderEditor() {
  const store = useAppStore();
  const open = ref(false);
  const form = ref({ ...emptyForm });
  const source = shallowRef<SelfReminder | null>(null);
  const busy = ref(false);
  const conflict = ref(false);
  const key = computed(() => editorDraftKey(editorId));
  const dirty = computed(() => {
    if (!source.value && !form.value.text && !form.value.title && !form.value.section && !form.value.principleGroup) {
      return false;
    }
    const base = source.value ?? emptyForm;
    return (
      open.value &&
      (form.value.text !== base.text ||
        form.value.category !== base.category ||
        form.value.title !== (base.title ?? '') ||
        form.value.section !== (base.section ?? '') ||
        form.value.principleGroup !== (base.principleGroup ?? ''))
    );
  });
  const drafts = useEditorDraft({
    key,
    dirty,
    value: () => JSON.stringify(form.value),
    baseline: () => JSON.stringify(source.value),
    reset: () => load(null, false),
    restore(value, baseline) {
      const restored = JSON.parse(value) as Partial<ReminderForm>;
      if (
        typeof restored?.text !== 'string' ||
        (restored.title !== undefined && typeof restored.title !== 'string') ||
        (restored.section !== undefined && (typeof restored.section !== 'string' || restored.section.length > 80)) ||
        !restored.category ||
        !selfReminderCategories.some((option) => option.value === restored.category) ||
        (restored.principleGroup !== undefined && restored.principleGroup !== '' && !isPrincipleGroup(restored.principleGroup))
      ) {
        throw new Error('Некорректный черновик напоминания');
      }
      const original: unknown = JSON.parse(baseline);
      source.value = original === null ? null : normalizeSelfReminder(original);
      form.value = {
        category: restored.category,
        title: restored.title ?? '',
        text: restored.text,
        section: restored.section ?? '',
        principleGroup: restored.principleGroup ?? '',
      };
      open.value = true;
    },
  });

  function load(reminder: SelfReminder | null, show = true) {
    source.value = plainCopy(reminder);
    form.value = reminder
      ? {
          category: reminder.category,
          title: reminder.title ?? '',
          text: reminder.text,
          section: reminder.section ?? '',
          principleGroup: reminder.principleGroup ?? '',
        }
      : { ...emptyForm };
    conflict.value = false;
    open.value = show;
    drafts.saved();
  }

  function latest() {
    return store.selfReminders.find((reminder) => reminder.id === source.value?.id) ?? null;
  }

  async function finish(showLatest = false) {
    if (busy.value || (dirty.value && !window.confirm('Закрыть редактор и удалить несохранённый черновик?'))) {
      return;
    }
    busy.value = true;
    try {
      if (await drafts.discard()) {
        const reminder = showLatest ? latest() : null;
        load(reminder, Boolean(reminder));
      }
    } finally {
      busy.value = false;
    }
  }

  async function save(replace = false) {
    if (busy.value || !form.value.text.trim() || (conflict.value && !replace)) {
      return;
    }
    busy.value = true;
    try {
      await drafts.flush();
      if (!drafts.currentOwner()) {
        return;
      }
      drafts.suspended.value = true;
      const input = { ...form.value, principleGroup: form.value.principleGroup || undefined };
      const creating = !source.value;
      const saved = await store.saveSelfReminder(input, replace ? plainCopy(latest()) : source.value, key.value);
      load(null, false);
      if (creating) {
        notifyReminderAdded(saved.id, saved.category === 'question');
      } else {
        notifySaved(saved.category === 'question' ? 'Вопрос обновлён' : 'Принцип обновлён');
      }
      return saved;
    } catch (error) {
      if (error instanceof JournalChangedError) {
        conflict.value = true;
        await store.load().catch(() => undefined);
      } else {
        notifyUnknownError(error, 'Не удалось сохранить запись. Проверьте текст и повторите попытку.');
      }
    } finally {
      drafts.suspended.value = false;
      busy.value = false;
    }
  }

  async function remove(reminder: SelfReminder) {
    const answered = reminder.category === 'question' && store.lifeEvents.some((item) => item.question?.id === reminder.id);
    const prompt = reminder.category === 'question' ? 'Удалить вопрос?' : 'Удалить принцип?';
    if (busy.value || !window.confirm(answered ? 'Удалить вопрос? Ваши ответы вместе с текстом вопроса останутся в мыслях.' : prompt)) {
      return;
    }
    busy.value = true;
    try {
      await store.removeSelfReminder(plainCopy(reminder));
      notifySaved(reminder.category === 'question' ? 'Вопрос удалён' : 'Принцип удалён');
    } catch (error) {
      notifyUnknownError(error, 'Не удалось удалить запись. Обновите список и повторите попытку.');
      if (error instanceof JournalChangedError) {
        await store.load().catch(() => undefined);
      }
    } finally {
      busy.value = false;
    }
  }

  async function move(reminder: SelfReminder, step: -1 | 1) {
    if (busy.value || open.value) {
      return;
    }
    busy.value = true;
    try {
      await store.movePrinciple(reminder, step);
      notifySaved('Порядок принципов изменён');
    } catch (error) {
      if (error instanceof JournalChangedError) {
        await store.load().catch(() => undefined);
        notifyUnknownError(new Error('Список изменился. Проверьте порядок принципов.'), 'Список изменился');
      } else {
        notifyUnknownError(error, 'Не удалось изменить порядок');
      }
    } finally {
      busy.value = false;
    }
  }

  async function updateState(reminder: SelfReminder, patch: Pick<SelfReminderText, 'pinned' | 'archived'>, message: string) {
    if (busy.value || open.value) {
      return;
    }
    busy.value = true;
    try {
      const saved = await store.saveSelfReminder({ ...reminder, ...patch }, plainCopy(reminder));
      notifySaved(message);
      return saved;
    } catch (error) {
      notifyUnknownError(error, 'Не удалось изменить запись. Обновите список.');
      if (error instanceof JournalChangedError) {
        await store.load().catch(() => undefined);
      }
    } finally {
      busy.value = false;
    }
  }

  watch(dirty, (value) => setSyncEditorDirty(editorId, value), { flush: 'sync' });
  onBeforeUnmount(() => setSyncEditorDirty(editorId, false));
  drafts.restore();

  return { open, form, source, busy, conflict, dirty, drafts, load, finish, save, remove, move, updateState };
}
