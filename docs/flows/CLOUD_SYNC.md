# Как согласуются локальная и облачная версии

Баннер сам по себе не означает изменение на другом устройстве. Различайте отсутствие ответа, локальную очередь и конфликт содержимого.

## Первое чтение и возврат

1. [ProductShell.vue](https://github.com/Dmitryaf/trajectory-life/blob/main/src/features/app-shell/ui/ProductShell.vue) вызывает `reconcileCloudSnapshotOnStartup` после локальной загрузки. В [startup.ts](https://github.com/Dmitryaf/trajectory-life/blob/main/src/features/sync/startup.ts) проверьте владельца, метаданные и `loadStartupSnapshot`. Ограничение ожидания чтения — пять секунд.
2. При временной сетевой ошибке `canRetryInitialRead` допускает один фоновый повтор для запуска онлайн без ожидающей отправки, конфликта, текущей синхронизации или состояния ошибки. Оболочка запускает его после готовности данных. Для явного офлайна и повторной ошибки действует обычная обработка.
3. При редактировании или выполняющейся синхронизации сверка может быть отложена. [resume.ts](https://github.com/Dmitryaf/trajectory-life/blob/main/src/features/sync/resume.ts) отвечает за возврат. Проверяйте условия до применения ответа и после каждого ожидания.

## Содержимое и запись

- Пустое облако и неудачное чтение — разные исходы. Для пустого облака проверьте `reconcileEmptyCloud`. При совпадении нормализованных данных обновляется база. Время экспорта само по себе не делает данные разными.
- Если локально нет данных, можно применить удалённый снимок. При отличиях и наличии локальных данных проверьте `pending`, `conflict` и последнюю общую версию в [base.ts](https://github.com/Dmitryaf/trajectory-life/blob/main/src/features/sync/base.ts).
- [app.ts](https://github.com/Dmitryaf/trajectory-life/blob/main/src/stores/app.ts) в `syncCloudSnapshot` использует [условную запись по revision](https://github.com/Dmitryaf/trajectory-life/blob/main/src/services/cloudSync.ts). При конкуренции [merge.ts](https://github.com/Dmitryaf/trajectory-life/blob/main/src/features/sync/merge.ts) сводит изменения относительно базы. Без надёжного основания для выбора, при несовместимых правках или удалении с редактированием нужно явное решение.
- [CloudConflictActions.vue](https://github.com/Dmitryaf/trajectory-life/blob/main/src/features/sync/ui/CloudConflictActions.vue) позволяет сохранить копии и выбрать версию. При смене аккаунта проверяйте [границы операции](https://github.com/Dmitryaf/trajectory-life/blob/main/src/services/cloudOperation.ts). Не сбрасывайте конфликт ради исчезновения баннера.

## Проверка

[startup.test.ts](https://github.com/Dmitryaf/trajectory-life/blob/main/src/features/sync/__tests__/startup.test.ts) проверяет первое чтение, [cloud-banner-stability.test.ts](https://github.com/Dmitryaf/trajectory-life/blob/main/tests/integration/cloud-banner-stability.test.ts) — баннер, [cloud-sync-races.test.ts](https://github.com/Dmitryaf/trajectory-life/blob/main/tests/integration/cloud-sync-races.test.ts) — запоздавшие результаты. Подробности в [модуле синхронизации](../../docs/modules/SYNC.md).
