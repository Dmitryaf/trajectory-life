<script setup lang="ts">
import SectionIntro from '@/features/first-use/ui/SectionIntro.vue';
import { computed, nextTick, useTemplateRef } from 'vue';
import { RouterLink, useRoute, useRouter } from 'vue-router';
import {
  editableCategories,
  isActiveReminder,
  selfReminderCategories,
  type SelfReminder,
  type SelfReminderCategory,
} from '@/model/selfReminder';
import { useAppStore } from '@/stores/app';
import EditorDraftNotice from '@/features/editor-drafts/EditorDraftNotice.vue';
import ActionButton from '@/shared/ui/actions/ActionButton.vue';
import DirectionTabs from '@/features/course/ui/DirectionTabs.vue';
import PageShell from '@/shared/ui/layout/PageShell.vue';
import SurfaceCard from '@/shared/ui/layout/SurfaceCard.vue';
import { principlePeers } from '../collection';
import { useSelfReminderEditor } from '../useSelfReminderEditor';
import QuestionAnswers from './QuestionAnswers.vue';
import SelfReminderImport from './SelfReminderImport.vue';
import SelfReminderList from './SelfReminderList.vue';

const store = useAppStore();
const route = useRoute();
const router = useRouter();
const entryId = computed(() => (typeof route.query.entry === 'string' ? route.query.entry : undefined));
const requestedEntry = computed(() => store.selfReminders.find((item) => item.id === entryId.value));
const archived = computed(() => (requestedEntry.value ? !isActiveReminder(requestedEntry.value) : route.query.view === 'archive'));
const entries = computed(() => store.selfReminders.filter((item) => isActiveReminder(item) !== archived.value));
// Keep legacy entries reachable from old links without offering a third category.
function sectionFor(category: SelfReminderCategory) {
  return category === 'lesson' ? 'principle' : category;
}
const activeCategory = computed(() => {
  const selected =
    requestedEntry.value?.category ??
    selfReminderCategories.find((item) => '#' + item.value === route.hash)?.value ??
    selfReminderCategories.find((item) => entries.value.some((entry) => entry.category === item.value))?.value;
  return sectionFor(selected ?? 'principle');
});
const categoryEntries = computed(() => entries.value.filter((item) => sectionFor(item.category) === activeCategory.value));
const editor = useSelfReminderEditor();
const sections = computed(() =>
  [...new Set(store.selfReminders.flatMap((item) => (item.section ? [item.section] : [])))].sort((a, b) => a.localeCompare(b, 'ru')),
);
function peers(reminder: SelfReminder) {
  return principlePeers(entries.value, !!reminder.pinned, reminder.section);
}
const { open, form, source, busy, conflict, dirty, drafts } = editor;
const { notice, error } = drafts;
const field = useTemplateRef<HTMLTextAreaElement>('reminderText');
const viewButtons = useTemplateRef<HTMLElement>('viewButtons');
const examples = computed(() => editableCategories.filter((item) => !store.selfReminders.length || item.value === activeCategory.value));
const placeholder = computed(() => editableCategories.find((option) => option.value === form.value.category)?.placeholder);

async function start(reminder: SelfReminder | null) {
  editor.load(reminder);
  if (!reminder) {
    form.value.category = activeCategory.value;
  }
  await nextTick();
  field.value?.focus();
}
async function save(replace = false) {
  const saved = await editor.save(replace);
  if (saved) {
    await router.replace(collectionRoute(saved.category, Boolean(saved.archived)));
  }
}

function collectionRoute(category: SelfReminderCategory, showArchive: boolean) {
  return { path: '/self-reminders', hash: '#' + sectionFor(category), query: showArchive ? { view: 'archive' } : {} };
}

async function moveReminder(reminder: SelfReminder) {
  const archive = isActiveReminder(reminder);
  const saved = await editor.updateState(reminder, { archived: archive }, archive ? 'Запись в архиве' : 'Запись возвращена из архива');
  if (saved && entryId.value !== reminder.id) {
    await nextTick();
    viewButtons.value?.querySelector<HTMLButtonElement>('button[aria-pressed="true"]')?.focus({ preventScroll: true });
  }
}
</script>

