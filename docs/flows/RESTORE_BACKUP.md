# Что происходит при восстановлении JSON

Сначала определите тип файла. Здесь описана полная резервная копия. Добавление отдельных [напоминаний](../../docs/modules/SELF_REMINDERS.md) и [пакет анализа](../../docs/modules/BACKUP_EXPORT.md) имеют другие правила.

1. [BackupActions.vue](https://github.com/Dmitryaf/trajectory-life/blob/main/src/features/settings/ui/BackupActions.vue) читает обычный JSON или защищённую копию. Во втором случае [diaryProtection.ts](https://github.com/Dmitryaf/trajectory-life/blob/main/src/services/diaryProtection.ts) открывает файл паролем либо кодом восстановления на устройстве. После проверки целостности и структуры [confirmBackupImport](https://github.com/Dmitryaf/trajectory-life/blob/main/src/features/backup/browser.ts) запрашивает подтверждение. При наличии сессии предупреждение включает замену облачных данных.
2. [snapshot.ts](https://github.com/Dmitryaf/trajectory-life/blob/main/src/features/backup/snapshot.ts) в `normalizeSnapshot` приводит поля к текущей модели и проверяет уникальность ключей. Для смены версии смотрите [dataVersions.ts](https://github.com/Dmitryaf/trajectory-life/blob/main/src/model/dataVersions.ts) и [контракт совместимости](../../docs/README.md).
3. В [app.ts](https://github.com/Dmitryaf/trajectory-life/blob/main/src/stores/app.ts) путь `importData → importLocalData` повторно нормализует данные и заменяет таблицы одной транзакцией. Отказ до завершения не должен оставлять частично заменённый дневник.
4. При ручной замене очищаются оба вида черновиков и меняется поколение редакторов. Для внутреннего слияния снимков есть отдельный флаг `preserveDailyDrafts`, он затрагивает обе таблицы. После замены перечитываются данные. При активной облачной сессии форма передаёт `syncCloud`.

Пароль защищает только скачиваемый файл. Каждой защищённой копии соответствует свой код восстановления. Хранить код отдельно. Без обоих способов открыть файл нельзя. Пароль аккаунта не используется. Дневник, локальные черновики и режим доставки напоминаний при создании файла не меняются. При подтверждённом импорте в обычный аккаунт начнётся стандартная синхронизация открытого содержимого.

## Проверка

[protected-backup.e2e.ts](https://github.com/Dmitryaf/trajectory-life/blob/main/e2e/protected-backup.e2e.ts) проверяет неверный пароль, отказ от замены и открытие кодом на чистом профиле. Убедитесь, что после повторной загрузки все поля совпадают, кроме времени экспорта.

[editor-drafts.test.ts](https://github.com/Dmitryaf/trajectory-life/blob/main/tests/integration/editor-drafts.test.ts) сопоставляет два вызова `importData` с сохранением черновиков и без него. Сам путь автоматического слияния проверяйте отдельно по `mergeCloudSnapshot` в [store](https://github.com/Dmitryaf/trajectory-life/blob/main/src/stores/app.ts). При изменении исходной записи сохранённый черновик может конфликтовать с новой версией.

Используйте изолированный дневник с синтетическими записями. Проверьте отмену, файл с повторяющимися ключами, старую совместимую копию, успешную замену и повторное открытие. Сверьте [backup-replacement.e2e.ts](https://github.com/Dmitryaf/trajectory-life/blob/main/e2e/backup-replacement.e2e.ts) и [cloud-sync-store.test.ts](https://github.com/Dmitryaf/trajectory-life/blob/main/tests/integration/cloud-sync-store.test.ts). Не проверяйте замену на личном профиле.

## Регулярные копии

Проверяйте создание файла и успешное восстановление независимо. Условия запуска описаны в [настройках](../modules/SETTINGS.md).
