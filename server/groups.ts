/**
 * תוספים של מתכונים כותבים ב-JSON-LD רשימה שטוחה, ו"לבצק" ו"למילוי" כתובים רק בכרטיס שבדף.
 * כאן מוצאים את אותה רשימה בדף ומחזירים לה את השמות של החלקים, ואת מה שחסר בסופה.
 */
import { quantityIn } from '../src/lib/paragraph';
import type { Line } from './pageLines';
import { isDetail } from './details';
import { PART_WORDS } from '../src/lib/smartPaste';
import { isItem, isNoise, isPart, isPastList, isSteps, readList } from './recipeFromText';

const key = (s: string) => s.replace(/[^\p{L}\p{N}½¼¾⅓⅔⅛]+/gu, '');
const GENERAL = /^(?:(?:רשימת )?ה?(?:מצרכים|מרכיבים|רכיבים|חומרים)|מה (?:ש?צריך|צריכים)|ingredients)(?![א-ת])/i;

/** שורה מודגשת היא לא תמיד שם: "אפשר גם מרגרינה", "לרכישת גבינה במבצע". בלי מילה מוכרת או נקודתיים, רק מילה אחת ("עוגה"). באנגלית אין לנו מילים מוכרות */
const isName = (line: Line) => looksLikeName(line) && !isNoise(line);
const looksLikeName = ({ text, level }: Line) =>
  (/:$/.test(text) || isPart(text) || (level > 0 && (!text.includes(' ') || !/[א-ת]/.test(text)))) && text.split(' ').length <= 6 && /\p{L}/u.test(text) && quantityIn(text) === null && !/[?!]$/.test(text);

/**
 * יש אתרים שבנתונים שלהם רשום רק החלק הראשון. מה שכתוב בדף מיד אחריו, תחת שם של חלק ("לציפוי:", "להגשה:")
 * ועד "אופן ההכנה", הוא המשך של אותה רשימה. בלי זה המצרכים של הציפוי נעלמים, ואין שום סימן שחסר משהו.
 */
function laterParts(lines: Line[], last: number, known: string[]): { more: string[]; unsure: boolean } {
  const nothing = { more: [], unsure: false };
  const end = lines.findIndex((l, i) => i > last && isSteps(l));
  const between = lines.slice(last + 1, Math.max(last + 1, end)).filter((l) => !isNoise(l) && !isDetail(l.text));
  const past = between.findIndex((l) => isPastList(l.text));
  const rest = past < 0 ? between : between.slice(0, past);
  if (rest.length < 2 || rest.length > 60 || rest[0].link || !(isPart(rest[0].text) || LATER_PART.test(rest[0].text))) return nothing;
  // אותה רשימה פעם שנייה, לטלפון או להדפסה
  const items = rest.filter((l) => !l.text.endsWith(':'));
  if (items.filter((l) => known.includes(key(l.text))).length * 2 >= items.length) return nothing;
  // שם שלא מכירים: לא מוסיפים כלום, אבל אם יש תחתיו כמויות אולי חסר משהו
  if (!LATER_PART.test(rest[0].text)) return { more: [], unsure: rest.slice(1, 3).some(isItem) };
  // קישור עם כמות הוא מצרך שהאתר מוכר. בלי כמות אי אפשר לדעת, ולכן הוא לא נכנס
  return { more: readList(rest.filter((l) => !l.link || isItem(l))).ingredients, unsure: true };
}
/** רק שמות מוכרים. "לתשומת לבכם:", "לפני שמתחילים" ו"לתבנית כפולה:" נראים אותו דבר, ומתחתיהם אין עוד מצרכים */
const LATER_PART = new RegExp(`^[לה]?(?:${PART_WORDS}|מלית|הגשה|עיטור|פיזור|טיגון|הברשה)(?![א-ת])(?: [א-ת"']+){0,3}\\s*(?:\\([^()]{1,30}\\))?\\s*:?$`);

/** unsure: משהו הושלם מהדף או לא היה ברור, וכדאי שהיא תבדוק */
export function withGroups(ingredients: string[], lines: Line[]): { ingredients: string[]; unsure: boolean } {
  if (ingredients.length < 2) return { ingredients, unsure: false };
  const grouped = ingredients.some((l) => /[:：]$/.test(l));
  const keys = ingredients.map(key);
  let tries = 20;
  for (let start = 0; start < lines.length; start++) {
    if (key(lines[start].text) !== keys[0]) continue;
    if (tries-- === 0) break;
    const names = new Map<number, string>();
    let at = start;
    let found = 1;
    while (found < keys.length) {
      const next = lines.slice(at + 1, at + 4).findIndex((l) => key(l.text) === keys[found]);
      if (next < 0) break;
      const name = next > 0 ? lines[at + next] : undefined;
      if (name && isName(name)) names.set(found, name.text);
      at += next + 1;
      found++;
    }
    if (found < keys.length) continue;
    const { more, unsure } = laterParts(lines, at, keys);
    if (grouped || (names.size === 0 && more.length === 0)) {
      if (unsure) return { ingredients: [...ingredients, ...more], unsure };
      continue;
    }
    // מעל המצרך הראשון עומד שם של חלק, או סתם "מצרכים"
    const first = lines[start - 1];
    if (first && isName(first) && !GENERAL.test(first.text)) names.set(0, first.text);
    // כותרת לכל שורה היא לא חלוקה לחלקים
    if (names.size * 1.5 > keys.length) return { ingredients: [...ingredients, ...more], unsure };
    return { ingredients: [...ingredients.flatMap((l, i) => (names.has(i) ? [`${names.get(i)!.replace(/[\s:–-]+$/, '')}:`, l] : [l])), ...more], unsure };
  }
  return { ingredients, unsure: false };
}
