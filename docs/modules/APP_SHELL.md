# Рабочая оболочка и навигация

Оболочка открывает личный дневник после проверки доступа, показывает глобальные состояния и связывает разделы. При зависании начните с [этапов запуска](../../docs/flows/APP_STARTUP.md).

На сборке [landing-build.ts](https://github.com/Dmitryaf/trajectory-life/blob/main/scripts/landing-build.ts) формирует публичную главную из Vue-представления. Индексируемые страницы перечислены в `public/sitemap.xml`. Оболочка дневника имеет `noindex`, при переходах метаданные обновляются вместе с маршрутом. Внешнюю индексацию проверяют после публикации.

Гость может вернуться на лендинг по логотипу и ссылке «На главную». Для действующей сессии обычный вход по `/` открывает «Сегодня». Из настроек можно явно открыть лендинг по `/#top` и вернуться по ссылке «В дневник». Ссылки на разделы лендинга сохраняют этот режим. Пейзаж главной следует местному времени и сезону, в примере времена года соответствуют выбранным страницам. Знакомство с дневником описано в [первом запуске](FIRST_USE.md).

## Где искать

[bootstrap.ts](https://github.com/Dmitryaf/trajectory-life/blob/main/src/bootstrap.ts) загружает [main.ts](https://github.com/Dmitryaf/trajectory-life/blob/main/src/main.ts) с таблицей маршрутов и правилами прокрутки. [App.vue](https://github.com/Dmitryaf/trajectory-life/blob/main/src/App.vue) выводит публичные страницы напрямую, остальные через отложенный [ProductShell.vue](https://github.com/Dmitryaf/trajectory-life/blob/main/src/features/app-shell/ui/ProductShell.vue).

До монтирования Vue [index.html](https://github.com/Dmitryaf/trajectory-life/blob/main/index.html) подключает общую палитру и [startup.css](https://github.com/Dmitryaf/trajectory-life/blob/main/src/features/app-shell/startup.css). Тот же макет использует [StartupScreen.vue](https://github.com/Dmitryaf/trajectory-life/blob/main/src/features/app-shell/ui/StartupScreen.vue) при загрузке ProductShell, проверке доступа, чтении данных и сверке. Для первого кадра берётся компактная иллюстрация `shore.webp` из зимней вечерней сцены дневника. При обновлении графики используйте `paintCabin` и `paintCabinMotion` в компактном режиме на отдельных слоях, затем объедините их в WebP 800 × 280. Пейзаж декоративный, текст и ссылка для повтора доступны и без него.

## Данные и связи

В ProductShell смотрите `canOpenApp`, `appDataReady`, загрузку store, общую навигацию и подписки на события. [Сессия](../../docs/modules/AUTH.md) определяет владельца. [Синхронизация](../../docs/modules/SYNC.md) реагирует на возврат в приложение. Меню и состояния загрузки могут появиться до рендеринга конкретной страницы.

При явном подключении решения недели в Orbit расширение передаёт отдельный `MessagePort` в [useOrbitWeeklyDecision](https://github.com/Dmitryaf/trajectory-life/blob/main/src/features/app-shell/useOrbitWeeklyDecision.ts). До подключения обработчик не запрашивает обзор. При готовом дневнике текущего владельца он возвращает понедельник этой недели, решение из `nextLever` предыдущей недели по правилу [«Сегодня»](TODAY.md) и время изменения обзора, если оно есть. Дата принятия решения в этой модели не хранится. После сохранения ответ обновляется, при потере доступа сбрасывается, при отключении канал закрывается.

Прямая связь с Orbit работает без расширения. [useOrbitSummary](https://github.com/Dmitryaf/trajectory-life/blob/main/src/features/app-shell/useOrbitSummary.ts) отвечает только открывшему окну на разрешённом локальном адресе и требует подтверждения в дневнике. [Контракт v1](https://github.com/Dmitryaf/trajectory-life/blob/main/src/features/app-shell/orbitSummary.ts) поддерживает два независимых разрешения. Первое открывает статус дня, название цели и дату. Второе открывает решение недели и даты обзора. При запросе только решения недели (в сообщении готовности есть `weeklyOnly: true`) приложение не читает дневную запись, черновик и цель. Пустой запрос отклоняется. При блокировке, отказе, отключении или закрытии страницы передача прекращается. Расширение 1.2 тоже запрашивает сводку дня через приложение по отдельному каналу и больше не читает IndexedDB.

## Что можно сломать

Разделяйте загрузку модуля, сессию и готовность данных. При смене владельца нельзя показать предыдущий дневник. Заставка у асинхронного компонента может получить его слоты. Не выводите на ней слот по умолчанию, иначе до проверки доступа смонтируется маршрут. Действия восстановления передаются через именованный слот. На телефоне при потере фокуса проверьте, не перехватывает ли вернувшаяся нижняя панель отпускание кнопки. Её стили в [App.css](https://github.com/Dmitryaf/trajectory-life/blob/main/src/App.css).

## Проверка

[Тесты согласия Orbit](https://github.com/Dmitryaf/trajectory-life/blob/main/src/features/app-shell/__tests__/orbitSummary.test.ts) проверяют состав ответа и канал. В [приёмке API-1](../../openspec/changes/orbit-weekly-access/tasks.md) зафиксированы версия публичного клиента и граница проверки.

[app-startup.test.ts](https://github.com/Dmitryaf/trajectory-life/blob/main/tests/integration/app-startup.test.ts), [startup.e2e.ts](https://github.com/Dmitryaf/trajectory-life/blob/main/e2e/startup.e2e.ts), [storage-failure.e2e.ts](https://github.com/Dmitryaf/trajectory-life/blob/main/e2e/storage-failure.e2e.ts) и [responsive-layout.e2e.ts](https://github.com/Dmitryaf/trajectory-life/blob/main/e2e/responsive-layout.e2e.ts) проверяют разные этапы. Для изменения общей навигации нужен полный E2E.
