/**
 * אילו מצרכים, ובאיזו כמות, צריך בכל שלב של הבישול.
 * כל כמות מופיעה פעם אחת, בשלב שבו משתמשים בה לראשונה: מי שרואה "1 כוס שמן" שוב, תמזוג שוב.
 */
import { findMentions, mentions, qualifiersOf, spell, splitIngredient, type Mention } from './ingredientName';
import { isSpiceName } from './pantry';
import { isHeaderLine } from './scale';
import { aisleOf } from './shopping';
import type { CookStep } from './steps';
import { adjustUnit } from './units';

interface Line {
  text: string;
  name: string;
  qualifiers: string[];
  /** "קציצות" לשורות שתחת הכותרת "לקציצות:". '' למה שלפני הכותרת הראשונה */
  group: string;
  /** "להברשה", "לטיגון": הפועל שבשלב שבו משתמשים בשורה הזו */
  purpose?: RegExp;
}

const PURPOSES: [words: RegExp, verb: RegExp][] = [
  [/להגשה/, /מגיש|להגיש|הגשה/],
  [/לקישוט|לפיזור|לעיטור/, /מקשט|לקשט|מפזר|לפזר|זור[יק]|מגיש/],
  [/לטיגון/, /מטגנ|לטגן/],
  [/להברשה|להבריש|למריחה/, /מבריש|להבריש|מורח|למרוח/],
  [/לציפוי/, /מצפ|לצפות|מגלגל|טובל|מפזר|ציפוי/],
  [/לשימון/, /משמנ|לשמן|משומ[נן]/],
  [/לקימוח/, /מקמח|לקמח|מקומח|מרדד/],
];
const purposeOf = (text: string) => PURPOSES.find(([words]) => words.test(text))?.[1];
const groupName = (header: string) => header.replace(/[:：\s]+$/, '').replace(/^(?:ל|ה)(?=[א-ת]{3})/, '');

function linesOf(ingredients: string[]): Line[] {
  let group = '';
  return ingredients.flatMap((text) => {
    if (isHeaderLine(text)) {
      group = groupName(text);
      return [];
    }
    return [{ text, name: splitIngredient(text).name, qualifiers: qualifiersOf(text), group, purpose: purposeOf(text.split('+')[0]) }];
  });
}

/* ---------- מה בטקסט של השלב הוא באמת שימוש במצרך ---------- */

/** "בלי שמן", "בגודל של אגוז", "חוץ מהחמאה": המילה כתובה, והמצרך לא נכנס */
const NOT_USED = /(?<![א-ת])(?:(?:בלי|ללא|במקום|כמו)\s+[א-ת]+|ב(?:גודל|עובי)\s+(?:של\s+)?[א-ת]+)/g;
const EXCEPT = /(?:חוץ|מלבד|למעט|פרט\s+ל)[^,.;]*/g;
/** "משרים במים קרים": המים האלה נשפכים, ואינם המים שברשימה */
const SOAKING = /((?:משרי|להשרות|חולט|לחלוט|מצננ|מקרר|שוטפ|לשטוף|רוחצ)[^,.;]*?)(?<![א-ת])ב?מים(?![א-ת])/g;
/**
 * אזכור שאינו הכמות עצמה, או שלא בטוח שהוא היא. נחשב רק אם המצרך לא מוזכר בשום מקום אחר:
 * "עד שהסוכר נמס", "מעט מלח", "שאר השמן", "מבשלים במים עם מלח", "משמנים תבנית", "מוסיפים לימון אם צריך".
 */
