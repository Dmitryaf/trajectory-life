# Настройки

В `/settings` доступны «Дневник», «Напоминания», «Данные» и «Аккаунт». Начните с конкретного раздела и выясните, где сохраняется его состояние.

## Где искать

[navigation.ts](https://github.com/Dmitryaf/trajectory-life/blob/main/src/features/settings/navigation.ts) сопоставляет хеш и группу. [SettingsScreen.vue](https://github.com/Dmitryaf/trajectory-life/blob/main/src/features/settings/ui/SettingsScreen.vue) отображает раздел. [useSettingsForm.ts](https://github.com/Dmitryaf/trajectory-life/blob/main/src/features/settings/useSettingsForm.ts) меняет состав дня и варианты справочников. [BackupActions.vue](https://github.com/Dmitryaf/trajectory-life/blob/main/src/features/settings/ui/BackupActions.vue) управляет скачиванием и восстановлением копии, включая защищённый файл. Старые переходы на эксперимент обрабатывает [main.ts](https://github.com/Dmitryaf/trajectory-life/blob/main/src/main.ts).

## Данные и связи

- `#daily-settings` — параметры [дневника](../../docs/modules/TODAY.md) через `saveSettings`.
- `#reminder-settings` — отдельный [черновик расписания](../../docs/modules/SCHEDULED_REMINDERS.md).
- `#data-settings` — [копия](../../docs/flows/RESTORE_BACKUP.md), постоянное хранение и [облако](../../docs/modules/SYNC.md).
- `#account-settings` — [аккаунт](../../docs/modules/AUTH.md).

Выбранные области идут первыми при заполнении заметки. Собственные варианты попадают в общий справочник заметок и итогов. Архивирование сохраняет историю. Прежняя ссылка `#context-options` ведёт к настройкам ежедневной записи. Ввода новых факторов дня больше нет.

## Что можно сломать

При скрытии варианта из справочника проверьте старые записи. Различайте замену данных, сброс и удаление аккаунта. Прямой вход по ссылке и переключение групп внутри экрана требуют разного поведения прокрутки.

## Проверка

[settings-view.test.ts](https://github.com/Dmitryaf/trajectory-life/blob/main/tests/integration/settings-view.test.ts) проверяет форму. [diary-interactions.e2e.ts](https://github.com/Dmitryaf/trajectory-life/blob/main/e2e/diary-interactions.e2e.ts) проверяет клавиатуру и положение панели, [reminder-editing.e2e.ts](https://github.com/Dmitryaf/trajectory-life/blob/main/e2e/reminder-editing.e2e.ts) — сохранность ввода.

## Регулярные копии

[Настройки](../../src/features/backup/ui/RegularBackupSettings.vue) и [управление копиями](../../src/features/backup/useRegularBackups.ts) сверяйте вместе. Для испытаний используйте отдельный каталог и синтетический дневник.
