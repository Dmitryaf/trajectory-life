# Сегодня и дневная запись

На `/today` человек выбирает дату, записывает то, что считает важным, и возвращается к решениям. Если вместо обычной формы виден первый обзор, начните с [первого запуска](../../docs/modules/FIRST_USE.md).

В шапке доступны [Мои ориентиры](REVIEWS.md). В новых записях нет анкеты продвижения к цели. Старые ответы можно прочитать в исходном дне. Изменение других полей сохраняет их смысл.

Под текстом заметки можно выбрать несколько областей. Области сохраняются и без текста. Область означает тему записи. Отметка «Спорт» сама по себе не подтверждает тренировку. Прежние факторы, пояснения и особые дни доступны для чтения в исходной дате. Изменение заметки не переписывает их.

В «Сон и состояние» есть поле для заметки о прошедшей ночи. Датой служит утро пробуждения. Можно сохранить только текст. Переход из журнала по `#sleep-note` открывает поле даже при скрытом разделе и сохраняет настройки видимости.

С первого дня доступны быстрые действия для итога, события или мысли. Под заметкой раскрываются вопросы «Не знаю, о чём написать». Они ничего не вставляют в текст. В [знакомстве с дневником](FIRST_USE.md) можно открыть заметку независимо от её видимости в раскладке.

## Где искать

[TodayView.vue](https://github.com/Dmitryaf/trajectory-life/blob/main/src/views/TodayView.vue) соединяет дату, форму и переходы. [useDailyEntryForm.ts](https://github.com/Dmitryaf/trajectory-life/blob/main/src/features/daily-entry/useDailyEntryForm.ts) отвечает за загрузку, изменения, проверку и сохранение. За порядок блоков смотрите [dailyLayout.ts](https://github.com/Dmitryaf/trajectory-life/blob/main/src/features/daily-entry/dailyLayout.ts), за признаки заполненности — [model.ts](https://github.com/Dmitryaf/trajectory-life/blob/main/src/features/daily-entry/model.ts).

## Данные и связи

Дата связывает запись и отдельный дневной черновик. [useTodayContext.ts](https://github.com/Dmitryaf/trajectory-life/blob/main/src/features/daily-entry/useTodayContext.ts) собирает контекст дня. В [TodayWeeklyPlan.vue](https://github.com/Dmitryaf/trajectory-life/blob/main/src/features/daily-entry/ui/TodayWeeklyPlan.vue) ищите выбранный принцип, в [TodayPrinciplesDisclosure.vue](https://github.com/Dmitryaf/trajectory-life/blob/main/src/features/self-reminders/ui/TodayPrinciplesDisclosure.vue) — подборку принципов.

[Атмосфера дневника и отклик действий](ATMOSPHERE.md) используют выбранную дату для сезона и местное время для освещения. Выбор даты, запись и сохранение работают отдельно от оформления.

## Что можно сломать

Изменение видимости поля в настройках не даёт оснований стирать прошлое значение. Пустое поле и ноль имеют разный смысл. При смене даты и восстановлении ввода проверьте, не изменилась ли сохранённая запись. См. [путь записи](../../docs/flows/SAVE_ENTRY.md).

## Проверка

[daily-entry-view.test.ts](https://github.com/Dmitryaf/trajectory-life/blob/main/tests/integration/daily-entry-view.test.ts) проверяет форму. [daily-entry.e2e.ts](https://github.com/Dmitryaf/trajectory-life/blob/main/e2e/daily-entry.e2e.ts) и [today-continuity.e2e.ts](https://github.com/Dmitryaf/trajectory-life/blob/main/e2e/today-continuity.e2e.ts) помогают воспроизвести ввод, переход и возврат к ошибочному полю.

## Возвращение

После 28 дней без записей до сегодняшнего дня на первом экране скрываются предложения заполнить вчера и обзоры. Принципы и заданные пользователем напоминания остаются. Первый старый обзор можно открыть по ссылке. Воспоминание показывает дату совпадающей записи год, полгода или месяц назад. Текст раскрывается только по нажатию. При скрытии страницы или смене владельца просмотр закрывается. Параметр отключения и дата скрытия остаются на устройстве для текущего владельца. Текст заново берётся из журнала, не входит в уведомления. Проверки в e2e/returning.e2e.ts и tests/integration/diary-memory.test.ts.
