<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { useAppStore } from '@/stores/app';
import { todayKey } from '@/services/dates';
import ActionButton from '@/shared/ui/actions/ActionButton.vue';

const router = useRouter();
const store = useAppStore();
const steps = [
  {
    title: 'Что оставить на «Сегодня»?',
    text: 'В настройках можно выбрать, что записывать каждый день. Например, оставить сон и энергию, а питание и вес скрыть. Вернуть их можно в любой момент.',
    action: 'Выбрать блоки дня',
    path: '/settings',
    hash: '#daily-blocks',
  },
  {
    title: 'Как прошёл ваш день?',
    text: 'Начните с одной фразы. Например, «После работы ненадолго вышел во двор». Потом эту запись можно найти в журнале.',
    save: 'addResult',
    action: 'Начать запись',
    path: '/today',
  },
  {
    title: 'Что получилось?',
    text: 'Починили кран, дочитали книгу или наконец отдохнули? В «Итогах» можно сохранить и такие вещи.',
    save: 'addResult',
    action: 'Открыть итоги',
    path: '/results',
  },
  {
    title: 'Что хочется запомнить?',
    text: 'Встреча по дороге домой — событие. То, о чём вы потом думали, можно записать как мысль.',
    save: 'addLifeEvent',
    action: 'Открыть события и мысли',
    path: '/events',
  },
  {
    title: 'Что вам сейчас важно?',
    text: 'В «Моих ориентирах» можно написать, как хочется жить. Например, оставлять вечер пятницы свободным. К этому можно вернуться в любой момент.',
    save: 'saveCourse',
    action: 'Открыть мои ориентиры',
    path: '/course',
  },
  {
    title: 'Где найти свои записи?',
    text: 'В журнале собраны итоги, события и мысли. Введите имя или пару слов, чтобы найти запись и вернуться к тому дню.',
    action: 'Открыть журнал',
    path: '/more',
  },
  {
    title: 'К чему хочется возвращаться?',
    text: 'Принцип — «Сначала выслушаю, потом отвечу». Вопрос к себе — «Чему мне пора научиться, чтобы оставаться востребованным в своей профессии?»',
    action: 'Посмотреть принципы и вопросы',
    path: '/self-reminders',
  },
  {
    title: 'Что изменилось со временем?',
    text: 'В «Динамике» можно посмотреть, как менялись сон и энергия, а в «Моей истории» — перечитать записи любого месяца.',
    action: 'Открыть динамику',
    path: '/trends',
  },
  {
    title: 'Что попробовать?',
    text: 'В экспериментах можно проверить идею. Например, неделю выходить на прогулку после работы и потом вспомнить, как спалось.',
    action: 'Посмотреть эксперименты',
    path: '/today/experiment',
  },
  {
    title: 'Каким запомнилось это время?',
    text: 'В конце недели или месяца перечитайте записи и напишите, как прошёл этот период. Достаточно пары фраз. Пропущенные дни заполнять не нужно.',
    action: 'Посмотреть неделю',
    path: '/week',
  },
];
const index = ref(-1);
const step = computed(() => steps[index.value]);
const folded = ref(false);
const heading = ref<HTMLElement>();
const guide = ref<HTMLElement>();
const route = router.currentRoute;
const active = computed(() => step.value && steps.some((s) => s.path === route.value.path));
async function show(i: number) {
  index.value = i;
  folded.value = false;
  await nextTick();
  heading.value?.focus({ preventScroll: true });
  guide.value?.scrollIntoView({ block: 'nearest' });
}
watch(
  () => route.value.query.guide,
  async (value) => {
    if (value !== 'start' || route.value.path !== '/today') {
      return;
    }
    await router.replace(route.value.query['first-use'] === 'day' ? '/today?first-use=day' : '/today');
    await show(0);
  },
  { immediate: true },
);
watch(
  () => route.value.path,
  (path) => {
    if (!steps.some((s) => s.path === path)) {
      index.value = -1;
    }
  },
);
function close() {
  index.value = -1;
  folded.value = false;
}
async function open() {
  const { path, hash } = step.value;
  if (path === '/week') {
    close();
  } else {
    folded.value = true;
  }
  if (path === '/today') {
    await router.push({ path, query: route.value.query['first-use'] === 'day' ? { 'first-use': 'day' } : {}, hash: '#write-today' });
    await nextTick();
    document.querySelector<HTMLTextAreaElement>('#write-today textarea')?.focus();
  } else if (path === '/events' || path === '/results') {
    await router.push({ path, query: { create: '1', date: todayKey() } });
  } else {
    await router.push({ path, hash });
  }
}
// Import, sync and draft updates must never advance a person's tour.
store.$onAction(({ name, after }) => {
  const current = step.value;
  if (!current || (current.save !== name && !(current.path === '/today' && name === 'addLifeEvent')) || current.path !== route.value.path) {
    return;
  }
  after(() => {
    if (step.value === current && route.value.path === current.path) {
      void show(index.value + 1);
    }
  });
});
</script>

