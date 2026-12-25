/**
 * "מה יש לך בבית?": המצרכים שכדאי לשאול עליהם, במילים של יום-יום.
 * קודם הבסיסיים, תמיד באותו סדר, ומה שאף אחד לא בודק במקרר לא מופיע בכלל.
 */
import { mentions, splitIngredient } from './ingredientName';
import { ingredientKey, matchPantry, pantryVocabulary, spokenLabel } from './pantry';
import type { Recipe } from '../types';

export interface HomeItem {
  key: string;
  label: string;
  /** כל המפתחות שהסימון הזה מכסה: "עוף" הוא גם כרעיים וגם חזה עוף */
  keys: string[];
  /** מהבסיסיים שמוצגים מיד, בלי לפתוח את הרשימה המלאה */
  first: boolean;
  /** אף מתכון בספר לא משתמש בו, רק רעיון של האפליקציה. מוצג רק כשמחפשים אותו */
  idea?: true;
}

/** שם, ואחריו השמות האחרים שלו במתכונים. לפי הסדר שבו הם מוצגים */
const EVERYDAY: [label: string, ...also: string[]][] = [
  ['ביצים', 'חלמונים', 'חלבונים'],
  ['תפוחי אדמה'],
  ['בצל'],
  ['עגבניות'],
  ['עוף', 'כרעי עוף', 'כרעיים', 'חזה עוף', 'שוקי עוף', 'שוקיים', 'כנפי עוף', 'פרגיות', 'שניצלים'],
  ['בשר', 'בקר'],
  ['אורז'],
  ['פסטה', 'ספגטי', 'מקרוני'],
  ['גבינה', 'גבינת שמנת', "קוטג'"],
  ['חלב'],
  ['גזר'],
  ['קישואים'],
  ['שום'],
  ['לימון', 'מיץ לימון', 'גרידת לימון'],
  ['פלפלים', 'גמבה'],
  ['מלפפונים'],
  ['חצילים'],
  ['כרוב'],
  ['עדשים'],
  ['פטרוזיליה'],
  ['חמאה'],
];
const FIRST = 12;

/**
 * קטנות שמחכות בארון או שמשתמשים בהן מעט: לא שואלים עליהן, והן לא מרחיקות מתכון.
 * עדיין מזכירים אותן ליד המתכון, כדי שלא תגלה באמצע שאין.
 */
const SMALL = [
  'סודה לשתייה', 'אבקת אפייה', 'אבקת סוכר', 'סוכר וניל', 'סוכר חום', 'תמצית וניל', 'קורנפלור', 'שומשום', 'חרדל', 'חומץ', 'מי ורדים', 'קרח', 'רוזמרין',
  'גרידת תפוז', 'קליפת תפוז',
];

/** מצרכים שנכנסים כמעט להכול. מתכון שמשתמש רק בהם לא נבחר בגלל מה שיש לה במקרר */
const EVERYWHERE = ['ביצים', 'חלמונים', 'חלבונים', 'חלב', 'חמאה', 'בצל', 'שום', 'לימון', 'מיץ לימון', 'גרידת לימון', 'פטרוזיליה'];

const keysOf = (names: string[]) => [...new Set(names.map(ingredientKey))];
const GROUPS = EVERYDAY.map((names) => ({ label: names[0], keys: keysOf(names) }));
const GROUPED = new Set(GROUPS.flatMap((g) => g.keys));
const SMALL_KEYS = new Set(keysOf(SMALL));
const EVERYWHERE_KEYS = new Set(keysOf(EVERYWHERE));

/** מה אפשר לסמן: רק מה שמתכון בספר באמת משתמש בו */
export function homeItems(recipes: Recipe[]): HomeItem[] {
  const vocabulary = pantryVocabulary(recipes);
  const used = new Set(vocabulary.map((v) => v.key));
  return [
    ...GROUPS.filter((g) => g.keys.some((k) => used.has(k))).map((g, i) => ({ key: g.keys[0], label: g.label, keys: g.keys, first: i < FIRST })),
    ...vocabulary.filter((v) => !GROUPED.has(v.key) && !SMALL_KEYS.has(v.key)).map((v) => ({ key: v.key, label: spokenLabel(v.label), keys: [v.key], first: false })),
  ];
}

/** חציל שעוד אין לו מתכון בספר: מי שמחפשת אותו מוצאת, ומקבלת רעיונות */
export function withIdeaItems(items: HomeItem[], ideas: Recipe[]): HomeItem[] {
  const known = new Set(items.flatMap((i) => i.keys));
  return [...items, ...homeItems(ideas).filter((i) => !i.keys.some((k) => known.has(k))).map((i) => ({ ...i, first: false, idea: true as const }))];
}

export interface HomeMatch {
  recipe: Recipe;
  missing: string[];
  /** השורות של מה שחסר, לרשימת הקניות */
  missingLines: string[];
  /** קטנות וקישוטים שכדאי לבדוק שיש */
  check: string[];
  /** משתמש בדבר העיקרי שסימנה, ולא רק בחלב או בביצים */
  main: boolean;
}

/** "פטרוזיליה לקישוט": בלי זה עדיין יש ארוחה */
const GARNISH = /(?:^|[\s(])(?:לקישוט|להגשה|לפיזור|רשות|לא חובה|אופציונלי|אם רוצים|אם יש)(?=$|[\s,.)])/;

/** עד כמה דברים חסרים זה עוד "כמעט אפשר לבשל" */
const FEW = 3;

/**
 * מה אפשר לבשל עם מה שיש. קודם מה שלא חסר בו כלום, ואחריו מה שמשתמש בהכי הרבה ממה שסימנה וחסר בו מעט:
 * עם ביצים, עגבניות ובצל שקשוקה קודמת לחלה, גם אם לחלה חסרים רק שמרים.
 * ועם קישואים וחלב מתכון עם קישואים קודם למתכון שיש בו רק חלב.
 * close = false: שום דבר לא קרוב, ואלה רק הכי פחות רחוקים.
 */
export function cookFromHome(recipes: Recipe[], have: string[]): { matches: HomeMatch[]; close: boolean } {
  const all = matchPantry(recipes, have)
    .map(({ recipe, have, missing, missingLines }) => {
      const keyOf = (line: string) => ingredientKey(splitIngredient(line).name);
      const needed = missingLines.filter((line) => !GARNISH.test(line) && !SMALL_KEYS.has(keyOf(line)));
      const neededKeys = new Set(needed.map(keyOf));
      const isNeeded = (name: string) => neededKeys.has(ingredientKey(name));
      const mains = have.filter((name) => !EVERYWHERE_KEYS.has(ingredientKey(name)));
      const used = have.length + Number(mains.some((name) => mentions(recipe.title, name)));
      return { recipe, missing: missing.filter(isNeeded), missingLines: needed, check: missing.filter((m) => !isNeeded(m)), main: mains.length > 0, used };
    })
    .sort((a, b) => Number(a.missing.length > 0) - Number(b.missing.length > 0) || Number(b.main) - Number(a.main) || b.used - b.missing.length - (a.used - a.missing.length) || b.used - a.used);
  const near = all.filter((m) => m.missing.length <= FEW);
  if (near.length > 0) return { matches: near, close: true };
  // כשהכול רחוק, חלב משותף לסופגניות הוא לא סיבה להציע אותן
  const mains = all.filter((m) => m.main);
  return { matches: (mains.length > 0 ? mains : all).slice(0, FEW), close: false };
}
