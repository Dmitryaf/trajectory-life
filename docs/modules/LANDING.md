# Публичные страницы

Главная `/`, политика `/data-policy` и условия `/terms` доступны до входа. Здесь человек знакомится с приложением и переходит к авторизации.

Пример записей за полгода и галерея экранов находятся на главной. В карте сайта указана только главная. Старая ссылка `/guide.html` ведёт на неё даже без JavaScript.

## Где искать

[LandingPage.vue](https://github.com/Dmitryaf/trajectory-life/blob/main/src/features/landing/ui/LandingPage.vue) и [LandingGallery.vue](https://github.com/Dmitryaf/trajectory-life/blob/main/src/features/landing/ui/LandingGallery.vue) отвечают за презентацию. Пользовательские документы находятся в [DataPolicy.vue](https://github.com/Dmitryaf/trajectory-life/blob/main/src/features/landing/ui/DataPolicy.vue) и [TermsOfUse.vue](https://github.com/Dmitryaf/trajectory-life/blob/main/src/features/landing/ui/TermsOfUse.vue).

## Данные и связи

[legalDocuments.ts](https://github.com/Dmitryaf/trajectory-life/blob/main/src/model/legalDocuments.ts) содержит версии документов. Проверка сохранённой сессии вынесена в [publicEntry.ts](https://github.com/Dmitryaf/trajectory-life/blob/main/src/features/auth/publicEntry.ts). Границу загрузки рабочей части задают метаданные маршрута и [App.vue](https://github.com/Dmitryaf/trajectory-life/blob/main/src/App.vue).

## Что можно сломать

Сохраните доступ к документам без входа. Изменение регистрации требует сверить версии согласий. При обновлении публичной вкладки учитывайте открытый дневник в соседней вкладке, см. [обновления](../../docs/flows/PWA_UPDATE.md).

## Проверка

[landing.e2e.ts](https://github.com/Dmitryaf/trajectory-life/blob/main/e2e/landing.e2e.ts) проверяет публичный сценарий, [publicEntry.test.ts](https://github.com/Dmitryaf/trajectory-life/blob/main/src/features/auth/__tests__/publicEntry.test.ts) — определение входа, [registration-terms-db.test.ts](https://github.com/Dmitryaf/trajectory-life/blob/main/tests/integration/registration-terms-db.test.ts) — условия регистрации.
