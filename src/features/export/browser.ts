import type { AiReportPayload } from './payload';

export function prepareAiPackage(payload: AiReportPayload) {
  let suffix: string = payload.period;
  if (payload.period === 'range') {
    suffix = payload.rangeMonths ? `${payload.rangeMonths}-months` : 'period';
  }
  return {
    file: new Blob([JSON.stringify(payload)], { type: 'application/json' }),
    filename: `trajectory-analysis-${suffix}-${payload.start}-${payload.dataThrough}.json`,
  };
}

export function downloadAiPackage({ file, filename }: ReturnType<typeof prepareAiPackage>) {
  downloadFile(file, filename);
}

export function downloadJson(data: unknown, filename: string) {
  downloadFile(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }), filename);
}

export function downloadFile(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.hidden = true;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function copyText(value: string) {
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(value);
      return;
    } catch {
      // Some installed browsers expose Clipboard API but reject it outside a secure context.
    }
  }

  const field = document.createElement('textarea');
  field.value = value;
  field.readOnly = true;
  field.style.position = 'fixed';
  field.style.opacity = '0';
  document.body.append(field);
  field.select();
  const copied = document.execCommand('copy');
  field.remove();
  if (!copied) {
    throw new Error('Браузер не разрешил скопировать текст. Попробуйте скачать данные.');
  }
}