const UNSURE = [
  /עד\s+ש(?!לוש|ני\s|תי\s|בע|מונה).*?(?=[,.;:]|$|\sומ[א-ת]+ים\s)/g,
  /(?<![א-ת])ו?ב?(?:מעט|קצת|טיפת|טיפה|עוד)\s+(?!מה)[א-ת]+/g,
  /(?:שאר|יתר|שארית)\s+ה[א-ת]+/g,
  /(?<![א-ת])(?:ב|(?:סיר|סיר גדול|קערה|קערת|סיר עם|סיר גדול עם)\s+)מים(?!\s+ה)(?:\s+(?:רותחים|קרים|חמים|פושרים|רבים|חדשים|נקיים))?(?:\s+(?:עם\s+|ו)(?:מעט\s+|קצת\s+|הרבה\s+)?מלח)?(?![א-ת])/g,
  /(?<![א-ת])ו?(?:משמנ|מקמח|(?:מורחים|מברישים|לשמן|לקמח)\s+(?:היטב\s+)?(?:את\s+ה|ה)?(?:תבנית|תבניות|מגש|משטח|מחבת))[^,.;]*?(?=[,.;:]|$|\sומ[א-ת]+ים\s)/g,
  /[^,.;]*\s(?:אם\s+(?:צריך|רוצים|חסר|אוהבים)|לפי\s+הצורך|במידת\s+הצורך)/g,
];

const cut = (text: string, ...parts: RegExp[]) => parts.reduce((t, re) => t.replace(re, (_, keep) => (typeof keep === 'string' ? `${keep}|` : '|')), text);
/** אותו שלב בשלוש קריאות, מהבטוחה לפחות בטוחה. "תבנית משומנת" היא שמן רק כשאין לו שום מקום אחר */
function readings(step: string): string[] {
  const used = cut(step, NOT_USED, EXCEPT);
  const poured = cut(used, SOAKING);
  const greased = (t: string) => t.replace(/(?<![א-ת])ו?(?:משמנ|משומ[נן]|לשמן\s)[א-ת]*/g, 'שמן ');
  return [cut(poured, ...UNSURE), greased(poured), greased(used)].map(spell);
}

/** מי מוזכר בטקסט. "אבקת סוכר" היא רק של אבקת הסוכר, ו"הגבינה" לבדה היא של כל הגבינות */
function mentionedIn(text: string, lines: Line[]): Map<Line, Mention[]> {
  const all = lines.map((line) => ({ line, found: line.name ? line.name.split(/ ו(?=[א-ת]{3})(?!ניל)/).flatMap((name) => findMentions(text, name, line.qualifiers)) : [] }));
  const better = (m: Mention) => all.some(({ found }) => found.some((o) => o.level < m.level && overlap(o, m)));
  return new Map(all.map(({ line, found }): [Line, Mention[]] => [line, found.filter((m) => !better(m))]).filter(([, found]) => found.length > 0));
}
const overlap = (a: Mention, b: Mention) => a.start < b.end && b.start < a.end;

/* ---------- קבוצות של מצרכים ---------- */

/** יבשים שמערבבים יחד בקערה. שוקולד ואגוזים הם גם במזווה, אבל לא לזה מתכוונים */
const DRY = /^(קמח|סוכר|קקאו|אבקת|סודה|קורנפלור|שמרים|סולת|מלח)(?![א-ת])/;
const HERBS = /^(?:עלי )?(?:פטרוזיליה|כוסברה|שמיר|נענע|בזיליקום|ריחן|עירית|טימין|תימין|אורגנו טרי|מרווה|עשבי)(?![א-ת])/;
const isVegetable = (name: string) => aisleOf(name) === 'produce' && !HERBS.test(name) && !/^(?:שום|לימון|מיץ|גרידת|קליפת|תפוז|תפוח(?!י? אדמה))/.test(name);

/** הכותרת של השלב, או "לרוטב:" בתחילת השלב */
const sectionOf = ({ text, section }: CookStep): string => groupName(text.match(/^(ל[א-ת ]{3,20}):/)?.[1] ?? section ?? '');

interface Groups {
  /** "כל מצרכי הבצק": בדיוק השורות האלה, גם אם כבר הוזכרו */
  whole: Line[];
  /** "כל המצרכים", "מערבבים הכול": מה שעוד לא הופיע, חוץ ממה שיגידו להוסיף אחר כך */
  guess: Line[];
  /** "חותכים את כל הירקות": כל מה שעוד לא הופיע */
  now: Line[];
  /** "התבלינים", "שאר המצרכים": רק מה שלא מוזכר בשמו בשלב אחר. ב"התבלינים" לא נמצא המלח שיבוא אחר כך */
  loose: Line[];
}

