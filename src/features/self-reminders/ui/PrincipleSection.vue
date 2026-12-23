<script setup lang="ts">
import { ref } from 'vue';
import { useAppStore } from '@/stores/app';
import ActionButton from '@/shared/ui/actions/ActionButton.vue';
import { JournalChangedError } from '@/features/journal/version';
import { notifySaved, notifyUnknownError } from '@/services/notifications';

const props = defineProps<{ name: string }>();
const store = useAppStore();
const editing = ref(false);
const busy = ref(false);
const title = ref(props.name);

async function save(target: string) {
  if (busy.value) {
    return;
  }
  busy.value = true;
  try {
    await store.renamePrincipleSection(props.name, target);
    notifySaved(target ? 'Раздел переименован' : 'Раздел убран. Принципы сохранены');
    editing.value = false;
  } catch (error) {
    if (error instanceof JournalChangedError) {
      await store.load().catch(() => undefined);
    }
    notifyUnknownError(error, 'Не удалось изменить раздел');
  } finally {
    busy.value = false;
  }
}
</script>
<template>
  <div class="section-title">
    <h3>{{ name }}</h3>
    <button
      v-if="!editing"
      type="button"
      :aria-label="'Изменить раздел «' + name + '»'"
      @click="
        title = name;
        editing = true;
      "
    >
      Изменить раздел
    </button>
  </div>
  <form v-if="editing" @submit.prevent="save(title.trim())">
    <label>Новое название<input v-model="title" maxlength="80" :disabled="busy" /></label>
    <p>Изменения коснутся и принципов в архиве. Если убрать раздел, все его принципы останутся в дневнике.</p>
    <ActionButton type="submit" :disabled="busy || !title.trim() || title.trim() === name">Переименовать</ActionButton>
    <ActionButton type="button" variant="secondary" :disabled="busy" @click="editing = false">Отмена</ActionButton>
    <ActionButton type="button" variant="secondary" :disabled="busy" @click="save('')">Убрать раздел</ActionButton>
  </form>
</template>
<style scoped>
.section-title,
form {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  margin-block: 8px;
}
.section-title h3 {
  margin: 0 auto 0 0;
  font-size: 1.15rem;
  overflow-wrap: anywhere;
  min-width: 0;
}
.section-title button {
  color: var(--navy);
  background: transparent;
  border: 0;
  border-radius: 8px;
  cursor: pointer;
  padding: 10px;
  font: inherit;
}
.section-title button:is(:hover, :focus-visible) {
  background: var(--chip-selected-surface);
  color: var(--chip-selected-text);
}
form label,
form p {
  width: 100%;
  margin: 0;
}
</style>
