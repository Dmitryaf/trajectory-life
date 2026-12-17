# Динамика и расчёты

На `/trends` человек меняет период, смотрит показатели и возвращается к источнику наблюдения. При неверном значении проследите выборку до отрисовки.

Под графиком за выбранный период можно выбрать дату пробуждения и перечитать заметку о сне. [SleepNotes.vue](https://github.com/Dmitryaf/trajectory-life/blob/main/src/features/analytics/ui/SleepNotes.vue) доступен и без измерений. Для карт и сводок [presentation.ts](https://github.com/Dmitryaf/trajectory-life/blob/main/src/features/analytics/presentation.ts) различает темы дневных заметок и фактические занятия.

В «Динамике» можно переключиться с показателей на [личную историю](JOURNAL.md). Выбранный месяц задаётся в адресе.

## Где искать

[TrendsView.vue](https://github.com/Dmitryaf/trajectory-life/blob/main/src/views/TrendsView.vue) соединяет представления. [coverage.ts](https://github.com/Dmitryaf/trajectory-life/blob/main/src/features/analytics/coverage.ts) отвечает за покрытие, [weightSeries.ts](https://github.com/Dmitryaf/trajectory-life/blob/main/src/features/analytics/weightSeries.ts) — ряд веса, [reviewTimeline.ts](https://github.com/Dmitryaf/trajectory-life/blob/main/src/features/analytics/reviewTimeline.ts) — историю обзоров. За график отвечает [EChartPanel.vue](https://github.com/Dmitryaf/trajectory-life/blob/main/src/shared/ui/charts/EChartPanel.vue).

## Данные и связи

Исходные записи остаются в store. [useChangeHistoryView.ts](https://github.com/Dmitryaf/trajectory-life/blob/main/src/features/analytics/useChangeHistoryView.ts) и [useTimelineNavigation.ts](https://github.com/Dmitryaf/trajectory-life/blob/main/src/features/analytics/useTimelineNavigation.ts) управляют отображением и переходами. Для сопоставления с экспортом читайте контракт данных.

## Что можно сломать

Не превращайте пропуски в нули. При смене периода сверяйте границы, число наблюдений и подпись выборки. Возврат из обзора должен сохранять выбранный контекст.

## Проверка

[sample-labels.test.ts](https://github.com/Dmitryaf/trajectory-life/blob/main/src/features/analytics/__tests__/sample-labels.test.ts) проверяет подписи, [trends-view.test.ts](https://github.com/Dmitryaf/trajectory-life/blob/main/tests/integration/trends-view.test.ts) — представление, [trends-continuity.e2e.ts](https://github.com/Dmitryaf/trajectory-life/blob/main/e2e/trends-continuity.e2e.ts) — переходы.
