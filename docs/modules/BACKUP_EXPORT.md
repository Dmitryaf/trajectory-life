# Резервная копия и внешний анализ

Копия позволяет восстановить дневник. Экспорт анализа помогает разобрать выбранный период. Прежде чем менять JSON, определите, с каким из форматов работает человек.

## Где искать

- **Копия.** [browser.ts](https://github.com/Dmitryaf/trajectory-life/blob/main/src/features/backup/browser.ts) отвечает за действия браузера, [snapshot.ts](https://github.com/Dmitryaf/trajectory-life/blob/main/src/features/backup/snapshot.ts) — за нормализацию снимка. См. [замену данных](../../docs/flows/RESTORE_BACKUP.md).
- **Выбор периода.** [useExternalAnalysis.ts](https://github.com/Dmitryaf/trajectory-life/blob/main/src/features/analysis/useExternalAnalysis.ts) собирает выбор пользователя. [AnalysisExport.vue](https://github.com/Dmitryaf/trajectory-life/blob/main/src/features/analysis/ui/AnalysisExport.vue) показывает интерфейс.
- **Пакет анализа.** [report.ts](https://github.com/Dmitryaf/trajectory-life/blob/main/src/features/export/report.ts) и [payload.ts](https://github.com/Dmitryaf/trajectory-life/blob/main/src/features/export/payload.ts) формируют отчёт, [instructions.ts](https://github.com/Dmitryaf/trajectory-life/blob/main/src/features/export/instructions.ts) — сопроводительный текст.

## Данные и связи

Снимок используется и при [облачном обмене](../../docs/flows/CLOUD_SYNC.md). Экспорт отчёта связан с [динамикой](../../docs/modules/ANALYTICS.md) и обзорами. Пользователь сам выбирает файл или копирование. Подготовка пакета не отправляет дневник внешней модели.

## Что можно сломать

Изменение поля проверьте на старом снимке, экспорте и восстановлении. Для диапазона через границу месяца сравните даты в предпросмотре и файле. Никогда не используйте отчёт анализа как резервную копию.

## Проверка

[backup-replacement.e2e.ts](https://github.com/Dmitryaf/trajectory-life/blob/main/e2e/backup-replacement.e2e.ts) проверяет замену. [analysis-export.test.ts](https://github.com/Dmitryaf/trajectory-life/blob/main/src/features/export/__tests__/analysis-export.test.ts) и [export.e2e.ts](https://github.com/Dmitryaf/trajectory-life/blob/main/e2e/export.e2e.ts) проверяют содержимое пакета и действия пользователя.
