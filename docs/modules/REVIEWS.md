# Обзоры недели и месяца

Человек возвращается к фактам периода и может записать впечатление, вывод или решение. При пропавшем приглашении начните с правил доступности обзора.

## Где искать

[WeekView.vue](https://github.com/Dmitryaf/trajectory-life/blob/main/src/views/WeekView.vue) принимает `?week=`, [MonthView.vue](https://github.com/Dmitryaf/trajectory-life/blob/main/src/views/MonthView.vue) — `?month=`. [usePeriodReview.ts](https://github.com/Dmitryaf/trajectory-life/blob/main/src/features/reviews/usePeriodReview.ts) ведёт редактор, [monthWeeks.ts](https://github.com/Dmitryaf/trajectory-life/blob/main/src/features/reviews/monthWeeks.ts) связывает недели с месяцем. Приглашения рассчитывает [reminders.ts](https://github.com/Dmitryaf/trajectory-life/blob/main/src/features/reviews/reminders.ts).

## Данные и связи

Свободного впечатления достаточно для сохранения. В неделе можно отдельно оставить решение. Месяц сохраняет доступ к вопросам и принципам. Отдельный фокус следующего месяца и дополнительные анкеты отсутствуют в новых обзорах. «Прежние ответы» доступны при загрузке старого обзора или черновика. Сохранение впечатления не переносит и не удаляет их.

## Мои ориентиры

[CoursePage.vue](https://github.com/Dmitryaf/trajectory-life/blob/main/src/features/course/ui/CoursePage.vue) отвечает за чтение и историю. [CourseView.vue](https://github.com/Dmitryaf/trajectory-life/blob/main/src/views/CourseView.vue) открывает текущие ориентиры, выбор даты или конкретную версию. [course.ts](https://github.com/Dmitryaf/trajectory-life/blob/main/src/model/course.ts) упорядочивает версии по дате, времени создания и ID. Дата правки не меняет порядок. До первой версии доступна прежняя цель из настроек, для прошлых периодов приложение не придумывает дату её появления. Одновременно действует одна конкретная цель. Смена фокуса сохраняет её ID, замена цели создаёт новый. Достижение и отказ сохраняются как решения с прежним названием.

Ориентиры можно пересмотреть независимо от обзора. Обзор показывает состояние на начало периода и все изменения вплоть до его конца или сегодняшнего дня. История открывается из поиска и ленты «Динамики». Изменения на одну дату сохраняются по отдельности. Проверки в `e2e/course.e2e.ts` и `tests/integration/course-history.test.ts`.

В [наблюдениях](https://github.com/Dmitryaf/trajectory-life/blob/main/src/features/analytics/reviewCues.ts) показывайте факты и основание сравнения. Для питания учитываются дни с заполненной отметкой питания. Для сна считаются измерения без особых дней.

Период опирается на даты записей, событий и итогов. Ключи обзоров — `weekStart` и `monthStart`. [decisionFollowUp.ts](https://github.com/Dmitryaf/trajectory-life/blob/main/src/features/reviews/decisionFollowUp.ts) определяет продолжение решения. Сохранённые ответы читают [поиск](../../docs/modules/JOURNAL.md) и [динамика](../../docs/modules/ANALYTICS.md).

## Что можно сломать

Проверьте неделю на стыке месяцев, возвращение из архива и сохранность черновика. Отсутствие дневных записей не исключает факты из журнала. Учитывайте окно обзора, уже сохранённый ответ и отклонение приглашения.

## Проверка

[review-continuity.e2e.ts](https://github.com/Dmitryaf/trajectory-life/blob/main/e2e/review-continuity.e2e.ts) проверяет смену периода и возврат, [review-reminders.e2e.ts](https://github.com/Dmitryaf/trajectory-life/blob/main/e2e/review-reminders.e2e.ts) — выбор приглашения, [period-review-view.test.ts](https://github.com/Dmitryaf/trajectory-life/blob/main/tests/integration/period-review-view.test.ts) — форму.
