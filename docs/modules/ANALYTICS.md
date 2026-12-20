# Динамика и расчёты

«Наблюдения» связывают месяц на графике и выдержку из записей. Расчёт в `useObservations.ts`, выбор в `TrendMetricDetails.vue`. По темам `topicDays.ts` считает разные даты среди отметок областей дня и итогов. Отсутствие отметок за месяц оставляет пробел, присутствие только других тем даёт ноль дней с выбранной темой. Выбор доступен с клавиатуры, по касанию и через список. Из месяца можно перейти к чтению, а из события — к сравнению. Тексты записей не попадают в адрес страницы.

На `/trends` человек меняет период, смотрит показатели и возвращается к источнику наблюдения. При неверном значении проследите выборку до отрисовки.

Под графиком за выбранный период можно выбрать дату пробуждения и перечитать заметку о сне. [SleepNotes.vue](../../src/features/analytics/ui/SleepNotes.vue) доступен и без измерений. Для карт и сводок [presentation.ts](../../src/features/analytics/presentation.ts) различает темы дневных заметок и фактические занятия.

В «Динамике» можно переключиться с показателей на [личную историю](JOURNAL.md). Выбранный месяц задаётся в адресе.

## Где искать

[TrendsView.vue](../../src/views/TrendsView.vue) соединяет представления. [coverage.ts](../../src/features/analytics/coverage.ts) отвечает за покрытие, [weightSeries.ts](../../src/features/analytics/weightSeries.ts) — ряд веса, [reviewTimeline.ts](../../src/features/analytics/reviewTimeline.ts) — историю обзоров. За график отвечает [EChartPanel.vue](../../src/shared/ui/charts/EChartPanel.vue).

## Данные и связи

Исходные записи остаются в store. [useChangeHistoryView.ts](../../src/features/analytics/useChangeHistoryView.ts) и [useTimelineNavigation.ts](../../src/features/analytics/useTimelineNavigation.ts) управляют отображением и переходами. Для сопоставления с экспортом читайте [правила данных](../README.md#данные).

## Что можно сломать

Не превращайте пропуски в нули. При смене периода сверяйте границы, число наблюдений и подпись выборки. Возврат из обзора должен сохранять выбранный контекст.

## Проверка

[sample-labels.test.ts](../../src/features/analytics/__tests__/sample-labels.test.ts) проверяет подписи, [trends-view.test.ts](../../tests/integration/trends-view.test.ts) — представление, [trends-continuity.e2e.ts](../../e2e/trends-continuity.e2e.ts) — переходы.
