<script setup lang="ts">
import UiIcon from '@/shared/ui/icons/UiIcon.vue';
import SurfaceCard from '@/shared/ui/layout/SurfaceCard.vue';
import SectionHeading from '@/shared/ui/layout/SectionHeading.vue';
import DataNote from '@/shared/ui/content/DataNote.vue';
import EyebrowText from '@/shared/ui/typography/EyebrowText.vue';
import { ref } from 'vue';
import { RouterLink } from 'vue-router';
import type { EventComparison, EventComparisonMetric } from '../eventComparison';
import { formatDate } from '@/services/dates';
import type { LifeEventRecord } from '@/types';
import PeriodDetails from '@/features/reviews/ui/PeriodDetails.vue';
import ReviewNotice from '@/features/reviews/ui/ReviewNotice.vue';

defineProps<{
  events: LifeEventRecord[];
  selectedKey: string;
  selectedEvent: LifeEventRecord | null;
  comparison: EventComparison | null;
  metrics: EventComparisonMetric[];
  eventKey: (event: LifeEventRecord) => string;
  formatValue: (value: number | null, format: EventComparisonMetric['format']) => string;
  observationLabel: (samples: number | null) => string;
}>();
const emit = defineEmits<{ select: [event: LifeEventRecord]; read: [event: MouseEvent] }>();
const picker = ref<HTMLDetailsElement>();

function select(event: LifeEventRecord) {
  emit('select', event);
  picker.value?.removeAttribute('open');
}
</script>

<template>
  <PeriodDetails class="trends-event-details" title="Сравнить показатели до и после события">
    <SurfaceCard kind="dashboard" class="event-comparison-card">
      <SectionHeading>
        <div>
          <EyebrowText>До и после</EyebrowText>
          <h2>Показатели до и после события</h2>
        </div>
        <details ref="picker" class="event-picker">
          <summary aria-label="Выбрать событие для сравнения">
            <span class="event-picker__icon"><UiIcon name="event" /></span>
            <span class="event-picker__current">
              <small>Событие для сравнения</small>
              <strong v-if="selectedEvent"
                >{{ formatDate(selectedEvent.date, { day: 'numeric', month: 'short', year: 'numeric' }) }} ·
                {{ selectedEvent.title }}</strong
              >
            </span>
            <span class="event-picker__chevron">⌄</span>
          </summary>
          <div class="event-picker__menu" role="listbox" aria-label="Важные события">
            <button
              v-for="event in events"
              :key="eventKey(event)"
              class="event-picker__option"
              :class="{ active: eventKey(event) === selectedKey }"
              type="button"
              role="option"
              :aria-selected="eventKey(event) === selectedKey"
              @click="select(event)"
            >
              <time>{{ formatDate(event.date, { day: 'numeric', month: 'short' }) }}</time>
              <span
                ><strong>{{ event.title }}</strong
                ><small v-if="event.note">{{ event.note }}</small></span
              >
              <i><UiIcon v-if="eventKey(event) === selectedKey" name="result" /></i>
            </button>
          </div>
        </details>
      </SectionHeading>
      <template v-if="comparison">
        <div class="comparison-periods">
          <RouterLink
            data-observation="before"
            :to="{ path: '/more', query: { from: comparison.beforeStart, to: comparison.beforeEnd, days: 'all' } }"
            @click.exact="emit('read', $event)"
            >До: {{ formatDate(comparison.beforeStart, { day: 'numeric', month: 'short' }) }} —
            {{ formatDate(comparison.beforeEnd, { day: 'numeric', month: 'short' }) }} · заполнено {{ comparison.beforeEntries }}/{{
              comparison.windowDays
            }}<b>Записи до события</b></RouterLink
          >
          <RouterLink
            data-observation="after"
            :to="{ path: '/more', query: { from: comparison.afterStart, to: comparison.afterEnd, days: 'all' } }"
            @click.exact="emit('read', $event)"
            >После: {{ formatDate(comparison.afterStart, { day: 'numeric', month: 'short' }) }} —
            {{ formatDate(comparison.afterEnd, { day: 'numeric', month: 'short' }) }} · заполнено {{ comparison.afterEntries }}/{{
              comparison.windowDays
            }}<b>Записи после события</b></RouterLink
          >
        </div>
        <div v-if="metrics.length" class="comparison-table">
          <div class="comparison-table__head"><span>Показатель</span><span>До</span><span>После</span></div>
          <div v-for="metric in metrics" :key="metric.id" class="comparison-table__row">
            <strong>{{ metric.label }}</strong>
            <span
              >{{ formatValue(metric.before, metric.format) }} <small>{{ observationLabel(metric.beforeSamples) }}</small></span
            >
            <span
              >{{ formatValue(metric.after, metric.format) }} <small>{{ observationLabel(metric.afterSamples) }}</small></span
            >
          </div>
        </div>
        <ReviewNotice v-else tag="p"
          >Для сравнения нужны хотя бы три записи с одним и тем же показателем до события и три после.</ReviewNotice
        >
        <DataNote> День события не учитывается. Изменения после события могли произойти и по другим причинам. </DataNote>
      </template>
      <p v-else class="empty-copy">После события пока не прошло ни одного полного дня для сравнения.</p>
    </SurfaceCard>
  </PeriodDetails>
</template>

<style scoped src="./EventComparisonDetails.css"></style>
