# Карта «Траектории»

Дневник связывает факты дня, итоги, события и размышления за период. Ввод добровольный. Пропуск нельзя считать нулём или оценкой человека. Начните со своей строки и откройте только нужный сценарий или область. Для правки сверяйте её с кодом и тестом.

## По симптому

| Задача                                               | С чего начать                                        |
| ---------------------------------------------------- | ---------------------------------------------------- |
| В Orbit нет отдельного доступа к решению недели      | [Оболочка и согласие](modules/APP_SHELL.md)          |
| Загрузка, мелькает вход, при старте баннер           | [Открытие дневника](flows/APP_STARTUP.md)            |
| Пропал ввод, запись не сохранилась                   | [День, редактор или расписание](flows/SAVE_ENTRY.md) |
| Разные версии на устройствах, конфликт               | [Сверка с облаком](flows/CLOUD_SYNC.md)              |
| Не открывается JSON, что будет заменено              | [Восстановление копии](flows/RESTORE_BACKUP.md)      |
| Первый клик перезагрузил страницу, устарел интерфейс | [Смена версии PWA](flows/PWA_UPDATE.md)              |
| Не показан принцип, нет звука или push               | [Путь уведомления](flows/NOTIFICATIONS.md)           |

## По экрану

Адреса определяет [маршрутизатор](https://github.com/Dmitryaf/trajectory-life/blob/main/src/main.ts). View соединяет экран с функциональными областями. Для первого входа, подписок, черновиков и других задач без отдельного адреса см. таблицу областей ниже.

| Путь                | Раздел                                        | Вход в код                                                                                                 |
| ------------------- | --------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| `/`                 | [Главная](modules/LANDING.md)                 | [LandingView](https://github.com/Dmitryaf/trajectory-life/blob/main/src/views/LandingView.vue)             |
| `/data-policy`      | [Конфиденциальность](modules/LANDING.md)      | [DataPolicyView](https://github.com/Dmitryaf/trajectory-life/blob/main/src/views/DataPolicyView.vue)       |
| `/terms`            | [Условия](modules/LANDING.md)                 | [TermsOfUseView](https://github.com/Dmitryaf/trajectory-life/blob/main/src/views/TermsOfUseView.vue)       |
| `/login`            | [Вход](modules/AUTH.md)                       | [AccessView](https://github.com/Dmitryaf/trajectory-life/blob/main/src/views/AccessView.vue)               |
| `/register`         | [Регистрация](modules/AUTH.md)                | [AccessView](https://github.com/Dmitryaf/trajectory-life/blob/main/src/views/AccessView.vue)               |
| `/forgot-password`  | [Запрос ссылки](modules/AUTH.md)              | [AccessView](https://github.com/Dmitryaf/trajectory-life/blob/main/src/views/AccessView.vue)               |
| `/access`           | [Вход](modules/AUTH.md)                       | [AccessView](https://github.com/Dmitryaf/trajectory-life/blob/main/src/views/AccessView.vue)               |
| `/password-reset`   | [Смена пароля](modules/AUTH.md)               | [PasswordResetView](https://github.com/Dmitryaf/trajectory-life/blob/main/src/views/PasswordResetView.vue) |
| `/today`            | [Сегодня](modules/TODAY.md)                   | [TodayView](https://github.com/Dmitryaf/trajectory-life/blob/main/src/views/TodayView.vue)                 |
| `/course`           | [Мои ориентиры](modules/REVIEWS.md)           | [CourseView](https://github.com/Dmitryaf/trajectory-life/blob/main/src/views/CourseView.vue)               |
| `/today/experiment` | [Эксперимент](modules/EXPERIMENTS.md)         | [ExperimentView](https://github.com/Dmitryaf/trajectory-life/blob/main/src/views/ExperimentView.vue)       |
| `/week`             | [Неделя](modules/REVIEWS.md)                  | [WeekView](https://github.com/Dmitryaf/trajectory-life/blob/main/src/views/WeekView.vue)                   |
| `/month`            | [Месяц](modules/REVIEWS.md)                   | [MonthView](https://github.com/Dmitryaf/trajectory-life/blob/main/src/views/MonthView.vue)                 |
| `/trends`           | [Динамика](modules/ANALYTICS.md)              | [TrendsView](https://github.com/Dmitryaf/trajectory-life/blob/main/src/views/TrendsView.vue)               |
| `/more`             | [Журнал и поиск](modules/JOURNAL.md)          | [MoreView](https://github.com/Dmitryaf/trajectory-life/blob/main/src/views/MoreView.vue)                   |
| `/events`           | [События и мысли](modules/JOURNAL.md)         | [EventsView](https://github.com/Dmitryaf/trajectory-life/blob/main/src/views/EventsView.vue)               |
| `/results`          | [Итоги](modules/JOURNAL.md)                   | [ResultsView](https://github.com/Dmitryaf/trajectory-life/blob/main/src/views/ResultsView.vue)             |
| `/self-reminders`   | [Напоминания себе](modules/SELF_REMINDERS.md) | [SelfRemindersView](https://github.com/Dmitryaf/trajectory-life/blob/main/src/views/SelfRemindersView.vue) |
| `/settings`         | [Настройки](modules/SETTINGS.md)              | [SettingsView](https://github.com/Dmitryaf/trajectory-life/blob/main/src/views/SettingsView.vue)           |
| `/install`          | [Установка](modules/PWA.md)                   | [InstallView](https://github.com/Dmitryaf/trajectory-life/blob/main/src/views/InstallView.vue)             |
| `/:pathMatch(.*)*`  | [Неизвестный адрес](modules/APP_SHELL.md)     | [NotFoundView](https://github.com/Dmitryaf/trajectory-life/blob/main/src/views/NotFoundView.vue)           |

## Связи разделов

Стрелка обозначает использование данных или переход пользователя. Для технических зависимостей есть отдельная [таблица прямых импортов](development/FEATURE_IMPORTS.md).

```mermaid
flowchart LR
  A[Сегодня] --> B[Неделя]
  A --> C[Месяц]
  B --> C
  A --> D[Динамика]
  B --> D
  C --> D
  A -->|Быстрый ввод| E[События и итоги]
  J[Журнал] -->|Поиск| E
  J -->|Поиск| B
  J --> F[Напоминания себе]
  F -->|Принципы| A
  F --> G[Расписание]
  H[Настройки] --> G
  H -->|Состав дня| A
  I[Эксперимент] --> A
  I --> D
```

## По области кода

| Каталог в src/features                                                                                         | Ответственность и проверки                                                       |
| -------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| [app-shell](https://github.com/Dmitryaf/trajectory-life/tree/main/src/features/app-shell/)                     | [Оболочка, меню, доступ и готовность данных](modules/APP_SHELL.md)               |
| [landing](https://github.com/Dmitryaf/trajectory-life/tree/main/src/features/landing/)                         | [Публичные страницы и галерея](modules/LANDING.md)                               |
| [auth](https://github.com/Dmitryaf/trajectory-life/tree/main/src/features/auth/)                               | [Сессия, вход, регистрация, восстановление пароля](modules/AUTH.md)              |
| [first-use](https://github.com/Dmitryaf/trajectory-life/tree/main/src/features/first-use/)                     | [Первый обзор и начало с текущего дня](modules/FIRST_USE.md)                     |
| [daily-entry](https://github.com/Dmitryaf/trajectory-life/tree/main/src/features/daily-entry/)                 | [Форма дня, блоки, текущая цель](modules/TODAY.md)                               |
| [editor-drafts](https://github.com/Dmitryaf/trajectory-life/tree/main/src/features/editor-drafts/)             | [Черновики редакторов и защита ввода](modules/EDITOR_DRAFTS.md)                  |
| [reviews](https://github.com/Dmitryaf/trajectory-life/tree/main/src/features/reviews/)                         | [Период, решения и приглашения к обзору](modules/REVIEWS.md)                     |
| [journal](https://github.com/Dmitryaf/trajectory-life/tree/main/src/features/journal/)                         | [Поиск, быстрый ввод, архивы событий и итогов](modules/JOURNAL.md)               |
| [self-reminders](https://github.com/Dmitryaf/trajectory-life/tree/main/src/features/self-reminders/)           | [Тексты, группы, закрепление и архив](modules/SELF_REMINDERS.md)                 |
| [scheduled-reminders](https://github.com/Dmitryaf/trajectory-life/tree/main/src/features/scheduled-reminders/) | [Расписание, карточка принципа, звук и Web Push](modules/SCHEDULED_REMINDERS.md) |
| [course](https://github.com/Dmitryaf/trajectory-life/tree/main/src/features/course/)                           | [Мои ориентиры, цели и история изменений](modules/REVIEWS.md)                    |
| [experiments](https://github.com/Dmitryaf/trajectory-life/tree/main/src/features/experiments/)                 | [План, отметки и завершение эксперимента](modules/EXPERIMENTS.md)                |
| [analytics](https://github.com/Dmitryaf/trajectory-life/tree/main/src/features/analytics/)                     | [Выборки, сравнения и графики](modules/ANALYTICS.md)                             |
| [settings](https://github.com/Dmitryaf/trajectory-life/tree/main/src/features/settings/)                       | [Состав дня, справочники и группы настроек](modules/SETTINGS.md)                 |
| [backup](https://github.com/Dmitryaf/trajectory-life/tree/main/src/features/backup/)                           | [Снимок для восстановления](modules/BACKUP_EXPORT.md)                            |
| [analysis](https://github.com/Dmitryaf/trajectory-life/tree/main/src/features/analysis/)                       | [Выбор периода внешнего анализа](modules/BACKUP_EXPORT.md)                       |
| [export](https://github.com/Dmitryaf/trajectory-life/tree/main/src/features/export/)                           | [Формирование отчёта, скачивание и буфер обмена](modules/BACKUP_EXPORT.md)       |
| [sync](https://github.com/Dmitryaf/trajectory-life/tree/main/src/features/sync/)                               | [Обмен с облаком и конфликты](modules/SYNC.md)                                   |
| [pwa](https://github.com/Dmitryaf/trajectory-life/tree/main/src/features/pwa/)                                 | [Установка и смена сборки](modules/PWA.md)                                       |
| [feedback](https://github.com/Dmitryaf/trajectory-life/tree/main/src/features/feedback/)                       | [Обращения пользователя](modules/FEEDBACK.md)                                    |
| [telemetry](https://github.com/Dmitryaf/trajectory-life/tree/main/src/features/telemetry/)                     | [Согласие и события продукта](modules/TELEMETRY.md)                              |

## Общие границы

- [Атмосфера дневника](modules/ATMOSPHERE.md) описывает оформление «Сегодня», обзоров, журнала и динамики, а также проверку тем, движения и узкого экрана.
- Форма передаёт команду [store](https://github.com/Dmitryaf/trajectory-life/blob/main/src/stores/app.ts), затем следуют транзакция [IndexedDB](https://github.com/Dmitryaf/trajectory-life/blob/main/src/db.ts), обновление состояния и облачная очередь. Черновики остаются локальными.
- [Модель](https://github.com/Dmitryaf/trajectory-life/tree/main/src/model/) нужна при изменении полей, трактовки пропусков и совместимости. [Общие компоненты](https://github.com/Dmitryaf/trajectory-life/tree/main/src/shared/ui/) и [токены](https://github.com/Dmitryaf/trajectory-life/blob/main/src/styles/tokens.css) проверяйте до локального изменения повторяющегося интерфейса.
- [API](https://github.com/Dmitryaf/trajectory-life/tree/main/api/) принимает обращения и технические ошибки. [Миграции](https://github.com/Dmitryaf/trajectory-life/tree/main/supabase/migrations/) и [Edge Functions](https://github.com/Dmitryaf/trajectory-life/tree/main/supabase/functions/) определяют серверную сторону. Перед проверками прочитайте [условия проверки](README.md).
- [Поддержка карты](README.md) описывает проверку ссылок и обновление импортов.
