# Поставка контракта v1

[Цель](proposal.md) · [Решения](design.md) · [Критерии](specs/orbit-weekly-access/spec.md)

- [x] API-1 Опубликовать поддержку независимого разрешения на решение недели.
  Приёмка: Публичный клиент объявляет weeklyOnly, обработчик поддерживает подтверждённый запрос без daily, набор возвращаемых полей проверен тестами.
  Проверено: 16 декабря 2026 года, production d5dcbac, Verified deployment 49740574614. Публичный ProductShell-9Yptvi_D.js содержит orbit.trajectory.summary.ready и weeklyOnly. Два теста orbitSummary.test.ts прошли в рабочем дереве develop 58d8056, код app-shell совпадает с опубликованной ревизией.

[Код](https://github.com/Dmitryaf/trajectory-life/blob/d5dcbac7290e1e252f88645009fe8e0ab8b2de8b/src/features/app-shell/useOrbitSummary.ts#L102) · [проверки](https://github.com/Dmitryaf/trajectory-life/blob/d5dcbac7290e1e252f88645009fe8e0ab8b2de8b/src/features/app-shell/__tests__/orbitSummary.test.ts) · [выпуск](https://github.com/Dmitryaf/trajectory-life/actions/runs/49740574614).

При смене версии клиента повторите проверку разрешений и отдельно проверьте совместимость потребителя.
