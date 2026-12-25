/**
 * תוספים של מתכונים כותבים ב-JSON-LD רשימה שטוחה, ו"לבצק" ו"למילוי" כתובים רק בכרטיס שבדף.
 * כאן מוצאים את אותה רשימה בדף ומחזירים לה את השמות של החלקים.
 */
import { quantityIn } from '../src/lib/paragraph';
import type { Line } from './pageLines';
import { isNoise, isPart } from './recipeFromText';

const key = (s: string) => s.replace(/[^\p{L}\p{N}½¼¾⅓⅔⅛]+/gu, '');
const GENERAL = /^(?:(?:רשימת )?ה?(?:מצרכים|מרכיבים|רכיבים|חומרים)|מה (?:ש?צריך|צריכים)|ingredients)(?![א-ת])/i;

/** שורה מודגשת היא לא תמיד שם: "אפשר גם מרגרינה", "לרכישת גבינה במבצע". בלי מילה מוכרת או נקודתיים, רק מילה אחת ("עוגה"). באנגלית אין לנו מילים מוכרות */
const isName = (line: Line) => looksLikeName(line) && !isNoise(line);
const looksLikeName = ({ text, level }: Line) =>
  (/:$/.test(text) || isPart(text) || (level > 0 && (!text.includes(' ') || !/[א-ת]/.test(text)))) && text.split(' ').length <= 6 && /\p{L}/u.test(text) && quantityIn(text) === null && !/[?!]$/.test(text);

export function withGroups(ingredients: string[], lines: Line[]): string[] {
  if (ingredients.length < 2 || ingredients.some((l) => /[:：]$/.test(l))) return ingredients;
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
    if (found < keys.length || names.size === 0) continue;
    // מעל המצרך הראשון עומד שם של חלק, או סתם "מצרכים"
    const first = lines[start - 1];
    if (first && isName(first) && !GENERAL.test(first.text)) names.set(0, first.text);
    // כותרת לכל שורה היא לא חלוקה לחלקים
    if (names.size * 1.5 > keys.length) return ingredients;
    return ingredients.flatMap((l, i) => (names.has(i) ? [`${names.get(i)!.replace(/[\s:–-]+$/, '')}:`, l] : [l]));
  }
  return ingredients;
}