<template>
  <PageShell class="self-reminders">
    <DirectionTabs />

    <div v-if="!open" class="self-reminders__actions">
      <ActionButton :disabled="busy" @click="start(null)"
        ><span aria-hidden="true">＋ </span>{{ activeCategory === 'question' ? 'Добавить вопрос' : 'Добавить принцип' }}</ActionButton
      >
      <RouterLink
        class="self-reminders__schedule"
        :class="{
          'self-reminders__schedule--hidden': archived || entryId || activeCategory !== 'principle' || !categoryEntries.length,
        }"
        aria-label="Настроить напоминание о принципе"
        to="/settings#reminder-settings"
      >
        Напоминание
      </RouterLink>
    </div>

    <p v-if="entryId && !requestedEntry" role="status">Эта запись больше недоступна.</p>
    <SurfaceCard v-if="open" kind="form" class="self-reminders__editor">
      <h2>{{ source ? 'Редактировать запись' : 'Новая запись' }}</h2>
      <details v-if="!source && form.category !== 'lesson'" class="writing-example">
        <summary>{{ form.category === 'question' ? 'Примеры вопросов к себе' : 'Примеры принципов' }}</summary>
        <template v-if="form.category === 'question'">
          <p>
            <strong>Работа.</strong> С чем ко мне обращаются коллеги? Что из этого я год назад ещё не умел? Чему мне пора научиться, даже
            если на нынешней работе это пока не нужно?
          </p>
          <p>
            <strong>Близкие.</strong> С кем я в последнее время говорю только о делах? Знаю ли я, что этого человека сейчас радует или
            беспокоит?
          </p>
        </template>
        <template v-else>
          <p>
            <strong>Когда ошибся.</strong> Из-за одной ошибки я могу весь вечер ругать себя и так и не позвонить человеку, которого подвёл.
            Вспомни, как ты разговариваешь с другом в такой ситуации. Скажи себе то же самое и сделай этот звонок.
          </p>
          <p>
            <strong>Когда злишься.</strong> Прежде чем отвечать, перечитай сообщение. Что человек действительно сказал? Что ты за него
            додумал?
          </p>
        </template>
      </details>
      <form @submit.prevent="save()">
        <label>
          Текст записи
          <textarea
            ref="reminderText"
            v-model="form.text"
            :rows="form.category === 'question' ? 5 : 4"
            :placeholder="placeholder ? '«' + placeholder + '»' : undefined"
            :readOnly="busy"
          ></textarea>
        </label>
        <label>
          Категория
          <select v-model="form.category" :disabled="busy">
            <option v-if="form.category === 'lesson'" value="lesson">Оставить как было</option>
            <option v-for="category in editableCategories" :key="category.value" :value="category.value">{{ category.label }}</option>
          </select>
        </label>
        <details v-if="form.category === 'principle'" class="record-extras" :open="!!source?.section || sections.length > 0">
          <summary>Раздел</summary>
          <label
            >Название раздела (необязательно)
            <input v-model="form.section" type="text" maxlength="80" :readonly="busy" placeholder="Например, Отношения" />
          </label>
          <div v-if="sections.length || form.section" class="section-options">
            <button type="button" :aria-pressed="!form.section.trim()" :disabled="busy" @click="form.section = ''">Без раздела</button>
            <button
              v-for="name in sections"
              :key="name"
              type="button"
              :aria-pressed="form.section.trim() === name"
              :disabled="busy"
              @click="form.section = name"
            >
              {{ name }}
            </button>
          </div>
        </details>
        <details class="record-extras" :open="!!source?.title">
          <summary>Заголовок</summary>
          <label>
            Заголовок (необязательно)
            <input v-model="form.title" type="text" :readonly="busy" />
          </label>
        </details>
        <div class="self-reminders__status">
          <EditorDraftNotice :notice="notice" :error="error" @retry="drafts.flush" />
        </div>
        <div v-if="conflict" role="status" class="self-reminders__conflict">
          <p>Запись изменилась или была удалена. Ваш текст остался в форме.</p>
          <div class="self-reminders__actions">
            <ActionButton variant="secondary" :disabled="busy" @click="editor.finish(true)">Загрузить сохранённую версию</ActionButton>
            <ActionButton variant="secondary" :disabled="busy" @click="save(true)">Сохранить мой вариант</ActionButton>
          </div>
        </div>
        <div class="self-reminders__actions">
          <ActionButton type="submit" :disabled="!form.text.trim() || conflict" :busy="busy" busy-label="Сохраняю…">
            Сохранить запись
          </ActionButton>
          <ActionButton variant="secondary" :disabled="busy" @click="editor.finish()">Отмена</ActionButton>
        </div>
      </form>
    </SurfaceCard>

    <SurfaceCard class="self-reminders__collection">
      <div
        v-if="store.selfReminders.length"
        ref="viewButtons"
        class="self-reminders__views"
        :class="{ 'is-archived': archived }"
        role="group"
        aria-label="Состояние напоминаний"
      >
        <button type="button" :aria-pressed="!archived" @click="router.push(collectionRoute(activeCategory, false))">Актуальные</button>
        <button type="button" :aria-pressed="archived" @click="router.push(collectionRoute(activeCategory, true))">Архив</button>
      </div>
      <nav class="self-reminders__categories" aria-label="Категории напоминаний">
        <RouterLink
          v-for="category in editableCategories"
          :key="category.value"
          :to="collectionRoute(category.value, archived)"
          :aria-current="activeCategory === category.value ? 'page' : 'false'"
          >{{ category.label }}</RouterLink
        >
      </nav>
      <template v-if="!archived && !open && !categoryEntries.length">
        <SectionIntro
          v-if="activeCategory === 'principle'"
          key="principles"
          topic="principles"
          title="Чем я руководствуюсь, когда принимаю решения?"
        >
          Вспомните случай, после которого вы решили поступать иначе. Что вы тогда поняли? Сформулируйте для себя принцип, о котором хочется
          помнить в похожей ситуации.
        </SectionIntro>
        <SectionIntro v-else key="questions" topic="questions" title="Какие вопросы стоит задавать себе время от времени?">
          О чём вы редко задумываетесь в повседневных делах? Сформулируйте свой вопрос и ответьте на него сейчас. Через несколько месяцев
          попробуйте ответить снова. Сравните, в чём вы по-прежнему уверены, а в чём изменили мнение и почему.
        </SectionIntro>
      </template>
      <div :key="`${activeCategory}-${archived}`" class="self-reminders__results">
        <SelfReminderList
          v-if="categoryEntries.length"
          :reminders="categoryEntries"
          :manage-sections="!open && !busy"
          editable
          :selected-id="entryId"
        >
          <template #actions="{ reminder }">
            <QuestionAnswers v-if="!open && reminder.category === 'question'" :key="reminder.id" :question="reminder" />
            <div v-if="!open" class="self-reminders__record-actions">
              <ActionButton variant="secondary" :disabled="busy" @click="start(reminder)">Редактировать</ActionButton>
              <ActionButton
                v-if="reminder.category === 'principle'"
                variant="secondary"
                :disabled="busy"
                @click="
                  editor.updateState(reminder, { pinned: !reminder.pinned }, reminder.pinned ? 'Принцип откреплён' : 'Принцип закреплён')
                "
              >
                {{ reminder.pinned ? 'Открепить' : 'Закрепить' }}
              </ActionButton>
              <template v-if="!archived && reminder.category === 'principle' && peers(reminder).length > 1">
                <ActionButton
                  variant="secondary"
                  :disabled="busy || peers(reminder)[0]?.id === reminder.id"
                  @click="editor.move(reminder, -1)"
                  >Выше</ActionButton
                >
                <ActionButton
                  variant="secondary"
                  :disabled="busy || peers(reminder).at(-1)?.id === reminder.id"
                  @click="editor.move(reminder, 1)"
                  >Ниже</ActionButton
                >
              </template>
              <RouterLink
                v-if="reminder.category === 'principle' && !reminder.archived"
                class="schedule-this"
                :to="{ path: '/settings', hash: '#reminder-settings', state: { schedulePrinciple: reminder.id } }"
                >Настроить уведомление</RouterLink
              >
              <ActionButton variant="secondary" :disabled="busy" @click="moveReminder(reminder)">
                {{ reminder.archived ? 'Вернуть из архива' : 'В архив' }}
              </ActionButton>
              <ActionButton variant="danger" class="reminder-remove" :disabled="busy" @click="editor.remove(reminder)"
                >Удалить</ActionButton
              >
            </div>
          </template>
        </SelfReminderList>
        <p v-else-if="archived" :id="activeCategory">В архиве этой категории пока пусто.</p>
      </div>
    </SurfaceCard>
    <dl v-if="!open && !archived && !categoryEntries.length" class="self-reminders__empty">
      <div v-for="example in examples" :key="example.value">
        <dt>{{ example.value === 'principle' ? 'Пример принципа' : 'Пример вопроса к себе' }}</dt>
        <dd>{{ example.placeholder }}</dd>
      </div>
    </dl>
    <SelfReminderImport :blocked="dirty" />
  </PageShell>
