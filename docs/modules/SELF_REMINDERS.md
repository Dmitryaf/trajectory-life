# Напоминания себе

В журнале человек хранит принципы, вопросы к себе и уроки прошлого. При жалобе на время уведомления переходите к [расписанию](../../docs/modules/SCHEDULED_REMINDERS.md).

## Где искать

- На `/self-reminders` [SelfRemindersPage.vue](https://github.com/Dmitryaf/trajectory-life/blob/main/src/features/self-reminders/ui/SelfRemindersPage.vue) выбирает категорию. Параметр `entry` ведёт к записи даже в архиве. Без найденной записи действуют `view=archive` и хеш категории.
- [useSelfReminderEditor.ts](https://github.com/Dmitryaf/trajectory-life/blob/main/src/features/self-reminders/useSelfReminderEditor.ts) обрабатывает сохранение, закрепление, архив и конфликт. Для импорта отдельных записей смотрите [import.ts](https://github.com/Dmitryaf/trajectory-life/blob/main/src/features/self-reminders/import.ts).
- [TodayPrinciplesDisclosure.vue](https://github.com/Dmitryaf/trajectory-life/blob/main/src/features/self-reminders/ui/TodayPrinciplesDisclosure.vue) выводит подборку на «Сегодня». Отдельную карточку по расписанию рисует другой компонент.

## Данные и связи

[selfReminder.ts](https://github.com/Dmitryaf/trajectory-life/blob/main/src/model/selfReminder.ts) задаёт допустимые поля. [app.ts](https://github.com/Dmitryaf/trajectory-life/blob/main/src/stores/app.ts) сверяет исходную версию и пишет в IndexedDB. Коллекция `selfReminders` попадает в [снимок](https://github.com/Dmitryaf/trajectory-life/blob/main/src/features/backup/snapshot.ts). Перечни для обзоров и «Сегодня» берутся из [collection.ts](https://github.com/Dmitryaf/trajectory-life/blob/main/src/features/self-reminders/collection.ts).

## Что можно сломать

При смене категории проверьте очистку полей принципа. При импорте повторно проверяйте идентификаторы внутри транзакции. Архивирование может оставить в расписании ссылку на уже недоступный принцип. Не подставляйте первый попавшийся.

## Проверка

[self-reminders.test.ts](https://github.com/Dmitryaf/trajectory-life/blob/main/tests/integration/self-reminders.test.ts) проверяет смену категории и импорт. [self-reminders.e2e.ts](https://github.com/Dmitryaf/trajectory-life/blob/main/e2e/self-reminders.e2e.ts) проходит архив и обзор. [diary-interactions.e2e.ts](https://github.com/Dmitryaf/trajectory-life/blob/main/e2e/diary-interactions.e2e.ts) проверяет положение фильтров на длинном списке.
