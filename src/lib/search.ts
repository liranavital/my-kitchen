import { categoryOf, type CategoryId, type Recipe } from '../types';
import { OCCASIONS, type OccasionId } from './hebcal';
import { splitIngredient } from './ingredientName';
import { hasFood, meaningFrom, meaningOf, otherName, spoken } from './meanings';
import { normalize } from './normalize';
import { isHeaderLine } from './scale';
import { fold, matchWord, slipTo, slipToStart, wordOf, type Match, type Word } from './words';

export { normalize };

export interface SearchOptions {
  query?: string;
  category?: CategoryId | 'all';
  favoritesOnly?: boolean;
}

export interface Found {
  recipes: Recipe[];
  /**
   * exact: מתאים. inside: המילה כתובה רק בהכנה או בהערות. slip: כנראה טעות הקלדה, וזה מה שקרוב.
   * near: אין מתכון עם כל המילים, ואלה מתאימים לחלק מהן
   */
  how: 'exact' | 'inside' | 'slip' | 'near';
  /** כמה ממה שביקשה יש כאן: 3 על כל מאכל, 1 על כל פרט ("לשבת", מצרך). כך יודעים מה קרוב יותר, הספר או הרעיונות */
  fit: number;
}

// ---- מה כתוב במתכון ----

/** שמות של שתי מילים שמילה אחת בהם מטעה: "תפוחי אדמה" הם לא תפוחים, ו"שמן זית" הוא לא זיתים */
const PAIRS: [RegExp, string][] = [
  [/(^| )([והבל]?)(?:תפוחי? ה?אדמה|תפוא)(?= |$)/g, '$1$2תפוחי~אדמה'],
  [/(^| )([והבל]?)שמנ זית(?= |$)/g, '$1$2שמנ~זית'],
  [/(^| )([והבל]?)ימימ קרימ(?= |$)/g, '$1$2ימימ~קרימ'],
  // "שניצלים מחזה עוף". רק מילים ש-מ לפניהן היא תמיד אות שימוש
  [/(^| )מ(חזה|פילה|בשר|קמח|בקר|הודו|פרגיות)(?= |$)/g, '$1$2'],
  [/(^| )פלפל (שחור|לבנ|אנגלי|גרוס)(?= |$)/g, '$1פלפל~$2'],
];
const textOf = (text: string) => PAIRS.reduce((t, [pair, joined]) => t.replace(pair, joined), fold(normalize(text)));
const split = (text: string) => text.split(' ').filter(Boolean);
/** "אדמה" לבד עדיין מוצאת תפוחי אדמה */
const wordsOf = (text: string): Word[] => split(text).flatMap((w) => (w.endsWith('~אדמה') ? [wordOf(w), wordOf('אדמה')] : [wordOf(w)]));

/** מתכון שהשתנה הוא אובייקט חדש, ולכן כל מתכון מפוענח פעם אחת ולא בכל אות שמקלידים */
function once<T>(read: (r: Recipe) => T): (r: Recipe) => T {
  const memory = new WeakMap<Recipe, T>();
  return (r) => {
    let value = memory.get(r);
    if (value === undefined) memory.set(r, (value = read(r)));
    return value;
  };
}

const passage = (text: string) => ({ text: ` ${text}`, words: wordsOf(text) });
const titleOf = once((r) => passage(textOf(r.title)));
/** סוגים, תגיות, חגים, ושל מי המתכון */
const labelsOf = once((r) => wordsOf(textOf([...r.categories.map((c) => categoryOf(c).label), ...r.tags, ...occasionsOf(r).map((o) => OCCASIONS[o].label), r.from ?? ''].join(' '))));
const fromOf = once((r) => wordsOf(textOf(r.from ?? '')));
const ingredientsOf = once((r) => {
  const { text, words } = passage(textOf(r.ingredients.join(' \n ')));
  // "פפריקה מתוקה" ו"מים חמים" לא עושים מתכון מתוק או חם
  return { text, words: words.filter((w) => !meaningOf(w.text)) };
});
const insideOf = once((r) => wordsOf(textOf([r.notes, r.story ?? '', ...r.steps].join(' '))));
/** שמות המצרכים בלבד. "קצוצות" ו"לקוביות" היו נראים כמו טעות ב"קציצות" */
const foodsOf = once((r) => r.ingredients.filter((line) => !isHeaderLine(line)).flatMap((line) => wordsOf(textOf(splitIngredient(line).name)).filter((w) => !meaningOf(w.text))));

