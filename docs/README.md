# Траектория · карта разработки

| Сценарий | Код | Проверка |
| --- | --- | --- |
| Загрузка приложения | [Запуск](../src/features/app-shell/startup.ts) | [Интеграционный тест](../tests/integration/app-startup.test.ts) |
| Недельная сводка | [Разрешения и данные](../src/features/app-shell/orbitSummary.ts) | [Поля ответа](../src/features/app-shell/__tests__/orbitSummary.test.ts) |
| Установка PWA | [Экран установки](../src/views/InstallView.vue) | [Инструкция](../src/features/pwa/__tests__/PwaInstallGuide.test.ts) |
| Напоминания | [Коллекция](../src/features/self-reminders/collection.ts) | [Настройки](../tests/integration/reminder-settings.test.ts) |

## Границы проверки

При изменении [контракта Orbit](../openspec/changes/orbit-weekly-access/specs/orbit-weekly-access/spec.md) воспроизведите пустой запрос, доступ только к неделе и отзыв согласия. Сверьте обработчик [useOrbitSummary](../src/features/app-shell/useOrbitSummary.ts) и не передавайте дневные записи при запросе недели.

Для [приёмки клиента](../openspec/changes/verify-release-readiness/tasks.md) различайте браузерную проверку и запуск с домашнего экрана. Для [доставки напоминаний](../openspec/changes/review-and-self-reminders/tasks.md) дополнительно нужен реальный системный канал. Используйте только тестовый дневник. В отчёт включайте версию, платформу, условия и результат без содержимого записей, токенов и адресов подписок.

## Навигация

[Все маршруты и модули](PROJECT_MAP.md) · [Граф импортов](development/FEATURE_IMPORTS.md)

После установки зависимостей приложения выполните `node docs/development/check-context.mjs`. При согласованном изменении связей обновите граф той же командой с `--write-imports` и проверьте diff.
