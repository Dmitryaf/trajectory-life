import { computed, inject, onBeforeUnmount, reactive, ref, toRefs, watch } from 'vue';
import { routerKey } from 'vue-router';
import { useAppStore } from '@/stores/app';
import { plainCopy } from '@/services/plain';
import { notifyError, notifySaved, notifyUnknownError } from '@/services/notifications';
import { useEditorDraft } from '../editor-drafts/useEditorDraft';
import { setSyncEditorDirty } from '../sync/editing';
import { notifyJournalAdded } from './notifyJournalAdded';
import { JournalChangedError } from './version';
import { editorDraftKey, isOwnEditorDraft, logicalEditorDraftKey, makeDraftId } from '@/model/editorDraft';

type Record = { id?: number; date: string; title: string; note: string; createdAt: string };
let nextEditor = 0;
export function useJournalEditor<T extends Record>(options: {
  kind: 'result' | 'event';
  empty: () => T;
  records: () => T[];
  persist: (record: T, expected: T | null, key: string) => Promise<number | void>;
  titleLimit: number;
}) {
  const store = useAppStore();
  const form = reactive(options.empty()) as T;
  const editingId = computed(() => form.id ?? null);
  const alternateKey = ref('');
  const router = inject(routerKey, null);
  const query = new URLSearchParams(window.location.search);
  const createRequested = query.get('create') === '1';
  const recall = createRequested ? query.get('recall') : null;
  const fromMemory = options.kind === 'result' ? recall === 'result' : recall === 'thought' || recall === 'event';
  const kind = query.get('kind');
  const quick = createRequested && options.kind === 'event' && kind === 'thought';
  const scopedKind = fromMemory ? recall : kind;
  const newKey = fromMemory || quick ? `new:${scopedKind}:${form.date}` : 'new';
  const key = computed(() => alternateKey.value || editorDraftKey(`${options.kind}:${editingId.value ?? newKey}`));
  const source = computed(() => options.records().find((item) => item.id === editingId.value));
  const baseline = ref('');
  let expected: T | null = null;
  const dirty = computed(() => JSON.stringify(form) !== baseline.value);
  const saving = ref(false);
  const switching = ref(false);
  const titleExpanded = ref(false);
  const busy = computed(() => saving.value || switching.value);
  const conflict = ref(false);
  const editorId = `journal:${++nextEditor}`;
  const drafts = useEditorDraft({
    reset: () => load(source.value),
    key,
    dirty,
    value: () => JSON.stringify(form),
    baseline: () => JSON.stringify(expected),
    restore(value, original) {
      const restored = JSON.parse(value) as T;
      if (typeof restored.title !== 'string' || typeof restored.note !== 'string' || restored.id !== form.id) {
        throw new Error('Invalid draft');
      }
      expected = JSON.parse(original) as T | null;
      Object.assign(form, restored);
    },
  });
  const draftNotice = computed(() => {
    if (drafts.error.value) {
      return drafts.notice.value;
    }
    return drafts.restored.value ? 'Восстановлен черновик с этого устройства.' : 'Черновик сохраняется на этом устройстве.';
  });
  const draftOptions = computed(() =>
    store.editorDrafts
      .filter((item) => item.key.startsWith(`${options.kind}:`) && item.key !== key.value)
      .map((item) => {
        try {
          const value = JSON.parse(item.value) as T;
          const label = (value.title || value.note || value.date).slice(0, 80);
          return { key: item.key, label: isOwnEditorDraft(item.key) ? label : `Открыть копию: ${label}` };
        } catch {
          return { key: item.key, label: 'Черновик записи' };
        }
      }),
  );
  function load(record?: T, draftKey?: string) {
    drafts.suspended.value = true;
    expected = record ? plainCopy(record) : null;
    Object.assign(form, options.empty(), record ? plainCopy(record) : {}, { id: record?.id });
    alternateKey.value = '';
    if (draftKey && draftKey !== key.value) {
      alternateKey.value = isOwnEditorDraft(draftKey) ? draftKey : `${key.value}:${makeDraftId()}`;
    }
    baseline.value = JSON.stringify(form);
    drafts.suspended.value = false;
    drafts.restore(draftKey);
    titleExpanded.value = Boolean(form.title) || form.id !== undefined;
    conflict.value = dirty.value && JSON.stringify(source.value ?? null) !== JSON.stringify(expected);
  }
  async function edit(record: T) {
    if (busy.value) {
      return;
    }
    switching.value = true;
    try {
      if (await drafts.beforeLeave()) {
        load(record);
      }
    } finally {
      switching.value = false;
    }
  }
  async function openDraft(draftKey: string) {
    if (busy.value) {
      return;
    }
    switching.value = true;
    try {
      if (!(await drafts.beforeLeave())) {
        return;
      }
      const idKey = logicalEditorDraftKey(draftKey).split(':')[1];
      if (idKey === 'new') {
        load(undefined, draftKey);
        return;
      }
      const id = Number(idKey);
      const existing = options.records().find((item) => item.id === id);
      const draft = store.editorDraftByKey(draftKey);
      if (existing) {
        load(existing, draftKey);
      } else if (draft) {
        try {
          load({ ...options.empty(), ...JSON.parse(draft.baseline), id }, draftKey);
        } catch {
          notifyUnknownError(new Error('Повреждён черновик'), 'Не удалось открыть черновик');
        }
      }
    } finally {
      switching.value = false;
    }
  }
  async function resetForm() {
    if (busy.value || (dirty.value && !window.confirm('Удалить несохранённый черновик этой записи?'))) {
      return;
    }
    if (await drafts.discard()) {
      load();
    }
  }
  async function reload() {
    if (busy.value || !(await drafts.discard())) {
      return;
    }
    load(source.value);
  }
  function confirmSave(record: T, createdId: number | void) {
    const kind = 'type' in record && record.type === 'insight' ? 'thought' : options.kind;
    if (record.id === undefined) {
      notifyJournalAdded(kind, record.date, typeof createdId === 'number' ? createdId : undefined);
      return;
    }
    const updated = { thought: 'Мысль обновлена', event: 'Событие обновлено', result: 'Итог обновлён' };
    notifySaved('kind' in record && record.kind === 'entry' ? 'Запись обновлена' : updated[kind]);
  }

  function memoryDate(record: T) {
    return fromMemory && record.id === undefined && !alternateKey.value ? record.date : '';
  }
  async function returnToMemory(date: string, origin: import('vue-router').RouteLocationNormalizedLoaded | undefined) {
    if (date && !dirty.value && drafts.currentOwner() && router && origin === router.currentRoute.value) {
      await router.replace({ path: '/today', query: { 'first-use': 'remember', date } });
    }
  }

  function titleForSave(record: T) {
    const preview = (text: string) => text.trim().replace(/\s+/g, ' ').slice(0, options.titleLimit);
    const generated =
      'kind' in record && record.kind === 'entry' && expected && record.title === expected.title && record.title === preview(expected.note);
    if (generated && record.note.trim()) {
      return preview(record.note);
    }
    return record.title.trim() || preview(record.note);
  }

  async function save(replace = false) {
    if (busy.value || (!form.title.trim() && !form.note.trim()) || (conflict.value && !replace)) {
      return;
    }
    if (!form.date) {
      notifyError(options.kind === 'result' ? 'Укажите дату итога' : 'Укажите дату события');
      return;
    }
    const origin = router?.currentRoute.value;
    let returnDate = '';
    saving.value = true;
    await drafts.flush();
    if (!drafts.currentOwner()) {
      saving.value = false;
      return;
    }
    drafts.suspended.value = true;
    const originalKey = key.value;
    const originalValue = JSON.stringify(form);
    const record = plainCopy(form);
    record.title = titleForSave(record);
    record.note = record.note.trim();
    try {
      const createdId = await options.persist(record, replace ? plainCopy(source.value ?? null) : expected, originalKey);
      // Do not discard text entered while an asynchronous save was in progress.
      if (JSON.stringify(form) === originalValue) {
        returnDate = memoryDate(record);
        drafts.saved();
        load();
      } else {
        expected = plainCopy(source.value ?? record);
        baseline.value = JSON.stringify(record);
      }
      confirmSave(record, createdId);
    } catch (error) {
      if (error instanceof JournalChangedError) {
        conflict.value = true;
        try {
          await store.load();
        } catch {
          /* The form still holds the user's text. */
        }
      } else {
        notifyUnknownError(error, 'Не удалось сохранить запись');
      }
    } finally {
      saving.value = false;
      drafts.suspended.value = false;
      await drafts.flush();
    }
    await returnToMemory(returnDate, origin);
  }
  watch(
    source,
    () => {
      if (saving.value) {
        return;
      }
      if (!dirty.value) {
        load(source.value);
      } else {
        conflict.value = JSON.stringify(source.value ?? null) !== JSON.stringify(expected);
      }
    },
    { deep: true },
  );
  watch(dirty, (value) => setSyncEditorDirty(editorId, value), { flush: 'sync' });
  onBeforeUnmount(() => setSyncEditorDirty(editorId, false));
  load();
  const latest = [...store.editorDrafts]
    .filter((item) => item.key.startsWith(`${options.kind}:`) && isOwnEditorDraft(item.key))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0];
  if (
    !fromMemory &&
    !quick &&
    !query.has('entry') &&
    latest &&
    latest.key !== key.value &&
    (!createRequested || logicalEditorDraftKey(latest.key) === `${options.kind}:new`)
  ) {
    void openDraft(latest.key);
  }
  return {
    ...toRefs(form),
    editingId,
    saving: busy,
    titleExpanded,
    conflict,
    dirty,
    drafts: reactive(drafts),
    draftNotice,
    draftOptions,
    createRequested,
    edit,
    openDraft,
    resetForm,
    reload,
    save,
    replace: () => save(true),
  };
}
