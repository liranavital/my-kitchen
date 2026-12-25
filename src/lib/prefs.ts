/** גודל האותיות. כל הגדלים באפליקציה ב-rem, ולכן מספיק לשנות את הבסיס */
export type TextSize = 'normal' | 'large' | 'xlarge';

export const TEXT_SIZES: { id: TextSize; label: string; scale: number }[] = [
  { id: 'normal', label: 'רגיל', scale: 1 },
  { id: 'large', label: 'גדול', scale: 1.15 },
  { id: 'xlarge', label: 'גדול מאוד', scale: 1.3 },
];

const KEY = 'mk:textSize';
export const scaleOf = (size: TextSize): number => TEXT_SIZES.find((t) => t.id === size)!.scale;

/** הגודל הקרוב ביותר למה שהיא בחרה בהגדרות האייפון. 17 פיקסלים הוא הרגיל שם */
export function sizeForPhone(bodyPx: number): TextSize {
  const ratio = bodyPx / 17;
  if (ratio >= 1.22) return 'xlarge';
  return ratio >= 1.07 ? 'large' : 'normal';
}

/** גודל הטקסט של האייפון. באנדרואיד הדפדפן כבר מגדיל את הבסיס לבד, ואין מה להוסיף */
function phoneTextSize(): TextSize {
  if (!CSS.supports('font', '-apple-system-body')) return 'normal';
  const probe = document.createElement('span');
  probe.style.font = '-apple-system-body';
  document.documentElement.append(probe);
  const px = parseFloat(getComputedStyle(probe).fontSize);
  probe.remove();
  return sizeForPhone(px);
}

/** מה שהיא בחרה. עוד לא בחרה? לפי הטלפון שלה */
export function getTextSize(): TextSize {
  const saved = localStorage.getItem(KEY);
  return TEXT_SIZES.find((t) => t.id === saved)?.id ?? phoneTextSize();
}

export function applyTextSize(size: TextSize = getTextSize()) {
  document.documentElement.style.fontSize = `${scaleOf(size) * 100}%`;
}

export function chooseTextSize(size: TextSize) {
  // קודם הגודל משתנה. טלפון שאין בו מקום רק לא יזכור את זה
  applyTextSize(size);
  try {
    localStorage.setItem(KEY, size);
  } catch {
    /* הגודל שנבחר נשאר עד שהאפליקציה נסגרת */
  }
}
