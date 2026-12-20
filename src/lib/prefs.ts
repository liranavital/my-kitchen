/** העדפות תצוגה: גודל טקסט (מומלץ לאפשר הגדלה למשתמשים מבוגרים) */
export type TextSize = 'normal' | 'large' | 'xlarge';
const KEY = 'mk:textSize';
const SCALE: Record<TextSize, string> = { normal: '100%', large: '112.5%', xlarge: '125%' };

export const TEXT_SIZES: { id: TextSize; label: string }[] = [
  { id: 'normal', label: 'רגיל' },
  { id: 'large', label: 'גדול' },
  { id: 'xlarge', label: 'גדול מאוד' },
];

export function getTextSize(): TextSize {
  const v = localStorage.getItem(KEY) as TextSize | null;
  return v && v in SCALE ? v : 'normal';
}

export function applyTextSize(size: TextSize = getTextSize()) {
  document.documentElement.style.fontSize = SCALE[size];
  localStorage.setItem(KEY, size);
}
