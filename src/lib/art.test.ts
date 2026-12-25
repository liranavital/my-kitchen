import { describe, expect, it } from 'vitest';
import { CATEGORIES, type CategoryId } from '../types';
import { ALL_ART, artKeyFor, artUrl, categoryArt, sceneUrl, type ArtKey } from './art';

const keyOf = (title: string, categories: CategoryId[] = ['mains'], extra = {}) => artKeyFor({ title, categories, ...extra });

const TITLES: [string, ArtKey][] = [
  // מרקים
  ['מרק עוף צלול', 'soup'],
  ['מרק ירקות עם אטריות', 'soup'],
  ['המרק של סבתא רחל', 'soup'],
  ['מרק עוף עם אורז וגזר', 'soup'],
  ['מרק קובה חמוסטה', 'soup'],
  ['מרק עדשים כתומות', 'lentil-soup'],
  ['מרק דלעת ובטטה', 'lentil-soup'],
  ['מרק עגבניות עם אורז', 'lentil-soup'],
  ['המרק הכתום של החורף', 'lentil-soup'],
  ['קניידלך', 'matza-balls'],
  ['מרק עוף עם קניידלך', 'matza-balls'],
  // סלטים וממרחים
  ['סלט ישראלי קצוץ דק', 'salad'],
  ['סלט עם שקדי מרק', 'salad'],
  ['טאבולה', 'salad'],
  ['סלט כרוב', 'cabbage'],
  ['סלט כרוב סגול ותפוחים', 'cabbage'],
  ['סלט גזר מרוקאי', 'carrot'],
  ['גזר חי עם לימון', 'carrot'],
  ['סלט סלק', 'cabbage'],
  ['סלט כרוב וגזר', 'cabbage'],
  ['קולסלאו', 'cabbage'],
  ['סלט חצילים במיונז', 'eggplant'],
  ['חצילים בטחינה', 'eggplant'],
  ['חציל קלוי שלם', 'eggplant'],
  ['חומוס ביתי', 'tahini'],
  ['טחינה ירוקה', 'tahini'],
  ['סלט פסטה', 'pasta'],
  ['סלט תפוחי אדמה', 'potatoes'],
  ['סלט ביצים', 'spread'],
  ['סלט ביצים עם בצל מטוגן', 'spread'],
  ['סלט הביצים של אמא', 'spread'],
  ['סלט טונה לכריכים', 'spread'],
  ['סלט טונה עם ביצים', 'spread'],
  ['איקרה', 'spread'],
  ['ממרח גבינה ועשבי תיבול', 'spread'],
  ['מטבל אבוקדו', 'spread'],
  // סלט וירקות שיש בהם גם ביצה או טונה הם עדיין סלט ירקות
  ['סלט ירוק עם ביצה קשה', 'salad'],
  ['סלט חסה וטונה', 'salad'],
  // הממרח נראה כמו מה שממנו הוא עשוי
  ['ממרח חצילים', 'eggplant'],
  ['מטבל חצילים בטחינה', 'eggplant'],
  ['איקרה מחצילים', 'eggplant'],
  ['ממרח חומוס', 'tahini'],
  ['ממרח זיתים', 'pickles'],
  ['ממרח שוקולד', 'jam'],
  ['ממרח אגוזים ושוקולד', 'jam'],
  ['ממרח תמרים', 'jam'],
  ['סלט טונה ופסטה', 'pasta'],
  ['סלט פסטה עם טונה', 'pasta'],
  ['סלט תפוחי אדמה וביצים', 'potatoes'],
  ['מטבוחה', 'matbucha'],
  ['מטבוחה חריפה של סבתא', 'matbucha'],
  ['סלט מבושל', 'matbucha'],
  ['סלט טורקי', 'matbucha'],
  ['סלסה', 'matbucha'],
  ["אדג'יקה", 'matbucha'],
  ['פלפלים קלויים', 'matbucha'],
  ['פלפלים אדומים קלויים בשום', 'matbucha'],
  ['סלט פלפלים קלויים', 'matbucha'],
  ['ממרח פלפלים', 'matbucha'],
  ['ביצים במטבוחה', 'shakshuka'],
  ['פלאפל', 'falafel'],
  ['כדורי פלאפל ביתיים', 'falafel'],
  ['פלאפל עם טחינה', 'falafel'],
  ['קציצות פלאפל', 'falafel'],
  ['טחינה לפלאפל', 'tahini'],
  ['פיתות לפלאפל', 'bread'],
  // עיקריות
  ['פלפל ממולא', 'stuffed'],
  ['פלפלים ממולאים בחציל קלוי', 'stuffed'],
  ['פלפלים קלויים ממולאים בגבינה', 'stuffed'],
  ['מפרום', 'meatballs'],
  ['כדורי עוף ברוטב', 'meatballs'],
  ['מקלובה של שישי', 'rice'],
  ['סינייה עם טחינה', 'stew'],
  ['מעורב ירושלמי', 'stew'],
  // לא עוף שלם על מגש
  ['כבד עוף עם בצל', 'stew'],
  ['כבד קצוץ', 'stew'],
  ['קארי עוף', 'stew'],
  ['לחוח', 'pancakes'],
  ['נקניקיות בבצק', 'burekas'],
  ['לאבנה ביתית', 'tahini'],
  ['שוקולד חם', 'drink'],
  ['קרקרים עם שומשום', 'bread'],
  ['גרנולה', 'cookies'],
  ['קומפוט פירות', 'jam'],
  ['שקשוקה של שישי בבוקר', 'shakshuka'],
  ['חביתת ירק', 'shakshuka'],
  ['שניצלים של אמא', 'schnitzel'],
  ['שניצל עוף אפוי', 'schnitzel'],
  ['חזה עוף בפירורי לחם', 'schnitzel'],
  ['קציצות ברוטב עגבניות', 'meatballs'],
  ['הקציצות של סבתא', 'meatballs'],
  ['קציצות בשר עם אפונה', 'meatballs'],
  ['כדורי בשר ברוטב', 'meatballs'],
  ['קציצות דגים', 'fish'],
  ['קציצות טונה', 'fish'],
  ['טונה אפויה', 'fish'],
  ['קציצות כרישה', 'latkes'],
  ['עוף בתנור עם תפוחי אדמה', 'roast-chicken'],
  ['כרעיים בדבש וסויה', 'roast-chicken'],
  ['שוקיים במרינדה', 'roast-chicken'],
  ['צלי עוף', 'roast-chicken'],
  ['פרגיות על האש', 'roast-chicken'],
  ['כנפיים חריפות', 'roast-chicken'],
  ['דג מרוקאי', 'fish'],
  ['חריימה', 'fish'],
  ['פילה סלמון בתנור', 'fish'],
  ['גפילטע פיש', 'fish'],
  ['פסטה ברוטב עגבניות', 'pasta'],
  ['ספגטי בולונז', 'pasta'],
  ['לזניה עם גבינות', 'pasta'],
  ['פסטה עם סלמון', 'pasta'],
  ['פלפלים ממולאים באורז ובשר', 'stuffed'],
  ['כרוב ממולא', 'stuffed'],
  ['ממולאים', 'stuffed'],
  ['עלי גפן', 'stuffed'],
  ['חמין לשבת', 'stew'],
  ["צ'ולנט", 'stew'],
  ['גולש בקר', 'stew'],
  ['צלי בשר חגיגי', 'stew'],
  ['תבשיל שעועית לבנה', 'stew'],
  ['פיצה ביתית', 'pizza'],
  ['תבשיל דגים', 'fish'],
  ['פטריות מוקפצות', 'default'],
  // תוספות
  ['אורז לבן', 'rice'],
  ['אורז עם ירקות', 'rice'],
  ['אורז עם עדשים', 'majadra'],
  ['עדשים עם אורז ובצל', 'majadra'],
  ["מג'דרה", 'majadra'],
  ['מגדרה', 'majadra'],
  ['מרק עדשים ואורז', 'lentil-soup'],
  ['תבשיל עדשים', 'stew'],
  ['קוסקוס עם ירקות', 'rice'],
  ['תפוחי אדמה בתנור', 'potatoes'],
  ['תפו"א מוקרם', 'potatoes'],
  ["צ'יפס", 'potatoes'],
  ['פירה', 'potatoes'],
  ['שעועית ירוקה ברוטב', 'default'],
  // מאפים
  ['חלה מתוקה לשבת', 'challah'],
  ['חלות קטנות', 'challah'],
  ['פשטידת תפוחי אדמה', 'quiche'],
  ['פשטידת ברוקולי', 'quiche'],
  ['פשטידת טונה', 'quiche'],
  ['קיש בצל', 'quiche'],
  ['קוגל אטריות', 'quiche'],
  ['בורקס גבינה', 'burekas'],
  ['בורקסים תפוחי אדמה', 'burekas'],
  ["ג'חנון", 'burekas'],
  ['לחם כוסמין', 'bread'],
  ['לחמניות רכות', 'bread'],
  ['פיתות ביתיות', 'bread'],
  // מתוקים
  ['עוגת שוקולד בחושה', 'cake'],
  ['בראוניז', 'cake'],
  ['עוגת יום הולדת', 'cake'],
  ['עוגת גבינה אפויה', 'cheesecake'],
  ['עוגה קרה עם גבינה', 'cheesecake'],
  ['מלבי ביתי', 'malabi'],
  ['מהלבי', 'malabi'],
  ['פנקוטה', 'malabi'],
  ['פנה קוטה עם תותים', 'malabi'],
  ['פודינג וניל', 'malabi'],
  ['פודינג אורז', 'malabi'],
  ['פנה ברוטב עגבניות', 'pasta'],
  ['פודינג שוקולד', 'cake'],
  ['פודינג לחם', 'bread'],
  ['עוגת פודינג', 'cake'],
  ['סחלב', 'drink'],
  ['עוגת דבש', 'honey-cake'],
  ['עוגת תפוזים', 'honey-cake'],
  ['לחם בננות', 'honey-cake'],
  ["עוגיות שוקולד צ'יפס", 'cookies'],
  ['עוגיות גבינה', 'cookies'],
  ['עוגיות דבש', 'cookies'],
  ['רוגלך', 'cookies'],
  ['פנקייקים לבוקר שבת', 'pancakes'],
  ["בלינצ'ס גבינה", 'pancakes'],
  ['ריבת תות', 'jam'],
  ['מלפפונים חמוצים', 'pickles'],
  ['לימונדה עם נענע', 'drink'],
  ['תה עם נענע', 'drink'],
  // חגים
  ['סופגניות ביתיות לחנוכה', 'sufganiya'],
  ['סופגנייה', 'sufganiya'],
  ['לביבות תפוחי אדמה', 'latkes'],
  ['אוזני המן פרג', 'hamantaschen'],
  ['חרוסת', 'holiday'],
];

