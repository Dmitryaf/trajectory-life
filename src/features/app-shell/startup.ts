export const startupFailure = 'Не удалось загрузить приложение. Проверьте соединение.';

export async function startApplication(load: () => Promise<void>, timeoutMs = 12_000): Promise<void> {
  const showMessage = (message: string) => {
    const status = document.getElementById('startup-status');
    if (status) {
      status.textContent = message;
    }
  };
  const timer = window.setTimeout(() => {
    showMessage('Загрузка занимает больше времени. Проверьте соединение.');
  }, timeoutMs);
  try {
    await load();
  } catch {
    showMessage(startupFailure);
  } finally {
    window.clearTimeout(timer);
  }
}
