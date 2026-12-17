<script setup lang="ts">
import { nextTick, onMounted, ref } from 'vue';
import { type CourseVersion, courseQuestions } from '@/model/course';
import { useCourseEditor } from '../useCourseEditor';
import AutoGrowTextarea from '@/shared/ui/forms/AutoGrowTextarea.vue';
import DateInput from '@/shared/ui/forms/DateInput.vue';
import FormFieldLabel from '@/shared/ui/forms/FormFieldLabel.vue';
import ActionButton from '@/shared/ui/actions/ActionButton.vue';
import EditorDraftNotice from '@/features/editor-drafts/EditorDraftNotice.vue';
const props = defineProps<{ previous: CourseVersion | null; correct: boolean; focusOnly?: boolean }>();
const emit = defineEmits<{ close: [saved: boolean] }>();
const { original, form, dirty, saving, error, save, cancel, notice, draftError, retry } = useCourseEditor(props.previous, props.correct);
const heading = ref<HTMLElement>();
onMounted(() => nextTick(() => heading.value?.focus({ preventScroll: true })));
function changeGoal() {
  if (form.value.change === 'replaced') {
    form.value.goal = '';
    form.value.criterion = '';
  } else {
    form.value.goal = original.value.goal;
    form.value.criterion = original.value.criterion;
  }
}
async function submit() {
  if (await save()) {
    emit('close', true);
  }
}
async function close() {
  if (await cancel()) {
    emit('close', false);
  }
}
</script>
<template>
  <form @submit.prevent="submit">
    <h2 ref="heading" tabindex="-1">
      {{ focusOnly ? 'Изменить текущий фокус' : correct ? 'Исправить текст' : previous ? 'Пересмотреть ориентиры' : 'Мои ориентиры' }}
    </h2>
    <p v-if="correct">Дата этой записи останется прежней.</p>
    <fieldset :disabled="saving">
      <template v-if="focusOnly">
        <FormFieldLabel for="course-focus">{{ courseQuestions[2][1] }}</FormFieldLabel>
        <AutoGrowTextarea id="course-focus" v-model="form.focus" :rows="3" />
        <p>Предыдущий фокус останется в истории.</p>
      </template>
      <template v-else>
        <template v-for="([key, label], i) in courseQuestions" :key="key">
          <h3 v-if="i === 0 || i === 2">{{ i === 0 ? 'Направление' : 'Сейчас' }}</h3>
          <FormFieldLabel :for="'course-' + key">{{ label }}</FormFieldLabel>
          <AutoGrowTextarea :id="'course-' + key" v-model="form[key]" :rows="2" />
        </template>
        <details v-if="!correct || original.goal" :open="Boolean(original.goal || form.goal)">
          <summary>Конкретная цель</summary>
          <template v-if="original.goal && !correct">
            <p>{{ original.goal }}</p>
            <FormFieldLabel for="course-change">Что с этой целью?</FormFieldLabel>
            <select id="course-change" v-model="form.change" @change="changeGoal">
              <option value="keep">Оставить или уточнить</option>
              <option value="achieved">Цель достигнута</option>
              <option value="stopped">Отказаться от цели</option>
              <option value="replaced">Заменить другой</option>
            </select>
          </template>
          <template v-if="form.change === 'keep' || form.change === 'replaced'">
            <FormFieldLabel for="course-goal">Чего я хочу добиться?</FormFieldLabel>
            <input id="course-goal" v-model="form.goal" type="text" maxlength="160" />
            <template v-if="form.goal.trim()">
              <FormFieldLabel for="course-criterion">Как я пойму, что получилось?</FormFieldLabel>
              <AutoGrowTextarea id="course-criterion" v-model="form.criterion" :rows="2" />
            </template>
          </template>
        </details>
        <FormFieldLabel for="course-date">Когда вернуться к ориентирам?</FormFieldLabel>
        <DateInput id="course-date" v-model="form.reviewDate" /> </template
      ><template v-if="previous || original.goal">
        <FormFieldLabel for="course-reason">Что изменилось? · необязательно</FormFieldLabel>
        <AutoGrowTextarea id="course-reason" v-model="form.reason" :rows="2" />
      </template>
      <div class="course-actions">
        <ActionButton type="submit" :disabled="!dirty" :busy="saving" busy-label="Сохраняю…">{{
          correct ? 'Сохранить исправление' : 'Сохранить ориентиры'
        }}</ActionButton>
        <ActionButton variant="secondary" @click="close">Отмена</ActionButton>
      </div>
    </fieldset>
    <p v-if="error" role="alert">{{ error }}</p>
    <EditorDraftNotice :notice="notice" :error="draftError" @retry="retry" />
  </form>
</template>
<style scoped>
fieldset {
  min-width: 0;
  margin: 0;
  padding: 0;
  border: 0;
}
form h3 {
  margin: 28px 0 6px;
  border-bottom: 1px solid var(--line);
  padding-bottom: 10px;
}
form :is(input, textarea, select) {
  margin-bottom: 10px;
}
details {
  margin: 18px 0;
  padding: 12px 0;
  border-block: 1px solid var(--line);
}
summary {
  cursor: pointer;
  font-weight: 700;
  line-height: 2.5;
}
form [role='alert'] {
  color: var(--text);
  font-weight: 700;
}
</style>
