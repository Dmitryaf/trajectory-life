<script setup lang="ts">
import { formatDate } from '@/services/dates';
import { RouterLink } from 'vue-router';
import { computed, toRef } from 'vue';
import ActionButton from '@/shared/ui/actions/ActionButton.vue';
import DataNote from '@/shared/ui/content/DataNote.vue';
import AutoGrowTextarea from '@/shared/ui/forms/AutoGrowTextarea.vue';
import DateInput from '@/shared/ui/forms/DateInput.vue';
import ChipGroup from '@/shared/ui/forms/ChipGroup.vue';
import SettingsCard from '@/features/settings/ui/SettingsCard.vue';
import FormFieldLabel from '@/shared/ui/forms/FormFieldLabel.vue';
import FormHint from '@/shared/ui/forms/FormHint.vue';
import FormRow from '@/shared/ui/forms/FormRow.vue';
import { useAppStore } from '@/stores/app';
import { useSettingsCards } from '@/features/settings/useSettingsCards';
import { useExperimentSettings } from '../useExperimentSettings';
import { experimentDecisionOptions, experimentTextLimits } from '../model';

const store = useAppStore();
const { settings, isSaving, save, cardDirty } = useSettingsCards(store);
const experiment = toRef(settings, 'experiment');
const saving = computed(() => isSaving('experiment'));
const {
  completeExperiment,
  experimentCanConclude: canConclude,
  experimentIdentityLocked: identityLocked,
  experimentSaveLabel: saveLabel,
  saveExperiment,
} = useExperimentSettings(settings, isSaving, save);
</script>

<template>
  <SettingsCard id="experiment-settings" class="settings-card--experiment" :unsaved="cardDirty('experiment')">
    <header class="settings-card__heading">
      <h1>Личный эксперимент</h1>
      <div v-if="store.settings.experiment.active && store.settings.experiment.title" class="experiment-reading">
        <strong>{{ store.settings.experiment.title }}</strong>
        <p v-if="store.settings.experiment.hypothesis">{{ store.settings.experiment.hypothesis }}</p>
        <p v-if="store.settings.experiment.endDate">Подвести итог — {{ formatDate(store.settings.experiment.endDate) }}</p>
      </div>
      <p v-else>Попробуйте одно изменение несколько дней или недель, а потом запишите, что вы заметили.</p>
    </header>
    <details :open="!store.settings.experiment.active || !store.settings.experiment.title">
      <summary>Условия и даты</summary>
      <label class="toggle-row"
        ><span><strong>Включить эксперимент</strong><small>В ежедневной записи появится один дополнительный вопрос.</small></span
        ><input v-model="experiment.active" type="checkbox"
      /></label>
      <FormFieldLabel for="experiment-title">Что хотите попробовать</FormFieldLabel>
      <AutoGrowTextarea
        id="experiment-title"
        v-model="experiment.title"
        :rows="5"
        :max-length="experimentTextLimits.title"
        :read-only="identityLocked"
        placeholder="Не читать новости после 22:00"
      />
      <FormHint v-if="identityLocked">
        Условие и дата начала зафиксированы после первой дневной записи. Дату окончания можно продлить.
      </FormHint>
      <FormFieldLabel for="experiment-hypothesis" optional>Что хотите узнать</FormFieldLabel>
      <AutoGrowTextarea
        id="experiment-hypothesis"
        v-model="experiment.hypothesis"
        :rows="4"
        :max-length="experimentTextLimits.hypothesis"
        placeholder="Например: станет ли проще засыпать и сохранять энергию утром"
      />
      <FormRow>
        <label class="form-control"
          ><FormFieldLabel tag="span">С какого дня</FormFieldLabel><DateInput v-model="experiment.startDate" :disabled="identityLocked"
        /></label>
        <label class="form-control"
          ><FormFieldLabel tag="span">До какого дня</FormFieldLabel
          ><DateInput v-model="experiment.endDate" :min="identityLocked ? store.settings.experiment.endDate : undefined"
        /></label>
      </FormRow>
    </details>
    <FormHint v-if="canConclude">
      Можно подвести итог и завершить эксперимент раньше срока. В этом случае датой окончания станет сегодняшний день.
    </FormHint>
    <template v-if="canConclude || experiment.conclusion.trim()">
      <FormFieldLabel for="experiment-conclusion">
        {{ canConclude ? 'Что вы заметили?' : 'Что заметили к этому моменту' }}
      </FormFieldLabel>
      <AutoGrowTextarea
        id="experiment-conclusion"
        v-model="experiment.conclusion"
        :rows="6"
        :max-length="experimentTextLimits.conclusion"
        placeholder="Опишите, что изменилось. Изменения могли произойти и по другим причинам."
      />
      <FormFieldLabel optional>
        {{ canConclude ? 'Что хотите делать дальше?' : 'Ранее выбранное решение' }}
      </FormFieldLabel>
      <ChipGroup v-model="experiment.decision" :options="experimentDecisionOptions" allow-clear />
    </template>
    <FormHint v-else-if="experiment.endDate">
      После начала здесь можно записать, что вы заметили, и завершить эксперимент. Он появится в разделе «Динамика».
    </FormHint>
    <div class="experiment-actions">
      <ActionButton variant="primary" type="button" :disabled="saving" :busy="saving" busy-label="Сохраняю…" @click="saveExperiment">
        {{ saveLabel }}
      </ActionButton>
      <ActionButton v-if="canConclude" variant="secondary" type="button" :disabled="saving" @click="completeExperiment">
        Завершить эксперимент
      </ActionButton>
    </div>
    <DataNote v-if="settings.experimentHistory.length"
      ><RouterLink to="/trends#experiments"
        >Завершённые эксперименты в Динамике ({{ settings.experimentHistory.length }})</RouterLink
      ></DataNote
    >
  </SettingsCard>
</template>

<style scoped>
.experiment-reading {
  overflow-wrap: anywhere;
  white-space: pre-line;
}
.experiment-reading strong {
  font: 1.28rem/1.45 var(--desk-type);
  color: var(--desk-ink);
}
summary {
  min-height: 44px;
  padding-block: 12px;
  cursor: pointer;
  color: var(--desk-leaf);
  font-weight: 700;
}
.experiment-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  margin-top: 18px;
}
h1 {
  margin: 0 0 4px;
  font-size: 1.5rem;
}
.toggle-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 20px;
  padding: 14px 0;
  border-top: 1px solid var(--experiment-section-divider);
  border-bottom: 1px solid var(--experiment-section-divider);
}
.toggle-row strong,
.toggle-row small {
  display: block;
}
.toggle-row small {
  margin-top: 4px;
  color: var(--muted);
}
.toggle-row input {
  width: 48px;
  height: 26px;
  accent-color: var(--accent-dark);
}
</style>
