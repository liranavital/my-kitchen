/**
 * "מה יש לך בבית?": המצרכים שכדאי לשאול עליהם, במילים של יום-יום.
 * קודם הבסיסיים, תמיד באותו סדר, ומה שאף אחד לא בודק במקרר לא מופיע בכלל.
 */
import { splitIngredient } from './ingredientName';
import { ingredientKey, matchPantry, pantryVocabulary, spokenLabel } from './pantry';
import type { Recipe } from '../types';

export interface HomeItem {
  key: string;
  label: string;
  /** כל המפתחות שהסימון הזה מכסה: "עוף" הוא גם כרעיים וגם חזה עוף */
  keys: string[];
  /** מהבסיסיים שמוצגים מיד, בלי לפתוח את הרשימה המלאה */
  first: boolean;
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

const keysOf = (names: string[]) => [...new Set(names.map(ingredientKey))];
const GROUPS = EVERYDAY.map((names) => ({ label: names[0], keys: keysOf(names) }));
const GROUPED = new Set(GROUPS.flatMap((g) => g.keys));
const SMALL_KEYS = new Set(keysOf(SMALL));

/** מה אפשר לסמן: רק מה שמתכון בספר באמת משתמש בו */
export function homeItems(recipes: Recipe[]): HomeItem[] {
  const vocabulary = pantryVocabulary(recipes);
  const used = new Set(vocabulary.map((v) => v.key));
  return [
    ...GROUPS.filter((g) => g.keys.some((k) => used.has(k))).map((g, i) => ({ key: g.keys[0], label: g.label, keys: g.keys, first: i < FIRST })),
    ...vocabulary.filter((v) => !GROUPED.has(v.key) && !SMALL_KEYS.has(v.key)).map((v) => ({ key: v.key, label: spokenLabel(v.label), keys: [v.key], first: false })),
  ];
}

export interface HomeMatch {
  recipe: Recipe;
  missing: string[];
  /** השורות של מה שחסר, לרשימת הקניות */
  missingLines: string[];
  /** קטנות שכדאי לבדוק שיש */
  check: string[];
}

/** עד כמה דברים חסרים זה עוד "כמעט אפשר לבשל" */
const FEW = 3;

/** מה אפשר לבשל עם מה שיש, ממה שחסר בו הכי מעט. close = false: שום דבר לא קרוב, ואלה רק הכי פחות רחוקים */
export function cookFromHome(recipes: Recipe[], have: string[]): { matches: HomeMatch[]; close: boolean } {
  const all = matchPantry(recipes, have)
    .map(({ recipe, missing, missingLines }): HomeMatch => {
      const isSmall = (name: string) => SMALL_KEYS.has(ingredientKey(name));
      return {
        recipe,
        missing: missing.filter((m) => !isSmall(m)),
        missingLines: missingLines.filter((line) => !isSmall(splitIngredient(line).name)),
        check: missing.filter(isSmall),
      };
    })
    .sort((a, b) => a.missing.length - b.missing.length);
  const near = all.filter((m) => m.missing.length <= FEW);
  return near.length > 0 ? { matches: near, close: true } : { matches: all.slice(0, FEW), close: false };
}
