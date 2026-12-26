<script setup lang="ts">
import ActionButton from '@/shared/ui/actions/ActionButton.vue';
import { RouterLink } from 'vue-router';
import ReviewNudge from '@/shared/ui/content/ReviewNudge.vue';
defineEmits<{ dismiss: []; prepare: [] }>();
</script>

<template>
  <ReviewNudge tag="aside" class="ai-analysis-nudge" aria-label="Анализ записей во внешней нейросети">
    <div class="ai-analysis-nudge__copy">
      <strong>Что помогало в трудные дни?</strong>
      <p>Подготовьте записи за неделю. Вставьте их в чат с выбранной нейросетью и получите ответ там.</p>
    </div>
    <div class="ai-analysis-nudge__actions">
      <ActionButton :as="RouterLink" variant="secondary" to="/week#ai-analysis" @click="$emit('prepare')"
        >Записи для чата с нейросетью</ActionButton
      >
      <button class="ai-analysis-nudge__dismiss" type="button" aria-label="Больше не показывать подсказку" @click="$emit('dismiss')">
        Больше не показывать
      </button>
    </div>
  </ReviewNudge>
</template>

<style scoped>
.ai-analysis-nudge {
  --review-nudge-surface: var(--surface);
  --review-nudge-border: var(--line);
  --review-nudge-title: var(--desk-ink);
  --review-nudge-text: var(--text);
  margin: 20px var(--margin) 8px;
  border-radius: 10px;
  flex-wrap: wrap;
}
.ai-analysis-nudge__copy {
  min-width: 0;
  flex: 1 1 270px;
}
.ai-analysis-nudge__actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px 12px;
  min-width: 0;
}
.ai-analysis-nudge .secondary-button {
  text-align: center;
  white-space: normal;
  overflow-wrap: anywhere;
}
.ai-analysis-nudge__dismiss {
  min-height: 44px;
  color: var(--desk-leaf);
  border: 0;
  background: transparent;
  font-size: 0.875rem;
  cursor: pointer;
  padding-inline: 10px;
  border-radius: 8px;
  transition: var(--control-transition);
}
.ai-analysis-nudge__dismiss:is(:hover, :focus-visible) {
  background: var(--desk-wash);
  color: var(--desk-ink);
}
@media (max-width: 720px) {
  .ai-analysis-nudge__copy {
    flex: auto;
  }
  .ai-analysis-nudge__actions {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
