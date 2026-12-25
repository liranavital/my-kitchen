/**
 * האיורים שצוירו במיוחד לאפליקציה: אוכל (assets/art) וחפצים שעומדים על המדף (assets/scene).
 * כל איור הוא קובץ נפרד שנשמר בטלפון, ולא טקסט בתוך הקוד, כדי שהפתיחה לא תכביד.
 */
import { mainCategory, type CategoryId, type Recipe } from '../types';
import { normalize } from './normalize';

const FOOD_FILES = import.meta.glob<string>('../assets/art/*.svg', { eager: true, query: '?url&no-inline', import: 'default' });
const SCENE_FILES = import.meta.glob<string>('../assets/scene/*.svg', { eager: true, query: '?url&no-inline', import: 'default' });

/**
 * המילים שמזהות כל מאכל. מה שלא צריך לכתוב: צורות רבים וסמיכות, אותיות שימוש ואותיות סופיות.
 * רווח = המילים צמודות ("עוגת הגבינה"). ~ = אפשר עד שלוש מילים באמצע ("עוגה קרה עם גבינה"). = לפני מילה: בדיוק כך.
 */
const WORDS = {
  shakshuka: 'שקשוקה|ביצה|חביתה|אומלט|ביצת עין|מקושקשת',
  soup: 'מרק|חמוסטה|קרם ירקות',
  salad: 'סלט|טאבולה|פטוש|קפרזה',
  // ביחד: ממרח שיש לו ציור משלו (חצילים, חומוס, שוקולד, זיתים) כתוב אצלו, כדי ש"ממרח" הכללי לא יתפוס אותו
  spread: 'סלט ביצה|סלט טונה|איקרה|ממרח|מטבל',
  matbucha:
    'מטבוחה|מדבוחה|סלסה|אדגיקה|אגיקה|סלט מבושל|סלט טורקי|סלט פלפל|פלפל קלוי|פלפל צלוי|פלפל אדום קלוי|פלפל אדום צלוי|ממרח פלפל|ממרח עגבניה|מטבל פלפל|מטבל עגבניה',
  falafel: 'פלאפל|קציצה פלאפל',
  challah: 'חלה|פודינג חלה',
  cake: 'עוגה|שוקולד|בראוניז|בראוני|מוס|טרמיסו|טירמיסו|סופלה|פונדנט|מאפינס|קאפקייקס|טראפלס|פבלובה|=טורט|קינוח|פודינג שוקולד',
  sufganiya: 'סופגניה|ספינג|ספינגים|דונאטס|זלאביה',
  holiday: 'תפוח~דבש|חרוסת|סימנים|רימון|פירות|סלט פירות',
  schnitzel: 'שניצל|שניצלון|נאגטס|קורדון בלו|עוף~פירורי|עוף מצופה',
  meatballs: 'קציצה|כדורי בשר|קבב|קופתה|המבורגר|קובה|כדורי עוף|מפרום',
  'roast-chicken': 'עוף|צלי עוף|תרנגולת|תרנגול|פרגית|כרעיים|שוקיים|כנפיים|פולקע|פולקעס|=הודו|ברווז',
  rice: 'אורז|קוסקוס|פתיתים|בורגול|קינואה|ריזוטו|פלאו|כוסמת|פריקי|תבית|טבית|מקלובה|אושפלאו|אוש פלאו',
  majadra: 'מגדרה|מוגדרה|אורז~עדשים|עדשים~אורז',
  potatoes: 'תפוח אדמה|תפוא|ציפס|פירה|בטטה|סלט תפוח אדמה',
  pasta: 'פסטה|ספגטי|לזניה|פטוציני|ניוקי|רביולי|נודלס|אטריה|איטריה|מקרוני|=פנה|בולונז|פסטו|סלט~פסטה|=מוקפץ',
  fish: 'דג|סלמון|אמנון|מוסר|טונה|דניס|לברק|בורי|קרפיון|גפילטע|חריימה|בקלה|סרדין|נסיכת הנילוס|קציצה~דג|קציצה~טונה|קציצה~סלמון|כדורי דג|תבשיל דג',
  stuffed: 'ממולא|פלפל|פלפל ממולא|פלפל קלוי ממולא|כרוב ממולא|חציל ממולא|תפוח אדמה ממולא|עלי גפן|עלה גפן|יפרח|דולמה|מחשי',
  stew: 'חמין|צולנט|תבשיל|גולש|צלי|בשר|אסאדו|קדירה|נזיד|אוסובוקו|בקר|=כבש|=טלה|במיה|סופריטו|לשון|סטייק|שווארמה|שעועית|עדשים|סינייה|סיניה|מעורב ירושלמי|כבד עוף|=קארי|=קארי עוף|כבד קצוץ',
  'lentil-soup': 'מרק עדשים|מרק דלעת|מרק עגבניה|מרק בטטה|מרק גזר|מרק סלק|מרק~כתום|מרק~כתומה|קרם דלעת|קרם עגבניה|בורשט|גספצו|חרירה',
  eggplant: 'חציל|סלט חציל|מוסקה|באבא גנוש|סביח|אנטיפסטי|ירקות~תנור|ירקות קלויים|ירקות צלויים|ממרח חציל|מטבל חציל|איקרה חציל',
  tahini: 'טחינה|חומוס|סלט חומוס|סלט טחינה|מסבחה|ממרח חומוס|ממרח טחינה|מטבל חומוס|מטבל טחינה|=לבנה|=לאבנה|=פול',
  cabbage: 'כרוב|סלט~כרוב~גזר|סלט~כרוב|קולסלאו|סלק|סלט~סלק',
  carrot: 'גזר|סלט~גזר',
  latkes: 'לביבה|לאטקס|לטקס|קציצה ירק|קציצה ירקות|קציצה כרישה|קציצה תרד|קציצה תפוח אדמה|קציצה קישוא|קציצה ברוקולי|קציצה כרובית',
  quiche: 'פשטידה|קיש|פאי|קוגל|פריטטה|מאפה ירקות',
  burekas: 'בורקס|בורקיטס|סמבוסק|מאפה|פסטל|סיגרים|מלאווח|גחנון|קרואסון|בקלאווה|פילו|אמפנדס|נקניקיות בבצק|נקניקיות בצק',
  bread: 'לחם|לחמניה|פיתה|לאפה|פוקצה|באגט|בייגל|בייגלה|קובנה|גבטה|פרנה|טוסט|בצק|כיכר|קרקר|גריסיני|פודינג לחם',
  cookies: 'עוגיה|קוקיז|קוקי|ביסקוטי|ביסקוויט|מעמול|רוגלך|רוגעלך|אלפחורס|כדורי שוקולד|מקרון|כעכים|שוקולד ציפס|גרנולה',
  cheesecake: 'עוגה~גבינה|פאי~גבינה|ציזקייק|צייזקייק|פאי לימון|טארט|גלידה',
  malabi: 'מלבי|מלאבי|מהלבי|פנקוטה|=פנה קוטה|פאנה קוטה|פודינג',
  'honey-cake':
    'עוגה דבש|לקח|=לעקח|עוגה בננה|לחם בננה|עוגה תפוז|עוגה תפוח|עוגה גזר|עוגה לימון|עוגה תמר|עוגה שיש|עוגה שמרים|עוגה קינמון|עוגה תה|עוגה בחושה|אינגליש קייק|פאי תפוח|פאי פקאן|שטרודל|קראנץ|בבקה',
  pancakes: 'פנקייק|פנקייקס|בלינצס|קרפ|וופל|=ופל|מופלטה|חביתיה|חביתיות|לחוח|מצה בריי|מצה ברייה',
  hamantaschen: 'אוזני המן|אזני המן|אוזן המן',
  'matza-balls': 'קניידלך|קנידלך|קניידלעך|קניידל|כופתה|כופתאות|כדורי מצה|מרק~קניידלך|מרק~כופתאות|מרק~קניידלעך',
  jam: 'ריבה|קונפיטורה|מרמלדה|ממרח~שוקולד|ממרח אגוז|ממרח תמר|ממרח נוטלה|ממרח לוטוס|ממרח חלבה|קומפוט|לפתן',
  pickles: 'חמוצים|=כבושים|מלפפון|זיתים|ממרח זיתים|לימון כבוש|לימון~כבושים',
  drink: 'לימונדה|לימונענע|מיץ|שייק|סמוזי|=תה|קפה|סחלב|=שוקו|שוקולד חם|סנגריה|קוקטייל|משקה|שתיה|פונץ|יין',
  pizza: 'פיצה|לחמגון|לחמעגון|ספיחה',
  // סיר סגור: מאכלים שאף ציור לא באמת דומה להם, למרות מילה מוכרת בשם
  default: 'שעועית ירוקה',
} as const;

