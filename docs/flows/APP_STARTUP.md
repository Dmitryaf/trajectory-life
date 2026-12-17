# От открытия страницы до дневника

Локализуйте проблему по последнему видимому состоянию. Если открывается публичная страница, сначала проверьте маршрут и метаданные в [main.ts](https://github.com/Dmitryaf/trajectory-life/blob/main/src/main.ts).

```mermaid
flowchart TD
  A[HTML и bootstrap] --> B[Загрузка main и маршрута]
  B --> C{Публичная страница?}
  C -->|Да| D[Лендинг или документы]
  C -->|Нет| E[Проверка доступа]
  E -->|Есть доступ| F[Владелец и локальные записи]
  E -->|Нужен вход| G[Авторизация]
  E -->|Сбой проверки сохранённой сессии| H[Повторить проверку]
  F -->|Есть пользователь облака| I[Сверка снимка]
  F -->|Локальный режим| J[Дневник]
  I --> J
  I -->|Допустим повтор| K[Дневник и фоновая сверка]
```

| Симптом                               | Куда смотреть                                                                                                                                                                                                                                                                                                |
| ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| «Открываем дневник»                   | [bootstrap.ts](https://github.com/Dmitryaf/trajectory-life/blob/main/src/bootstrap.ts) вызывает [startApplication](https://github.com/Dmitryaf/trajectory-life/blob/main/src/features/app-shell/startup.ts). Через 12 секунд меняется подсказка. Проверьте загрузку JS, ответ сети и [версию worker](../../docs/flows/PWA_UPDATE.md) до диагностики Auth.                                                    |
| Мелькает вход                         | [App.vue](https://github.com/Dmitryaf/trajectory-life/blob/main/src/App.vue) загружает [ProductShell.vue](https://github.com/Dmitryaf/trajectory-life/blob/main/src/features/app-shell/ui/ProductShell.vue). В [auth.ts](https://github.com/Dmitryaf/trajectory-life/blob/main/src/stores/auth.ts) проверьте `init`, `initialized` и смену `sessionRevision`. При повторяемой ошибке запроса с кешированной сессией остаётся возможность повторить проверку. |
| «Загружаю записи…»                    | В `loadAppData` сначала проверяется владелец, затем инициализируются черновики вкладки и вызывается `store.load()`. Проверьте ошибку IndexedDB и совпадение владельца на выходе. Не очищайте хранилище для диагностики.                                                                                      |
| «Сверяю записи с облаком…» или баннер | Проследите [результат сверки](../../docs/flows/CLOUD_SYNC.md). Автоматическое обновление при возврате учитывает готовность данных.                                                                                                                                                                           |

## Проверка

[auth-startup.test.ts](https://github.com/Dmitryaf/trajectory-life/blob/main/tests/integration/auth-startup.test.ts) и [app-startup.test.ts](https://github.com/Dmitryaf/trajectory-life/blob/main/tests/integration/app-startup.test.ts) различают замедление и ошибку. [storage-failure.e2e.ts](https://github.com/Dmitryaf/trajectory-life/blob/main/e2e/storage-failure.e2e.ts) проверяет путь восстановления. Для сценария с действующей сессией фиксируйте также промежуточные состояния до первого клика, а не только итоговый экран.

## Дневник без регистрации

[deviceDiary.ts](https://github.com/Dmitryaf/trajectory-life/blob/main/src/services/deviceDiary.ts) фиксирует выбор базы и клиента на время жизни документа. [DeviceWelcome.vue](https://github.com/Dmitryaf/trajectory-life/blob/main/src/features/auth/ui/DeviceWelcome.vue) объясняет локальное хранение. Перейти между аккаунтом и дневником на устройстве можно только с загрузкой отдельного документа. При проверке PWA открыть /device/today, дождаться установки service worker и проверить перезагрузку без сервера. Обычный старт /today не перенаправляет в этот режим автоматически.
