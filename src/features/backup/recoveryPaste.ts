// Password inputs strip line breaks, joining the last and first words of neighbouring PDF rows.
export function pasteRecovery(event: ClipboardEvent) {
  const text = event.clipboardData?.getData('text/plain');
  const field = event.target;
  if (!text || !(field instanceof HTMLInputElement) || !/[\r\n]/.test(text)) {
    return;
  }
  event.preventDefault();
  field.setRangeText(text.trim().replace(/\s+/g, ' '), field.selectionStart ?? 0, field.selectionEnd ?? field.value.length, 'end');
  field.dispatchEvent(new Event('input', { bubbles: true }));
}
