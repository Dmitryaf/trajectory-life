# Прямые импорты между областями

Строка показывает исходящие ссылки из TypeScript и скриптов Vue, включая импорты типов, реэкспорт и буквальный import(). Тесты, истории, общие слои, вызовы из View и косвенные связи через store сюда не входят. Прочерк означает отсутствие прямого импорта из других каталогов features.

Для оценки последствий ищите имя в правом столбце. Пользовательские связи описаны в [карте](../PROJECT_MAP.md). Таблица обновляется командой из [инструкции](../README.md).

| Область                                                                                                        | Напрямую импортирует                                                            |
| -------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| [analysis](https://github.com/Dmitryaf/trajectory-life/tree/main/src/features/analysis/)                       | analytics, export                                                               |
| [analytics](https://github.com/Dmitryaf/trajectory-life/tree/main/src/features/analytics/)                     | experiments, journal, reviews                                                   |
| [app-shell](https://github.com/Dmitryaf/trajectory-life/tree/main/src/features/app-shell/)                     | auth, backup, feedback, first-use, reviews, scheduled-reminders, sync, telemetry |
| [auth](https://github.com/Dmitryaf/trajectory-life/tree/main/src/features/auth/)                               | pwa, settings, telemetry                                                        |
| [backup](https://github.com/Dmitryaf/trajectory-life/tree/main/src/features/backup/)                           | experiments, export                                                             |
| [course](https://github.com/Dmitryaf/trajectory-life/tree/main/src/features/course/)                           | editor-drafts, sync                                                             |
| [daily-entry](https://github.com/Dmitryaf/trajectory-life/tree/main/src/features/daily-entry/)                 | analysis, analytics, experiments, reviews, scheduled-reminders, sync, telemetry |
| [editor-drafts](https://github.com/Dmitryaf/trajectory-life/tree/main/src/features/editor-drafts/)             | —                                                                               |
| [experiments](https://github.com/Dmitryaf/trajectory-life/tree/main/src/features/experiments/)                 | journal, settings, telemetry                                                    |
| [export](https://github.com/Dmitryaf/trajectory-life/tree/main/src/features/export/)                           | analytics, experiments                                                          |
| [feedback](https://github.com/Dmitryaf/trajectory-life/tree/main/src/features/feedback/)                       | —                                                                               |
| [first-use](https://github.com/Dmitryaf/trajectory-life/tree/main/src/features/first-use/)                     | editor-drafts, reviews, sync, telemetry                                         |
| [journal](https://github.com/Dmitryaf/trajectory-life/tree/main/src/features/journal/)                         | editor-drafts, sync                                                             |
| [landing](https://github.com/Dmitryaf/trajectory-life/tree/main/src/features/landing/)                         | —                                                                               |
| [pwa](https://github.com/Dmitryaf/trajectory-life/tree/main/src/features/pwa/)                                 | —                                                                               |
| [reviews](https://github.com/Dmitryaf/trajectory-life/tree/main/src/features/reviews/)                         | analysis, analytics, editor-drafts, export, journal, sync, telemetry            |
| [scheduled-reminders](https://github.com/Dmitryaf/trajectory-life/tree/main/src/features/scheduled-reminders/) | pwa, reviews, self-reminders                                                    |
| [self-reminders](https://github.com/Dmitryaf/trajectory-life/tree/main/src/features/self-reminders/)           | editor-drafts, journal, reviews, sync                                           |
| [settings](https://github.com/Dmitryaf/trajectory-life/tree/main/src/features/settings/)                       | auth, backup, daily-entry, export, journal, pwa, scheduled-reminders, sync               |
| [sync](https://github.com/Dmitryaf/trajectory-life/tree/main/src/features/sync/)                               | auth, backup, export, settings                                                  |
| [telemetry](https://github.com/Dmitryaf/trajectory-life/tree/main/src/features/telemetry/)                     | analytics, reviews, sync                                                        |