export type ArtKey = keyof typeof WORDS;
type SceneKey = 'pot' | 'notebook' | 'basket' | 'jars' | 'heart';

/** מילה מהטבלה ← תבנית שתופסת גם "קציצות", "הקציצות" ו"קציצת" */
function wordPattern(word: string): string {
  if (word.startsWith('=')) return `[והבלמשכ]{0,2}${word.slice(1)}`;
  const stem = word.slice(0, -1);
  const forms = word.endsWith('ה') ? `${stem}(?:ה|ת|ות|יה|ית|ימ)` : word.endsWith('ית') ? `${stem}(?:ת|ות)` : `${word}(?:י|ימ|ות)?`;
  return `[והבלמשכ]{0,2}${forms}`;
}

const phrasePattern = (phrase: string) =>
  phrase
    .split('~')
    .map((part) => part.split(' ').map(wordPattern).join(' '))
    .join('(?: \\S+){0,3} ');

// את '=' ו-'~' normalize משאירה. ארוך קודם, כי regex לוקח את האפשרות הראשונה שמתאימה
const PATTERNS = (Object.entries(WORDS) as [ArtKey, string][]).map(([key, words]) => {
  const phrases = words.split('|').map(normalize).sort((a, b) => b.length - a.length);
  return [key, new RegExp(` (?:${phrases.map(phrasePattern).join('|')})(?= )`)] as const;
});

