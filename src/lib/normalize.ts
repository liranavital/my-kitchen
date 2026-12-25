const FINAL_LETTERS: Record<string, string> = { ך: 'כ', ם: 'מ', ן: 'נ', ף: 'פ', ץ: 'צ' };

/**
 * נרמול טקסט לחיפוש: הסרת ניקוד וטעמים, איחוד אותיות סופיות (כדי שהקלדה חלקית "עו" תמצא "עוף"),
 * הסרת גרשיים/מקפים ורווחים כפולים, ואותיות קטנות באנגלית.
 */
export function normalize(text: string): string {
  return text
    .normalize('NFC')
    .replace(/[\u0591-\u05C7]/g, '')
    .replace(/[ךםןףץ]/g, (c) => FINAL_LETTERS[c])
    .replace(/["'״׳`]/g, '')
    .replace(/[-־_,.;:!?()]/g, ' ')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}
