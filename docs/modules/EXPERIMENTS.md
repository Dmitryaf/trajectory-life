# Личный эксперимент

На `/today/experiment` человек задаёт период, отмечает выполнение по дням и фиксирует решение при завершении. Условия и даты видны сразу при создании и повторном открытии эксперимента.

## Где искать

[ExperimentView.vue](../../src/views/ExperimentView.vue) открывает редактор. [useExperimentSettings.ts](../../src/features/experiments/useExperimentSettings.ts) различает запуск, продление и завершение. [TodayExperimentEntry.vue](../../src/features/experiments/ui/TodayExperimentEntry.vue) отвечает за отметку дня.

## Данные и связи

Действующий эксперимент находится в `settings.experiment`, завершённые — в `experimentHistory`. [model.ts](../../src/features/experiments/model.ts) проверяет интервалы и связь дневных отметок с идентификатором. [weeklyReview.ts](../../src/features/experiments/weeklyReview.ts) и [experimentComparison.ts](../../src/features/analytics/experimentComparison.ts) используют эти данные.

## Что можно сломать

Пересечение периодов или смена идентификатора способны перепривязать старые отметки. При изменении модели проверьте импорт старого формата и заключения в поиске. Сравнение наблюдений не доказывает причинность.

## Проверка

[experiment-comparison.test.ts](../../tests/integration/experiment-comparison.test.ts) проверяет сравнение. [weeklyReview.test.ts](../../src/features/experiments/__tests__/weeklyReview.test.ts) и [review-search.e2e.ts](../../e2e/review-search.e2e.ts) покрывают обзор и поиск.
