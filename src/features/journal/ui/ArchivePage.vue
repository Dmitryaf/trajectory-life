<script setup lang="ts">
import { RouterLink } from 'vue-router';
import { computed, nextTick, ref, watch } from 'vue';
import UiIcon from '@/shared/ui/icons/UiIcon.vue';
import type { UiIconName } from '@/shared/ui/icons/icons';
import SurfaceCard from '@/shared/ui/layout/SurfaceCard.vue';
import SectionHeading from '@/shared/ui/layout/SectionHeading.vue';
import PageShell from '@/shared/ui/layout/PageShell.vue';
import EyebrowText from '@/shared/ui/typography/EyebrowText.vue';
import ActionButton from '@/shared/ui/actions/ActionButton.vue';
import JournalSectionHeader from './JournalSectionHeader.vue';

const props = defineProps<{
  tone: 'results' | 'events';
  editingId: number | null;
  emptyArchive: boolean;
  openComposer?: boolean;
  headingDescription: string;
  archiveEyebrow: string;
  archiveTitle: string;
  count: number;
  activeFilters: number;
  hasItems: boolean;
  selectedEntry?: boolean;
  plainEntry?: boolean;
  emptyIcon: UiIconName;
  emptyTitle: string;
  emptyDescription: string;
}>();
const selectedEditing = computed(() => props.selectedEntry && props.editingId !== null);
const composer = ref<HTMLElement | null>(null);
const filtersOpen = ref(false);
const composerOpen = ref(props.editingId !== null || Boolean(props.openComposer));

async function toggleComposer() {
  composerOpen.value = !composerOpen.value;
  if (composerOpen.value) {
    await nextTick();
    composer.value?.querySelector('textarea')?.focus();
  }
}

watch(
  () => props.openComposer,
  (open) => {
    if (open) {
      composerOpen.value = true;
    }
  },
);
let returnFocus: HTMLElement | null = null;
watch(
  () => props.editingId,
  async (id, previousId) => {
    if (id === null) {
      composerOpen.value = Boolean(props.openComposer);
      if (previousId !== null && returnFocus?.isConnected) {
        const target = returnFocus;
        await nextTick();
        if (target.isConnected) {
          target.focus({ preventScroll: true });
          target.scrollIntoView({ block: 'nearest' });
        }
      }
      return;
    }
    composerOpen.value = true;
    returnFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    await nextTick();
    if (props.editingId === id) {
      const text = composer.value?.querySelector<HTMLTextAreaElement>('textarea');
      const heading = composer.value?.querySelector<HTMLInputElement>('input[type="text"]');
      const title = text?.value || !heading?.value ? text : heading;
      title?.focus({ preventScroll: true });
      title?.scrollIntoView({ block: 'center', behavior: 'instant' });
    }
  },
);
</script>

<template>
  <PageShell inner class="page--archive" :class="`page--${tone}`">
    <JournalSectionHeader :title="tone === 'results' ? archiveTitle : undefined" :section="tone" :description="headingDescription">
      <template #action>
        <ActionButton
          v-if="!selectedEntry && (editingId !== null || openComposer)"
          :variant="composerOpen ? 'secondary' : 'primary'"
          :aria-expanded="composerOpen"
          :aria-controls="`archive-editor-${tone}`"
          @click="toggleComposer"
        >
          <span v-if="!composerOpen" aria-hidden="true">+</span>
          {{ composerOpen ? 'Свернуть форму' : tone === 'results' ? 'Добавить итог' : 'Добавить событие или мысль' }}
        </ActionButton>
      </template>
    </JournalSectionHeader>
    <div v-show="composerOpen && (!selectedEntry || editingId !== null)" :id="`archive-editor-${tone}`" ref="composer" class="archive-add">
      <SurfaceCard kind="form" class="result-composer archive-composer" :class="`archive-composer--${tone}`">
        <slot name="composer"></slot>
      </SurfaceCard>
    </div>

    <section class="archive-panel">
      <SectionHeading v-show="!selectedEditing">
        <div>
          <EyebrowText>{{ archiveEyebrow }}</EyebrowText>
          <h2>{{ selectedEntry ? 'Выбранная запись' : archiveTitle }}</h2>
        </div>
        <span v-if="!selectedEntry" class="archive-count">{{ count }}</span>
      </SectionHeading>
      <div v-if="!selectedEntry" class="archive-filters">
        <slot name="search"></slot>
        <ActionButton
          type="button"
          variant="secondary"
          class="archive-filter-toggle"
          :aria-expanded="filtersOpen"
          :aria-controls="`archive-filters-${tone}`"
          @click="filtersOpen = !filtersOpen"
        >
          Фильтры{{ activeFilters ? ` (${activeFilters})` : '' }}
        </ActionButton>
        <div :id="`archive-filters-${tone}`" class="archive-extra-filters" :class="{ 'archive-extra-filters--open': filtersOpen }">
          <slot name="filters"></slot>
        </div>
      </div>
      <div v-if="hasItems" v-show="!selectedEditing"><slot /></div>
      <div v-else class="archive-empty">
        <span><UiIcon :name="emptyIcon" /></span>
        <h3>{{ selectedEntry ? 'Запись не найдена' : emptyTitle }}</h3>
        <p>{{ selectedEntry ? 'Возможно, её уже удалили.' : emptyDescription }}</p>
      </div>
      <RouterLink v-if="selectedEntry && plainEntry" class="archive-show-all" to="/more?kind=day">Все записи дня</RouterLink>
      <RouterLink
        v-else-if="selectedEntry"
        class="archive-show-all"
        :to="{ path: '/more', query: { kind: tone === 'results' ? 'result' : 'event' } }"
        >{{ tone === 'results' ? 'Все итоги' : 'Все события' }}</RouterLink
      >
    </section>
  </PageShell>
