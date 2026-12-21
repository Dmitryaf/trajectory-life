// A4. Instructions are drawn locally. The only selectable text is the code.
export type RecoveryPurpose = 'Резервные копии дневника' | 'Защищённый облачный дневник';

export function recoveryPdf(code: string, purpose: RecoveryPurpose, date: Date) {
  if (!/^[a-zA-Z0-9+/]{43}$/.test(code)) {
    throw new Error('Invalid recovery code');
  }
  const canvas = document.createElement('canvas');
  canvas.width = 595 * 3;
  canvas.height = 842 * 3;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas unavailable');
  }
  ctx.scale(3, 3);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 595, 842);
  ctx.fillStyle = '#edf4ef';
  ctx.fillRect(40, 163, 515, 76);
  const ink = '#163d37';
  function line(text: string, y: number, font = '14px Arial', color = '#233532') {
    if (!ctx) {
      return;
    }
    ctx.fillStyle = color;
    ctx.font = font;
    ctx.fillText(text, 55, y, 485);
  }
  line('ТРАЕКТОРИЯ     /     ' + date.toLocaleDateString('ru-RU'), 62, 'bold 12px Arial', ink);
  line('Код восстановления', 105, 'bold 29px Georgia', ink);
  line(purpose, 136, '16px Arial');
  const grouped = code.replace(/(.{6})(?=.{7})/g, '$1 ');
  const text = 'BT /Code 16 Tf 62 636 Td (' + grouped + ') Tj ET';
  line('Сохраните код отдельно от дневника', 292, 'bold 18px Arial', ink);
  line('Запоминать код не нужно. Распечатайте памятку или сохраните её', 320);
  line('там, где сможете найти, даже если потеряете устройство.', 342);
  line('Никому не сообщайте код. Он даёт доступ к вашим записям.', 382);
  line('Если вы потеряете и пароль, и код, поддержка не сможет', 404);
  line('восстановить доступ к записям.', 426);
  line('Как открыть записи', 493, 'bold 18px Arial', ink);
  if (purpose === 'Защищённый облачный дневник') {
    line('Войдите в аккаунт и выберите «Использовать код восстановления».', 521);
    line('Для связанных копий подходит тот же код.', 543);
  } else {
    line('Откройте настройки данных и выберите «Проверить или восстановить', 521);
    line('копию». Выберите файл, затем «Использовать код восстановления».', 543);
  }
  line('Введите код целиком. Пробелы можно пропустить. Сохраните', 583);
  line('заглавные и строчные буквы, как в памятке.', 605);
  line('Для старых файлов нужен код, который действовал при их создании.', 645);
  line('В памятке нет записей. Она не заменяет резервную копию.', 780, 'bold 13px Arial', ink);
  const jpeg = atob(canvas.toDataURL('image/jpeg', 0.95).split(',')[1]!);
  const image = Uint8Array.from(jpeg, (ch) => ch.charCodeAt(0));
  const content = 'q 595 0 0 842 0 0 cm /Sheet Do Q\n' + text;
  // Only ASCII outside the binary image stream. Blob sizes count bytes for xref.
  const parts: Blob[] = [new Blob(['%PDF-1.4\n'])];
  const offsets = ['0000000000 65535 f \n'];
  let size = parts[0]!.size;
  function object(...body: BlobPart[]) {
    offsets.push(String(size).padStart(10, '0') + ' 00000 n \n');
    const blob = new Blob([parts.length + ' 0 obj\n', ...body, '\nendobj\n']);
    size += blob.size;
    parts.push(blob);
  }
  object('<< /Type /Catalog /Pages 2 0 R >>');
  object('<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
  object(
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /XObject << /Sheet 4 0 R >> /Font << /Code 5 0 R >> >> /Contents 6 0 R >>',
  );
  object(
    '<< /Type /XObject /Subtype /Image /Width ' +
      canvas.width +
      ' /Height ' +
      canvas.height +
      ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' +
      image.length +
      ' >>\nstream\n',
    image,
    '\nendstream',
  );
  object('<< /Type /Font /Subtype /Type1 /BaseFont /Courier-Bold >>');
  object('<< /Length ' + content.length + ' >>\nstream\n' + content + '\nendstream');
  return new Blob(
    [
      ...parts,
      'xref\n0 ' + offsets.length + '\n',
      ...offsets,
      'trailer\n<< /Size ' + offsets.length + ' /Root 1 0 R >>\nstartxref\n' + size + '\n%%EOF\n',
    ],
    { type: 'application/pdf' },
  );
}
