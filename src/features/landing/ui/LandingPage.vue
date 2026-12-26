<script setup lang="ts">
import { ref, onMounted } from 'vue';
import CabinScene from '@/shared/ui/atmosphere/CabinScene.vue';
import { RouterLink, useRoute } from 'vue-router';
import ActionButton from '@/shared/ui/actions/ActionButton.vue';
import BrandMark from '@/shared/ui/branding/BrandMark.vue';
import reviewPreview from '../assets/review-preview.webp';
import example from '../example.json';
import LandingGallery from './LandingGallery.vue';
import { deviceAvailable, deviceDiary } from '@/services/deviceDiary';

const showProtection = deviceAvailable && !deviceDiary && import.meta.env.VITE_ENABLE_DIARY_PROTECTION === 'true';
const signupAvailable = Boolean(
  import.meta.env.VITE_SUPABASE_URL && import.meta.env.VITE_SUPABASE_ANON_KEY && import.meta.env.VITE_ENABLE_SIGNUP === 'true',
);
const route = useRoute();
const signInLocation = '/login';
const signUpLocation = '/register';
const ready = ref(false);
const still = ref(false);
const page = ref(0);
onMounted(() => {
  ready.value = true;
});
const chapters = [
  {
    label: 'Сентябрь',
    date: '2026-09-15',
    title: 'Обычная неделя',
    lines: [
      [
        '14 сентября · Заметка',
        'Плохо спал, весь день хотелось спать. После работы зашёл в магазин, приготовил поесть, посмотрел пару серий. В целом ничего особенного.',
      ],
      ['15 сентября · Событие', 'Сегодня решил пройтись после работы. Вышел на пару остановок раньше. Давно так не гулял.'],
      ['16 сентября', 'Записей нет'],
      [
        '17 сентября · Мысль',
        'Заметил, что в последнее время вообще никуда не выбираюсь. Работа, дом, компьютер. Надо бы почаще выходить хотя бы погулять.',
      ],
    ],
  },
  {
    label: 'Декабрь',
    date: '2026-12-19',
    title: 'Наконец-то закончил проект',
    lines: [
      [
        '3 декабря · Мои ориентиры',
        'Хочу меньше времени тратить на работу и больше заниматься своими делами. Вернуться в зал, почаще видеться с друзьями. Хотя бы выходные оставить свободными.',
      ],
      ['11 декабря · Итог', 'Наконец-то закончил проект, который тянулся с октября. Думал, что потребуется ещё недели две.'],
      [
        'Обзор недели',
        'Неделя какая-то тяжёлая получилась. Опять несколько раз задерживался на работе. В зал так и не сходил, хотя собирался. В субботу вообще ничего не делал, проспал до обеда. Зато в воскресенье встретились с ребятами, хорошо посидели.',
      ],
    ],
  },
  {
    label: 'Март',
    date: '2027-03-15',
    title: 'Полгода спустя',
    lines: [
      [
        '12 марта · Событие',
        'Первый раз за долгое время сходил в бассейн. Думал, будет тяжело, но на удивление нормально. Надо будет ещё сходить.',
      ],
      [
        '15 марта · Мысль',
        'Сегодня перечитал свои записи за сентябрь. Забавно, тогда я даже просто выйти погулять не мог себя заставить. Сейчас почти каждый день после работы хожу пешком. Даже не заметил, когда это вошло в привычку.',
      ],
      [
        'Мои ориентиры',
        'С работой стало поспокойнее. Хочу теперь разобраться со сном, а то опять начал ложиться в два-три часа ночи. Ну и с бассейном попробовать, может, понравится больше, чем зал.',
      ],
    ],
  },
];
const features = [
  {
    title: 'Сегодня',
    text: 'Запишите, чем запомнился день. По желанию выберите область жизни, добавьте пару слов о сне или отметьте, сколько было сил. В настройках можно выбрать, что показывать на странице дня.',
  },
  {
    title: 'Ориентиры',
    text: 'Запишите, что для вас важно и на что хочется оставить время. Сохраните свои принципы или вопросы к себе. Ответы на вопросы останутся в дневнике как мысли.',
  },
  {
    title: 'Моя история',
    text: 'В «Дневнике» найдите запись по паре слов и добавьте её в избранное. Выберите год в календаре, чтобы перечитать избранные записи, обзоры и изменения ориентиров.',
  },
  {
    title: 'Неделя и месяц',
    text: 'Откройте обзор в «Дневнике». Перечитайте записи по дням и сохраните своё впечатление. В конце месяца можно вернуться к выводам каждой недели.',
  },
  {
    title: 'Наблюдения',
    text: 'Сравните сон и энергию до и после события или посмотрите, как прошёл ваш эксперимент. С графика можно перейти к записям за выбранный период.',
  },
  {
    title: 'Копии и внешний анализ',
    text: 'Скачайте резервную копию или восстановите записи из неё. Для разбора в выбранной нейросети можно отдельно подготовить данные и текст с вопросами.',
  },
];
</script>

