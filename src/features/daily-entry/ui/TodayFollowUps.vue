<script setup lang="ts">
import { computed, ref } from 'vue';
import { RouterLink } from 'vue-router';
import { useAppStore } from '@/stores/app';
import ActionButton from '@/shared/ui/actions/ActionButton.vue';
import { initialCourse, courseAt } from '@/model/course';
import { formatDate } from '@/services/dates';

const props = defineProps<{ today: string }>();
const later = ref('');
const store = useAppStore();
const course = computed(() => courseAt(store.courses, props.today) ?? initialCourse(store.settings));
const goalDue = computed(() => later.value !== props.today && course.value.reviewDate && course.value.reviewDate <= props.today);
const experimentDue = computed(() => {
  const { active, endDate } = store.settings.experiment;
  return Boolean(active && endDate && endDate < props.today);
});
const experimentScheduled = computed(() => {
  const { active, startDate, endDate } = store.settings.experiment;
  return active && startDate > props.today && endDate >= startDate;
});
</script>

<template>
  <section v-if="goalDue || experimentDue" class="follow-ups" aria-label="Пора пересмотреть">
    <div v-if="goalDue">
      <span>Вы хотели пересмотреть свои ориентиры.</span>
      <div class="follow-up-actions">
        <ActionButton variant="secondary" :as="RouterLink" to="/course">Перечитать</ActionButton>
        <button type="button" class="follow-up-later" @click="later = today">Позже</button>
      </div>
    </div>
    <div v-if="experimentDue">
      <span>Эксперимент · {{ store.settings.experiment.title }}</span>
      <ActionButton :as="RouterLink" variant="secondary" to="/today/experiment">Подвести итог эксперимента</ActionButton>
    </div>
  </section>
  <section v-if="experimentScheduled" class="follow-ups" aria-label="Запланированный эксперимент">
    <div>
      <span class="follow-up-experiment">
        <strong>{{ store.settings.experiment.title }}</strong>
        <span>
          С {{ formatDate(store.settings.experiment.startDate, { day: 'numeric', month: 'long' }) }} по
          {{ formatDate(store.settings.experiment.endDate, { day: 'numeric', month: 'long', year: 'numeric' }) }}
        </span>
      </span>
      <ActionButton :as="RouterLink" variant="secondary" to="/today/experiment">Открыть эксперимент</ActionButton>
    </div>
  </section>
</template>

<style scoped>
.follow-ups {
  grid-column: 1 / -1;
  display: grid;
  gap: 8px;
  min-width: 0;
}
.follow-ups > div {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 8px 12px;
  border: 1px solid var(--line);
  border-radius: 12px;
  background: var(--surface);
  overflow-wrap: anywhere;
}
.follow-up-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.follow-up-later {
  min-height: 44px;
  background: transparent;
  border: 0;
  color: var(--desk-leaf);
  padding: 8px 12px;
  cursor: pointer;
}
.follow-up-later:hover {
  text-decoration: underline;
}
.follow-up-experiment {
  display: grid;
  min-width: 0;
  gap: 2px;
}
.follow-up-experiment > span {
  color: var(--muted);
  font-size: 0.875rem;
}
</style>
