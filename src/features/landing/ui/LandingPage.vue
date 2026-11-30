<script setup lang="ts">
import { RouterLink } from 'vue-router';
import ActionButton from '@/shared/ui/actions/ActionButton.vue';
import BrandMark from '@/shared/ui/branding/BrandMark.vue';
import reviewPreview from '../assets/review-preview.webp';
import example from '../example.json';
import LandingGallery from './LandingGallery.vue';

const signupAvailable = Boolean(
  import.meta.env.VITE_SUPABASE_URL && import.meta.env.VITE_SUPABASE_ANON_KEY && import.meta.env.VITE_ENABLE_SIGNUP === 'true',
);
const signInLocation = { path: '/access', query: { mode: 'sign-in' } };
const signUpLocation = { path: '/access', query: { mode: 'sign-up' } };
const features = [
  {
    title: 'Записи дня',
    text: 'Сохраните мысль или событие. По желанию отмечайте сон, энергию, активность и условия дня. Состав разделов можно настроить.',
  },
  {
    title: 'Неделя и месяц',
    text: 'Перечитайте записи периода и сохраните своё впечатление. В месяце видны выводы недель. Обзор можно заполнить и по памяти.',
  },
  {
    title: 'Динамика',
    text: 'Посмотрите, что менялось со временем. Сравнивайте записи за 3, 6 или 12 месяцев и возвращайтесь к событиям и выводам.',
  },
  {
    title: 'Цель и личный эксперимент',
    text: 'Если хотите что-то изменить, выберите цель или попробуйте одно условие в личном эксперименте. Запишите, что заметили. Эти возможности необязательны.',
  },
  {
    title: 'Журнал',
    text: 'Ищите заметки дня, итоги, события и личные напоминания по словам. Из найденной записи можно открыть оригинал.',
  },
  {
    title: 'Копии и внешний анализ',
    text: 'Скачайте резервную копию или восстановите записи из неё. Для разбора в выбранной нейросети можно отдельно подготовить данные и текст с вопросами.',
  },
];
</script>

<template>
  <div class="landing-page">
    <header class="landing-header">
      <a class="landing-brand" href="#top" aria-label="Траектория — начало страницы"><BrandMark /><strong>Траектория</strong></a>
      <nav class="landing-nav" aria-label="Разделы страницы">
        <a href="#example">Примеры</a><a href="#features">Возможности</a><a href="#privacy">Данные</a>
      </nav>
      <ActionButton :as="RouterLink" variant="secondary" :to="signInLocation">Войти</ActionButton>
    </header>
    <main id="top">
      <section class="landing-hero" aria-labelledby="landing-title">
        <div>
          <p class="landing-kicker">Траектория · личный дневник</p>
          <h1 id="landing-title">Из чего складываются ваши дни</h1>
          <p class="landing-hero__lead">
            Записывайте события, мысли и итоги. В обзорах недели и месяца возвращайтесь к записям и отмечайте, каким для вас был этот
            период.
          </p>
          <p class="landing-hero__note">
            Можно начать с одной заметки. Заполнять дневник каждый день, следить за показателями или ставить цель необязательно.
          </p>
          <div class="landing-actions">
            <ActionButton as="a" variant="primary" href="#example">Посмотреть примеры</ActionButton
            ><RouterLink v-if="signupAvailable" :to="signUpLocation">Создать аккаунт</RouterLink
            ><a v-else href="#features">Все возможности</a>
          </div>
        </div>
        <figure class="landing-hero__preview">
          <img :src="reviewPreview" :alt="`Фрагмент обзора недели. ${example.week}`" width="324" height="123" decoding="async" />
        </figure>
      </section>
      <section id="example" class="landing-section landing-example" aria-labelledby="example-title">
        <div class="landing-section__heading">
          <p class="landing-kicker">Вымышленный пример записей</p>
          <h2 id="example-title">От записи дня к картине месяца</h2>
        </div>
        <ol class="landing-example__steps">
          <li>
            <span class="landing-example__period">День</span>
            <h3>Сохранить момент</h3>
            <blockquote>{{ example.day }}</blockquote>
          </li>
          <li>
            <span class="landing-example__period">Неделя</span>
            <h3>Вспомнить неделю</h3>
            <blockquote>{{ example.week }}</blockquote>
          </li>
          <li>
            <span class="landing-example__period">Месяц</span>
            <h3>Увидеть месяц целиком</h3>
            <blockquote>{{ example.month }}</blockquote>
          </li>
        </ol>
      </section>
      <section id="product" class="landing-section landing-product" aria-labelledby="product-title">
        <div class="landing-section__heading">
          <h2 id="product-title">Как это выглядит</h2>
          <p>Та же история на экранах «Сегодня», «Неделя», «Месяц» и «Журнал».</p>
        </div>
        <LandingGallery />
      </section>
      <section id="features" class="landing-section" aria-labelledby="features-title">
        <div class="landing-section__heading">
          <h2 id="features-title">Что можно делать</h2>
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
          <h2 id="privacy-title">Ваши данные</h2>
          <p>Траектория не публикует ваши записи.</p>
        </div>
        <div class="landing-features">
          <article>
            <h3>Устройство и аккаунт</h3>
            <p>Записи сохраняются в браузере и синхронизируются с облачной копией аккаунта. Состояние синхронизации видно в приложении.</p>
          </article>
          <article>
            <h3>Внешний анализ — по вашему действию</h3>
            <p>
              Траектория сама не отправляет ваши записи в нейросети. Вы выбираете, какие данные скачать или скопировать и куда их
              передавать.
            </p>
          </article>
          <article>
            <h3>Копия и удаление</h3>
            <p>В настройках можно скачать резервную копию, очистить записи или удалить аккаунт.</p>
          </article>
        </div>
      </section>
      <section class="landing-final" aria-label="Доступ к приложению">
        <RouterLink v-if="signupAvailable" :to="signUpLocation">Создать аккаунт</RouterLink
        ><RouterLink :to="signInLocation">Войти в Траекторию</RouterLink>
      </section>
    </main>
    <footer class="landing-footer">
      <strong>Траектория</strong>
      <div>
        <RouterLink to="/data-policy">Политика конфиденциальности</RouterLink><RouterLink to="/terms">Условия использования</RouterLink
        ><a href="https://github.com/Dmitryaf/trajectory-life" rel="noreferrer">GitHub</a>
      </div>
    </footer>
  </div>
</template>

<style scoped src="./LandingPage.css"></style>
