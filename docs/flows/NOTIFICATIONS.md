# Почему не появилось напоминание

Сначала определите, что ожидалось. У карточки, звука и фоновой доставки разные условия.

```mermaid
flowchart TD
  A[Выбор и сохранение расписания] --> B[Настройки владельца в браузере]
  B --> C[Открытый дневник]
  C --> D[Карточка принципа]
  C --> E[Проверка времени и звука]
  A -->|Фоновая доставка| F[Подписка устройства]
  F --> G[Проверка срока и актуальности в SQL]
  G --> H[Отправка через Edge Function]
  H --> I[Уведомление service worker]
  I -->|Нажатие| C
```

1. **Нет настройки.** Проверьте [активные принципы](../../docs/modules/SELF_REMINDERS.md) и сохранённый выбор в [расписании](../../docs/modules/SCHEDULED_REMINDERS.md). Черновик формы может отличаться от сохранённой версии.
2. **Нет карточки.** В [TodayView.vue](https://github.com/Dmitryaf/trajectory-life/blob/main/src/views/TodayView.vue) нужна сегодняшняя дата и обычная форма дня. При `firstUseTakesPriority` она скрыта. [TodayWeeklyPlan.vue](https://github.com/Dmitryaf/trajectory-life/blob/main/src/features/daily-entry/ui/TodayWeeklyPlan.vue) передаёт флаг явного открытия по `#selected-principle` в [TodaySelectedPrinciple.vue](https://github.com/Dmitryaf/trajectory-life/blob/main/src/features/scheduled-reminders/ui/TodaySelectedPrinciple.vue). Нужна активная запись по выбранному ID. Обычно карточка видна при включённом расписании с 05:00 до 12:00 либо в окно напоминания, если её не скрыли на сегодня. Явное открытие обходит расписание и скрытие.
3. **Нет звука в открытом приложении.** В [preferences.ts](https://github.com/Dmitryaf/trajectory-life/blob/main/src/features/scheduled-reminders/preferences.ts) функция `dueReminderKinds` проверяет первые пять минут от назначенного времени. Для решения важен выбранный день недели, для недели — воскресенье, для месяца — последний день. В [useScheduledReminders.ts](https://github.com/Dmitryaf/trajectory-life/blob/main/src/features/scheduled-reminders/useScheduledReminders.ts) проверьте `playIfDue`, актуальность повода, видимость, готовность звука, отметку дня и дублирование звука push.
4. **Нет Web Push.** В [push.ts](https://github.com/Dmitryaf/trajectory-life/blob/main/src/features/scheduled-reminders/push.ts) проверьте поддержку, разрешение, регистрацию подписки и часовой пояс. В [SQL](https://github.com/Dmitryaf/trajectory-life/blob/main/supabase/migrations/20261210000000_reminder_push.sql) различайте подбор кандидатов `due_reminder_push` и право на отправку `claim_reminder_push`. Затем проследите [обработчик](https://github.com/Dmitryaf/trajectory-life/blob/main/supabase/functions/reminder-push/handler.ts) и [получение и нажатие](https://github.com/Dmitryaf/trajectory-life/blob/main/public/reminder-push.js). Текст записи не должен уходить в уведомление.

## Проверка

Для серверной части начните с [index.ts](https://github.com/Dmitryaf/trajectory-life/blob/main/supabase/functions/reminder-push/index.ts), где вызываются обе SQL-функции. Сверьте актуальность облачного снимка. Наличие локального принципа само по себе не подтверждает, что сервер уже получил запись.

[reminder-push-db.test.ts](https://github.com/Dmitryaf/trajectory-life/blob/main/tests/integration/reminder-push-db.test.ts) и [reminder-push-handler.test.ts](https://github.com/Dmitryaf/trajectory-life/blob/main/tests/integration/reminder-push-handler.test.ts) покрывают разные стороны доставки. Для реальной приёмки нужны тестовое устройство с разрешением, закрытое приложение, одно уведомление, переход к ожидаемой записи и проверка отключения. Факт включения подписки не доказывает доставку.
