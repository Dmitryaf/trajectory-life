# Черновики редакторов

Если после перехода пропал несохранённый текст, сначала определите редактор. Общий механизм применяется к журналу, обзорам и напоминаниям себе. У [дневной формы](../modules/TODAY.md) и [расписания](../modules/SCHEDULED_REMINDERS.md) свои механизмы.

## Где искать

[editorDraft.ts](../../src/model/editorDraft.ts) задаёт ключ. В [useEditorDraft.ts](../../src/features/editor-drafts/useEditorDraft.ts) смотрите отложенную запись, восстановление, смену ключа и уход со страницы. [EditorDraftNotice.vue](../../src/features/editor-drafts/EditorDraftNotice.vue) показывает состояние пользователю.

## Данные и связи

Черновик содержит значение и исходную версию. [app.ts](../../src/stores/app.ts) управляет таблицей `editorDrafts` и поколением данных. [editing.ts](../../src/features/sync/editing.ts) отслеживает незавершённое редактирование для входящей синхронизации.

## Что можно сломать

Просроченная запись после смены аккаунта или импорта не должна воскресить старый текст. Не удаляйте черновик до успеха транзакции. Не включайте его в backup и аналитику. См. [сохранение](../flows/SAVE_ENTRY.md).

## Проверка

[editor-drafts.test.ts](../../tests/integration/editor-drafts.test.ts) и [persistent-editor.test.ts](../../tests/integration/persistent-editor.test.ts) проверяют жизненный цикл. В [reflection-drafts.e2e.ts](../../e2e/reflection-drafts.e2e.ts) проследите уход, возврат и перезагрузку.