<template>
  <aside v-if="active" ref="guide" aria-label="Знакомство с дневником" class="diary-guide" @keydown.esc="close">
    <button class="guide-close" type="button" aria-label="Закончить знакомство" @click="close">×</button>
    <button v-if="folded" class="guide-skip" type="button" @click="show(index + 1)">Продолжить знакомство →</button>
    <div v-else :key="index" class="guide-page">
      <small>Знакомство с дневником · {{ index + 1 }} из {{ steps.length }}</small>
      <div aria-live="polite">
        <h2 ref="heading" tabindex="-1">{{ step.title }}</h2>
        <p>{{ step.text }}</p>
      </div>
      <div class="guide-controls">
        <ActionButton type="button" variant="secondary" @click="open">{{ step.action }}</ActionButton>
        <button v-if="index" type="button" class="guide-skip" @click="show(index - 1)">Назад</button>
        <button type="button" class="guide-skip" @click="index === steps.length - 1 ? close() : show(index + 1)">
          {{ index === steps.length - 1 ? 'Готово' : 'Дальше' }}
        </button>
      </div>
    </div>
  </aside>
</template>
<style scoped>
.diary-guide {
  position: relative;
  max-width: 760px;
  margin: 12px auto 22px;
  background: var(--desk-sheet);
  color: var(--desk-ink);
  padding: 12px clamp(16px, 4vw, 36px);
  border: 1px solid var(--desk-rule);
  border-radius: 5px;
  box-shadow: 0 6px 18px var(--desk-rule);
  scroll-margin-block: 100px;
}
.diary-guide::after {
  content: '';
  position: absolute;
  top: -2px;
  right: 60px;
  width: 15px;
  height: 29px;
  background: var(--desk-accent);
  clip-path: polygon(0 0, 100% 0, 100% 100%, 50% 80%, 0 100%);
}
.guide-page {
  padding-block: 8px;
}
.guide-page small {
  color: var(--desk-leaf);
  display: block;
  padding-right: 66px;
}
h2 {
  font: 400 clamp(23px, 3vw, 31px)/1.2 var(--desk-type);
  margin: 14px 0 8px;
}
p {
  line-height: 1.55;
  margin: 0 0 16px;
}
.guide-close,
.guide-skip {
  border: none;
  background: none;
  min-height: 44px;
  color: var(--desk-leaf);
  font-weight: 700;
  cursor: pointer;
}
.guide-close {
  position: absolute;
  top: 3px;
  right: 4px;
  width: 44px;
  font-size: 26px;
}
.guide-skip {
  padding: 0 4px;
  font-size: 14px;
}
.guide-controls {
  display: flex;
  align-items: center;
  gap: 6px 16px;
  flex-wrap: wrap;
}
@media (prefers-reduced-motion: no-preference) {
  .guide-page {
    animation: page-in 0.3s ease-out;
  }
  @keyframes page-in {
    from {
      transform: translateY(5px);
      opacity: 0.2;
    }
  }
}
</style>
