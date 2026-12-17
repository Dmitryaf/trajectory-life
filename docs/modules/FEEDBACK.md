# Обратная связь

Пользователь открывает диалог, набирает сообщение и явно отправляет его. Проблемы фокуса и ошибки доставки имеют разные точки диагностики.

## Где искать

[FeedbackDialog.vue](https://github.com/Dmitryaf/trajectory-life/blob/main/src/features/feedback/ui/FeedbackDialog.vue) отвечает за ввод и отправку. [DialogSurface.vue](https://github.com/Dmitryaf/trajectory-life/blob/main/src/shared/ui/overlays/DialogSurface.vue) задаёт общую поверхность диалогов. [feedback.ts](https://github.com/Dmitryaf/trajectory-life/blob/main/src/services/feedback.ts) вызывает [серверный обработчик](https://github.com/Dmitryaf/trajectory-life/blob/main/api/feedback.ts).

## Данные и связи

Для отправки используется токен текущей сессии. Технические уведомления об ошибках идут через [client-error.ts](https://github.com/Dmitryaf/trajectory-life/blob/main/api/client-error.ts), а добровольные события продукта — через [телеметрию](../../docs/modules/TELEMETRY.md).

## Что можно сломать

Не отправляйте содержимое дневника вместе с обращением. Обрабатывайте отказ отправки и повтор. Изменение общего диалога затронет цель и запрос согласия. Проверьте Escape, возврат фокуса и уменьшение движения.

## Проверка

[FeedbackDialog.test.ts](https://github.com/Dmitryaf/trajectory-life/blob/main/src/features/feedback/__tests__/FeedbackDialog.test.ts) проверяет форму, [diary-interactions.e2e.ts](https://github.com/Dmitryaf/trajectory-life/blob/main/e2e/diary-interactions.e2e.ts) — клавиатуру и анимацию. Используйте подмену отправки для теста.
