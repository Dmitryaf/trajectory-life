# Установка и обновление PWA

На `/install` человек видит инструкцию для своего устройства. Установка на главный экран и получение новой сборки — отдельные процессы.

## Где искать

[installation.ts](../../src/features/pwa/installation.ts) обрабатывает доступность установки. [installNudge.ts](../../src/features/pwa/installNudge.ts) управляет приглашением. [main.ts](../../src/main.ts) подключает рабочий runtime, [vite.config.ts](../../vite.config.ts) определяет состав сборки и service worker.

## Данные и связи

[publicUpdates.ts](../../src/features/pwa/publicUpdates.ts) следит за обновлением публичных страниц. [public-update.js](../../public/public-update.js) решает, можно ли активировать ожидающую версию. [reminder-push.js](../../public/reminder-push.js) обрабатывает [уведомления](../flows/NOTIFICATIONS.md). Личные записи хранятся отдельно в IndexedDB.

## Что можно сломать

Не очищайте данные для восстановления загрузки. Учитывайте другие вкладки и отложенные модули. Ошибка первого перехода может возникнуть без ввода текста. См. [переход между версиями](../flows/PWA_UPDATE.md).

## Проверка

[pwa-installation.e2e.ts](../../e2e/pwa-installation.e2e.ts) проверяет установку. [pwa-update.e2e.ts](../../e2e/pwa-update.e2e.ts) работает с двумя сборками и реальным worker. Обычный dev-сервер не воспроизводит эту смену версий.
