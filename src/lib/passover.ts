/**
 * בפסח לא מציעים מתכונים עם חמץ. רק ההצעות משתנות: בחיפוש ובדפדוף כל המתכונים נשארים במקומם.
 * קטניות ואורז מותר להציע.
 */
import type { Recipe } from '../types';
import { nextHoliday } from './hebcal';
import { isHeaderLine } from './scale';
import { normalize } from './normalize';
import { cookingDay } from './sky';

/** יומיים לפני החג הבית כבר נקי ואף אחד לא קונה קמח */
const DAYS_BEFORE = 2;
/** עד שמחשיך ביום האחרון. אחר כך זו כבר מימונה */
export const isPassover = (now: Date): boolean => nextHoliday(cookingDay(now), DAYS_BEFORE)?.occasion.id === 'pesach';

const CHAMETZ = [
  'קמח סולת חיטה שעורה שיפון כוסמין שיבולת קוואקר גריסים גריסי בורגול קוסקוס פתיתים',
  'לחם לחמים לחמניה לחמנייה לחמניות פיתה פיתות חלה חלות באגט טוסט קרוטונים קרקרים מופלטה',
  'שמרים בצק פילו קדאיף בירה פסטה ספגטי מקרוני לזניה אטריות איטריות נודלס',
  'ביסקוויט ביסקוויטים עוגיות וופל וופלים בייגלה גרנולה',
];
/** "קמח מצה", "אטריות אורז": המילה שאחרי אומרת שזה לא חמץ */
const NOT_CHAMETZ = 'מצה מצות תפוחי תפוד תפוא שקדים אורז תירס קוקוס טפיוקה חומוס כוסמת קינואה שעועית לפסח';

const oneOf = (list: string) => normalize(list).split(' ').join('|');
const CHAMETZ_WORD = new RegExp(`(?:^| )[והבלמשכ]{0,2}(?:(?:${oneOf(CHAMETZ.join(' '))})(?! (?:${oneOf(NOT_CHAMETZ)})(?= |$))|רוטב סויה)(?= |$)`);

export function hasChametz(recipe: Recipe): boolean {
  const lines = recipe.ingredients.filter((line) => !isHeaderLine(line));
  // בלי מצרכים נשאר רק השם: "לחם של סבתא"
  return (lines.length > 0 ? lines : [recipe.title]).some((line) => CHAMETZ_WORD.test(normalize(line)));
}

/** מה מותר להציע היום. מתכון שהיא עצמה סימנה לפסח תמיד מתאים, גם אם כתוב בו רק "קמח" */
export const offerable = (recipes: Recipe[], date: Date): Recipe[] =>
  isPassover(date) ? recipes.filter((r) => r.occasions?.includes('pesach') || !hasChametz(r)) : recipes;
