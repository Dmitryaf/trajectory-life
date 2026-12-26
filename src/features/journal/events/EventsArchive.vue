<script setup lang="ts">
import { computed, ref } from 'vue';
import ActionButton from '@/shared/ui/actions/ActionButton.vue';
import ClampedText from '@/shared/ui/content/ClampedText.vue';
import AutoGrowTextarea from '@/shared/ui/forms/AutoGrowTextarea.vue';
import DateInput from '@/shared/ui/forms/DateInput.vue';
import FormCardHeading from '@/shared/ui/forms/FormCardHeading.vue';
import { formatDate } from '@/services/dates';
import { notifyInfo, notifyUnknownError } from '@/services/notifications';
import { useAppStore } from '@/stores/app';
import { lifeEventTypeOptions, type LifeEventRecord } from '@/types';
import { archiveRangeFromQuery, newJournalDate, useAfterEntryRemoval, useArchiveEntryId } from '../archiveQuery';
import { useArchiveList } from '../useArchiveList';
import ArchiveDateRange from '../ui/ArchiveDateRange.vue';
import ArchiveEntryCard from '../ui/ArchiveEntryCard.vue';
import ArchiveEntryList from '../ui/ArchiveEntryList.vue';
import ArchivePage from '../ui/ArchivePage.vue';
import JournalDraftStatus from '../ui/JournalDraftStatus.vue';
import { useJournalEditor } from '../useJournalEditor';

const store = useAppStore();
const query = new URLSearchParams(window.location.search);
const recall = query.get('create') === '1' ? query.get('recall') : null;
function initialType() {
  if (recall === 'thought') {
    return 'insight';
  }
  return query.get('kind') === 'thought' && query.get('create') === '1' ? 'insight' : 'event';
}
const editor = useJournalEditor<LifeEventRecord>({
  kind: 'event',
  empty: () => ({
    id: undefined,
    date: newJournalDate(),
    title: '',
    note: '',
    type: initialType(),
    question: undefined,
    createdAt: '',
  }),
  records: () => store.lifeEvents,
  titleLimit: 140,
  persist: (record, expected, key) =>
    record.id === undefined
      ? store.addLifeEvent({ date: record.date, type: record.type, title: record.title, note: record.note }, key)
      : store.updateLifeEvent(record, expected, key),
});
const { title, note, date, type, editingId, saving, titleExpanded, conflict, dirty, drafts, edit, resetForm, save: saveEvent } = editor;
const removingIds = ref<number[]>([]);
const archiveRange = archiveRangeFromQuery();

const recentEvents = computed(() =>
  [...store.lifeEvents].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)),
);
const {
  filterText,
  filterCategory: filterType,
  dateFrom,
  dateTo,
  currentPage,
  filteredItems: filteredEvents,
  pageCount,
  visibleItems: pagedEvents,
} = useArchiveList(recentEvents, {
  getSearchText: (event) => `${event.title} ${event.note}`,
  getCategory: (event) => event.type,
  ...archiveRange,
});

const requestedEntry = useArchiveEntryId();
const afterRemoval = useAfterEntryRemoval();
const visibleEvents = computed(() =>
  requestedEntry.value === null ? pagedEvents.value : recentEvents.value.filter((item) => String(item.id) === requestedEntry.value),
);

async function remove(event: LifeEventRecord) {
  const { id } = event;
  const thought = event.type === 'insight';
  if (id === undefined || removingIds.value.includes(id) || !window.confirm(thought ? 'Удалить эту мысль?' : 'Удалить это событие?')) {
    return;
  }
  removingIds.value.push(id);
  try {
    await store.removeLifeEvent(id);
    if (editingId.value === id) {
      await drafts.discard();
      await editor.reload();
    }
    afterRemoval(id);
    notifyInfo(thought ? 'Мысль удалена' : 'Событие удалено');
  } catch (error) {
    notifyUnknownError(error, 'Не удалось удалить событие');
  } finally {
    removingIds.value = removingIds.value.filter((item) => item !== id);
  }
}

function eventMeta(value: LifeEventRecord['type']) {
  return lifeEventTypeOptions.find((option) => option.id === value) ?? lifeEventTypeOptions[0];
}

function eventKey(event: LifeEventRecord) {
  return String(event.id ?? event.createdAt);
}
</script>