// ---- מה היא מחפשת ----

/** מילים שלא אומרות מה לחפש */
const BASIC_FILLERS = split(fold(normalize('משהו משו של עם את לי בא אני רוצה מתכון מתכונים מתכוני המתכון איך מה מכינים עושים להכין לעשות לבשל לאכול טעים טעימה טוב יום ליום ארוחה ארוחת ארוחות לארוחת לארוחה מנה מנות')));
/** שאלות שלמות: "מה אפשר להכין מחר", "יש לך מתכון טוב". בלי "שיש", שהוא גם עוגת שיש */
const FILLERS = new Set([
  ...BASIC_FILLERS,
  ...split(fold(normalize(`אפשר אפשרי יכולה יכול רוצים צריך צריכה צריכים יש לנו לך להם איזה איזו אילו כמה זמן איפה למה מתי האם היום מחר עכשיו הלילה ליל
    מבשלים מבשלת אופים מטגנים אוכלים מגישים שמים הכינו להגיש לאפות לטגן מחפשת לחפש תמצאי תראי תני תביאי תמליצי המלצה רעיון רעיונות בבקשה תודה שלי שלנו שלך שלה שלו שלהם
    הזה הזאת ההוא ההיא האלה כזה כזאת מתחשק נחמד נחמדה מיוחד מיוחדת מעולה טובה טובים טובות טעימים טעימות הכי יותר ממש מאוד קצת בשביל עבור כדי לכבוד גם רק עוד או אבל כי זה זאת היא הוא אותו אותה איתו איתה איתם איתן כמו שאפשר שיהיה`))),
]);
/** מילים שלפעמים כתובות בשם של מתכון ("של בית"). מוותרים עליהן רק כשהן לא עוזרות */
const SMALL_TALK = new Set(split(fold(normalize('בית הבית בבית ביתי ביתית אחד אחת כל הכל כולם לכולם משפחה למשפחה המשפחה הרבה אנשים פשוט רגיל רגילה'))));
const isFiller = (word: string) => FILLERS.has(word) || (word[0] === 'ו' && FILLERS.has(word.slice(1)));

/** "מש" בדרך ל"משהו", "מתכ" בדרך ל"מתכון" */
const startsFiller = (word: string) => (word.length > 1 && 'משהו'.startsWith(word)) || (word.length > 2 && BASIC_FILLERS.some((f) => f.startsWith(word)));

/** המילים שבאמת מחפשים. אות בודדת אחרי מילה היא התחלה של מילה שעוד לא נכתבה */
export function searchTerms(query: string): string[] {
  const words = split(spoken(textOf(query)));
  const terms = words.filter((w) => !isFiller(w));
  return words.length > 1 ? terms.filter((w) => w.length > 1) : terms;
}

interface Term {
  word: Word;
  /** המילה האחרונה, שאולי עוד לא נגמרה */
  last: boolean;
  /** מה כבר השווינו: אותן מילים חוזרות במאות מתכונים */
  seen: Map<Word, Match>;
  meaning?: (r: Recipe) => boolean;
  /** מילה שלמה עם משמעות ("קל"): לא מחפשים אותה במצרכים */
  exactMeaning: boolean;
  /** מתאר, ולא המאכל עצמו: "מהיר", "לשבת", "לאורחים" */
  aside: boolean;
}

