<script setup lang="ts">
import { computed, ref } from 'vue';
import ActionButton from '@/shared/ui/actions/ActionButton.vue';
import ClampedText from '@/shared/ui/content/ClampedText.vue';
import AutoGrowTextarea from '@/shared/ui/forms/AutoGrowTextarea.vue';
import ChipGroup from '@/shared/ui/forms/ChipGroup.vue';
import DateInput from '@/shared/ui/forms/DateInput.vue';
import FormCardHeading from '@/shared/ui/forms/FormCardHeading.vue';
import { formatDate } from '@/services/dates';
import { notifyInfo, notifyUnknownError } from '@/services/notifications';
import { useAppStore } from '@/stores/app';
import { resultAreaOptions, unassignedResultArea, type ResultRecord } from '@/types';
import { archiveRangeFromQuery, newJournalDate, useAfterEntryRemoval, useArchiveEntryId } from '../archiveQuery';
import { useArchiveList } from '../useArchiveList';
import ArchiveDateRange from '../ui/ArchiveDateRange.vue';
import ArchiveEntryCard from '../ui/ArchiveEntryCard.vue';
import ArchiveEntryList from '../ui/ArchiveEntryList.vue';
import ArchivePage from '../ui/ArchivePage.vue';
import JournalDraftStatus from '../ui/JournalDraftStatus.vue';
import { useJournalEditor } from '../useJournalEditor';

const store = useAppStore();
const editor = useJournalEditor<ResultRecord>({
  kind: 'result',
  empty: () => ({ kind: undefined, id: undefined, date: newJournalDate(), title: '', note: '', area: unassignedResultArea, createdAt: '' }),
  records: () => store.results,
  titleLimit: 160,
  persist: (record, expected, key) =>
    record.id === undefined
      ? store.addResult({ date: record.date, area: record.area, title: record.title, note: record.note }, key)
      : store.updateResult(record, expected, key),
});
const { title, note, date, area, editingId, saving, titleExpanded, conflict, dirty, drafts, edit, resetForm, save: saveResult } = editor;
const removingIds = ref<number[]>([]);
const archiveRange = archiveRangeFromQuery();
const recentResults = computed(() => [...store.results].sort((a, b) => b.date.localeCompare(a.date)));
const resultOptions = computed(() => [...resultAreaOptions, ...store.settings.customLifeAreaOptions]);
const resultEntryOptions = computed(() => [
  ...resultAreaOptions,
  ...store.settings.customLifeAreaOptions.filter((option) => !option.archived || option.id === area.value),
]);
const {
  filterText,
  filterCategory: filterArea,
  dateFrom,
  dateTo,
  currentPage,
  filteredItems: filteredResults,
  pageCount,
  visibleItems: pagedResults,
} = useArchiveList(recentResults, {
  getSearchText: (result) => `${result.title} ${result.note}`,
  getCategory: (result) => result.area,
  ...archiveRange,
});

const plain = computed(() => store.results.some((item) => item.id === editingId.value && item.kind === 'entry'));
const hasPlain = computed(() => store.results.some((item) => item.kind === 'entry'));
const requestedEntry = useArchiveEntryId();
const afterRemoval = useAfterEntryRemoval();
const visibleResults = computed(() =>
  requestedEntry.value === null ? pagedResults.value : recentResults.value.filter((item) => String(item.id) === requestedEntry.value),
);

async function remove(id?: number) {
  if (id === undefined || removingIds.value.includes(id)) {
    return;
  }
  const entry = store.results.find((r) => r.id === id)?.kind === 'entry';
  if (!window.confirm(entry ? 'Удалить эту запись?' : 'Удалить этот итог?')) {
    return;
  }
  removingIds.value.push(id);
  try {
    await store.removeResult(id);
    if (editingId.value === id) {
      await drafts.discard();
      await editor.reload();
    }
    afterRemoval(id);
    notifyInfo(entry ? 'Запись удалена' : 'Итог удалён');
  } catch (error) {
    notifyUnknownError(error, entry ? 'Не удалось удалить запись' : 'Не удалось удалить итог');
  } finally {
    removingIds.value = removingIds.value.filter((item) => item !== id);
  }
}

function areaMeta(value: ResultRecord['area']) {
  return resultOptions.value.find((option) => option.id === value) ?? { id: value, label: value, icon: '+' };
}

function resultKey(result: ResultRecord) {
  return String(result.id ?? result.createdAt);
}
</script>

