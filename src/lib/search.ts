import { categoryOf, type CategoryId, type Recipe } from '../types';
import { OCCASIONS, type OccasionId } from './hebcal';
import { splitIngredient } from './ingredientName';
import { hasFood, meaningFrom, meaningOf, otherName } from './meanings';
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
  /** exact: מתאים. inside: המילה כתובה רק בהכנה או בהערות. slip: כנראה טעות הקלדה, וזה מה שקרוב */
  how: 'exact' | 'inside' | 'slip';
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
const FILLERS = split(fold(normalize('משהו משו של עם את לי בא אני רוצה מתכון מתכונים מתכוני המתכון איך מה מכינים עושים להכין לעשות לבשל לאכול טעים טעימה טוב יום ליום ארוחה ארוחת ארוחות לארוחת לארוחה מנה מנות')));

/** "מש" בדרך ל"משהו", "מתכ" בדרך ל"מתכון" */
const startsFiller = (word: string) => (word.length > 1 && 'משהו'.startsWith(word)) || (word.length > 2 && FILLERS.some((f) => f.startsWith(word)));

/** המילים שבאמת מחפשים. אות בודדת אחרי מילה היא התחלה של מילה שעוד לא נכתבה */
export function searchTerms(query: string): string[] {
  const words = split(textOf(query));
  const terms = words.filter((w) => !FILLERS.includes(w));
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

function scoreTerm(r: Recipe, term: Term): number {
  const title = titleOf(r).words;
  const inTitle = best(term, title);
  // "חם" הוא קודם כול מרק, ורק אחר כך "חמוצים"
  let score = term.exactMeaning && inTitle < 3 ? Math.min(TITLE[inTitle], 5) : TITLE[inTitle];
  if (inTitle > 0 && matchIn(term, title[0]) === inTitle) score++;
  if (score < MEANING && term.meaning?.(r)) score = MEANING;
  score = Math.max(score, LABEL[best(term, labelsOf(r))]);
  return term.exactMeaning ? score : Math.max(score, INGREDIENT[best(term, ingredientsOf(r).words)]);
}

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

/** חיפוש בספר: מה שמתאים ממש, ורק אם אין כזה אז מה שקרוב */
export function findRecipes(recipes: Recipe[], query: string): Found {
  const typed = normalize(query);
  const avoid = typed.match(WITHOUT);
  if (avoid) return findWithout(recipes, avoid[2], typed.replace(WITHOUT, ' '));
  const found = findTerms(recipes, searchTerms(query), ` ${textOf(query)}`);
  const other = found.how === 'exact' ? null : otherName(typed);
  const again = other && findRecipes(recipes, other);
  return again && again.how === 'exact' ? again : found;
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
  return fits.length > 0 ? findRecipes(fits, rest) : { recipes: [], how: 'slip' };
}

function findTerms(recipes: Recipe[], words: string[], phrase: string): Found {
  if (words.length === 0) return { recipes: [...recipes].sort(bookOrder), how: 'exact' };
  const terms = words.map((text, i): Term => {
    const last = i === words.length - 1;
    const meaning = meaningOf(text);
    return { word: wordOf(text), last, seen: new Map(), meaning: meaning ?? (last ? meaningFrom(text) : undefined), exactMeaning: !!meaning };
  });

  // אות אחת מתאימה כמעט לכל מתכון, ולכן מסתכלים קודם רק על השמות
  if (words.length === 1 && words[0].length === 1) {
    const named = rank(recipes, terms, phrase, (r, term) => best(term, titleOf(r).words));
    if (named.length > 0) return { recipes: named, how: 'exact' };
  }
  const exact = rank(recipes, terms, phrase, scoreTerm);
  if (exact.length > 0) return { recipes: exact, how: 'exact' };

  if (startsFiller(words[words.length - 1])) return findTerms(recipes, words.slice(0, -1), phrase);

  const inside = rank(recipes, terms, null, (r, term) => scoreTerm(r, term) || Number(best(term, insideOf(r)) >= (term.word.text.length > 3 ? 2 : 3)));
  return inside.length > 0 ? { recipes: inside, how: 'inside' } : { recipes: withSlip(recipes, terms), how: 'slip' };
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
const OCCASION_WORDS = Object.values(OCCASIONS).map((o) => {
  const words = [o.label, ...o.keywords].map((w) => normalize(w).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  return [o.id, new RegExp(`(^|\\s)[והבלמשכ]{0,2}(${words.join('|')})($|\\s)`)] as const;
});

/** החגים שהמתכון מתאים להם: סימנו אותו כך, או שהשם או הסיפור שלו מזכירים את החג */
function occasionsOf(r: Recipe): OccasionId[] {
  const text = normalize(`${r.title} ${r.story ?? ''}`);
  return OCCASION_WORDS.flatMap(([id, words]) => (r.occasions?.includes(id) || words.test(text) ? [id] : []));
}

export const recipesForOccasion = (recipes: Recipe[], id: OccasionId): Recipe[] => recipes.filter((r) => occasionsOf(r).includes(id));