/** הניקוד לפי איפה המילה נמצאה, ולפי כמה היא מתאימה (0 עד 4, ראו matchWord). השם תמיד קודם */
const TITLE = [0, 6, 8, 9, 10];
const MEANING = 7;
const LABEL = [0, 4, 5, 6, 6];
const INGREDIENT = [0, 3, 4, 5, 5];

const matchIn = (term: Term, word: Word): Match => {
  let match = term.seen.get(word);
  if (match === undefined) term.seen.set(word, (match = matchWord(term.word, word)));
  return match;
};
const best = (term: Term, words: Word[]): Match => {
  let top: Match = 0;
  for (const w of words) {
    const match = matchIn(term, w);
    if (match > top) top = match;
  }
  return top;
};

/** המתכון הוא על זה: כתוב בשם, בסוג או בחג שלו */
function dishScore(r: Recipe, term: Term): number {
  const title = titleOf(r).words;
  const inTitle = best(term, title);
  // "חם" הוא קודם כול מרק, ורק אחר כך "חמוצים"
  let score = term.exactMeaning && inTitle < 3 ? Math.min(TITLE[inTitle], 5) : TITLE[inTitle];
  if (inTitle > 0 && matchIn(term, title[0]) === inTitle) score++;
  if (score < MEANING && term.meaning?.(r)) score = MEANING;
  return Math.max(score, LABEL[best(term, labelsOf(r))]);
}

const scoreTerm = (r: Recipe, term: Term): number =>
  term.exactMeaning ? dishScore(r, term) : Math.max(dishScore(r, term), INGREDIENT[best(term, ingredientsOf(r).words)]);

/** הסדר של הספר: אהובים קודם, ואחריהם מה שהשתנה לאחרונה */
const bookOrder = (a: Recipe, b: Recipe) => Number(b.favorite) - Number(a.favorite) || b.updatedAt - a.updatedAt;

/** מתכון נכנס רק אם כל המילים נמצאו בו. phrase: המילים ברצף, כמו "פפריקה מתוקה" או "עוגת גבינה" */
function rank(recipes: Recipe[], terms: Term[], phrase: string | null, scoreOf: (r: Recipe, term: Term) => number): Recipe[] {
  const scored: { r: Recipe; score: number }[] = [];
  for (const r of recipes) {
    let score = 0;
    for (const term of terms) {
      const points = scoreOf(r, term);
      if (points === 0) {
        score = 0;
        break;
      }
      score += points;
    }
    if (phrase && titleOf(r).text === phrase) score += 20;
    else if (phrase && terms.length > 1) {
      if (titleOf(r).text.includes(phrase)) score += 3;
      else if (score === 0 && ingredientsOf(r).text.includes(phrase)) score = 4 * terms.length;
    }
    if (score > 0) scored.push({ r, score });
  }
  return scored.sort((a, b) => b.score - a.score || bookOrder(a.r, b.r)).map((x) => x.r);
}

const NOTHING: Found = { recipes: [], how: 'slip', fit: 0 };
const exactly = (recipes: Recipe[]): Found => ({ recipes, how: 'exact', fit: Infinity });

/** חיפוש בספר: מה שמתאים ממש, ורק אם אין כזה אז מה שקרוב */
export function findRecipes(recipes: Recipe[], query: string): Found {
  const typed = normalize(query);
  const avoid = typed.match(WITHOUT);
  if (avoid) return findWithout(recipes, avoid[2], typed.replace(WITHOUT, ' '));
  const found = findTerms(recipes, searchTerms(query), ` ${textOf(query)}`);
  const other = found.how === 'exact' ? null : otherName(typed);
  const again = other && findRecipes(recipes, other);
  return again && (again.how === 'exact' || again.fit > found.fit) ? again : found;
}

/** "בלי ביצים", "עוגה ללא חלב" */
const WITHOUT = /(^| )(?:בלי|ללא) (\S{2,})/;
/** דברים שעושים, ולא מצרכים: "אפייה" כתובה גם ב"אבקת אפייה" */
const NOT_FOOD = /^(אפי|ליש|בישול|טיגונ|תנור|מיקסר|גלוטנ)/;

