# Журнал, итоги и события

В «Журнале» можно найти исходную запись или быстро добавить итог, мысль или событие. Ошибку поиска и ошибку редактирования проверяйте на разных этапах.

## Где искать

- `/more` — [JournalHome.vue](https://github.com/Dmitryaf/trajectory-life/blob/main/src/features/journal/ui/JournalHome.vue) и общая выдача [journalFeed.ts](https://github.com/Dmitryaf/trajectory-life/blob/main/src/features/journal/journalFeed.ts). Действие «Мысль или событие» формирует [JournalQuickCapture.vue](https://github.com/Dmitryaf/trajectory-life/blob/main/src/features/journal/ui/JournalQuickCapture.vue).
- `/results` и `/events` — [ResultsArchive.vue](https://github.com/Dmitryaf/trajectory-life/blob/main/src/features/journal/results/ResultsArchive.vue) и [EventsArchive.vue](https://github.com/Dmitryaf/trajectory-life/blob/main/src/features/journal/events/EventsArchive.vue). Фильтры и страницы ведёт [useArchiveList.ts](https://github.com/Dmitryaf/trajectory-life/blob/main/src/features/journal/useArchiveList.ts).

Предложение записать итог, событие или мысль доступно с первого дня через «Сегодня» и [знакомство с дневником](FIRST_USE.md). Подсказка помогает вспомнить деталь обычного дня. Объяснять её важность или делать вывод для сохранения не нужно.

## Данные и связи

Поиск соединяет заметки дня, заметки о сне, итоги, события, напоминания, обзоры и выводы экспериментов. Фильтр по области объединяет заметки дня и итоги. Дни с одними отметками видны по названиям областей. При возврате назад сохраняются фильтры, страница выдачи и фокус. Править нужно источник. В [useJournalEditor.ts](https://github.com/Dmitryaf/trajectory-life/blob/main/src/features/journal/useJournalEditor.ts) проверьте исходную версию и [черновик](../../docs/modules/EDITOR_DRAFTS.md).

После успешной записи [useJournalEditor.ts](https://github.com/Dmitryaf/trajectory-life/blob/main/src/features/journal/useJournalEditor.ts) передаёт тип, дату и полученный от IndexedDB идентификатор в [notifyJournalAdded.ts](https://github.com/Dmitryaf/trajectory-life/blob/main/src/features/journal/notifyJournalAdded.ts). Тип insight означает мысль. [JournalMark.vue](https://github.com/Dmitryaf/trajectory-life/blob/main/src/shared/ui/overlays/JournalMark.vue) проверяет, видна ли соответствующая запись. Если она закрыта панелью, скрыта фильтром или за пределами окна, жест остаётся в сообщении. Напоминания используют существующий идентификатор строки. При добавлении из обзора строка журнала отсутствует, поэтому подтверждение появляется в сообщении. Служебные метки не входят в данные, экспорт или облачный снимок.

## Что можно сломать

Сохраните дату при быстром добавлении и выбранное совпадение при возврате назад. При изменении в другой вкладке учитывайте [проверку версии](https://github.com/Dmitryaf/trajectory-life/blob/main/src/features/journal/version.ts). Если именно первый клик перезагружает страницу, начните с [обновления PWA](../../docs/flows/PWA_UPDATE.md).

## Проверка

[journal-entry.e2e.ts](https://github.com/Dmitryaf/trajectory-life/blob/main/e2e/journal-entry.e2e.ts) проверяет создание и отмену. [review-search.e2e.ts](https://github.com/Dmitryaf/trajectory-life/blob/main/e2e/review-search.e2e.ts) проверяет переход к обзору или выводу и восстановление выдачи.

## Моя история

В «Динамике» раздел «Моя история» использует /trends?month=YYYY-MM. Прежняя ссылка /more?month=YYYY-MM сохраняет месяц и открывает [YearBook.vue](https://github.com/Dmitryaf/trajectory-life/blob/main/src/features/journal/ui/YearBook.vue). На месяц приходятся действовавшие в начале и изменённые позже ориентиры, заметки и итоги, события и мысли, обзоры, эксперименты и видимые напоминания. Граница недели определяется началом обзора. Переносимый с прошлого месяца ориентир не делает пустой месяц заполненным. Дни без текста открываются по дате. При переключении месяца сохраняется путь к оригиналу, личный текст в адрес не попадает. Проверки в e2e/year-book.e2e.ts и monthPages.test.ts.
