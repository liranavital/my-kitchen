/**
 * תוספים של מתכונים כותבים ב-JSON-LD רשימה שטוחה, ו"לבצק" ו"למילוי" כתובים רק בכרטיס שבדף.
 * כאן מוצאים את אותה רשימה בדף ומחזירים לה את השמות של החלקים, ואת מה שחסר בסופה.
 */
import { quantityIn } from '../src/lib/paragraph';
import type { Line } from './pageLines';
import { isDetail } from './details';
import { isNoise, isPart, isSteps, readList } from './recipeFromText';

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
function laterParts(lines: Line[], last: number, known: string[]): string[] {
  const end = lines.findIndex((l, i) => i > last && isSteps(l));
  const rest = lines.slice(last + 1, Math.max(last + 1, end)).filter((l) => !isNoise(l) && !isDetail(l.text));
  if (rest.length < 2 || rest.length > 60 || !isPart(rest[0].text) || rest.some((l) => l.link)) return [];
  const { ingredients } = readList(rest);
  // אותה רשימה פעם שנייה, לטלפון או להדפסה
  const again = ingredients.filter((l) => known.includes(key(l))).length;
  return again * 2 >= ingredients.filter((l) => !l.endsWith(':')).length ? [] : ingredients;
}

export function withGroups(ingredients: string[], lines: Line[]): string[] {
  if (ingredients.length < 2) return ingredients;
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
    const more = laterParts(lines, at, keys);
    if (grouped || (names.size === 0 && more.length === 0)) {
      if (more.length > 0) return [...ingredients, ...more];
      continue;
    }
    // מעל המצרך הראשון עומד שם של חלק, או סתם "מצרכים"
    const first = lines[start - 1];
    if (first && isName(first) && !GENERAL.test(first.text)) names.set(0, first.text);
    // כותרת לכל שורה היא לא חלוקה לחלקים
    if (names.size * 1.5 > keys.length) return [...ingredients, ...more];
    return [...ingredients.flatMap((l, i) => (names.has(i) ? [`${names.get(i)!.replace(/[\s:–-]+$/, '')}:`, l] : [l])), ...more];
  }
  return ingredients;
}