/**
 * בעברית המאכל בא ראשון ("מרק עוף", "עוף עם אורז"), ולכן המילה המוכרת הראשונה בשם קובעת.
 * שתיים שמתחילות באותו מקום ("עוגת גבינה" מול "עוגה")? הארוכה מדויקת יותר.
 */
function findArt(title: string): ArtKey | undefined {
  const text = ` ${normalize(title).replace(/[^א-תa-z0-9]+/g, ' ')} `;
  let best: { key: ArtKey; at: number; length: number } | undefined;
  for (const [key, pattern] of PATTERNS) {
    const m = pattern.exec(text);
    if (m && (!best || m.index < best.at || (m.index === best.at && m[0].length > best.length))) best = { key, at: m.index, length: m[0].length };
  }
  return best?.key;
}

/** ספר של מאות מתכונים מצויר מחדש בכל חזרה הביתה, והשמות כמעט לא משתנים */
const known = new Map<string, ArtKey | undefined>();
function artFromTitle(title: string): ArtKey | undefined {
  if (!known.has(title)) known.set(title, findArt(title));
  return known.get(title);
}

const CATEGORY_ART: Record<CategoryId, ArtKey> = {
  salads: 'salad',
  soups: 'soup',
  mains: 'roast-chicken',
  sides: 'rice',
  baking: 'challah',
  desserts: 'cake',
  holidays: 'holiday',
};

/** איזה איור מתאים למתכון: לפי השם, אחר כך לפי החג, ואם אין רמז אז לפי הקטגוריה */
export function artKeyFor(r: Pick<Recipe, 'title' | 'categories' | 'occasions'> & { id?: string }): ArtKey {
  if (r.id === 'seed-sufganiyot') return 'sufganiya';
  const byTitle = artFromTitle(r.title);
  if (byTitle) return byTitle;
  if (r.categories.some((c) => c === 'desserts' || c === 'baking')) {
    if (r.occasions?.includes('hanukkah')) return 'sufganiya';
    if (r.occasions?.includes('purim')) return 'hamantaschen';
  }
  const category = mainCategory(r);
  // עיקרית או תוספת לא מוכרת יכולה להיות כל דבר. סיר סגור עדיף על עוף במתכון טבעוני
  return category === 'mains' || category === 'sides' ? 'default' : CATEGORY_ART[category];
}

export const artUrl = (key: ArtKey): string | undefined => FOOD_FILES[`../assets/art/${key}.svg`];

/** האיור של הקטגוריה עצמה (הכפתורים במסך הבית) */
export const categoryArt = (c: CategoryId): string | undefined => artUrl(CATEGORY_ART[c]);

/** החפץ שעומד על המדף בראש המסך. הציור מגיע עד תחתית הקובץ, כדי שיעמוד ולא ירחף */
export const sceneUrl = (key: SceneKey): string | undefined => SCENE_FILES[`../assets/scene/${key}.svg`];

/** כל האיורים. הבדיקות מוודאות שלכל שם יש ציור, ושאין ציור בלי שם */
export const ALL_ART = Object.keys(WORDS) as ArtKey[];
