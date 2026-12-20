# Публичные страницы

Главная `/`, политика `/data-policy` и условия `/terms` доступны до входа. Здесь человек знакомится с приложением и переходит к авторизации.

Пример записей за полгода и галерея экранов находятся на главной. В карте сайта указана только главная. Старая ссылка `/guide.html` ведёт на неё даже без JavaScript.

## Где искать

[LandingPage.vue](../../src/features/landing/ui/LandingPage.vue) и [LandingGallery.vue](../../src/features/landing/ui/LandingGallery.vue) отвечают за презентацию. Пользовательские документы находятся в [DataPolicy.vue](../../src/features/landing/ui/DataPolicy.vue) и [TermsOfUse.vue](../../src/features/landing/ui/TermsOfUse.vue).

## Данные и связи

[legalDocuments.ts](../../src/model/legalDocuments.ts) содержит версии документов. Проверка сохранённой сессии вынесена в [publicEntry.ts](../../src/features/auth/publicEntry.ts). Границу загрузки рабочей части задают метаданные маршрута и [App.vue](../../src/App.vue).

## Что можно сломать

Сохраните доступ к документам без входа. Изменение регистрации требует сверить версии согласий. При обновлении публичной вкладки учитывайте открытый дневник в соседней вкладке, см. [обновления](../flows/PWA_UPDATE.md).

## Проверка

[landing.e2e.ts](../../e2e/landing.e2e.ts) проверяет публичный сценарий, [publicEntry.test.ts](../../src/features/auth/__tests__/publicEntry.test.ts) — определение входа, [registration-terms-db.test.ts](../../tests/integration/registration-terms-db.test.ts) — условия регистрации.
