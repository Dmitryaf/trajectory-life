<script setup lang="ts">
import ActionButton from '@/shared/ui/actions/ActionButton.vue';
import { RouterLink } from 'vue-router';
import ReviewNudge from '@/shared/ui/content/ReviewNudge.vue';
defineEmits<{ dismiss: []; prepare: [] }>();
</script>

<template>
  <ReviewNudge tag="aside" class="ai-analysis-nudge" aria-label="Анализ записей во внешней нейросети">
    <div class="ai-analysis-nudge__copy">
      <strong>Разобрать записи в нейросети</strong>
      <p>Скачайте файл за неделю и приложите его к чату вместе с инструкцией.</p>
    </div>
    <div class="ai-analysis-nudge__actions">
      <ActionButton :as="RouterLink" variant="secondary" to="/week#ai-analysis" @click="$emit('prepare')">Подготовить разбор</ActionButton>
      <button class="ai-analysis-nudge__dismiss" type="button" aria-label="Больше не показывать подсказку" @click="$emit('dismiss')">
        Больше не показывать
      </button>
    </div>
  </ReviewNudge>
</template>

<style scoped>
.ai-analysis-nudge {
  flex-wrap: wrap;
}
.ai-analysis-nudge__copy {
  min-width: 0;
  flex: 1 1 300px;
}
.ai-analysis-nudge__actions {
  display: grid;
  min-width: 0;
  max-width: 100%;
  flex: 0 0 min(300px, 38%);
  gap: 8px;
}
.ai-analysis-nudge .secondary-button {
  min-width: 0;
  white-space: normal;
  overflow-wrap: anywhere;
}
.ai-analysis-nudge__dismiss {
  border: 0;
  background: transparent;
}

@media (max-width: 720px) {
  .ai-analysis-nudge {
    gap: 16px;
  }
  .ai-analysis-nudge__actions {
    width: 100%;
    min-width: 0;
    flex-basis: auto;
  }
  .ai-analysis-nudge .secondary-button {
    width: 100%;
    min-width: 0;
    text-align: center;
    white-space: normal;
  }
}
</style>
