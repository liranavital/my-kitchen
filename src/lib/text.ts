/** מונע שבירת שורה באמצע "6-8 דקות" או "2 כוסות", כדי שמספר לא יישאר לבד בסוף שורה */
export const keepNumbers = (text: string): string => text.replace(/(\d)([-–])(?=\d)/g, '$1\u2060$2\u2060').replace(/([\d½¼¾⅓⅔⅛]) (?=[א-ת])/g, '$1\u00a0');

/** "ל-20 דקות", אבל "לשעה וחצי" */
export const forTime = (time: string): string => (/^\d/.test(time) ? `ל-${time}` : `ל${time}`);

const FRACTION = '[½¼¾⅓⅔⅛]';
const NUMBER = `(?:(?:\\d[\\d.,]*)?${FRACTION}|\\d[\\d.,]*)`;
/** מספר או טווח שיש בו גם שבר וגם ספרה. "½" לבד לא יכול להתהפך */
const MIXED = new RegExp(`((?=[\\d.,\\u2060–-]*${FRACTION})(?!${FRACTION}(?![–-]\\d))${NUMBER}(?:\\u2060?[–-]\\u2060?${NUMBER})?)`);

/** מפריד את המספרים שיש בהם שבר ("3½", "1-1½") משאר הטקסט: במקומות האי-זוגיים נמצאים המספרים */
export const splitFractions = (text: string): string[] => text.split(MIXED);

/**
 * בתוך שדה כתיבה אי אפשר לעטוף את "1½" בכיוון משלו, ולכן שמים סביב השבר סימן כיוון שלא רואים.
 * הסימן קיים רק על המסך. למתכון עצמו הוא לא מגיע אף פעם.
 */
const MARK = '\u200e';
const FRACTION_IN_FIELD = new RegExp(`(\\d)(${FRACTION})`, 'g');
export const toField = (text: string): string => text.replace(FRACTION_IN_FIELD, `$1${MARK}$2${MARK}`);
const withoutMarks = (text: string) => text.replaceAll(MARK, '');

/**
 * מה באמת כתוב בשדה אחרי הקלדה, ואיפה הסמן. before: הטקסט שהיה בו.
 * מחיקה שפגעה בסימן הנסתר מוחקת את האות שלידו: אחרת היא לוחצת על המחיקה, ושום דבר לא קורה.
 */
export function fromField(raw: string, caret: number, before: string, forward = false): { text: string; caret: number } {
  const text = withoutMarks(raw);
  const at = withoutMarks(raw.slice(0, caret)).length;
  if (text !== before || raw.length !== toField(before).length - 1) return { text, caret: at };
  const from = forward ? at : at - 1;
  return { text: text.slice(0, Math.max(0, from)) + text.slice(from + 1), caret: Math.max(0, from) };
}

/** המקום בשדה שאחרי at אותיות אמיתיות */
export function caretInField(shown: string, at: number): number {
  let i = 0;
  for (let seen = 0; i < shown.length && seen < at; i++) if (shown[i] !== MARK) seen++;
  return i;
}
