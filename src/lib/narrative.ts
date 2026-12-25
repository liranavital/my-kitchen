/**
 * מצרכים שנאמרו רק תוך כדי ההסבר: "מוסיפים 2 בצלים קצוצים, 4 ביצים וחצי כוס קמח".
 * השלב עצמו נשאר בדיוק כמו שנכתב, והכמויות מועתקות ממנו לרשימה, כדי שיגיעו גם לקניות.
 * העיקרון: מעתיקים רק מה שכתוב. "חצי מהבצק", "2 תבניות" ו"3 דקות" הם לא מצרכים.
 */
import { splitIngredient } from './ingredientName';
import { normalize } from './normalize';
import { ALONE, isAmount, isUnit, isVerb, joinsNext, plain, quantityIn, TIME, withoutAnd } from './paragraph';
import { matchWord, wordOf } from './words';

/** דברים שסופרים במטבח ולא קונים */
const NOT_FOOD =
  /^(?:פעם|פעמים|מ?צד|צדדים|חלק|חלקים|שכבות?|תבני(?:ת|ות)|קער(?:ה|ות)|סיר(?:ים)?|מחבתות?|מגש(?:ים)?|כדור(?:ים)?|עיגול(?:ים)?|ריבועים|משולשים|רצועות|שורות|מנות|אנשים|סועדים|ילדים|ס"מ|סמ|סנטימטר|מ"מ|מילימטר|אחוז(?:ים)?|ימים|יום|ליל(?:ה|ות)|שבוע(?:ות)?|שניות|שלבים|סוגים|עץ|טורבו|חום|כמות|אצבעות|ידיים|נייר|דבר|יותר|פחות|פתוח|רבעים|סוגי?|צלחו?ת|זילוף|מילוי|בלילה|בלילת|תערובת|עיסה|עב(?:ה|ות|ים)|רבעי|שקעים|גומות|גדוש(?:ה|ות)|אח[דת]|דק['׳]?|min|minutes|hours?|more)$/;
/** מה שנוצר במטבח, ומספרים שהם מידה של כלי או של תנור */
const COUNTS_RESULT = /^(?:עושים|קולעים|עושה|יוצרים|מגלגלים|מחלקים|קורצים|מקבלים|יוצא|יוצאים|תבנית|קוטר|בקוטר|תנור|בתנור|חום|שלב|בשלב)$/;
/** הכמות היא המשך של מה שלפניה: "קופסה של 400 גרם", "עוד חצי שעה או 40 דקות", "בלי בצל" */
const CONTINUES = /^(?:ל|של|או|עד|בערך|לפי|בלי|ללא|לא|על|כל|מתוך|לפחות)$/;
/** מתואר בחתיכות, וצריך לומר ממה: "3 קוביות ציר" */
const PIECES = /^(?:פרוסות?|קובי(?:ה|ות)|חתיכות?|יחידות?|שן|שיני|עלים|עלי)$/;
/** מצרך נגמר כשמתחיל להיות כתוב מה עושים איתו: "כוס אורז בכף שמן", "2 בצלים לתוך הסיר" */
const SMALL_WORDS = 'עם|על|עד|אם|כל|שוב|ביחד|יחד|פנימה|מעל|אז|אחר|אחרי|לפני|קודם|מיד|היטב|טוב|ככה|כמו|כדי|כש.*|או|זה|לכל|תוך|מתוך|את|של|בלי|ללא|לא|לפי|בערך|ממי|ממנ[וה]|\\+|מה.*|ה(?!ל$|ודו$).*|ו(?!ניל$).*';
const NOT_A_NAME = new RegExp(`^(?:${SMALL_WORDS})$`);
const ENDS = new RegExp(`^(?:${SMALL_WORDS}|ב(?!ינוני|וטנ|זיליק|ננ|קר$|טט|צל|רוקולי|ורגול).*|ל(?!ב[ןנ]|חמ?[םנ]|ימו[ןנ]).*|ש(?:ה|יש|אין|נשאר).*)$`);
const SPICES = /^(?:מלח|פלפל|פפריקה|כמון|כורכום|קינמון)$/;
const LONGEST = 5;
/** אין מתכון עם יותר. גם הודעה ענקית שהודבקה בטעות נקראת מהר */
const MOST = 60;

const ends = (word: string) => /[,.;:!?)]$/.test(word);
/** "שומרים בצנצנת במקרר": הכלי שאליו שמים, ולא כמות */
const CONTAINER = /^(?:צנצנת|צנצנות|קופסה|קופסאות|שקית|שקיות|מגש|סלסלה|קערה|כלי)$/;
/** "ב-2 כפות שמן", "בחצי כוס מים", "מיץ מחצי לימון" */
const withoutIn = (word: string) => word.replace(/^ו?[במ][-־]?(?=.)/, '');
const isFood = (word: string | undefined) => !!word && !TIME.test(plain(word)) && !NOT_FOOD.test(plain(word)) && !isVerb(word) && !NOT_A_NAME.test(plain(word)) && /\p{L}{2}/u.test(word);

/** כמה מילים של כמות יש החל מכאן: "חצי כוס", "קופסה של" */
function amountLength(words: string[], from: number): number {
  let i = from;
  while (i < words.length && (i === from || !ends(words[i - 1])) && (isAmount(words[i]) || (i > from && words[i] === 'של'))) i++;
  return i - from;
}

/** המצרך שמתחיל במילה הזו, או null */
function itemAt(words: string[], from: number): { text: string; next: number } | null {
  const before = plain(words[from - 1] ?? '');
  if (from > 0 && !ends(words[from - 1]) && (CONTINUES.test(before) || COUNTS_RESULT.test(before))) return null;
  // "שעה ורבע מכוסה", "כוס וחצי"
  if (TIME.test(before) && /^ו/.test(words[from])) return null;
  const tail = words.slice(from + 1, from + 1 + LONGEST + 4);
  for (const [first, prefixed] of [[withoutAnd(words[from]), false], [withoutIn(words[from]), true]] as const) {
    if (prefixed && (first === words[from] || CONTAINER.test(plain(first)))) continue;
    const here = [first, ...tail];
    const amount = amountLength(here, 0);
    if (amount > 0) {
      const measured = here.slice(0, amount).some(isUnit);
      // "ב-180 טורבו" הוא חום התנור. "ב-2 כפות שמן" הוא מצרך
      if ((prefixed && !measured && !ALONE.has(plain(here[amount] ?? ''))) || ends(here[amount - 1]) || !isFood(here[amount])) continue;
      if (!measured && (quantityIn(`${plain(first)} x`) ?? 0) > 60) continue;
      return finish(here, amount, from);
    }
    if (prefixed) continue;
    const name = plain(first);
    const one = here.findIndex((w, i) => i > 0 && /^אח[דת]$/.test(plain(w)));
    // "ופלפל חריף אחד", "כרובית אחת"
    if (one > 0 && one <= 2 && !ENDS.test(name) && here.slice(0, one).every((w) => isFood(w) && !ends(w) && !ENDS.test(w)) && (ALONE.has(name) || isVerb(before))) return { text: [...here.slice(0, one), plain(here[one])].join(' '), next: from + one + 1 };
    // מצרך מוכר בלי כמות. תבלינים לא: הם לא נקנים בשביל מתכון אחד
    if (name === 'שן' && plain(here[1] ?? '') === 'שום') return finish(here, 0, from);
    if (ALONE.has(name) && !SPICES.test(name) && !joinsNext(before) && plain(here[1] ?? '') !== 'דבר') return finish(here, 0, from);
  }
  return null;
}

/** מילה שמתחילה מצרך חדש. "ראש" ב"קילו בשר ראש, כוס חיטה" היא עדיין הבשר, ו"מלח" ב"כוס גבינה מלח" כבר לא הגבינה */
const startsNext = (here: string[], i: number) => (isAmount(here[i]) ? !(isUnit(here[i]) && ends(here[i])) : SPICES.test(plain(here[i])) && !joinsNext(plain(here[i - 1])));

function finish(here: string[], at: number, from: number): { text: string; next: number } | null {
  let end = at + 1;
  while (end < here.length && end - at < LONGEST && !ends(here[end - 1]) && !isVerb(here[end]) && !startsNext(here, end) && !/^(?:שעה|שעתיים|מעלות)$/.test(plain(here[end])) && !ENDS.test(plain(here[end]))) end++;
  if (end === at + 1 && PIECES.test(plain(here[at]))) return null;
  return { text: here.slice(0, end).join(' ').replace(/[,.;:!?]+$/, ''), next: from + end };
}

const nameWords = (line: string) => normalize(splitIngredient(line).name).split(' ').filter(Boolean).map(wordOf);
/** "שמן" ו"שמן זית" הם אותו מצרך. "פלפל שחור" ו"פלפל אדום" לא */
function sameFood(a: string, b: string): boolean {
  const [few, many] = [nameWords(a), nameWords(b)].sort((x, y) => x.length - y.length);
  return few.length > 0 && few.every((w) => many.some((v) => matchWord(w, v) >= 3));
}

/** הכמויות שכתובות רק בשלבים, בסדר שבו נאמרו. listed: מה שכבר ברשימה */
export function amountsInSteps(steps: string[], listed: string[] = []): string[] {
  const found: string[] = [];
  // "שמן, מלח, כמון, לימון" בשורה אחת הם ארבעה
  const known = listed.flatMap((line) => [line, ...line.split(', ')]);
  for (const step of steps) {
    const words = step.replace(/\)/g, ', ').split(/[\s(]+/).filter(Boolean);
    for (let i = 0; i < words.length && found.length < MOST; ) {
      const item = itemAt(words, i);
      const again = item && /^ו?עוד$/.test(words[i - 1] ?? '');
      if (item && (again || ![...known, ...found].some((line) => sameFood(line, item.text)))) found.push(item.text);
      i = item?.next ?? i + 1;
    }
  }
  return found;
}
