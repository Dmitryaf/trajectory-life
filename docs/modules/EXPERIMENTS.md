# Личный эксперимент

На `/today/experiment` человек задаёт период, отмечает выполнение по дням и фиксирует решение при завершении.

## Где искать

[ExperimentView.vue](https://github.com/Dmitryaf/trajectory-life/blob/main/src/views/ExperimentView.vue) открывает редактор. [useExperimentSettings.ts](https://github.com/Dmitryaf/trajectory-life/blob/main/src/features/experiments/useExperimentSettings.ts) различает запуск, продление и завершение. [TodayExperimentEntry.vue](https://github.com/Dmitryaf/trajectory-life/blob/main/src/features/experiments/ui/TodayExperimentEntry.vue) отвечает за отметку дня.

## Данные и связи

Действующий эксперимент находится в `settings.experiment`, завершённые — в `experimentHistory`. [model.ts](https://github.com/Dmitryaf/trajectory-life/blob/main/src/features/experiments/model.ts) проверяет интервалы и связь дневных отметок с идентификатором. [weeklyReview.ts](https://github.com/Dmitryaf/trajectory-life/blob/main/src/features/experiments/weeklyReview.ts) и [experimentComparison.ts](https://github.com/Dmitryaf/trajectory-life/blob/main/src/features/analytics/experimentComparison.ts) используют эти данные.

## Что можно сломать

Пересечение периодов или смена идентификатора способны перепривязать старые отметки. При изменении модели проверьте импорт старого формата и заключения в поиске. Сравнение наблюдений не доказывает причинность.

## Проверка

[experiment-comparison.test.ts](https://github.com/Dmitryaf/trajectory-life/blob/main/tests/integration/experiment-comparison.test.ts) проверяет сравнение. [weeklyReview.test.ts](https://github.com/Dmitryaf/trajectory-life/blob/main/src/features/experiments/__tests__/weeklyReview.test.ts) и [review-search.e2e.ts](https://github.com/Dmitryaf/trajectory-life/blob/main/e2e/review-search.e2e.ts) покрывают обзор и поиск.
