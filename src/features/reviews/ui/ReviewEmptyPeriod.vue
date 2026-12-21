<script setup lang="ts">
import { ref, computed } from 'vue';
import { dateRange, todayKey, formatDate } from '@/services/dates';
import { RouterLink } from 'vue-router';
import PeriodEmptyGuide from '@/shared/ui/content/PeriodEmptyGuide.vue';
import ActionButton from '@/shared/ui/actions/ActionButton.vue';
const props = defineProps<{ period: 'week' | 'month'; available: boolean; start: string; end: string }>();
const selected = ref('');
const dates = computed(() => dateRange(props.start, props.end).filter((day) => day <= todayKey()));
</script>
<template>
  <PeriodEmptyGuide>
    <strong>{{ period === 'week' ? 'За эту неделю пока нет записей' : 'За этот месяц пока нет записей' }}</strong>
    <p>Здесь соберутся дневные записи, итоги и события за этот период.</p>
    <p v-if="available">Можно записать обзор по памяти — ежедневные записи для этого не нужны.</p>
    <ActionButton v-if="dates.includes(todayKey())" :as="RouterLink" variant="secondary" to="/today">Перейти к записи за день</ActionButton>
    <template v-else-if="dates.length">
      <label :for="period + '-date'">{{ period === 'week' ? 'Выбрать день этой недели' : 'Выбрать день этого месяца' }}</label>
      <select :id="period + '-date'" v-model="selected">
        <option value="" disabled>Выберите дату</option>
        <option v-for="date in dates" :key="date" :value="date">
          {{ formatDate(date, { weekday: 'long', day: 'numeric', month: 'long' }) }}
        </option>
      </select>
      <ActionButton v-if="dates.includes(selected)" :as="RouterLink" variant="secondary" :to="{ path: '/today', query: { date: selected } }"
        >Перейти к записи за день</ActionButton
      >
    </template>
  </PeriodEmptyGuide>
</template>
<style scoped>
.period-empty-guide :is(p, label, strong) {
  line-height: round(up, 1.55em, 1px);
}

select {
  display: block;
  max-width: 100%;
  margin-block: 8px;
  min-height: 44px;
}
</style>
