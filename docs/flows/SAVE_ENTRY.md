# Сохранение записи и восстановление ввода

При сообщении «пропала запись» выясните, успел ли человек явно сохранить данные, на какой дате и в какой вкладке.

| Ввод                             | Где искать до сохранения                                                                                                                              |
| -------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| День                             | [useDailyEntryForm.ts](https://github.com/Dmitryaf/trajectory-life/blob/main/src/features/daily-entry/useDailyEntryForm.ts) и `dailyEntryDrafts` по дате                                              |
| Журнал, обзоры, напоминания себе | [Редактор](../../docs/modules/EDITOR_DRAFTS.md) и `editorDrafts` по ключу и исходной версии                                                           |
| Расписание                       | [useReminderSettingsDraft.ts](https://github.com/Dmitryaf/trajectory-life/blob/main/src/features/scheduled-reminders/useReminderSettingsDraft.ts) в контексте оболочки, со своим действием сохранения |

## Пример дневной записи

1. В [форме дня](../../docs/modules/TODAY.md) проверьте выбранную дату, ошибки полей и флаг конфликта восстановленного черновика.
2. [app.ts](https://github.com/Dmitryaf/trajectory-life/blob/main/src/stores/app.ts) в `saveEntry` создаёт область операции и ставит её в [последовательную очередь](https://github.com/Dmitryaf/trajectory-life/blob/main/src/features/sync/localData.ts). Внутри транзакции сравнивает переданную исходную версию с `updatedAt`, нормализует запись и проверяет привязку к эксперименту.
3. Запись в `dailyEntries` и удаление соответствующего черновика в [IndexedDB](https://github.com/Dmitryaf/trajectory-life/blob/main/src/db.ts) атомарны. Конфликт или отказ хранилища не должны выглядеть успешным сохранением.
4. После транзакции обновляется состояние Pinia и запускается [отправка снимка](../../docs/flows/CLOUD_SYNC.md). Сетевой сбой не отменяет локальный результат. В обзоры, расчёты и резервную копию идут сохранённые данные.

## Проверка

В [daily-entry.e2e.ts](https://github.com/Dmitryaf/trajectory-life/blob/main/e2e/daily-entry.e2e.ts) и [daily-entry-view.test.ts](https://github.com/Dmitryaf/trajectory-life/blob/main/tests/integration/daily-entry-view.test.ts) проверьте смену даты и повтор. Для редактора повторите открытие до и после явного сохранения по [reflection-drafts.e2e.ts](https://github.com/Dmitryaf/trajectory-life/blob/main/e2e/reflection-drafts.e2e.ts). Отдельно воспроизведите изменение исходника во второй вкладке.
