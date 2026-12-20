// A4. Draw Cyrillic instructions locally with system fonts. Keep the Base64 code
// out of the image so it can be selected and copied exactly from the PDF.
export type RecoveryPurpose = 'Резервные копии дневника' | 'Отдельная копия' | 'Защищённый облачный дневник';

export function recoveryPdf(code: string, purpose: RecoveryPurpose, date: Date) {
  if (!/^[A-Za-z0-9+/]{43}=$/.test(code)) {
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
  ctx.fillRect(40, 183, 515, 74);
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
  line('Код восстановления', 119, 'bold 31px Georgia', ink);
  line(purpose, 151, '16px Arial');
  line('Сохраните этот лист в надёжном месте', 309, 'bold 18px Arial', ink);
  line('Код заменяет пароль. Никому его не отправляйте, даже в поддержку.', 342);
  line('Храните памятку отдельно от файлов с записями. Если потеряете', 365);
  line('и пароль, и код, поддержка не сможет открыть ваши записи.', 388);
  line('Как открыть записи', 450, 'bold 18px Arial', ink);
  if (purpose === 'Защищённый облачный дневник') {
    line('Войдите в аккаунт и выберите «Использовать код восстановления».', 483);
    line('Введите код целиком, включая знак = в конце. Сброс пароля', 506);
    line('аккаунта сам по себе не откроет защищённый дневник.', 529);
  } else {
    line('В настройках дневника откройте «Данные» и нажмите', 483);
    line('«Проверить или восстановить копию». Выберите файл JSON,', 506);
    line('затем «Использовать код восстановления». Вставьте весь код,', 529);
    line('включая знак = в конце.', 552);
  }
  line('К каким записям подходит код', 616, 'bold 18px Arial', ink);
  if (purpose === 'Отдельная копия') {
    line('Только к одному файлу, для которого вы получили этот код.', 649);
  } else {
    line(
      purpose === 'Защищённый облачный дневник'
        ? 'К дневнику и файлам, сохранённым с этой защитой дневника.'
        : 'К файлам, скачанным или сохранённым в папку с этой защитой.',
      649,
    );
    line('После смены защиты для старых файлов понадобится прежний код.', 672);
  }
  line('В этой памятке нет записей. Она не заменяет резервную копию.', 765, 'bold 13px Arial', ink);
  const jpeg = atob(canvas.toDataURL('image/jpeg', 0.95).split(',')[1]!);
  const image = Uint8Array.from(jpeg, (ch) => ch.charCodeAt(0));
  const content = 'q 595 0 0 842 0 0 cm /Sheet Do Q\nBT /Code 17 Tf 73 616 Td (' + code + ') Tj ET';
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
