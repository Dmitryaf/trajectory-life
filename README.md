# Траектория · Trajectory Life

[Открыть дневник](https://trajectory-life.ru) · [Политика конфиденциальности](https://trajectory-life.ru/data-policy) · [Документация для разработки](docs/README.md)

Что я делал всё лето? Когда мы в последний раз собирались вместе? Почему я решил сменить работу? В Траектории можно записать пару слов про обычный день, а через несколько месяцев перечитать, чем вы жили и что тогда было для вас важно. Писать каждый день необязательно.

![Сегодня — первая строка и записи дня на вымышленных данных](src/features/landing/assets/today-desktop.webp)

## Как устроен дневник

- **Сегодня.** Запишите итог, мысль или событие. По желанию добавьте заметку о сне, отметьте энергию или тренировку.
- **Ориентиры.** Запишите, как хотите жить и что требует внимания сейчас. Сформулируйте принципы и вопросы к себе. Сравните, как меняются ваши ответы. Здесь же можно начать эксперимент.
- **Обзоры.** Перечитайте неделю или месяц рядом с планами того времени. Для обзора достаточно одного впечатления.
- **Моя история.** Листайте месяцы в «Записях», сравнивайте сон, энергию и темы записей в «Наблюдениях». Найдите запись по словам, датам, области или виду и откройте исходный текст.

| Неделя | Наблюдения | Записи |
| --- | --- | --- |
| ![Обзор недели](src/features/landing/assets/week.webp) | ![Сравнение месяцев](src/features/landing/assets/history.webp) | ![История записей](src/features/landing/assets/journal.webp) |

На снимках вымышленные записи. Интерфейс на русском языке. Дневник можно установить как PWA.

## Хранение записей

Без регистрации дневник остаётся в этом браузере. Скачайте резервную копию до очистки данных или смены устройства. У аккаунта отдельный дневник с синхронизацией. Файл для анализа в нейросети отличается от резервной копии. Вы сами решаете, передавать ли его внешнему сервису.

## Local development

Use Node.js 22.22.2 or a later 22.x release, matching [package.json](package.json) and `.nvmrc`.

```sh
npm ci
npm run dev
```

The supplied environment defaults to local browser storage without mandatory authentication. Cloud sync requires a configured Supabase-compatible backend, migrations and Edge Functions. Keep privileged credentials out of all `VITE_*` values. Signup, feedback, error monitoring and product telemetry have separate configuration gates.

During development, run the tests for the behavior you changed and its direct dependencies. For example, to check backup downloads in Chromium, run the following commands.

```sh
npm test -- src/features/backup/__tests__/regular.test.ts
npx playwright install chromium
npm run test:e2e -- e2e/regular-backup.e2e.ts --project=chromium
```

Built with Vue 3, TypeScript, Pinia, Vue Router, Dexie, Supabase, ECharts and Vite. `npm run storybook` opens the component catalogue; `npm run landing:capture` refreshes screenshots using synthetic data.

## Data boundary

Product telemetry is opt-in and excludes journal text and recorded values. Local backup, cloud sync and analysis export are different operations. Unsaved editor drafts stay on the device, outside cloud sync and JSON backups.

[MIT License](LICENSE)