<template>
  <div class="landing-page" data-cabin-atmosphere>
    <header class="landing-header">
      <a class="landing-brand" href="#top" aria-label="Траектория — начало страницы"><BrandMark /><strong>Траектория</strong></a>
      <nav class="landing-nav" aria-label="Разделы страницы">
        <a href="#example">Примеры</a><a href="#features">Возможности</a><a href="#privacy">Данные</a>
      </nav>
      <ActionButton :as="RouterLink" variant="secondary" :to="route.meta.fromDiary ? '/today' : signInLocation">{{
        route.meta.fromDiary ? 'В дневник' : 'Войти'
      }}</ActionButton>
    </header>
    <main id="top">
      <section class="landing-hero" aria-labelledby="landing-title">
        <div>
          <p class="landing-kicker">Личный дневник</p>
          <h1 id="landing-title">Из чего складывается ваша жизнь?</h1>
          <p class="landing-hero__lead">
            Сохраняйте события, мысли и итоги. Через месяц или год можно вернуться и вспомнить, как вы жили и что тогда было для вас важно.
          </p>
          <p class="landing-hero__note">Можно писать по одной строчке. Можно пропускать дни.</p>
          <div class="landing-actions">
            <ActionButton
              v-if="deviceAvailable && !route.meta.fromDiary && !deviceDiary"
              as="a"
              variant="primary"
              href="/device/today?choose=1"
              >Начать без регистрации</ActionButton
            >
            <a href="#example">Посмотреть примеры</a>
            <a v-if="!deviceAvailable || route.meta.fromDiary" href="#features">Все возможности</a>
          </div>
        </div>
        <div class="landing-window">
          <CabinScene v-if="ready" immersive :still="still" />
          <button
            v-if="ready"
            class="window-toggle"
            type="button"
            :aria-label="still ? 'Оживить пейзаж' : 'Остановить движение пейзажа'"
            @click="still = !still"
          >
            <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" fill="currentColor">
              <path :d="still ? 'M4 2L14 8 4 14Z' : 'M4 2H7V14H4ZM9 2H12V14H9Z'" />
            </svg>
          </button>
        </div>
      </section>
      <section id="example" class="landing-section landing-example" aria-labelledby="example-title">
        <div class="landing-section__heading">
          <h2 id="example-title">Что записывать, если ничего особенного не произошло?</h2>
          <p>Можно написать, как спалось или что делали вечером. Иногда приятно просто перечитать это через полгода.</p>
        </div>
        <div class="story-select">
          <span>Вымышленный пример записей</span>
          <div v-if="ready" role="group" aria-label="Перелистать дневник">
            <button v-for="(chapter, i) in chapters" :key="chapter.label" type="button" :aria-pressed="page === i" @click="page = i">
              {{ chapter.label }}
            </button>
          </div>
        </div>
        <div class="story-book">
          <div class="story-left">
            <CabinScene v-if="ready" inset :date="chapters[page].date" :still="still" />
            <h3>{{ chapters[page].title }}</h3>
            <p>Из дневника · {{ chapters[page].label.toLowerCase() }}</p>
          </div>
          <div class="story-right" aria-live="polite" aria-atomic="true">
            <ol :key="page" class="landing-example__steps">
              <li v-for="[day, line] in chapters[page].lines" :key="day">
                <strong>{{ day }}</strong>
                <p :class="{ 'story-empty': line === 'Записей нет' }">{{ line }}</p>
              </li>
            </ol>
          </div>
        </div>
        <div class="story-reflection">
          <div>
            <h3>Что было важно тогда?</h3>
            <p>
              Откройте итоги недели и перечитайте записи по дням. В конце месяца вы увидите, о чём писали чаще всего, и сможете вернуться к
              итогам каждой недели.
            </p>
            <p>Для обзора достаточно нескольких слов о том, как прошла неделя.</p>
          </div>
          <figure class="landing-hero__preview">
            <img
              :src="reviewPreview"
              :alt="`Фрагмент обзора недели. ${example.week}`"
              width="338"
              height="158"
              loading="lazy"
              decoding="async"
            />
          </figure>
        </div>
      </section>
      <section id="product" class="landing-section landing-product" aria-labelledby="product-title">
        <div class="landing-section__heading">
          <h2 id="product-title">Что я увижу через полгода?</h2>
          <p>В «Моей истории» можно найти, когда вы впервые о чём-то задумались, что решили и что было дальше.</p>
        </div>
        <LandingGallery />
      </section>
      <section id="features" class="landing-section" aria-labelledby="features-title">
        <div class="landing-section__heading">
          <h2 id="features-title">Как понять, куда я двигаюсь?</h2>
          <p>Сравните, что было для вас важно в начале месяца и на что в итоге уходило время.</p>
        </div>
        <div class="landing-features">
          <article v-for="feature in features" :key="feature.title">
            <h3>{{ feature.title }}</h3>
            <p>{{ feature.text }}</p>
          </article>
        </div>
      </section>
      <section id="privacy" class="landing-section landing-privacy" aria-labelledby="privacy-title">
        <div class="landing-section__heading">
          <h2 id="privacy-title">Кто может прочитать мои записи?</h2>
          <p>Другие пользователи не видят ваших записей.</p>
          <p v-if="showProtection">
            В настройках можно защитить облачную копию паролем. С этой защитой в облаке хранится только зашифрованный текст записей.
          </p>
          <RouterLink to="/privacy">Приватность и защита данных</RouterLink>
        </div>
        <div class="landing-features">
          <article>
            <h3>Где хранятся записи</h3>
            <p v-if="deviceAvailable">
              Без регистрации дневник хранится только в этом браузере. После входа в аккаунт записи автоматически синхронизируются между
              устройствами.
            </p>
            <p v-else>Записи сохраняются в этом браузере. Перед сменой устройства скачайте резервную копию.</p>
          </article>
          <article>
            <h3>Резервная копия</h3>
            <p>
              Если вы случайно удалите записи, их можно восстановить из сохранённого файла. Чтобы открыть зашифрованную копию, введите
              пароль или код восстановления.
            </p>
          </article>
          <article>
            <h3>Записи для чата с нейросетью</h3>
            <p>
              Траектория сама не отправляет записи в нейросети. Выберите период, проверьте текст и перенесите его в свой чат. Ответ появится
              там.
            </p>
          </article>
        </div>
      </section>
      <section class="landing-final" aria-label="Доступ к приложению">
        <RouterLink v-if="route.meta.fromDiary" to="/today">Вернуться в дневник</RouterLink>
        <template v-else>
          <RouterLink v-if="signupAvailable" :to="signUpLocation">Создать аккаунт</RouterLink>
          <RouterLink :to="signInLocation">Войти в Траекторию</RouterLink>
        </template>
      </section>
    </main>
    <footer class="landing-footer">
      <strong>Траектория</strong>
      <div>
        <RouterLink to="/data-policy">Политика конфиденциальности</RouterLink><RouterLink to="/terms">Условия использования</RouterLink>
      </div>
    </footer>
  </div>
</template>

<style scoped src="./LandingPage.css"></style>
