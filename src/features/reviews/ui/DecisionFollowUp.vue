<script setup lang="ts">
import SurfaceCard from '@/shared/ui/layout/SurfaceCard.vue';
import SectionHeading from '@/shared/ui/layout/SectionHeading.vue';
import DataNote from '@/shared/ui/content/DataNote.vue';
import { endOfWeek, formatDate, monthKey } from '@/services/dates';
import type { DecisionFollowUp } from '../decisionFollowUp';

defineProps<{ followUp: DecisionFollowUp }>();

function weekDates(start: string): string {
  const end = endOfWeek(start);
  if (monthKey(start) === monthKey(end)) {
    return `${formatDate(start, { day: 'numeric' })}–${formatDate(end)}`;
  }
  const options = start.slice(0, 4) === end.slice(0, 4) ? undefined : ({ day: 'numeric', month: 'long', year: 'numeric' } as const);
  return `${formatDate(start, options)} — ${formatDate(end, options)}`;
}
</script>

<template>
  <SurfaceCard kind="dashboard" class="decision-follow-up" aria-labelledby="decision-follow-up-title">
    <SectionHeading>
      <h2 id="decision-follow-up-title">Решение и записи недели</h2>
    </SectionHeading>

    <div class="decision-follow-up__step">
      <h3>Решение за {{ weekDates(followUp.previousWeekStart) }}</h3>
      <p v-if="followUp.decision">{{ followUp.decision }}</p>
      <p v-if="followUp.ifThenPlan"><strong>План:</strong> {{ followUp.ifThenPlan }}</p>
    </div>

    <div class="decision-follow-up__step">
      <h3>Записи за {{ weekDates(followUp.currentWeekStart) }}</h3>
      <template v-if="followUp.facts.length">
        <ul class="decision-follow-up__facts">
          <li v-for="fact in followUp.facts" :key="fact.id">
            <div class="decision-follow-up__fact-meta">
              <time :datetime="fact.date">{{ formatDate(fact.date, { day: 'numeric', month: 'short' }) }}</time>
              <strong>{{ fact.label }}</strong>
            </div>
            <p>{{ fact.text }}</p>
          </li>
        </ul>
        <DataNote>По этим записям нельзя определить, повлияло ли на них решение.</DataNote>
      </template>
      <p v-else class="decision-follow-up__missing">Отдельных итогов, событий или важных условий за неделю не сохранено.</p>
    </div>

    <div class="decision-follow-up__step decision-follow-up__step--outcome">
      <h3>Что получилось по вашим словам</h3>
      <p>{{ followUp.userOutcome }}</p>
    </div>

    <div class="decision-follow-up__step">
      <h3>Следующее решение</h3>
      <p v-if="followUp.nextDecision">{{ followUp.nextDecision }}</p>
      <p v-if="followUp.nextIfThenPlan"><strong>План:</strong> {{ followUp.nextIfThenPlan }}</p>
      <p v-if="!followUp.nextDecision && !followUp.nextIfThenPlan" class="decision-follow-up__missing">
        Следующее решение пока не сохранено.
      </p>
    </div>
  </SurfaceCard>
</template>

<style scoped>
.decision-follow-up__step {
  padding: 12px 0;
  border-top: 1px solid var(--review-section-divider);
}
.decision-follow-up__step h3 {
  margin: 0 0 6px;
  font-size: 15px;
}
.decision-follow-up__step p {
  margin: 0;
  overflow-wrap: anywhere;
}
.decision-follow-up__step p + p {
  margin-top: 6px;
}
.decision-follow-up__facts {
  display: grid;
  gap: 10px;
  margin: 0 0 8px;
  padding: 0;
  list-style: none;
}
.decision-follow-up__fact-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 4px 10px;
  margin-bottom: 4px;
  font-size: 13px;
}
.decision-follow-up__fact-meta time {
  color: var(--muted);
}
.decision-follow-up__step--outcome {
  margin-bottom: 12px;
  padding: 12px 14px;
  border: 1px solid var(--decision-follow-up-border);
  border-radius: 14px;
  background: var(--surface-success);
}
.decision-follow-up__missing {
  color: var(--muted);
}
</style>
