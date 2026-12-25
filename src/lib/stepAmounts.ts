/**
 * "מוסיפים 2 בצלים וחצי כוס קמח": כמות שכתובה בתוך ההכנה לא משתנה עם מספר המנות,
 * כי אי אפשר לדעת בוודאות מה שם כמות ומה זמן, חום או גודל. לכן רק אומרים לה לכמה מנות היא מתאימה.
 */
import { mentions, splitIngredient } from './ingredientName';
import { isHeaderLine } from './scale';

const NUMBER = '(?:\\d+(?:[.,/]\\d+)?(?:\\s*[½¼¾⅓⅔])?|[½¼¾⅓⅔⅛]|חצי|רבע|שליש|שתי|שני|שלושה?|ארבעה?|חמש|חמישה|שישה?|שמונה|עשרה?)';
const MEASURE = '(?:כוסות|כוס|כפות|כף|כפיות|כפית|גרם|קילו|ק"ג|מ"ל|ליטר|חבילות|חבילה|חבילת|שקיות|שקית|קופסאות|קופסה|קופסת|גביעים|גביע|צרור)';
/** "חצי כוס קמח", אבל לא "רבע כוס לכל לביבה" */
const MEASURED = new RegExp(`(?<![א-ת\\d])ו?(?:ב-?)?${NUMBER}\\s+${MEASURE}(?![א-ת"])(?!\\s+(?:לכל|על כל|ממי))`);
/** "כפית מלח", אבל לא "בכף", "כף מילוי" או "כוס מהשמנת" */
const ONE = new RegExp(`(?<![א-ת\\d"])ו?${MEASURE}\\s+(?!מה|ממי|מילוי|אחת|גדוש|לכל|זילוף)[א-ת]`);
/** "2 בצלים". לא "חצי מהבשר" ולא "שני הצדדים" */
const COUNTED = new RegExp(`(?<![א-ת\\d.,/-])ו?${NUMBER}\\s+(?!מה|ה)([א-ת'"]+)`, 'g');
/** מתכון שהודבק כסיפור: לא כל המצרכים נמצאים ברשימה */
const COUNTABLE = /^(ביצ|בצל|עגבני|תפוח|גזר|קישוא|חציל|פלפל|לימונ|לימון|שיני|מלפפונ|חלמונ|חלבונ|בטט|גמב)/;

export function hasAmount(step: string, ingredients: string[] = []): boolean {
  if (MEASURED.test(step) || ONE.test(step)) return true;
  const names = ingredients.filter((l) => !isHeaderLine(l)).map((l) => splitIngredient(l).name).filter(Boolean);
  return [...step.matchAll(COUNTED)].some(([, word]) => COUNTABLE.test(word) || names.some((name) => mentions(word, name)));
}
