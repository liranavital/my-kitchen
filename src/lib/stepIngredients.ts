import { mentions, splitIngredient } from './ingredientName';
import { isSpiceName } from './pantry';
import { isHeaderLine } from './scale';
import { aisleOf } from './shopping';
import { adjustUnit } from './units';

interface Line {
  text: string;
  name: string;
  /** "קציצות" לשורות שתחת הכותרת "לקציצות:". '' למה שלפני הכותרת הראשונה */
  group: string;
}

function linesOf(ingredients: string[]): Line[] {
  let group = '';
  return ingredients.flatMap((text) => {
    if (!isHeaderLine(text)) return [{ text, name: splitIngredient(text).name, group }];
    group = text.replace(/[:：\s]+$/, '').replace(/^(?:ל|ה)(?=[א-ת]{3})/, '');
    return [];
  });
}

/** יבשים שמערבבים יחד בקערה. שוקולד ואגוזים הם גם במזווה, אבל לא לזה מתכוונים */
const DRY = /^(קמח|סוכר|קקאו|אבקת|סודה|קורנפלור|שמרים|סולת|מלח)(?![א-ת])/;

/** "כל מצרכי הקציצות", "התבלינים", "כל הירקות": קבוצה שלמה, בלי ששמות המצרכים כתובים בשלב */
function groupIn(step: string, lines: Line[]): (line: Line) => boolean {
  const named = step.match(/(?:מצרכי|חומרי|מרכיבי|רכיבי)\s+ה?([א-ת]+)|כל\s+ה(?:מצרכים|חומרים|מרכיבים|רכיבים)(?:\s+(?:של\s+)?([א-ת]+))?/);
  const spices = /(?<![א-ת])ו?ה?תבלינים(?![א-ת])/.test(step);
  const vegetables = /כל\s+הירקות/.test(step);
  const word = named?.[1] ?? named?.[2]?.replace(/^(?:ל|ה)(?=[א-ת]{3})/, '') ?? '';
  const grouped = lines.some((l) => l.group);
  const inGroup = lines.filter((l) => l.group && word && mentions(l.group, word));
  return (line) => {
    if (spices && isSpiceName(line.name)) return true;
    if (vegetables && aisleOf(line.name) === 'produce') return true;
    if (!named) return false;
    if (word === 'יבשים') return DRY.test(line.name) || isSpiceName(line.name);
    return inGroup.length ? inGroup.includes(line) : !grouped || !named[1];
  };
}

const oneOf = (line: Line) => adjustUnit(line.name, 1);

/**
 * ביצים לבצק וביצה להברשה: בלישה רואים רק את הראשונות.
 * מבין שורות של אותו מצרך נשארות אלה מהקבוצה שהשלב מזכיר ממנה הכי הרבה מצרכים אחרים.
 */
function fromRightGroup(line: Line, mentioned: Line[]): boolean {
  const same = mentioned.filter((l) => oneOf(l) === oneOf(line));
  if (same.length < 2) return true;
  const others = (group: string) => mentioned.filter((l) => l.group === group && !same.includes(l)).length;
  return others(line.group) === Math.max(...same.map((l) => others(l.group)));
}

/** אילו שורות מצרכים (כבר מחושבות לפי מנות) צריך בשלב הזה. מוצגות מתחת לשלב במצב בישול */
export function ingredientsForStep(step: string, scaledIngredients: string[]): string[] {
  const lines = linesOf(scaledIngredients);
  const inGroup = groupIn(step, lines);
  const whole = lines.filter(inGroup);
  const mentioned = lines.filter((l) => l.name && mentions(step, l.name));
  const seen = new Set(whole.map((l) => l.name));
  return lines
    .filter((line) => {
      if (whole.includes(line)) return true;
      if (!mentioned.includes(line) || seen.has(line.name) || !fromRightGroup(line, mentioned)) return false;
      seen.add(line.name);
      return true;
    })
    .map((l) => l.text);
}