/** מתכון שכתוב עליו "בלי אפייה", ואם אין כזה, מתכונים שהמצרך לא נמצא בהם */
function findWithout(recipes: Recipe[], food: string, rest: string): Found {
  const says = (r: Recipe) => normalize([r.title, ...r.tags].join(' \n ')).match(WITHOUT)?.[2].startsWith(food) ?? false;
  let fits = recipes.filter(says);
  if (fits.length === 0 && !NOT_FOOD.test(food)) {
    const word = wordOf(fold(food));
    const has = hasFood(food) ?? ((r: Recipe) => foodsOf(r).some((w) => matchWord(word, w) > 0));
    // מצרך שלא מופיע בשום מתכון הוא כנראה מילה שלא הבנו
    if (recipes.some(has)) fits = recipes.filter((r) => r.ingredients.length > 0 && !has(r));
  }
  return fits.length > 0 ? findRecipes(fits, rest) : NOTHING;
}

function findTerms(recipes: Recipe[], words: string[], phrase: string): Found {
  if (words.length === 0) return exactly([...recipes].sort(bookOrder));
  const terms = words.map((text, i): Term => {
    const last = i === words.length - 1;
    const meaning = meaningOf(text);
    return { word: wordOf(text), last, seen: new Map(), meaning: meaning ?? (last ? meaningFrom(text) : undefined), exactMeaning: !!meaning, aside: (!!meaning && !hasFood(text)) || (i > 0 && isPurpose(text)) };
  });

  // אות אחת מתאימה כמעט לכל מתכון, ולכן מסתכלים קודם רק על השמות
  if (words.length === 1 && words[0].length === 1) {
    const named = rank(recipes, terms, phrase, (r, term) => best(term, titleOf(r).words));
    if (named.length > 0) return exactly(named);
  }
  const exact = rank(recipes, terms, phrase, scoreTerm);
  if (exact.length > 0) return exactly(exact);

  const telling = words.filter((w) => !SMALL_TALK.has(w));
  if (telling.length > 0 && telling.length < words.length) return findTerms(recipes, telling, phrase);
  if (startsFiller(words[words.length - 1])) return findTerms(recipes, words.slice(0, -1), phrase);

  const inside = rank(recipes, terms, null, (r, term) => scoreTerm(r, term) || Number(best(term, insideOf(r)) >= (term.word.text.length > 3 ? 2 : 3)));
  if (inside.length > 0) return { recipes: inside, how: 'inside', fit: 1 };
  const slipped = withSlip(recipes, terms);
  return slipped.length > 0 ? { recipes: slipped, how: 'slip', fit: Infinity } : nearest(recipes, terms);
}

/** "לשבת", "לילדים" ו"לשניצל" אומרים בשביל מה, ולא מה */
const OCCASION_NAMES = new Set(split(fold(normalize(Object.values(OCCASIONS).map((o) => o.label).join(' ')))));
const isPurpose = (word: string) => wordOf(word).bare.some((w) => OCCASION_NAMES.has(w)) || (word[0] === 'ל' && wordOf(word).bare.length > 1);

/** כמה מתכונים להציע כשאף אחד מהם לא מתאים לכול */
const FEW = 6;

/**
 * אין מתכון עם כל המילים. מילה שלא נמצאת בשום מקום ("של רותי") לא מסתירה את מה שהשאר מוצאות,
 * וכשכל אחת נמצאת במתכון אחר, קודם מה שמתאים למאכל עצמו.
 */