<template>
  <ArchivePage
    tone="results"
    :heading-description="hasPlain ? '' : 'Сделанное дело или полученный результат.'"
    archive-eyebrow="Архив"
    :archive-title="hasPlain ? 'Записи и итоги' : 'Итоги'"
    :editing-id="editingId"
    :open-composer="editor.createRequested || dirty || editor.draftOptions.value.length > 0"
    :empty-archive="recentResults.length === 0"
    :count="filteredResults.length"
    :active-filters="Number(filterArea !== 'all') + Number(Boolean(dateFrom || dateTo))"
    :has-items="visibleResults.length > 0"
    :selected-entry="requestedEntry !== null"
    :plain-entry="visibleResults[0]?.kind === 'entry'"
    empty-icon="result"
    :empty-title="recentResults.length ? 'Ничего не найдено' : 'Итогов пока нет'"
    :empty-description="
      recentResults.length ? 'Измените фильтры или диапазон дат.' : 'Здесь можно вспомнить, что получилось и чем закончились ваши попытки.'
    "
  >
    <template #composer>
      <FormCardHeading icon="result" tone="green">
        <div>
          <h2>{{ editingId === null ? 'Добавить итог' : plain ? 'Редактировать запись' : 'Редактировать итог' }}</h2>
          <p v-if="!plain">Здесь есть место и небольшим делам, которые легко забыть.</p>
        </div>
      </FormCardHeading>
      <fieldset :disabled="saving" class="journal-fields">
        <label class="journal-note-label" for="result-note">{{ plain ? 'Текст записи' : 'Что получилось' }}</label>
        <AutoGrowTextarea
          id="result-note"
          v-model="note"
          :rows="4"
          :max-length="2000"
          :placeholder="plain ? 'Текст записи' : 'Разобрал коробку, которая стояла в коридоре с переезда.'"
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
          @click="saveResult()"
        >
          {{ editingId === null ? 'Добавить итог' : plain ? 'Сохранить изменения' : 'Сохранить итог' }}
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
        <DateInput v-model="date" class="journal-date" required :aria-label="plain ? 'Дата записи' : 'Дата итога'" :disabled="saving" />
      </div>
      <fieldset :disabled="saving" class="journal-fields">
        <details
          data-disclosure
          :open="titleExpanded"
          class="journal-title"
          @toggle="titleExpanded = ($event.currentTarget as HTMLDetailsElement).open"
        >
          <summary>Название и область</summary>
          <div class="result-composer__fields">
            <label for="result-title">Название (необязательно)</label>
            <input
              id="result-title"
              v-model="title"
              :disabled="saving"
              type="text"
              maxlength="160"
              :placeholder="plain ? 'Название записи' : 'Что вы сделали или какой результат получили'"
              @keydown.enter.prevent="saveResult()"
            />
          </div>
          <p class="journal-note-label">Область (необязательно)</p>
          <ChipGroup v-model="area" :options="resultEntryOptions" />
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
        <input
          v-model="filterText"
          type="search"
          placeholder="Поиск по записям"
          :aria-label="hasPlain ? 'Поиск по записям' : 'Поиск по итогам'"
        />
      </label>
    </template>
    <template #filters>
      <label class="archive-filter-field">
        <span class="archive-filter-field__label">Область</span>
        <select v-model="filterArea" :aria-label="hasPlain ? 'Область записи' : 'Область итога'">
          <option value="all">Все области</option>
          <option v-for="option in resultOptions" :key="option.id" :value="option.id">{{ option.label }}</option>
        </select>
      </label>
      <ArchiveDateRange v-model:date-from="dateFrom" v-model:date-to="dateTo" context-label="итогов" />
    </template>
    <ArchiveEntryList
      v-model:page="currentPage"
      tone="results"
      :page-count="requestedEntry === null ? pageCount : 1"
      context-label="итогов"
    >
      <ArchiveEntryCard
        v-for="result in visibleResults"
        :id="`journal-result-${result.id}`"
        :key="result.id ?? result.createdAt"
        tone="results"
        :icon="areaMeta(result.area).icon"
        :title="result.title"
        :metadata="`${areaMeta(result.area).label} · ${formatDate(result.date, { day: 'numeric', month: 'short', year: 'numeric' })}`"
      >
        <p v-if="requestedEntry !== null && result.note && result.note !== result.title" class="selected-note">{{ result.note }}</p>
        <ClampedText
          v-else-if="result.note && result.note !== result.title"
          :text="result.note"
          :content-id="`result-note-${resultKey(result)}`"
          text-class="result-item__note"
          tone="result"
        />
        <template #actions>
          <ActionButton
            variant="secondary"
            :aria-label="result.kind === 'entry' ? 'Редактировать запись' : 'Редактировать итог'"
            @click="edit(result)"
            >Редактировать</ActionButton
          >
          <ActionButton
            variant="danger"
            :aria-label="result.kind === 'entry' ? 'Удалить запись' : 'Удалить итог'"
            :disabled="result.id !== undefined && removingIds.includes(result.id)"
            @click="remove(result.id)"
            >Удалить</ActionButton
          >
        </template>
      </ArchiveEntryCard>
    </ArchiveEntryList>
  </ArchivePage>
</template>

<style scoped>
.result-composer__fields {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 10px;
  margin: 14px 0 10px;
}

@media (max-width: 720px) {
  .result-composer__fields {
    grid-template-columns: 1fr;
  }

  .result-composer__fields :deep(.date-input) {
    width: 100%;
  }
}
</style>
