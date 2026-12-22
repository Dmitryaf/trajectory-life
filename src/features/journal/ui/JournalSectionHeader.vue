<script setup lang="ts">
import { RouterLink } from 'vue-router';
import UiIcon from '@/shared/ui/icons/UiIcon.vue';

const sections = {
  results: 'Итоги',
  events: 'События и мысли',
} as const;

defineProps<{
  section: keyof typeof sections;
  title?: string;
  description: string;
}>();
</script>

<template>
  <header class="journal-section-header">
    <RouterLink class="journal-section-header__back" to="/more"><UiIcon name="arrow-left" />Моя история</RouterLink>
    <div class="journal-section-header__heading">
      <h1>{{ title || sections[section] }}</h1>
      <p v-if="description">{{ description }}</p>
    </div>

    <div class="journal-section-header__action"><slot name="action" /></div>
  </header>
</template>

<style scoped>
.journal-section-header {
  display: grid;
  grid-template: 'back back' auto 'heading action' auto / minmax(0, 1fr) auto;
  align-items: center;
  gap: var(--space-group) var(--space-section);
  margin-bottom: var(--space-section);
  padding-inline: 5px;
}
.journal-section-header__back {
  grid-area: back;
  justify-self: start;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-height: 44px;
  color: var(--brand-strong);
  font-weight: 650;
  text-decoration: none;
}
.journal-section-header__back:hover {
  color: var(--accent-dark);
}
.journal-section-header__heading {
  grid-area: heading;
}
.journal-section-header__heading h1 {
  margin: 0 0 4px;
  font-size: 2.375rem;
}
.journal-section-header__heading p {
  margin: 0;
  font-size: 0.875rem;
}
.journal-section-header__action {
  grid-area: action;
  justify-self: end;
}
.journal-section-header__action :deep(button) {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}
@media (max-width: 720px) {
  .journal-section-header {
    grid-template: 'back' 'heading' 'action' / minmax(0, 1fr);
  }
  .journal-section-header__action {
    justify-self: start;
  }
  .journal-section-header__action :deep(button) {
    font-size: 0.875rem;
  }
  .journal-section-header__heading h1 {
    font-size: 1.875rem;
  }
  .journal-section-header__action:empty {
    display: none;
  }
}
</style>
