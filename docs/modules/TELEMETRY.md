# Согласие и продуктовые события

Здесь решается, когда предложить участие в аналитике и какие события допустимо отправить. Пользовательские показатели на странице «Динамика» рассчитывает [другая область](../../docs/modules/ANALYTICS.md).

## Где искать

[consentEligibility.ts](https://github.com/Dmitryaf/trajectory-life/blob/main/src/features/telemetry/consentEligibility.ts) определяет условия показа. [ConsentExperience.vue](https://github.com/Dmitryaf/trajectory-life/blob/main/src/features/telemetry/ui/ConsentExperience.vue) показывает выбор. [productTelemetry.ts](https://github.com/Dmitryaf/trajectory-life/blob/main/src/features/telemetry/productTelemetry.ts) содержит флаг сборки и точки регистрации событий.

## Данные и связи

[productTelemetry.ts](https://github.com/Dmitryaf/trajectory-life/blob/main/src/model/productTelemetry.ts) задаёт перечень событий и полей, [queue.ts](https://github.com/Dmitryaf/trajectory-life/blob/main/src/features/telemetry/queue.ts) — очередь. [transport.ts](https://github.com/Dmitryaf/trajectory-life/blob/main/src/features/telemetry/transport.ts) связывает её с [обработчиком](https://github.com/Dmitryaf/trajectory-life/blob/main/supabase/functions/product-events/handler.ts). Сверяйтесь с контрактом наблюдения.

## Что можно сломать

Согласие добровольно. Событие не должно содержать текст записей или личные измерения. При изменении очереди проверьте отказ, повтор после офлайна и смену аккаунта. Не путайте продуктовые события и диагностику ошибок.

В режиме без регистрации привязки к аккаунту нет. Нет отправки продуктовых событий или диагностики даже при включённых флагах сборки. Обращение за помощью открывает почтовое приложение, отправку подтверждает сам человек.

## Проверка

[telemetry-consent.e2e.ts](https://github.com/Dmitryaf/trajectory-life/blob/main/e2e/telemetry-consent.e2e.ts) проверяет выбор и повтор. Для серверной стороны смотрите [product-telemetry-handler.test.ts](https://github.com/Dmitryaf/trajectory-life/blob/main/tests/integration/product-telemetry-handler.test.ts) и [product-telemetry-db.test.ts](https://github.com/Dmitryaf/trajectory-life/blob/main/tests/integration/product-telemetry-db.test.ts).
