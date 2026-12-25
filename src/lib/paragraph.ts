/**
 * מתכון שנכתב ברצף או הוכתב בקול: בלי שורות, ולפעמים גם בלי נקודות ופסיקים.
 * כאן רק חותכים אותו לשורות. לאן כל שורה שייכת מחליט smartPaste.
 * כשלא בטוחים לא חותכים: שורה ארוכה שאפשר לקרוא עדיפה על שתי שורות שבורות.
 */
import { COMPOUND_HEADS } from './ingredientName';
import { parseIngredient } from './scale';

/** פעלים שפותחים שלב: "מערבבים", "לערבב", "ערבבו", "תערבבי", "מערבבת" */
const WRITTEN =
  'מערבבים|מערבבת|לערבב|ערבבו|ערבבי|תערבבי|מוסיפים|מוסיפה|להוסיף|הוסיפו|הוסיפי|תוסיפי|מבשלים|מבשלת|לבשל|בשלו|בשלי|תבשלי|אופים|אופה|לאפות|אפו|תאפי|מטגנים|מטגנת|לטגן|טגנו|טגני|תטגני|שמים|שמה|לשים|שימו|שימי|תשימי|' +
  'מחממים|מחממת|לחמם|חממו|חממי|תחממי|קוצצים|קוצצת|לקצוץ|קצצו|קצצי|תקצצי|חותכים|חותכת|לחתוך|חתכו|חתכי|תחתכי|פורסים|לפרוס|מקציפים|מקציפה|להקציף|הקציפו|יוצקים|ליצוק|שופכים|לשפוך|תשפכי|מוזגים|למזוג|' +
  'מניחים|להניח|הניחו|מגישים|להגיש|מכניסים|מכניסה|להכניס|הכניסו|הכניסי|תכניסי|משרים|להשרות|מקלפים|קולפים|לקלף|תקלפי|מתבלים|לתבל|משמנים|לשמן|מרפדים|לרפד|לשה|ללוש|לושו|מכסים|לכסות|תכסי|תשברי|תניחי|תתני|משאירים|להשאיר|' +
  'מחלקים|לחלק|מגלגלים|לגלגל|מצננים|לצנן|מקררים|לקרר|מסננים|לסנן|תסנני|טוחנים|לטחון|מבריקים|להבריק|מברישים|להבריש|שוטפים|לשטוף|מייבשים|לייבש|ממשיכים|להמשיך|מורידים|להוריד|מנמיכים|להנמיך|מגבירים|' +
  'מכבים|לכבות|מוציאים|להוציא|תוציאי|מעבירים|להעביר|מפזרים|לפזר|מורחים|למרוח|מצפים|לצפות|מגררים|לגרר|מועכים|למעוך|כותשים|לכתוש|סוגרים|לסגור|פותחים|לפתוח|ממלאים|למלא|מקפלים|לקפל|מרדדים|לרדד|קורצים|לקרוץ|' +
  'יוצרים|ליצור|עושים|לעשות|טובלים|לטבול|צולים|לצלות|מאדים|לאדות|מרתיחים|להרתיח|ממיסים|להמיס|בוזקים|מקפיאים|להקפיא|מתפיחים|להתפיח|נותנים|לתת|מחכים|לחכות|ממתינים|להמתין|מזליפים|טועמים|לטעום|' +
  'שוברים|לשבור|מפרידים|להפריד|הופכים|להפוך|ממליחים|להמליח|סוחטים|לסחוט|מכינים|להכין|מנפים|לנפות|בודקים|לבדוק|מסדרים|לסדר|זורקים|לזרוק|מקשטים|לקשט|קולים|לקלות';
/** "אני קולפת, קוצצת ומוסיפה": כך מספרת מי שמבשלת. הצורה נגזרת מ"קולפים", חוץ ממילים שהן גם כלי */
const TOOLS = new Set(['מסננת', 'מגררת']);
const TOLD = WRITTEN.split('|')
  .filter((v) => v.endsWith('ים'))
  .map((v) => v.slice(0, -2) + (/^מ.+י.ים$/.test(v) ? 'ה' : 'ת'))
  .filter((v) => !TOOLS.has(v));
export const VERBS = [...new Set([...WRITTEN.split('|'), ...TOLD])].join('|');
/** מילים שמחברות שלב לשלב, ונשארות עם הפועל שאחריהן */
const THEN = 'ואז|אז|אחר כך|ואחר כך|אחרי זה|ואחרי זה|קודם|בינתיים|בסוף|ובסוף';
export const VERB_START = new RegExp(`^(?:ו|(?:${THEN})\\s+)?(?:${VERBS})(?![א-ת])`);

