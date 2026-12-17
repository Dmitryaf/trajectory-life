<script setup lang="ts">
const props = defineProps<{
  tone: 'results' | 'events';
  icon?: string;
  title: string;
  metadata: string;
}>();

const legacyItemClass = props.tone === 'results' ? 'result-item' : 'timeline-item';
const legacyIconClass = props.tone === 'results' ? 'result-item__icon' : 'timeline-item__icon';
const legacyContentClass = props.tone === 'results' ? 'result-item__content' : undefined;
</script>

<template>
  <article class="archive-entry" :class="[`archive-entry--${tone}`, legacyItemClass]">
    <span class="archive-entry__icon" :class="legacyIconClass">{{ icon }}</span>
    <div class="archive-entry__content" :class="legacyContentClass">
      <strong>{{ title }}</strong>
      <small>{{ metadata }}</small>
      <slot></slot>
    </div>
    <details class="archive-entry__actions">
      <summary :aria-label="`Действия с записью «${title}»`">Действия</summary>
      <div><slot name="actions"></slot></div>
    </details>
  </article>
</template>

<style scoped>
.archive-entry {
  display: grid;
  grid-template-columns: 42px minmax(0, 1fr);
  gap: 6px 13px;
  align-items: start;
  padding: 16px 4px;
  border-top: 1px solid var(--desk-rule);
}
.archive-entry__content > strong {
  color: var(--desk-ink);
  font: 400 1.25rem / 1.35 var(--desk-type);
}
.archive-entry__content :deep(p) {
  line-height: 1.65;
  color: var(--text);
}
.archive-entry__icon {
  position: relative;
  width: 42px;
  height: 42px;
  display: grid;
  place-items: center;
  border-radius: 50%;
  background: var(--archive-event-surface-end);
  color: var(--more-view-event-text);
  font-weight: 850;
}

.archive-entry--results .archive-entry__icon {
  background: var(--results-card-icon-surface);
  color: var(--results-card-icon-text);
  font-weight: 800;
}

.archive-entry__content {
  min-width: 0;
}

.archive-entry strong,
.archive-entry small {
  display: block;
}

.archive-entry strong {
  overflow-wrap: anywhere;
}

.archive-entry small {
  margin-top: 4px;
  color: var(--muted);
}

.archive-entry__actions {
  grid-column: 2 / -1;
}
.archive-entry__actions summary {
  min-height: 44px;
  padding: 12px 0;
  color: var(--desk-leaf);
  font-weight: 650;
  cursor: pointer;
  width: fit-content;
}
.archive-entry__actions > div {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.archive-entry__actions :deep(button) {
  padding-inline: 10px;
  min-height: 44px;
  font-size: 0.875rem;
  font-weight: 600;
}
.archive-entry__actions :deep(button:not(:hover, :focus-visible, :active, :disabled)) {
  background: transparent;
  text-decoration: underline;
  text-underline-offset: 4px;
  text-decoration-color: var(--desk-rule);
}

@media (max-width: 384px) {
  .archive-entry__actions {
    grid-column: 1 / -1;
  }
}
</style>
