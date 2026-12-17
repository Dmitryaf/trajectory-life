# Вход и аккаунт

Вход, регистрация, восстановление пароля и завершение сессии. Если форму видно лишь на мгновение, проследите [запуск](../../docs/flows/APP_STARTUP.md).

## Где искать

[AuthGate.vue](https://github.com/Dmitryaf/trajectory-life/blob/main/src/features/auth/ui/AuthGate.vue) обслуживает вход, [PasswordResetScreen.vue](https://github.com/Dmitryaf/trajectory-life/blob/main/src/features/auth/ui/PasswordResetScreen.vue) — смену пароля. [auth.ts](https://github.com/Dmitryaf/trajectory-life/blob/main/src/stores/auth.ts) владеет сессией и её инициализацией. Действия аккаунта собраны в [useAccountSettings.ts](https://github.com/Dmitryaf/trajectory-life/blob/main/src/features/auth/useAccountSettings.ts).

Форма входа использует `/login`, регистрации — `/register`, запроса ссылки — `/forgot-password`. Ссылка из письма для смены пароля продолжает вести на `/password-reset`. Прежний `/access?mode=sign-up` открывает регистрацию, когда она доступна. Подтверждение почты по-прежнему принимает старый адрес. После инициализации новая форма отражается в адресной строке. Пароли и согласие сбрасываются при смене формы. Проверьте обновление страницы, историю браузера, логотип и «На главную» в `e2e/auth-signup.e2e.ts`.

## Данные и связи

[cloudSync.ts](https://github.com/Dmitryaf/trajectory-life/blob/main/src/services/cloudSync.ts) связывает приложение с Auth. В `init` важны `initialized`, событие смены сессии и `sessionRevision`. [Оболочка](../../docs/modules/APP_SHELL.md) решает, когда можно загружать данные. Серверное удаление аккаунта вынесено в [Edge Function](https://github.com/Dmitryaf/trajectory-life/blob/main/supabase/functions/delete-account/handler.ts).

## Что можно сломать

При обязательном входе отсутствие конфигурации закрывает доступ. Ошибка сети при проверке сохранённой сессии не доказывает выход. Recovery допускает смену пароля, после неё нужен обычный вход. При смене аккаунта отбрасывайте запоздавшие ответы.

## Проверка

[auth-startup.test.ts](https://github.com/Dmitryaf/trajectory-life/blob/main/tests/integration/auth-startup.test.ts) проверяет медленный старт, [auth-flow.test.ts](https://github.com/Dmitryaf/trajectory-life/blob/main/tests/integration/auth-flow.test.ts) — операции сессии, [auth-signup.e2e.ts](https://github.com/Dmitryaf/trajectory-life/blob/main/e2e/auth-signup.e2e.ts) — регистрацию. Проверяйте на тестовых данных.

## Выбор дневника

«Начать вести дневник» на лендинге и «Выбрать другой способ» на форме входа ведут в /device/today?choose=1. После выбора параметр убирается. Прямой вход доступен через /login. В справке до входа можно подготовить письмо о восстановлении по выбранной теме. Приложение само его не отправляет. На первом открытии показано предупреждение об общем устройстве и риске очистки. Отдельная навигация загружает документ с базой роутера /device/ и хранилищем trajectory-device. Режим выбирается до инициализации клиентов. Регистрация и вход в облако по-прежнему используют обычные маршруты. Ошибка конфигурации и конец сессии не выбирают локальный дневник.

При смене аккаунта проверяйте повторную загрузку и очистку состояния в изолированном профиле.