const UNITS = 'גרם|גר\'|ק"ג|קילו|מ"ל|ליטר|כוס|כוסות|כף|כפות|כפית|כפיות|חבילה|חבילת|חבילות|קופסה|קופסת|קופסאות|שקית|שקיות|פחית|צרור|חופן';
export const MEASURE = new RegExp(`(?:^|\\s)(?:${UNITS})(?=$|[\\s,])`);

/** הכמות שבשורה, או null. שורת מצרך היא קצרה. פסקה שלמה היא לא מצרך, ולפענח אותה כשורה אחת לוקח דקות */
export const quantityIn = (line: string) => (line.length > 200 ? null : parseIngredient(line).qty);

/* ---------- מילה אחת ---------- */

export const plain = (word: string) => word.replace(/[,.;:!?]+$/, '');
const VERB_WORD = new RegExp(`^(?:${VERBS})$`);
const UNIT_WORD = new RegExp(`^(?:${UNITS})$`);
export const isVerb = (word: string) => VERB_WORD.test(plain(word));
export const isUnit = (word: string) => UNIT_WORD.test(plain(word));
/** הודעה ארוכה חוזרת על אותן מילים, והפענוח של כמות יקר. כל מילה נבדקת פעם אחת */
const numbers = new Map<string, boolean>();
/** "אחת" ב"ביצה אחת" שייכת למה שלפניה, ו-"3%" ב"חלב 3%" הוא לא כמות */
function isNumber(word: string): boolean {
  let known = numbers.get(word);
  if (known === undefined) {
    known = !/%|^אח[דת]$/.test(plain(word)) && quantityIn(`${plain(word)} x`) !== null;
    if (numbers.size > 5000) numbers.clear();
    numbers.set(word, known);
  }
  return known;
}
/** "וחצי", "ו-3" */
export const withoutAnd = (word: string) => word.replace(/^ו[-־]?(?=.)/, '');
export const isAmount = (word: string) => [word, withoutAnd(word)].some((w) => isNumber(w) || isUnit(w));

