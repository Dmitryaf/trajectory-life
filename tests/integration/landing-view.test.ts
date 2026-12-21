// @vitest-environment happy-dom

import { flushPromises, mount } from '@vue/test-utils';
import { createMemoryHistory, createRouter } from 'vue-router';
import { describe, expect, it } from 'vitest';
import App from '@/App.vue';
import LandingPage from '@/features/landing/ui/LandingPage.vue';
import DataPolicy from '@/features/landing/ui/DataPolicy.vue';

function createLandingRouter() {
  return createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', component: LandingPage, meta: { publicLanding: true } },
      { path: '/data-policy', component: DataPolicy, meta: { publicPage: true } },
      { path: '/login', component: { template: '<div>Вход</div>' } },
      { path: '/today', component: { template: '<div>Сегодня</div>' } },
    ],
  });
}

describe('public landing', () => {
  it('explains the product and links to the configured access flow without mounting the product shell', async () => {
    const router = createLandingRouter();
    await router.push('/');
    await router.isReady();
    const wrapper = mount(App, { global: { plugins: [router] } });
    await flushPromises();

    expect(wrapper.get('h1').text()).toBe('Из чего складывается ваша жизнь?');
    expect(wrapper.get('.landing-example').text()).toContain('Вымышленный пример записей');
    expect(wrapper.findAll('.landing-example__steps > li')).toHaveLength(4);
    expect(wrapper.text()).toContain('В конце месяца можно вернуться к выводам каждой недели');
    expect(wrapper.text()).toContain('Запишите итог, мысль или событие');
    expect(wrapper.text()).toContain('В «Дневнике» найдите запись по паре слов и добавьте её в избранное');
    expect(wrapper.text()).not.toContain('В заметке можно выбрать несколько тем');
    expect(wrapper.text()).toContain('Можно писать по одной строчке. Можно пропускать дни.');
    expect(wrapper.text()).not.toContain('Пропуски остаются пропусками');
    expect(wrapper.text()).toContain('Траектория сама не отправляет записи в нейросети');
    expect(wrapper.findAll('[role="tab"]')).toHaveLength(6);
    expect(wrapper.find('.data-policy-page').exists()).toBe(false);
    expect(wrapper.get('a[href="/data-policy"]').text()).toBe('Политика конфиденциальности');
    expect(wrapper.text()).not.toMatch(/Supabase|Vercel|Resend|Шифрование содержимого на стороне клиента/);
    expect(wrapper.find('.app-shell').exists()).toBe(false);
    expect(wrapper.findAll('a[href="/login"]')).toHaveLength(2);
    expect(wrapper.get('.landing-actions a[href="#example"]').text()).toBe('Посмотреть примеры');
    expect(wrapper.find('#example').exists()).toBe(true);
    expect(wrapper.get('.landing-hero__preview img').attributes('alt')).toContain('Фрагмент обзора недели');
    expect(wrapper.findAll('[role="tabpanel"] img')).toHaveLength(1);
  });

  it('opens the full policy as a public page without mounting the product shell', async () => {
    const router = createLandingRouter();
    await router.push('/data-policy');
    await router.isReady();
    const wrapper = mount(App, { global: { plugins: [router] } });
    await flushPromises();

    expect(wrapper.get('h1').text()).toBe('Политика конфиденциальности');
    expect(wrapper.findAll('h2')).toHaveLength(9);
    expect(wrapper.text()).toContain('Если вы ведёте дневник без регистрации');
    expect(wrapper.text()).toContain('Статистика использования');
    expect(wrapper.text()).toContain('старше 90 дней');
    expect(wrapper.text()).toContain('Для этих архивов предусмотрен срок хранения 30 дней');
    expect(wrapper.text()).not.toContain('Без сети запрос на удаление');
    expect(wrapper.text()).not.toContain('Скачанные файлы и записи на других устройствах');
    expect(wrapper.text()).not.toContain('очищаются по расписанию сервиса и его подрядчиков');
    expect(wrapper.find('details').exists()).toBe(false);
    expect(wrapper.find('.app-shell').exists()).toBe(false);
    expect(wrapper.text()).not.toMatch(/бесплат|Афонасенко|Дмитри|авторск/i);
    expect(wrapper.text()).toContain('почтовый сервис Resend');
    expect(wrapper.text()).not.toMatch(/Supabase|Vercel/);
    expect(wrapper.get('a[aria-label="Траектория — главная страница"]').attributes('href')).toBe('/');
  });
});
