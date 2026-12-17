# Синхронизация устройств

Дневник сохраняется локально. Облако принимает снимок владельца и помогает согласовать версии. Для диагностики баннера откройте [разбор состояний](../../docs/flows/CLOUD_SYNC.md).

Снимок версии 17 добавляет текст о сне. При первом чтении после обновления клиент ищет базу и метаданные версии 17, затем 16 и 15, затем прежний ключ без версии. Сохранение новой базы оставляет предыдущую вкладку со своей копией. Снимок версии 16 включает историю ориентиров. Для совместимости с версией 15 отсутствие коллекции означает пустую историю. Исправления сопоставляются по идентификатору версии. Независимые пересмотры одной исходной версии на двух устройствах требуют разрешения конфликта.

## Где искать

[startup.ts](https://github.com/Dmitryaf/trajectory-life/blob/main/src/features/sync/startup.ts) отвечает за сравнение при запуске и возврате, [resume.ts](https://github.com/Dmitryaf/trajectory-life/blob/main/src/features/sync/resume.ts) — за повторные обращения. [app.ts](https://github.com/Dmitryaf/trajectory-life/blob/main/src/stores/app.ts) ведёт очередь и разрешение конфликта. Сетевые вызовы в [cloudSync.ts](https://github.com/Dmitryaf/trajectory-life/blob/main/src/services/cloudSync.ts).

## Данные и связи

Строка `trajectory_snapshots` содержит снимок и revision. [base.ts](https://github.com/Dmitryaf/trajectory-life/blob/main/src/features/sync/base.ts) хранит общую версию в `cloudSyncBases`. [merge.ts](https://github.com/Dmitryaf/trajectory-life/blob/main/src/features/sync/merge.ts) сравнивает базу, локальные и удалённые значения. [cloudOperation.ts](https://github.com/Dmitryaf/trajectory-life/blob/main/src/services/cloudOperation.ts) ограничивает операцию текущей сессией.

## Что можно сломать

Нельзя выбирать победителя по времени целого снимка. Повторный запуск не разрешает конфликт. Незавершённый редактор защищён через [editing.ts](https://github.com/Dmitryaf/trajectory-life/blob/main/src/features/sync/editing.ts). При добавлении поля сверяйте нормализацию и правила слияния.

## Проверка

[Тесты защищённого формата](../../src/services/__tests__/protectedCloud.test.ts) проверяют работу с синтетическими снимками. При изменении [чтения снимка](../../src/services/cloudProtection.ts) повторите сценарии с ошибкой ключа и разрывом соединения. Сверяйте результат с [настройками](../../src/features/sync/ui/CloudSyncSettingsCard.vue). Проверка локальных данных не подтверждает доступность внешней службы.
