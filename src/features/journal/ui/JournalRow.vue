<script setup lang="ts">
import { computed, ref } from 'vue';
import { useAppStore } from '@/stores/app';
import { notifyUnknownError } from '@/services/notifications';

const props = defineProps<{ entryKey: string; label: string }>();
const store = useAppStore();
const pending = ref(false);
const marked = computed(() => store.settings.journalFavorites[props.entryKey] === true);

async function toggle() {
  if (pending.value) {
    return;
  }
  const key = props.entryKey;
  const add = !marked.value;
  pending.value = true;
  try {
    await store.saveSettings((current) => {
      const journalFavorites = { ...current.journalFavorites };
      if (add) {
        journalFavorites[key] = true;
      } else {
        delete journalFavorites[key];
      }
      return { ...current, journalFavorites };
    });
  } catch (error) {
    notifyUnknownError(error, 'Не удалось сохранить изменения в избранном');
  } finally {
    pending.value = false;
  }
}
</script>
<template>
  <div class="journal-row">
    <slot />
    <button
      type="button"
      :aria-pressed="marked"
      :aria-disabled="pending"
      :aria-label="'Избранное · ' + label"
      :title="marked ? 'Убрать из избранного' : 'Добавить в избранное'"
      @click="toggle"
    >
      <svg
        aria-hidden="true"
        width="18"
        height="22"
        viewBox="0 0 18 22"
        stroke="currentColor"
        stroke-width="1.6"
        stroke-linejoin="round"
        :fill="marked ? 'currentColor' : 'none'"
      >
        <path d="M3 2h12v18l-6-4-6 4z" />
      </svg>
    </button>
  </div>
</template>
<style scoped>
.journal-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 44px;
}
button {
  align-self: start;
  margin-top: 5px;
  display: grid;
  place-items: center;
  min-height: 44px;
  color: var(--muted);
  background: transparent;
  border: 0;
  border-radius: 8px;
  cursor: pointer;
}
button[aria-pressed='true'] {
  color: var(--desk-accent);
}
button:is(:hover, :focus-visible) {
  color: var(--desk-leaf);
  background: var(--desk-wash);
}
</style>