function nearest(recipes: Recipe[], terms: Term[]): Found {
  const titles = recipes.flatMap((r) => titleOf(r).words);
  const known = terms.flatMap((term) => {
    const found = new Map<Recipe, { points: number; dish: boolean }>();
    for (const r of recipes) {
      const dish = dishScore(r, term);
      const points = dish || scoreTerm(r, term) || Number(best(term, insideOf(r)) >= 3);
      // "הקציצות של סבתא": החמין של סבתא הוא לא תשובה, גם אם הוא באמת שלה
      if (points > 0) found.set(r, { points, dish: dish > 0 && best(term, fromOf(r)) === 0 });
    }
    // "עוגת שקולד של רותי": כאן מנחשים רק טעות ברורה, כי מילה זרה היא בדרך כלל שם של אדם
    if (found.size === 0 && !term.exactMeaning && term.word.text.length > 4) {
      const meant = new Set(closest(titles, (w) => slipTo(term.word, w), 1));
      if (meant.size > 0) for (const r of recipes) if (titleOf(r).words.some((w) => meant.has(w))) found.set(r, { points: MEANING, dish: true });
    }
    return found.size > 0 ? [{ aside: term.aside, found }] : [];
  });
  if (known.length === 0) return NOTHING;

  const dishes = known.filter((k) => !k.aside);
  let close = known.length < terms.length ? recipes.filter((r) => known.every((k) => k.found.has(r))) : [];
  const all = close.length > 0;
  if (!all) close = recipes.filter((r) => (dishes.length > 0 ? dishes : known).some((k) => k.found.get(r)?.dish));
  const scored = close.map((r) => {
    const here = known.filter((k) => k.found.has(r));
    const named = dishes.filter((k) => k.found.get(r)?.dish).length;
    // המילה הראשונה היא בדרך כלל המאכל: ב"סלט תפוחי אדמה" קודם סלטים
    const score = here.reduce((sum, k) => sum + k.found.get(r)!.points, 0) + (known[0].found.get(r)?.dish ? 3 : 0);
    return { r, score, named, fit: here.length + 2 * named };
  });
  if (scored.length === 0) return NOTHING;
  // כשיש מתכון ששמו מתאים, מתכון שרק משתמש במצרך הזה הוא כבר רחוק מדי
  const most = Math.max(...scored.map((x) => x.named));
  const top = scored.filter((x) => x.named === most).sort((a, b) => b.score - a.score || bookOrder(a.r, b.r));
  return { recipes: top.slice(0, all ? undefined : FEW).map((x) => x.r), how: 'near', fit: Math.max(...top.map((x) => x.fit)) };
}

/** המילים הכי קרובות, אם יש כאלה בטווח של טעות אחת */
function closest(words: Word[], far: (w: Word) => number, limit = 2): Word[] {
  const near = [...new Set(words)].map((w) => ({ w, cost: far(w) })).filter((x) => x.cost <= limit);
  const least = Math.min(...near.map((x) => x.cost));
  return near.filter((x) => x.cost === least).map((x) => x.w);
}

/** טעות הקלדה: מוצאים בספר את המילה הקרובה, ומחפשים אותה במקום מה שנכתב */
function withSlip(recipes: Recipe[], terms: Term[]): Recipe[] {
  const meant = new Map<Term, { words: Set<Word>; where: (r: Recipe) => Word[] }>();
  for (const term of terms) {
    if (recipes.some((r) => scoreTerm(r, term) > 0)) continue;
    if (term.exactMeaning) return []; // "לאורחים" נכתב נכון, פשוט אין מתכון כזה
    const titles = recipes.flatMap((r) => titleOf(r).words);
    let close = closest(titles, (w) => slipTo(term.word, w, terms.length === 1));
    if (close.length === 0 && term.last) close = closest(titles, (w) => slipToStart(term.word, w));
    // במצרכים יש הרבה יותר מילים, ולכן שם רק טעות שקל לעשות: "סלמון" הוא לא "חלמון"
    const inFoods = close.length === 0 && term.word.text.length > 4;
    if (inFoods) close = closest(recipes.flatMap(foodsOf), (w) => slipTo(term.word, w), 1);
    if (close.length === 0) return [];
    meant.set(term, { words: new Set(close), where: inFoods ? foodsOf : (r) => titleOf(r).words });
  }
  if (meant.size === 0) return []; // כל מילה קיימת בספר, רק לא באותו מתכון
  return rank(recipes, terms, null, (r, term) => {
    const close = meant.get(term);
    if (!close) return scoreTerm(r, term);
    return Number(close.where(r).some((w) => close.words.has(w)));
  });
}