</template>

<style scoped>
.section-options {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-block: 8px;
}
.section-options button {
  font: inherit;
  border: 1px solid var(--chip-selected-border);
  color: var(--navy);
  background: transparent;
  padding: 8px 12px;
  border-radius: 14px;
  cursor: pointer;
  overflow-wrap: anywhere;
  max-width: 100%;
}
.section-options button:is(:hover, [aria-pressed='true']) {
  background: var(--chip-selected-surface);
  color: var(--chip-selected-text);
}
.writing-example {
  max-width: 62ch;
  margin-block: 12px 20px;
  padding-inline: 14px;
  background: var(--desk-wash);
  border-inline-start: 2px solid var(--desk-leaf);
}
.writing-example summary {
  padding: 12px 0;
  min-height: 44px;
  cursor: pointer;
  font-weight: 600;
}
.writing-example p {
  line-height: 1.55;
  margin-block: 0.65rem;
}

.record-extras summary,
.schedule-this {
  padding: 10px 6px;
  text-decoration: none;
  min-height: 44px;
  color: var(--desk-leaf);
  cursor: pointer;
  font-weight: 650;
}
.schedule-this:is(:hover, :focus-visible, :active),
.record-extras summary:is(:hover, :focus-visible, :active),
.writing-example summary:is(:hover, :focus-visible, :active) {
  background: var(--desk-wash);
  border-radius: 6px;
}
.record-extras label {
  display: grid;
  gap: 6px;
  margin-block: 8px;
}
.self-reminders__schedule {
  display: inline-flex;
  min-height: 44px;
  align-items: center;
  padding-inline: 8px;
  border: 1px solid var(--line);
  border-radius: 12px;
  background: var(--surface);
  color: var(--brand-strong);
  font-size: 0.875rem;
  font-weight: 650;
  text-decoration: none;
}
.self-reminders__schedule:hover {
  background: var(--surface-success);
}
.self-reminders__schedule--hidden {
  visibility: hidden;
}
.self-reminders__views {
  position: relative;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  width: min(100%, 300px);
  padding: 4px;
  margin-bottom: var(--space-group);
  background: var(--action-secondary-surface);
  border-radius: 16px;
}
.self-reminders__views::before {
  content: '';
  position: absolute;
  inset: 4px 50% 4px 4px;
  border-radius: 12px;
  background: var(--surface);
  box-shadow: var(--shadow-soft);
  transition: transform var(--motion-base) var(--motion-ease);
}
.self-reminders__views.is-archived::before {
  transform: translateX(100%);
}
.self-reminders__views button {
  position: relative;
  min-height: 44px;
  padding: 6px;
  border: 0;
  border-radius: 12px;
  background: transparent;
  color: var(--text);
  font-size: 0.9375rem;
  font-weight: 700;
  overflow-wrap: anywhere;
  cursor: pointer;
}
.self-reminders__views button:hover {
  color: var(--accent-dark);
}
.self-reminders__views button[aria-pressed='true'] {
  color: var(--brand-strong);
}
.self-reminders__categories {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-control);
  margin-bottom: var(--space-section);
}
.self-reminders__categories a {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 44px;
  padding: 6px 14px;
  border: 1px solid var(--line);
  border-radius: 14px;
  color: var(--brand-strong);
  font-size: 0.875rem;
  font-weight: 650;
  line-height: 1.25;
  text-align: center;
  text-decoration: none;
  overflow-wrap: anywhere;
  text-wrap: balance;
}
.self-reminders__categories a:hover {
  background: var(--surface-soft);
  border-color: var(--line-success);
}
.self-reminders__categories a[aria-current='page'] {
  background: var(--chip-selected-surface);
  border-color: var(--chip-selected-border);
  color: var(--chip-selected-text);
}
.self-reminders__results {
  animation: content-in var(--motion-content) var(--motion-ease);
}
@media (max-width: 520px) {
  .self-reminders__views {
    width: 100%;
  }
  .self-reminders__categories {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .self-reminders__categories a {
    font-size: 0.8125rem;
    padding-inline: 3px;
  }
  .self-reminders__schedule {
    font-size: 0.8125rem;
  }
}
.self-reminders__record-actions {
  padding: 4px 6px 10px;
}
.self-reminders__editor,
.self-reminders__collection {
  max-width: 760px;
}
.self-reminders__editor h2 {
  margin-bottom: 12px;
}
.self-reminders__editor label {
  display: grid;
  gap: 6px;
  margin-bottom: 12px;
  color: var(--text);
  font-weight: 650;
}
.self-reminders__status {
  min-height: 2lh;
  margin-bottom: 12px;
  font-size: 14px;
  line-height: 1.55;
}
.self-reminders__status :deep(.editor-draft-notice),
.self-reminders__status :deep(p) {
  margin: 0;
}
.self-reminders__editor textarea {
  min-height: 108px;
  resize: vertical;
  font-weight: 400;
}
.self-reminders__editor select {
  width: min(100%, 300px);
  min-height: 44px;
  padding: 8px 12px;
  border: 1px solid var(--line);
  border-radius: 10px;
  background: var(--surface);
  color: var(--text);
  font: inherit;
}
.self-reminders__collection,
.self-reminders__empty {
  margin-top: 16px;
}
.self-reminders__collection {
  border-radius: 6px;
  background: var(--surface);
  box-shadow: none;
}
.self-reminders__empty {
  display: grid;
  gap: 20px;
  max-width: 62ch;
  padding: 22px 4px;
  border-block: 1px solid var(--desk-rule);
}
.self-reminders__empty dt {
  color: var(--desk-leaf);
  font-size: 0.875rem;
  font-weight: 650;
}
.self-reminders__empty dd {
  margin: 4px 0 0;
  color: var(--desk-ink);
  font: 400 1.14rem / 1.5 var(--desk-type);
}
.self-reminders > .self-reminders__actions {
  margin-block: 14px;
}
.self-reminders__actions,
.self-reminders__record-actions {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-action);
}
.self-reminders__record-actions button {
  min-height: 44px;
  padding: 8px 12px;
  border-radius: 8px;
  font-size: 0.875rem;
}
.self-reminders__record-actions button:active:not(:disabled) {
  opacity: 0.88;
}
.self-reminders__record-actions .reminder-remove {
  border: 1px solid var(--action-danger-text);
  background: var(--surface);
}
.self-reminders__record-actions .reminder-remove:hover:not(:disabled) {
  background: var(--action-danger-surface);
}
.self-reminders__record-actions .reminder-remove:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}
.self-reminders__conflict {
  margin-block: 12px;
  padding: 12px;
  border-radius: 10px;
  background: var(--surface-warning);
}
</style>