/** "מערבבים הכול" בתחילת המתכון הוא כל המצרכים. אחר כך, או כשכבר נאמר מה שמים, הוא מה שכבר בקערה */
const EVERYTHING = /(?<![א-ת])(?:מערבב|לערבב|לשים|ללוש|שמים|טוחנ|לטחון|טורפ|לטרוף|מכניס|להכניס|מעבד|לעבד|זורק|לזרוק)[^,.;]*\sהכו?ל(?![א-ת])/;

function groupsIn(step: CookStep, lines: Line[], used: Set<Line>, named: boolean): Groups {
  const text = cut(step.text, EXCEPT);
  const says = (word: string) => new RegExp(`(?<![א-ת])ו?ה?(?:${word})(?![א-ת])`).test(text);
  const dry = /(?:מצרכים|חומרים|מרכיבים|רכיבים)\s+ה?יבשים/.test(text);
  const loose = lines.filter(({ name }) => (says('תבלינים') && isSpiceName(name)) || (says('עשבי ה?תיבול|עשבים|ירק') && HERBS.test(name)) || (dry && (DRY.test(name) || isSpiceName(name))));
  const now = /כל\s+הירקות/.test(text) ? lines.filter((l) => isVegetable(l.name)) : [];

  const [, count, of, ofAll] = text.match(/(?:(כל|שאר|יתר)\s+)?(?:(?:מצרכי|חומרי|מרכיבי|רכיבי)\s+ה?([א-ת]+)|ה(?:מצרכים|חומרים|מרכיבים|רכיבים)(?:\s+(?:של\s+)?([א-ת]+))?)/) ?? [];
  const all = count || (!used.size && !named && EVERYTHING.test(text));
  // "מוציאים את כל המצרכים מהמקרר" זו הכנה, ועוד לא שימוש
  if (dry || !(all || of || ofAll) || /מהמקרר|על השולחן/.test(text)) return { whole: [], guess: [], now, loose };
  const inGroup = (group: string) => (group ? lines.filter((l) => l.group && (l.group === group || mentions(l.group, group))) : []);
  let whole = inGroup(of ?? groupName(ofAll ?? ''));
  if (!whole.length && all && !of) whole = inGroup(sectionOf(step));
  let guess: Line[] = [];
  if (!whole.length && (of ? !lines.some((l) => l.group) : all)) {
    // בלי שם של קבוצה הולכים לפי הסדר: הקבוצה הראשונה שעוד לא נגעו בה
    const groups = [...new Set(lines.map((l) => l.group))];
    const next = groups.find((g) => groups.length === 1 || !lines.some((l) => l.group === g && used.has(l)));
    guess = lines.filter((l) => l.group === next);
  }
  return count === 'שאר' || count === 'יתר' ? { whole: [], guess: [], now, loose: [...loose, ...whole, ...guess] } : { whole, guess, now, loose };
}

/* ---------- חלוקה לשלבים ---------- */

/** "מוסיפים שוקולד ואגוזים": מה שנאמר להוסיף עכשיו לא היה בקערה קודם */
const ADDED = /(?<![א-ת])ו?(?:מוסיפ|להוסיף|מפזר|לפזר|מקפל|לקפל)[^.;]*/g;

const oneOf = (line: Line) => adjustUnit(line.name, 1);

/**
 * ביצים לבצק וביצה להברשה: בלישה רואים רק את הראשונות.
 * מבין שורות של אותו מצרך נשארות אלה מהקבוצה שהשלב מדבר עליה: בכותרת, בפועל ("מברישים"), או בכמה מצרכים אחרים ממנה.
 */
function fromRightGroup(line: Line, step: CookStep, here: Line[]): boolean {
  const same = here.filter((l) => oneOf(l) === oneOf(line));
  if (same.length < 2) return true;
  const section = sectionOf(step);
  const fits = ({ group }: Line) =>
    here.filter((l) => l.group === group && !same.includes(l)).length + (section && group && mentions(group, section) ? 100 : 0) + (purposeOf(`ל${group}`)?.test(step.text) ? 1 : 0);
  return fits(line) === Math.max(...same.map(fits));
}

