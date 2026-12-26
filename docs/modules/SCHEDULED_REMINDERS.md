# Расписание и уведомления

Функция приостановлена по задаче 8.5. Вкладка, переходы, звук и карточка по расписанию отключены. Клиент не загружает обработчик push. Сохранённые предпочтения и подписки не удаляются. Напоминания о резервных копиях и переходы к обзорам независимы.

После отдельной поставки [серверной функции](../../supabase/functions/reminder-push/index.ts) отправка отключена по умолчанию. При выключенной отправке обработчик возвращает 204 без обращения к очереди. При выпуске убедитесь, что REMINDER_DISPATCH_ENABLED не задан как true, и остановите отправку до обновления клиента. Внешние установки проверяются отдельно. Ниже описана сохранённая реализация для [диагностики](../flows/NOTIFICATIONS.md).

## Где искать

- Форма отключена. [ReminderSettings.vue](../../src/features/scheduled-reminders/ui/ReminderSettings.vue) показывает форму. [useReminderSettingsDraft.ts](../../src/features/scheduled-reminders/useReminderSettingsDraft.ts) держит несохранённый выбор.
- [ProductShell.vue](../../src/features/app-shell/ui/ProductShell.vue) больше не вызывает `provideScheduledReminders` в [useScheduledReminders.ts](../../src/features/scheduled-reminders/useScheduledReminders.ts).

## Данные и связи

[preferences.ts](../../src/features/scheduled-reminders/preferences.ts) читает расписание и отметки дня из localStorage по владельцу. Выбор хранит идентификатор [принципа](../modules/SELF_REMINDERS.md). Подписку, часовой пояс и параметры устройства пишет [push.ts](../../src/features/scheduled-reminders/push.ts) в `reminder_push_devices`. Восстановление дневника из JSON само по себе не подключает браузер к Web Push.

## Что можно сломать

Смена вкладки настроек не должна терять черновик. Обновление из другой вкладки может конфликтовать с ним. При выходе нельзя переносить выбранное устройство в другую сессию. Различайте звук открытого приложения, показ карточки и системное уведомление.

## Проверка

[reminder-settings.test.ts](../../tests/integration/reminder-settings.test.ts) проверяет владельца, конфликт и повтор после ошибки. [reminder-editing.e2e.ts](../../e2e/reminder-editing.e2e.ts) проверяет отсутствие перехода к расписанию в принципах. [scheduled-reminders.e2e.ts](../../e2e/scheduled-reminders.e2e.ts) проверяет старые ссылки, отсутствие карточки и сохранность настроек на узком экране. Реальную доставку на закрытом устройстве эти тесты не подтверждают.