describe('artKeyFor', () => {
  it.each(TITLES)('%s ← %s', (title, key) => {
    expect(keyOf(title)).toBe(key);
  });

  it('לא נתפס לחלק ממילה', () => {
    expect(keyOf('קישואים מוקרמים')).toBe('default'); // לא "קיש"
    expect(keyOf('תותים בשמנת', ['desserts'])).toBe('cake'); // לא "תה"
    expect(keyOf('כרובית אפויה', ['sides'])).toBe('default'); // לא "כרוב"
  });

  it('עובד גם עם ניקוד, אותיות סופיות וסימני פיסוק', () => {
    expect(keyOf('מָרָק עוֹף')).toBe('soup');
    expect(keyOf('של סבתא: עוף, בתנור!')).toBe('roast-chicken');
  });

  it('שם בלי רמז: לפי החג אם זה מתוק, ואחרת לפי הקטגוריה', () => {
    expect(keyOf('הפתעה של אמא', ['desserts'], { occasions: ['hanukkah'] })).toBe('sufganiya');
    expect(keyOf('הפתעה של אמא', ['baking'], { occasions: ['purim'] })).toBe('hamantaschen');
    expect(keyOf('הפתעה של אמא', ['mains'], { occasions: ['hanukkah'] })).toBe('default');
    expect(keyOf('הפתעה של אמא', ['salads'])).toBe('salad');
    expect(keyOf('הפתעה של אמא', [])).toBe('default');
    expect(keyOf('')).toBe('default');
  });

  it('חג לא משנה מאכל שמופיע בשם', () => {
    expect(keyOf('לביבות', ['holidays'], { occasions: ['hanukkah'] })).toBe('latkes');
    expect(keyOf('עוף בתנור', ['mains'], { occasions: ['hanukkah'] })).toBe('roast-chicken');
  });

  it('מתכון הסופגניות המקורי נשאר סופגנייה גם אם אמא שינתה את השם', () => {
    expect(keyOf('הכי טעים', ['holidays'], { id: 'seed-sufganiyot' })).toBe('sufganiya');
  });
});

