<script setup lang="ts">
import { nextTick } from 'vue';
import EditorDraftNotice from '@/features/editor-drafts/EditorDraftNotice.vue';
import ActionButton from '@/shared/ui/actions/ActionButton.vue';
import WeeklyReadingInvite from './WeeklyReadingInvite.vue';
import ReviewConflictNotice from './ReviewConflictNotice.vue';

const props = defineProps<{
  label: string;
  actions: {
    period: 'week' | 'month';
    saving: boolean;
    result: 'idle' | 'error' | 'saved';
    notice: string;
    draftError: boolean;
    retryDraft: () => Promise<boolean>;
    conflict: boolean;
    save: () => Promise<void>;
    reload: () => void;
    replace: () => Promise<void>;
  };
}>();

async function save(event: MouseEvent) {
  const { actions } = props;
  if (actions.saving || actions.result === 'saved') {
    return;
  }
  // The first review can replace the empty-period guide above the form.
  const button = event.currentTarget as HTMLButtonElement;
  const top = button.getBoundingClientRect().top;
  const scroll = window.scrollY;
  await actions.save();
  await nextTick();
  // A shorter page clamps the scroll position. Leave manual scrolling alone.
  const limit = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
  if (button.isConnected && props.actions.result === 'saved' && window.scrollY === Math.min(scroll, limit)) {
    const shift = Math.round(button.getBoundingClientRect().top - top);
    if (shift !== 0) {
      window.scrollBy({ top: shift, behavior: 'instant' });
    }
  }
}
</script>

<template>
  <ReviewConflictNotice v-if="actions.conflict" :saving="actions.saving" @reload="actions.reload" @replace="actions.replace" />
  <ActionButton
    class="period-review-save"
    :data-state="actions.saving ? 'pending' : actions.result"
    :disabled="actions.conflict"
    :aria-disabled="actions.saving || actions.result === 'saved'"
    :aria-busy="actions.saving"
    @click="save"
  >
    <span :aria-hidden="actions.saving || actions.result !== 'idle'">{{ label }}</span>
    <span :aria-hidden="!actions.saving">Сохраняю…</span>
    <span :aria-hidden="actions.saving || actions.result !== 'error'">Повторить сохранение</span>
    <span :aria-hidden="actions.saving || actions.result !== 'saved'">
      <svg v-if="actions.result === 'saved' && !actions.saving" aria-hidden="true" width="22" height="22" viewBox="0 0 24 24">
        <path pathLength="1" d="M3 13Q7 15 9 20Q15 9 22 4" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" />
      </svg>
      Обзор сохранён
    </span>
  </ActionButton>
  <div class="review-status">
    <EditorDraftNotice :notice="actions.notice" :error="actions.draftError" @retry="actions.retryDraft" />
    <p v-if="actions.result === 'saved' && !actions.notice">Записано на этом устройстве.</p>
  </div>
  <WeeklyReadingInvite v-if="actions.period === 'week' && actions.result === 'saved'" />
</template>

<style scoped>
.review-status {
  min-block-size: 0;
  margin-top: 0;
  color: var(--muted);
  font-size: 14px;
  line-height: 1.5;
}
.review-status :deep(.editor-draft-notice),
.review-status :deep(p) {
  margin: 0;
  line-height: inherit;
  color: inherit;
}
.period-review-save {
  display: inline-grid;
  max-width: 100%;
  place-items: center;
  vertical-align: middle;
}
.period-review-save > span {
  grid-area: 1 / 1;
  display: inline-flex;
  gap: 8px;
  align-items: center;
}
.period-review-save > [aria-hidden='true'] {
  visibility: hidden;
}
.period-review-save[data-state='saved'] {
  cursor: default;
  background: var(--chip-selected-surface);
  color: var(--chip-selected-text);
  box-shadow: inset 0 0 0 1px var(--chip-selected-border);
}
.period-review-save[data-state='error'] {
  background: var(--action-danger-surface);
  color: var(--action-danger-text);
}
@media (prefers-reduced-motion: no-preference) {
  .period-review-save[data-state='saved'] path {
    stroke-dasharray: 1;
    animation: finish-stroke 390ms var(--motion-ease);
  }
  .period-review-save[data-state='saved'] span:last-child {
    animation: set-ink 280ms var(--motion-ease);
  }
}
@keyframes finish-stroke {
  from {
    stroke-dashoffset: 1;
  }
}
@keyframes set-ink {
  from {
    opacity: 0.4;
    transform: translateY(3px);
  }
}
.period-review-save.primary-button {
  margin: 0;
  background: var(--desk-accent);
  color: var(--desk-sheet);
  box-shadow: none;
  border: 0;
  border-radius: 12px;
  min-height: 48px;
}
.period-review-save.primary-button:hover {
  filter: brightness(1.12);
}
.period-review-save.primary-button:focus-visible {
  outline: 2px solid var(--desk-accent);
  outline-offset: 3px;
}
@media (max-width: 850px) {
  .period-review-save.primary-button {
    width: 100%;
  }
}
</style>