<template>
  <ArchivePage
    tone="events"
    heading-description="Важная ситуация, мысль или деталь дня."
    archive-eyebrow="Хронология"
    archive-title="События и мысли"
    :editing-id="editingId"
    :open-composer="editor.createRequested || dirty || editor.draftOptions.value.length > 0"
    :empty-archive="recentEvents.length === 0"
    :count="filteredEvents.length"
    :active-filters="Number(filterType !== 'all') + Number(Boolean(dateFrom || dateTo))"
    :has-items="visibleEvents.length > 0"
    :selected-entry="requestedEntry !== null"
    empty-icon="event"
    :empty-title="recentEvents.length ? 'Ничего не найдено' : 'Записей пока нет'"
    :empty-description="
      recentEvents.length ? 'Измените фильтры или диапазон дат.' : 'Запишите событие или мысль, которую хочется сохранить.'
    "
  >
    <template #composer>
      <FormCardHeading icon="event" tone="amber">
        <div>
          <h2>{{ editingId === null ? 'Добавить запись' : 'Редактировать запись' }}</h2>
        </div>
      </FormCardHeading>
      <fieldset :disabled="saving" class="journal-fields">
        <label class="journal-note-label" for="event-note">{{
          recall && type === 'insight' ? 'Мысль' : recall && type === 'event' ? 'Событие' : 'Событие или мысль'
        }}</label>
        <select
          v-model="type"
          :disabled="!!store.lifeEvents.find((item) => item.id === editingId)?.question"
          aria-label="Тип записи"
          class="journal-kind"
        >
          <option v-for="item in lifeEventTypeOptions" :key="item.id" :value="item.id">{{ item.label }}</option>
        </select>
        <AutoGrowTextarea
          id="event-note"
          v-model="note"
          :rows="4"
          :max-length="2000"
          placeholder="Первый раз за долгое время сходил в бассейн. Надо бы ещё сходить."
          :disabled="saving"
        />
      </fieldset>
      <div class="composer-actions">
        <ActionButton
          variant="primary"
          type="button"
          :disabled="(!title.trim() && !note.trim()) || !date || saving || conflict"
          :busy="saving"
          busy-label="Сохраняю…"
          @click="saveEvent()"
        >
          {{ editingId === null ? 'Добавить запись' : 'Сохранить запись' }}
        </ActionButton>
        <ActionButton
          :style="{ visibility: editingId !== null || dirty ? undefined : 'hidden' }"
          variant="secondary"
          class="composer-cancel"
          type="button"
          :disabled="saving || (editingId === null && !dirty)"
          @click="resetForm"
        >
          {{ editingId === null ? 'Удалить черновик' : 'Отменить редактирование' }}
        </ActionButton>
        <DateInput v-model="date" class="journal-date" required aria-label="Дата события" :disabled="saving" />
      </div>
      <fieldset :disabled="saving" class="journal-fields">
        <details
          data-disclosure
          :open="titleExpanded"
          class="journal-title"
          @toggle="titleExpanded = ($event.currentTarget as HTMLDetailsElement).open"
        >
          <summary>Добавить название</summary>
          <div class="event-composer__fields">
            <label for="event-title">Название (необязательно)</label>
            <input
              id="event-title"
              v-model="title"
              :disabled="saving"
              type="text"
              maxlength="140"
              placeholder="Короткое название"
              @keydown.enter.prevent="saveEvent()"
            />
          </div>
        </details>
      </fieldset>
      <JournalDraftStatus
        :notice="editor.draftNotice.value"
        :error="drafts.error"
        :conflict="conflict"
        :saving="saving"
        :drafts="editor.draftOptions.value"
        @retry="drafts.flush"
        @reload="editor.reload"
        @replace="editor.replace"
        @open="editor.openDraft"
      />
    </template>
    <template #search>
      <label class="archive-filter-field">
        <span class="archive-filter-field__label">Поиск</span>
        <input v-model="filterText" type="search" placeholder="Поиск по событиям" aria-label="Поиск по событиям" />
      </label>
    </template>
    <template #filters>
      <label class="archive-filter-field">
        <span class="archive-filter-field__label">Тип</span>
        <select v-model="filterType" aria-label="Тип события">
          <option value="all">Все типы</option>
          <option v-for="option in lifeEventTypeOptions" :key="option.id" :value="option.id">{{ option.label }}</option>
        </select>
      </label>
      <ArchiveDateRange v-model:date-from="dateFrom" v-model:date-to="dateTo" context-label="событий" />
    </template>
    <ArchiveEntryList
      v-model:page="currentPage"
      tone="events"
      :page-count="requestedEntry === null ? pageCount : 1"
      context-label="событий"
    >
      <ArchiveEntryCard
        v-for="event in visibleEvents"
        :id="`journal-event-${event.id}`"
        :key="eventKey(event)"
        tone="events"
        :icon="eventMeta(event.type).icon"
        :title="event.title"
        :metadata="`${eventMeta(event.type).label} · ${formatDate(event.date, { day: 'numeric', month: 'short', year: 'numeric' })}`"
      >
        <p v-if="event.question" class="answer-context">Вопрос на день ответа · {{ event.question.text }}</p>
        <p v-if="requestedEntry !== null && event.note && event.note !== event.title" class="selected-note">{{ event.note }}</p>
        <ClampedText
          v-else-if="event.note && event.note !== event.title"
          :text="event.note"
          :content-id="`event-note-${eventKey(event)}`"
          text-class="timeline-item__note"
          tone="event"
        />
        <template #actions>
          <ActionButton
            variant="secondary"
            :aria-label="event.type === 'insight' ? 'Редактировать мысль' : 'Редактировать событие'"
            @click="edit(event)"
            >Редактировать</ActionButton
          >
          <ActionButton
            variant="danger"
            :aria-label="event.type === 'insight' ? 'Удалить мысль' : 'Удалить событие'"
            :disabled="event.id !== undefined && removingIds.includes(event.id)"
            @click="remove(event)"
            >Удалить</ActionButton
          >
        </template>
      </ArchiveEntryCard>
    </ArchiveEntryList>
  </ArchivePage>
</template>

<style scoped>
.journal-kind {
  max-width: 100%;
  width: fit-content;
  min-height: 44px;
  margin-block: 4px 10px;
}
.event-composer__fields {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 10px;
  margin: 14px 0 10px;
}

@media (max-width: 720px) {
  .event-composer__fields {
    grid-template-columns: 1fr;
  }
}
</style>