describe('כתובות', () => {
  it('לכל קטגוריה איור משלה', () => {
    const urls = CATEGORIES.map((c) => categoryArt(c.id));
    expect(urls.every(Boolean)).toBe(true);
    expect(new Set(urls).size).toBe(CATEGORIES.length);
  });

  it('כל איור וכל חפץ קיימים', () => {
    for (const key of ALL_ART) expect(artUrl(key), key).toBeTruthy();
    for (const key of ['pot', 'notebook', 'basket', 'jars'] as const) expect(sceneUrl(key), key).toBeTruthy();
  });
});

const FILES = Object.entries(import.meta.glob<string>('../assets/{art,scene}/*.svg', { eager: true, query: '?raw', import: 'default' })).map(([path, svg]) => {
  const [folder, file] = path.split('/').slice(-2);
  return { folder, key: file.replace('.svg', ''), svg };
});

describe('קובצי האיורים', () => {
  it('אין קובץ בלי שם בקוד', () => {
    const drawn = FILES.filter((f) => f.folder === 'art').map((f) => f.key);
    expect(drawn.sort()).toEqual([...ALL_ART].sort());
  });

  it.each(FILES)('$folder/$key.svg תקין', ({ key, svg }) => {
    expect(svg).toMatch(/^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="0 0 240 240"/);
    expect(svg.trimEnd()).toMatch(/<\/svg>$/);
    expect(new TextEncoder().encode(svg).length).toBeLessThan(9 * 1024);
    expect(svg).not.toMatch(/<(script|style|image|text|foreignObject|animate)\b|\son\w+=|NaN|undefined/i);

    // כל הפניה היא פנימית. מזהים עם שם הקובץ, כי כמה איורים יכולים להופיע באותו עמוד
    const ids = [...svg.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
    const links = [...svg.matchAll(/(?:href="|url\()([^")]+)/g)].map((m) => m[1]);
    expect(ids.filter((id) => !id.startsWith(`${key}-`))).toEqual([]);
    expect(new Set(ids).size).toBe(ids.length);
    expect(links.filter((l) => !ids.includes(l.slice(1)) || l[0] !== '#')).toEqual([]);
  });
});