/** סינון ומיון מתכונים לפי חיפוש, קטגוריה ומועדפים */
export function searchRecipes(recipes: Recipe[], opts: SearchOptions = {}): Recipe[] {
  const { query = '', category = 'all', favoritesOnly = false } = opts;
  const shown = recipes.filter((r) => (category === 'all' || r.categories.includes(category)) && (!favoritesOnly || r.favorite));
  return findRecipes(shown, query).recipes;
}

/** האם טקסט קצר, כמו שם של מצרך, מתאים למה שהיא מקלידה */
export function textMatches(text: string, query: string): boolean {
  const words = wordsOf(textOf(text));
  return split(textOf(query)).every((typed) => words.some((w) => matchWord(wordOf(typed), w) > 0));
}

// ---- חגים ----

/** מילה שלמה בלבד (עם אותיות שימוש: "לשבת", "בחנוכה"), כדי ש"תפוחי אדמה" לא ייחשב "תפוח" של ראש השנה */
const anyOf = (words: string[]) => new RegExp(`(^|\\s)[והבלמשכ]{0,2}(${words.map((w) => normalize(w).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})($|\\s)`);
const OCCASION_WORDS = Object.values(OCCASIONS).map((o) => [o.id, anyOf([o.label, ...o.keywords])] as const);

/** החגים שהמתכון מתאים להם: סימנו אותו כך, או שהשם או הסיפור שלו מזכירים את החג */
const occasionsOf = once((r): OccasionId[] => {
  const text = normalize(`${r.title} ${r.story ?? ''}`);
  return OCCASION_WORDS.flatMap(([id, words]) => (r.occasions?.includes(id) || words.test(text) ? [id] : []));
});

export const recipesForOccasion = (recipes: Recipe[], id: OccasionId): Recipe[] => recipes.filter((r) => occasionsOf(r).includes(id));

/** מאכלים שיש להם חג אחד בלבד */
const ONLY_THEN: Partial<Record<OccasionId, string[]>> = {
  hanukkah: ['סופגנייה', 'סופגניה', 'סופגניות'],
  purim: ['אוזני המן', 'אזני המן'],
  pesach: ['מצה', 'מצות', 'חרוסת'],
  mimouna: ['מופלטה', 'מופלטות'],
};
const HOLIDAY_NAMES = Object.values(OCCASIONS).filter((o) => o.id !== 'shabbat').map((o) => [o.id, anyOf([o.label, ...(ONLY_THEN[o.id] ?? [])])] as const);
const ANY_HOLIDAY = anyOf(['חג']);
const SHABBAT_TITLE = anyOf([OCCASIONS.shabbat.label]);

/**
 * מאכל של חג, שמחוץ לחג נראה מוזר: מסוג "חגים", או ששמו אומר את זה ("סופגניות"). מחזיר את החגים שלו.
 * מה שסימנו ומה שהשם אומר קודמים למילים שרק מזכירות חג: חרוסת עם תמרים היא של פסח, לא של ט"ו בשבט.
 * null: מתכון של כל השנה, גם אם הוא מתאים לחג. פשטידת גבינה טובה לא רק בשבועות.
 */
export const holidaysOfDish = once((r): OccasionId[] | null => {
  const title = normalize(r.title);
  const named = HOLIDAY_NAMES.flatMap(([id, words]) => (words.test(title) ? [id] : []));
  if (!r.categories.includes('holidays') && named.length === 0 && !ANY_HOLIDAY.test(title)) return null;
  const own = [...named, ...(r.occasions ?? [])].filter((o) => o !== 'shabbat');
  return own.length > 0 ? own : occasionsOf(r).filter((o) => o !== 'shabbat');
});
/** "חלה מתוקה לשבת" */
export const isShabbatDish = once((r) => SHABBAT_TITLE.test(normalize(r.title)));