/** לכל שלב, שורות המצרכים (כבר מחושבות לפי מנות) שמשתמשים בהן בו לראשונה */
export function ingredientsForSteps(steps: CookStep[], scaledIngredients: string[]): string[][] {
  const lines = linesOf(scaledIngredients);
  const [sure, unsure, last] = [0, 1, 2].map((i) => steps.map((s) => mentionedIn(readings(s.text)[i], lines)));
  const added = steps.map((s) => mentionedIn(readings((s.text.match(ADDED) ?? []).join('. '))[0], lines));
  const elsewhere = (at: number, test: (i: number) => boolean) => steps.some((_, i) => i !== at && test(i));

  /** "מוסיפים ביצים" הן לא הביצה שלהברשה, ו"הפלפלים" הם לא הפלפל החריף שיוזכר בשמו בהמשך */
  const belongs = (line: Line, at: number, here: Map<Line, Mention[]>): boolean => {
    const mine = here.get(line)!;
    const shared = [...here].some(([other, found]) => other !== line && found.some((m) => mine.some((o) => overlap(o, m))));
    if (!shared) return true;
    if (line.purpose && !line.purpose.test(steps[at].text) && elsewhere(at, (i) => line.purpose!.test(steps[i].text))) return false;
    if (mine.every((m) => m.level > 0) && elsewhere(at, (i) => !!sure[i].get(line)?.some((m) => m.level === 0))) return false;
    return fromRightGroup(line, steps[at], [...here.keys()]);
  };

  const shown = steps.map(() => new Set<Line>());
  const used = new Set<Line>();
  steps.forEach((step, at) => {
    const except = [...mentionedIn(spell((step.text.match(EXCEPT) ?? []).join(' ')), lines).keys()];
    const { whole, guess, now, loose } = groupsIn(step, lines, used, sure[at].size > 0);
    // "2 ביצים + 1 להברשה" מתחילות כאן, גם אם אחת מהן תחכה
    const waits = (l: Line) => used.has(l) || (!l.text.includes('+') && added.some((later, i) => i > at && later.has(l)));
    const all = [...whole, ...guess.filter((l) => !waits(l))].filter((l) => !except.includes(l) && !(l.purpose && elsewhere(at, (i) => l.purpose!.test(steps[i].text))));
    const named = [...sure[at].keys()].filter((l) => !all.some((o) => oneOf(o) === oneOf(l)) && belongs(l, at, sure[at]));
    const others = [...now, ...loose.filter((l) => !elsewhere(at, (i) => sure[i].has(l)))].filter((l) => !except.includes(l));
    for (const line of [...named, ...others]) if (!used.has(line)) shown[at].add(line);
    for (const line of all) shown[at].add(line);
    for (const line of shown[at]) used.add(line);
  });

  // מה שעוד לא הופיע: קודם לפי הייעוד ("לטיגון" בשלב שמטגנים בו), ואחר כך האזכור הראשון שלא היינו בטוחים בו
  for (const line of lines) {
    if (used.has(line)) continue;
    const twin = (at: number) => lines.some((l) => l !== line && oneOf(l) === oneOf(line) && (shown[at].has(l) || sure[at].has(l)));
    const first = (test: (step: CookStep, at: number) => boolean) => steps.findIndex((s, at) => test(s, at) && !twin(at));
    const tries = [
      first((s) => !!line.purpose?.test(s.text)),
      first((_, at) => unsure[at].has(line)),
      first((_, at) => last[at].has(line)),
      first((s) => isSpiceName(line.name) && /מתבל|תיבול(?<!עשבי ה?תיבול)/.test(s.text)),
      first((s) => aisleOf(line.name) === 'produce' && /ה?ירקות(?![א-ת])/.test(s.text)),
    ];
    const at = tries.find((i) => i >= 0);
    if (at !== undefined) shown[at].add(line);
  }
  return shown.map((set) => lines.filter((l) => set.has(l)).map((l) => l.text));
}

/** שלב אחד לבדו, בלי לדעת מה היה קודם */
export const ingredientsForStep = (step: string, scaledIngredients: string[]): string[] => ingredientsForSteps([{ text: step }], scaledIngredients)[0];
