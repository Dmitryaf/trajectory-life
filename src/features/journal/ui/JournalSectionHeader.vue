<script setup lang="ts">
import { RouterLink } from 'vue-router';
import UiIcon from '@/shared/ui/icons/UiIcon.vue';

const sections = {
  results: 'Итоги',
  events: 'События и мысли',
  'self-reminders': 'Принципы и мысли для себя',
} as const;

defineProps<{
  section: keyof typeof sections;
  description: string;
}>();
</script>

<template>
  <header class="journal-section-header">
    <RouterLink class="journal-section-header__back" to="/more"><UiIcon name="arrow-left" />Журнал</RouterLink>
    <div class="journal-section-header__heading">
      <h1>{{ sections[section] }}</h1>
      <p>{{ description }}</p>
    </div>
    <nav class="archive-navigation" aria-label="Разделы журнала">
      <RouterLink v-for="(label, id) in sections" :key="id" :to="'/' + id" :aria-current="id === section ? 'page' : undefined">
        {{ label }}<i :data-bookmark="'/' + id" aria-hidden="true"></i>
      </RouterLink>
    </nav>
    <div class="journal-section-header__action"><slot name="action" /></div>
  </header>
</template>

<style scoped>
.journal-section-header {
  display: grid;
  grid-template: 'back back' auto 'heading action' auto 'sections sections' auto / minmax(0, 1fr) auto;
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
.archive-navigation {
  grid-area: sections;
  display: grid;
  grid-auto-flow: column;
  justify-self: start;
  gap: 4px;
  padding: 4px;
  border-bottom: 1px solid var(--desk-rule);
}
.archive-navigation a {
  position: relative;
  display: grid;
  align-items: center;
  min-height: 44px;
  min-width: 0;
  padding: 6px 12px;
  border-radius: 5px;
  color: var(--brand-strong);
  font-size: 0.875rem;
  font-weight: 700;
  line-height: 1.25;
  text-align: center;
  text-decoration: none;
}
.archive-navigation a:hover {
  background: var(--surface-success);
}
.archive-navigation a[aria-current='page'] {
  background: var(--desk-wash);
  color: var(--desk-accent);
}
.archive-navigation [data-bookmark] {
  position: absolute;
  inset: auto 0 0;
  visibility: hidden;
  height: 3px;
  pointer-events: none;
  transform-origin: left;
  background: var(--desk-accent);
  border-radius: 65% 20% 60% 30%;
}
.archive-navigation a[aria-current='page'] [data-bookmark] {
  visibility: visible;
}
@media (max-width: 720px) {
  .journal-section-header {
    grid-template: 'back' 'heading' 'sections' 'action' / minmax(0, 1fr);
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
  .archive-navigation {
    grid-template-columns: minmax(0, 0.6fr) minmax(0, 1fr) minmax(0, 1.15fr);
    justify-self: stretch;
  }
  .archive-navigation a {
    padding-inline: 4px;
    overflow-wrap: anywhere;
  }
}
</style>