/** אחרי אלה הכמות היא המשך: "קופסה של 400 גרם", "2 או 3 ביצים" */
const CONNECTORS = new Set(['של', 'או', 'עד', 'בערך', 'עם', 'בלי', 'לפי', 'על', 'כולל', 'כ']);
/** מצרכים שאומרים גם בלי כמות, ולכן הם סימן שהתחיל מצרך חדש */
export const ALONE = new Set(['ביצה', 'ביצים', 'בצל', 'גזר', 'שום', 'לימון', 'מלח', 'פלפל', 'פפריקה', 'כמון', 'כורכום', 'קינמון', 'פטרוזיליה', 'כוסברה', 'שמיר']);
/** "מיץ לימון", "שיני שום", "שמן שום" הם מצרך אחד */
export const joinsNext = (word: string) => (COMPOUND_HEADS.has(word) && word !== 'סוכר' && word !== 'קמח') || ['שמן', 'שן', 'שיני', 'מרק', 'לחם', 'ראש'].includes(word);
export const TIME = /^(?:דקות|דקה|דק'?|שעה|שעות|שעתיים|מעלות)$/;

/** האם במקום הזה מתחיל מצרך עם כמות: "2 כוסות קמח". כמות בלי שם אחריה ("500 גרם") שייכת למה שלפניה */
function startsAmount(words: string[], i: number): boolean {
  if (!isAmount(words[i])) return false;
  const before = i > 0 ? plain(words[i - 1]) : '';
  if (before && before === words[i - 1] && (isNumber(before) || isUnit(before) || CONNECTORS.has(before))) return false;
  let next = i;
  while (next < words.length && (isAmount(words[next]) || words[next] === 'של') && (next === i || plain(words[next - 1]) === words[next - 1])) next++;
  if (/\d[א-ת]/.test(words[i])) return true; // "3ביצים"
  const name = plain(words[next] ?? '');
  return !!name && plain(words[next - 1]) === words[next - 1] && !TIME.test(name) && !CONNECTORS.has(name);
}

/** "קופסת עגבניות 400 גרם מרוסקות": המשקל הוא של הקופסה, ולא מצרך חדש */
const PACK = /^(?:חבילה|חבילת|חבילות|קופסה|קופסת|קופסאות|שקית|שקיות|פחית)$/;
const isPackSize = (item: string[], words: string[], i: number) => item.some((w) => PACK.test(w)) && /^(?:גרם|גר'|מ"ל)$/.test(words[i + 1] ?? '');

/* ---------- כמה מצרכים ברצף ---------- */

/** "2 כוסות קמח 3 ביצים וכוס סוכר" הם שלושה מצרכים. "גרגרי חומוס 500 גרם" הוא אחד */
export function splitAmounts(text: string): string[] {
  const words = text.split(' ');
  const byAmount = startsAmount(words, 0);
  if (!byAmount && !(ALONE.has(words[0]) && !words.some(isAmount))) return [text];
  const items: string[][] = [[words[0]]];
  let depth = 0;
  for (let i = 1; i < words.length; i++) {
    const [word, before, item] = [words[i], words[i - 1], items.at(-1)!];
    depth += (before.match(/\(/g)?.length ?? 0) - (before.match(/\)/g)?.length ?? 0);
    const named = item.some((w) => !isAmount(w));
    // "כף מיונז ובצל סגול" הם שניים. "מלח ופלפל" בלי שום כמות הם שורה אחת
    const bare = item.some(isAmount) ? withoutAnd(word) : word;
    const alone = ALONE.has(plain(bare)) && !text.includes(',') && !joinsNext(before) && !CONNECTORS.has(before);
    if (depth === 0 && named && (alone || (startsAmount(words, i) && !isPackSize(item, words, i)))) items.push([alone ? bare : withAmountFirst(word)]);
    else item.push(word);
  }
  return items.map((item) => item.join(' ').replace(/\s*[,;+]$/, ''));
}
const withAmountFirst = (word: string) => (isNumber(word) || isUnit(word) ? word : withoutAnd(word));

/* ---------- כמה שלבים ברצף ---------- */

/** נקודה, סימן קריאה או סימן שאלה, ורווח. "1. מערבבים" ו"200 גר. קמח" נשארים שלמים */
export const splitSentences = (text: string): string[] => text.split(/(?<=[^\d][.!?]|\d{3}\.)(?<!(?:^|\s)(?:גר|דק|מל)\.)\s+/).filter(Boolean);

/** דברים שנזכרו בהם בסוף, גם כשאין לפניהם נקודה: "אה וגם 2 ביצים" */
const REMEMBERED = /^(?:אה+|אוי|אופס|שכחתי)[,.!]?$/;
const GLUE = '\u00a0';
const GLUED = new RegExp(`(^|\\s)(${THEN}|ו?לא)\\s+(?=(?:${VERBS})(?![א-ת]))`, 'g');
const COMMA_VERB = new RegExp(`(?<=[,;])\\s+(?=(?:(?:${THEN})\\s+)?(?:${VERBS})(?![א-ת]))`);

/** בלי סימני פיסוק, כל פועל מתחיל שלב. כשיש פסיקים חותכים רק בהם, ורק כשהמשפט ארוך */
function splitVerbs(sentence: string): string[] {
  if (/[,;]/.test(sentence)) return sentence.split(' ').length > 12 ? sentence.split(COMMA_VERB).map((s) => s.replace(/[,;]$/, '')) : [sentence];
  const words = sentence.replace(GLUED, (_, space, then) => space + then.replaceAll(' ', GLUE) + GLUE).split(' ');
  const verbOf = (word: string) => (/^ו?לא\u00a0/.test(word) ? '' : word.split(GLUE).at(-1)!);
  const first = words.findIndex((w) => isVerb(verbOf(w)));
  // פועל רק בהמשך המשפט: זה כנראה לא משפט של הוראות
  if (first < 0 || first > 3) return [sentence];
  // "ממשיכים לבשל": צורת המקור פותחת שלב רק אצל מי שכל ההוראות שלו כאלה
  const infinitive = verbOf(words[first]).startsWith('ל');
  const steps: string[][] = [];
  for (const [i, word] of words.entries()) {
    const verb = verbOf(word);
    const starts = i !== first && isVerb(verb) && (infinitive ? !isVerb(withoutAnd(words[i - 1] ?? '')) : !verb.startsWith('ל'));
    if (i === 0 || starts || REMEMBERED.test(word)) steps.push([word]);
    else steps.at(-1)!.push(word);
  }
  return steps.map((s) => s.join(' ').replaceAll(GLUE, ' '));
}

export const splitSteps = (text: string): string[] => splitSentences(text).flatMap(splitVerbs);

/* ---------- שם, מצרכים והכנה באותו משפט ---------- */

/** "קציצות לוקחים חצי קילו בשר": כמו הכותרת "מצרכים", רק באמצע המשפט */
const TAKES = 'צריך|צריכים|צריכה|לוקחים|לוקחת|קחי|תקחי|קונים';
const TAKE = new RegExp(`(?:^|\\s)(?:${TAKES})$`);
/** "לוקחים 2 בצלים" ברשימה הוא "2 בצלים" */
export const withoutTake = (line: string): string => line.replace(new RegExp(`^(?:${TAKES})\\s+`), '');
const PLACE = /^(?:ב(?:קערה|סיר|תבנית|מחבת|תנור|מיקסר|בלנדר)|ל(?:בלילה|בצק|מילוי|קרם|רוטב|ציפוי)(?![א-ת])|על|עם|אחרי|לפני|כש)/;

/** "עוגת תפוחים 3 תפוחים 2 כוסות קמח" הם שם ורשימה. null כשלא ברור איפה השם נגמר */
function nameAndList(text: string): string[] | null {
  const colon = text.match(/^([^:]{2,60}:)\s+(.+)$/);
  const words = (colon?.[2] ?? text).split(' ');
  const at = colon ? 0 : words.findIndex((_, i) => startsAmount(words, i));
  const list = words.slice(at);
  // "קמח 2 כוסות סוכר כוס": הכמות באה אחרי השם, וחיתוך היה מערבב ביניהם
  if (at < 0 || isAmount(list.at(-1)!)) return null;
  const name = colon?.[1] ?? words.slice(0, at).join(' ').replace(TAKE, '').replace(/[,;]$/, '').trim();
  return [name, list.join(' ')].filter(Boolean);
}

/** שורה של שם ואחריו לפחות שני מצרכים. שורה רגילה נשארת כמו שהיא */
export function splitNamedList(line: string): string[] {
  // "מוסיפים 2 כוסות אורז ו-4 כוסות מים" הוא שלב, ו"מוסיפים" הוא לא שם
  if (VERB_START.test(line)) return [line];
  const parts = nameAndList(line);
  return parts?.length === 2 && splitAmounts(parts[1]).length > 1 ? parts : [line];
}

/** מתכון שלם בפסקה אחת. אחרי הפועל הראשון הכול הכנה, ומשם כבר לא מחפשים מצרכים */
export function splitParagraph(text: string): string[] {
  let cooking = false;
  return splitSentences(text).flatMap((sentence) => {
    // "איך עושים קוסקוס אמיתי?" הוא לא תחילת ההכנה
    if (sentence.endsWith('?')) return [sentence];
    const words = sentence.split(' ');
    const verb = words.findIndex((w) => isVerb(w) || isVerb(withoutAnd(w)));
    if (cooking || verb === 0) {
      cooking = true;
      return splitVerbs(sentence);
    }
    const head = (verb < 0 ? words : words.slice(0, verb)).join(' ').replace(/[,;]$/, '');
    // "ריבת תותים: על כל קילו שמים...": אחרי הנקודתיים מגיע שלב, ולא רשימה
    const opening = verb > 0 && head.match(/^([^:]{2,60}:)\s+(.+)$/);
    if (opening && PLACE.test(opening[2])) {
      cooking = true;
      return [opening[1], ...splitVerbs(sentence.slice(opening[1].length).trim())];
    }
    const parts = nameAndList(head);
    if (verb < 0) return parts ?? [sentence];
    cooking = true;
    const joined = !isVerb(words[verb]);
    if (joined && !parts) return [sentence];
    if (parts && joined) {
      // "לוקחים 3 תפוחי אדמה ומגררים": בלי המצרך נשאר "ומגררים", ולכן המשפט נשאר שלם
      const at = words.findIndex((_, i) => startsAmount(words, i));
      const from = at > 0 && TAKE.test(words[at - 1]) ? at - 1 : at;
      if (splitAmounts(parts.at(-1)!).length === 1) return [words.slice(0, from).join(' '), ...splitVerbs(words.slice(from).join(' '))].filter(Boolean);
      words[verb] = withoutAnd(words[verb]);
    }
    // סיפור ארוך ואחריו הוראות: "זה הקוסקוס שסיפרתי לך עליו שמים 2 כוסות"
    const story = verb > 6 && words.some((_, i) => i > verb && startsAmount(words, i));
    // "בקערה גדולה מערבבים" הוא שלב אחד. "מרק עדשים מטגנים בצל" הוא שם ואחריו שלב
    if (!parts && (PLACE.test(head) || words.slice(0, verb).some(isAmount) || (verb > 6 && !story))) return [sentence];
    return [...(parts ?? [head]), ...splitVerbs(words.slice(verb).join(' '))];
  });
}
