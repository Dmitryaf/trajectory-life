# Установка и обновление PWA

На `/install` человек видит инструкцию для своего устройства. Установка на главный экран и получение новой сборки — отдельные процессы.

## Где искать

[installation.ts](https://github.com/Dmitryaf/trajectory-life/blob/main/src/features/pwa/installation.ts) обрабатывает доступность установки. [installNudge.ts](https://github.com/Dmitryaf/trajectory-life/blob/main/src/features/pwa/installNudge.ts) управляет приглашением. [main.ts](https://github.com/Dmitryaf/trajectory-life/blob/main/src/main.ts) подключает рабочий runtime, [vite.config.ts](https://github.com/Dmitryaf/trajectory-life/blob/main/vite.config.ts) определяет состав сборки и service worker.

## Данные и связи

[publicUpdates.ts](https://github.com/Dmitryaf/trajectory-life/blob/main/src/features/pwa/publicUpdates.ts) следит за обновлением публичных страниц. [public-update.js](https://github.com/Dmitryaf/trajectory-life/blob/main/public/public-update.js) решает, можно ли активировать ожидающую версию. [reminder-push.js](https://github.com/Dmitryaf/trajectory-life/blob/main/public/reminder-push.js) обрабатывает [уведомления](../../docs/flows/NOTIFICATIONS.md). Личные записи хранятся отдельно в IndexedDB.

## Что можно сломать

Не очищайте данные для восстановления загрузки. Учитывайте другие вкладки и отложенные модули. Ошибка первого перехода может возникнуть без ввода текста. См. [переход между версиями](../../docs/flows/PWA_UPDATE.md).

## Проверка

[pwa-installation.e2e.ts](https://github.com/Dmitryaf/trajectory-life/blob/main/e2e/pwa-installation.e2e.ts) проверяет установку. [pwa-update.e2e.ts](https://github.com/Dmitryaf/trajectory-life/blob/main/e2e/pwa-update.e2e.ts) работает с двумя сборками и реальным worker. Обычный dev-сервер не воспроизводит эту смену версий.