</template>

<style scoped>
:deep(.journal-fields) {
  margin: 0;
  padding: 0;
  border: 0;
  min-width: 0;
}
:deep(.journal-fields textarea) {
  display: block;
}
:deep(.journal-title[open]:focus-within)::details-content {
  transition: none;
}
:deep(.journal-title) {
  margin-block: 12px;
}
:deep(.journal-title > summary) {
  cursor: pointer;
  min-height: 32px;
  padding-block: 6px;
}
:deep(.journal-date) {
  max-width: 210px;
  margin: 0;
}
:deep(.journal-note-label) {
  display: block;
  margin-bottom: 6px;
  font-weight: 700;
}

.archive-show-all {
  display: inline-flex;
  align-items: center;
  min-height: 44px;
  color: var(--brand-strong);
  font-weight: 650;
  padding: 8px 12px;
  border-radius: 12px;
  background: var(--action-secondary-surface);
  text-decoration: none;
}
.archive-show-all:hover {
  background: var(--action-secondary-hover-surface);
}
.archive-add {
  animation: content-in var(--motion-content) var(--motion-ease);
}
.archive-composer {
  position: relative;
  margin-bottom: 16px;
  padding: 20px 22px;
  border-radius: 6px;
  background: var(--surface);
  box-shadow: 0 3px 8px var(--desk-shadow);
}
:deep(.composer-actions) {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  gap: 12px;
  margin-top: 16px;
}
:deep(.archive-composer .form-card__heading) {
  margin-bottom: 16px;
}
.archive-panel {
  padding: 16px 6px;
  border-top: 1px solid var(--desk-rule);
}
.archive-panel > .section-heading {
  padding-bottom: 12px;
  border-bottom: 1px solid var(--archive-group-divider);
}
.archive-count {
  min-width: 32px;
  height: 32px;
  display: grid;
  place-items: center;
  border-radius: 999px;
  background: var(--archive-result-badge-surface);
  color: var(--archive-result-badge-text);
  font-weight: 750;
}
.page--events .archive-count {
  background: var(--archive-event-surface-end);
  color: var(--archive-event-badge-text);
}
.archive-filters {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  align-items: start;
  margin-bottom: 14px;
  padding-block: 4px;
}
.archive-filters > :deep(.archive-filter-field) {
  flex: 1.35 1 220px;
}
.archive-extra-filters > :deep(.archive-filter-field) {
  flex: 0.9 1 170px;
}
.archive-extra-filters {
  display: contents;
}
.archive-filter-toggle {
  display: none;
}
:deep(.archive-filter-field) {
  width: 100%;
  min-width: 0;
  display: grid;
  grid-template-rows: auto 48px;
  gap: 6px;
}
:deep(.archive-filter-field__label) {
  color: var(--archive-date-label);
  font-size: 12px;
  font-weight: 700;
  line-height: 1.25;
}
:deep(.archive-filter-field > input),
:deep(.archive-filter-field > select) {
  min-width: 0;
  height: 48px;
}
.archive-empty {
  padding: 34px 22px;
  border-block: 1px solid var(--desk-rule);
  background: var(--desk-wash);
  color: var(--muted);
  text-align: center;
}
.archive-empty > span {
  color: var(--accent-dark);
  font-size: 30px;
}
.archive-empty h3 {
  margin: 10px 0 5px;
  color: var(--text);
}
.archive-empty p {
  margin-bottom: 0;
}
:deep(.archive-list-enter-active),
:deep(.archive-list-leave-active),
:deep(.archive-list-move) {
  transition:
    opacity var(--motion-base) var(--motion-ease),
    transform var(--motion-base) var(--motion-ease);
}
:deep(.archive-list-enter-from),
:deep(.archive-list-leave-to) {
  opacity: 0;
  transform: translateY(-3px);
}
:deep(.archive-list-leave-active) {
  position: absolute;
  width: 100%;
}
@media (max-width: 1023px) {
  .archive-filters {
    display: grid;
    grid-template-columns: 1fr 1fr;
  }
}
@media (max-width: 720px) {
  .archive-composer {
    padding: 14px;
  }
}
@media (max-width: 520px) {
  .archive-filters {
    grid-template-columns: minmax(0, 1fr) auto;
    align-items: end;
  }
  .archive-filter-toggle {
    display: inline-flex;
    min-height: 48px;
    padding-inline: 10px;
  }
  .archive-extra-filters {
    display: none;
    grid-column: 1 / -1;
    min-width: 0;
    gap: 10px;
  }
  .archive-extra-filters--open {
    display: grid;
    animation: content-in var(--motion-content) var(--motion-ease);
  }
  .archive-extra-filters > :deep(*) {
    grid-column: 1;
  }
  .archive-extra-filters > :deep(.archive-filter__all-time) {
    justify-self: start;
  }
}
</style>
