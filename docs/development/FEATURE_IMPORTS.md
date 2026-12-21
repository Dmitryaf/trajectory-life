# Прямые импорты между областями

Строка показывает исходящие ссылки из TypeScript и скриптов Vue, включая импорты типов, реэкспорт и буквальный import(). Тесты, истории, общие слои, вызовы из View и косвенные связи через store сюда не входят. Прочерк означает отсутствие прямого импорта из других каталогов features.

Для оценки последствий ищите имя в правом столбце. Пользовательские связи описаны в [карте](../PROJECT_MAP.md). Таблица обновляется командой из [инструкции](../README.md).

| Область                                                        | Напрямую импортирует                                                             |
| -------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| [analysis](../../src/features/analysis/)                       | analytics, export                                                                |
| [analytics](../../src/features/analytics/)                     | experiments, journal, reviews                                                    |
| [app-shell](../../src/features/app-shell/)                     | auth, backup, feedback, first-use, reviews, scheduled-reminders, sync, telemetry |
| [auth](../../src/features/auth/)                               | pwa, settings, telemetry                                                         |
| [backup](../../src/features/backup/)                           | experiments, export                                                              |
| [course](../../src/features/course/)                           | editor-drafts, first-use, sync                                                   |
| [daily-entry](../../src/features/daily-entry/)                 | analysis, analytics, experiments, journal, reviews, scheduled-reminders, sync, telemetry |
| [editor-drafts](../../src/features/editor-drafts/)             | —                                                                                |
| [experiments](../../src/features/experiments/)                 | journal, settings, telemetry                                                     |
| [export](../../src/features/export/)                           | analytics, experiments                                                           |
| [feedback](../../src/features/feedback/)                       | —                                                                                |
| [first-use](../../src/features/first-use/)                     | editor-drafts, journal, reviews, sync, telemetry                                 |
| [journal](../../src/features/journal/)                         | analysis, editor-drafts, first-use, sync                                         |
| [landing](../../src/features/landing/)                         | —                                                                                |
| [pwa](../../src/features/pwa/)                                 | —                                                                                |
| [reviews](../../src/features/reviews/)                         | analysis, analytics, course, editor-drafts, export, journal, sync, telemetry     |
| [scheduled-reminders](../../src/features/scheduled-reminders/) | pwa, reviews, self-reminders                                                     |
| [self-reminders](../../src/features/self-reminders/)           | course, editor-drafts, first-use, journal, reviews, sync                         |
| [settings](../../src/features/settings/)                       | auth, backup, daily-entry, journal, pwa, scheduled-reminders, sync               |
| [sync](../../src/features/sync/)                               | auth, backup, export, settings                                                   |
| [telemetry](../../src/features/telemetry/)                     | analytics, reviews, sync                                                         |
