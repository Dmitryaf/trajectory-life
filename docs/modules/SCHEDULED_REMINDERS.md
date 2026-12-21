# Расписание и уведомления

Различайте четыре повода для напоминания — решение, принцип, неделю и месяц. Для диагностики по симптомам откройте [путь уведомления](../flows/NOTIFICATIONS.md).

## Где искать

- Из «Напоминаний себе» ссылка ведёт на `/settings#reminder-settings`. [ReminderSettings.vue](../../src/features/scheduled-reminders/ui/ReminderSettings.vue) показывает форму. [useReminderSettingsDraft.ts](../../src/features/scheduled-reminders/useReminderSettingsDraft.ts) держит несохранённый выбор.
- [ProductShell.vue](../../src/features/app-shell/ui/ProductShell.vue) связывает владельца, готовность данных и приглашения на обзор с `provideScheduledReminders` в [useScheduledReminders.ts](../../src/features/scheduled-reminders/useScheduledReminders.ts).

## Данные и связи

[preferences.ts](../../src/features/scheduled-reminders/preferences.ts) читает расписание и отметки дня из localStorage по владельцу. Выбор хранит идентификатор [принципа](../modules/SELF_REMINDERS.md). Подписку, часовой пояс и параметры устройства пишет [push.ts](../../src/features/scheduled-reminders/push.ts) в `reminder_push_devices`. Восстановление дневника из JSON само по себе не подключает браузер к Web Push.

## Что можно сломать

Смена вкладки настроек не должна терять черновик. Обновление из другой вкладки может конфликтовать с ним. При выходе нельзя переносить выбранное устройство в другую сессию. Различайте звук открытого приложения, показ карточки и системное уведомление.

## Проверка

[reminder-settings.test.ts](../../tests/integration/reminder-settings.test.ts) проверяет владельца, конфликт и повтор после ошибки. [reminder-editing.e2e.ts](../../e2e/reminder-editing.e2e.ts) проверяет переход за первым принципом. [scheduled-reminders.e2e.ts](../../e2e/scheduled-reminders.e2e.ts) открывает выбранный принцип на телефоне. Реальную доставку на закрытом устройстве эти тесты не подтверждают.
