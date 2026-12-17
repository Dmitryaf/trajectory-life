interface FeedbackErrorBody {
  error?: string;
}

export async function sendFeedback(message: string, accessToken: string): Promise<void> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20000);
  try {
    const response = await fetch('/api/feedback', {
      signal: controller.signal,
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify({ message }),
    });

    if (response.ok) {
      return;
    }

    const body = (await response.json().catch(() => ({}))) as FeedbackErrorBody;
    throw new Error(body.error || 'Не удалось отправить сообщение. Попробуйте ещё раз.');
  } catch (error) {
    if (controller.signal.aborted) {
      throw new Error('Ответ не пришёл. Сообщение могло дойти. Текст остался в форме.', { cause: error });
    }
    throw error;
  } finally {
    clearTimeout(timer);
  }
}
