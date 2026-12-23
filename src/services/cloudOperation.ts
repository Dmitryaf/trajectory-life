export class CloudOperationCancelledError extends Error {
  constructor() {
    super('Аккаунт изменился. Предыдущая синхронизация остановлена.');
    this.name = 'CloudOperationCancelledError';
  }
}

export class SeparatePasswordUpdateError extends Error {
  constructor() {
    super('У этого дневника единый пароль. Обновите приложение, чтобы изменить его без потери доступа к записям.');
    this.name = 'SeparatePasswordUpdateError';
  }
}

export type CloudOperationScope = {
  userId: string | undefined;
  assertCurrent: () => void;
};
