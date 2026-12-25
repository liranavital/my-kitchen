import { describe, expect, it } from 'vitest';
import type { Recipe } from '../types';
import { normalizeRecipe } from './recipe';
import { suggestForToday } from './recommend';

/** ספר לדוגמה: מאכל אחד או שניים לכל חג, מה שמכינים לשבת, והרבה ימי חול. התמרים והתפוחים שבשמות מזכירים גם חג אחר, בכוונה */
const make = (title: string, categories: Recipe['categories'], ingredients: string[], extra: Partial<Recipe> = {}): Recipe =>
  normalizeRecipe({ id: title, title, categories, ingredients, prepMinutes: 40, cookMinutes: 20, ...extra }, 1)!;

const HOLIDAY_DISHES: Record<string, Recipe[]> = {
  'ראש השנה': [make('עוגת דבש', ['holidays', 'desserts'], ['3 כוסות קמח', '1 כוס דבש'], { occasions: ['rosh-hashana'] }), make('לוביה לראש השנה', ['sides'], ['2 כוסות לוביה'])],
  סוכות: [make('כרוב ממולא לסוכות', ['mains'], ['1 כרוב', '500 גרם בשר', '1 כוס אורז'])],
  חנוכה: [make('סופגניות', ['desserts'], ['500 גרם קמח', '1 כף שמרים'])],
  'ט"ו בשבט': [make('עוגת תמרים לט"ו בשבט', ['desserts'], ['2 כוסות קמח', '20 תמרים'])],
  פורים: [make('אוזני המן במילוי תמרים', ['holidays'], ['3 כוסות קמח', '1 כוס פרג'])],
  פסח: [make('מצה בריי', ['holidays'], ['4 מצות', '3 ביצים'], { occasions: ['pesach'] }), make('חרוסת תפוחים ותמרים', ['holidays'], ['3 תפוחים', '10 תמרים'])],
  מימונה: [make('מופלטות', ['holidays'], ['1 ק"ג קמח', '1 כף שמרים'])],
  'ל"ג בעומר': [make('קבב למדורה', ['holidays'], ['1 ק"ג בשר טחון'], { occasions: ['lag-baomer'] })],
  שבועות: [make('בלינצס גבינה', ['holidays'], ['1 כוס קמח', '500 גרם גבינה'])],
};
const forShabbat = [
  make('חלה לשבת', ['baking'], ['1 ק"ג קמח', '1 כף שמרים'], { occasions: ['shabbat'] }),
  make('דג חריימה', ['mains'], ['6 פרוסות דג'], { occasions: ['shabbat'] }),
  make('סלט חצילים', ['salads'], ['2 חצילים'], { occasions: ['shabbat'] }),
];
const everyday = [
  make('פסטה ברוטב עגבניות', ['mains'], ['500 גרם פסטה', '6 עגבניות']),
  make('שניצל', ['mains'], ['8 שניצלים', '2 כוסות פירורי לחם']),
  make('עוף בתנור', ['mains'], ['8 כרעי עוף']),
  make('קציצות', ['mains'], ['700 גרם בשר טחון', '1 בצל']),
  make('מרק עדשים', ['soups'], ['2 כוסות עדשים']),
  make('מרק ירקות', ['soups'], ['3 גזרים', '2 קישואים']),
  make('אורז', ['sides'], ['2 כוסות אורז']),
  make('פירה', ['sides'], ['1 ק"ג תפוחי אדמה', '50 גרם חמאה']),
  make('סלט קצוץ', ['salads'], ['4 מלפפונים', '4 עגבניות']),
  make('חביתת ירק', ['mains'], ['4 ביצים', '1 צרור פטרוזיליה']),
  make('עוגת שוקולד', ['desserts'], ['2 כוסות קמח', '½ כוס קקאו'], { favorite: true }),
  make('מוס שוקולד', ['desserts'], ['200 גרם שוקולד', '4 ביצים']),
];
const book = [...Object.values(HOLIDAY_DISHES).flat(), ...forShabbat, ...everyday];
const CHAMETZ = /קמח|שמרים|פסטה|פירורי לחם/;

/** החגים לפי לוח שנה מודפס: היום הראשון (שנכנס בערב שלפניו), והיום האחרון */
const day = (text: string) => {
  const [d, m, y] = text.split('.').map(Number);
  return new Date(2000 + y, m - 1, d);
};
const CALENDAR: [name: string, first: string, last: string][] = [
  ['ראש השנה', '12.9.26', '13.9.26'],
  ['סוכות', '26.9.26', '2.10.26'],
  ['חנוכה', '5.12.26', '12.12.26'],
  ['ט"ו בשבט', '23.1.27', '23.1.27'],
  ['פורים', '23.3.27', '23.3.27'],
  ['פסח', '22.4.27', '28.4.27'],
  ['מימונה', '29.4.27', '29.4.27'],
  ['ל"ג בעומר', '25.5.27', '25.5.27'],
  ['שבועות', '11.6.27', '11.6.27'],
  ['ראש השנה', '2.10.27', '3.10.27'],
  ['סוכות', '16.10.27', '22.10.27'],
];
const daysBetween = (a: Date, b: Date) => Math.round((Date.UTC(b.getFullYear(), b.getMonth(), b.getDate()) - Date.UTC(a.getFullYear(), a.getMonth(), a.getDate())) / 86_400_000);
/** כמה ימים עד החג הקרוב בשם הזה. 0: עכשיו. Infinity: נגמר, או לא השנה */
const until = (name: string, now: Date) =>
  Math.min(...CALENDAR.filter(([n]) => n === name).map(([, first, last]) => (daysBetween(now, day(last)) < 0 ? Infinity : Math.max(0, daysBetween(now, day(first))))));
const holidayOf = (r: Recipe) => Object.keys(HOLIDAY_DISHES).find((name) => HOLIDAY_DISHES[name].includes(r));

const days = Array.from({ length: 365 }, (_, i) => new Date(2026, 8, 1 + i));
const at = (d: Date, hour: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), hour);
/** כל הבדיקות עוברות על אותם ימים, ומספיק לחשב כל יום פעם אחת */
const known = new Map<number, ReturnType<typeof suggestForToday>>();
const top = (now: Date) => {
  const found = known.get(now.getTime()) ?? suggestForToday(book, { now });
  known.set(now.getTime(), found);
  return found;
};
const titles = (now: Date) => top(now).map((s) => s.recipe.title);
/** בוקר של כל יום, ובשישי ובשבת גם צהריים ולילה */
const moments = days.flatMap((d) => (d.getDay() >= 5 ? [9, 12, 22] : [9]).map((hour) => at(d, hour)));
const isKippur = (now: Date) => daysBetween(now, day('21.9.26')) === 0;

// מאות ימים. על מחשב עמוס זה לוקח יותר מחמש שניות, וזו לא בדיקת מהירות
describe('שנה שלמה של הצעות', { timeout: 30_000 }, () => {
  it('שלוש הצעות בכל יום, חוץ מיום כיפור', () => {
    for (const now of moments) expect(top(now), now.toString()).toHaveLength(isKippur(now) ? 0 : 3);
    expect(top(at(day('20.9.26'), 20))).toEqual([]); // כל נדרי
  });

  it('מאכל של חג לא מופיע יותר משלושה שבועות לפניו, ולא אחרי שנגמר', () => {
    for (const now of moments)
      for (const { recipe, reason } of top(now)) {
        const holiday = holidayOf(recipe);
        // בצהריים ובלילה של היום האחרון בודקים בנפרד
        if (holiday) expect(until(holiday, now), `${now}: ${recipe.title}`).toBeLessThanOrEqual(21);
        if (holiday && reason.startsWith('מתאים') && !reason.includes('שבת')) expect(until(holiday, now), `${now}: ${reason}`).toBeLessThanOrEqual(14);
      }
  });

  it('בכל חג, ומיום לפניו, יש ממנו משהו בין שלוש ההצעות, ושאר ההצעות מתחלפות', () => {
    for (const [name, first, last] of CALENDAR.filter(([, first]) => day(first) < days[364])) {
      const length = daysBetween(day(first), day(last)) + 1;
      const from = name === 'מימונה' ? 0 : -1; // לפני המימונה עוד פסח
      const others: string[] = [];
      for (let i = from; i < length; i++) {
        const now = at(new Date(day(first).getFullYear(), day(first).getMonth(), day(first).getDate() + i), 9);
        const names = titles(now);
        expect(HOLIDAY_DISHES[name].some((r) => names.includes(r.title)), `${name}, ${now}: ${names}`).toBe(true);
        others.push(...names.filter((title) => !HOLIDAY_DISHES[name].some((r) => r.title === title)));
      }
      if (length >= 7) expect(new Set(others).size, `${name}: ${others}`).toBeGreaterThanOrEqual(5);
    }
  });

  it('בפסח, ומיומיים לפניו, אין חמץ', () => {
    for (const now of moments.filter((d) => until('פסח', d) <= 2))
      for (const { recipe } of top(now)) expect(recipe.ingredients.join(' '), `${now}: ${recipe.title}`).not.toMatch(CHAMETZ);
  });

  it('"מתאים לשבת" רק בחמישי ובשישי, ורק עד שהיא נכנסת', () => {
    let fridays = 0;
    for (const now of moments) {
      const said = top(now).some((s) => s.reason === 'מתאים לשבת');
      if (now.getDay() < 4 || now.getDay() === 6 || now.getHours() === 22) expect(said, now.toString()).toBe(false);
      if (now.getDay() === 5 && now.getHours() === 12 && said) fridays++;
    }
    expect(fridays).toBeGreaterThan(35);
    // "חלה לשבת" היא גם לא ההצעה הראשונה באמצע השבוע ובשבת עצמה
    for (const now of moments) if (now.getDay() < 4 || now.getDay() === 6 || now.getHours() === 22) expect(titles(now)[0], now.toString()).not.toBe('חלה לשבת');
  });

  it('ימים שונים, הצעות שונות', () => {
    for (let i = 1; i < days.length; i++) expect(titles(at(days[i], 9)), days[i].toString()).not.toEqual(isKippur(days[i]) ? null : titles(at(days[i - 1], 9)));
    const firsts = days.map((d) => titles(at(d, 9))[0]).filter(Boolean);
    for (let i = 0; i + 7 <= firsts.length; i++) expect(new Set(firsts.slice(i, i + 7)).size, `${days[i]}`).toBeGreaterThanOrEqual(4);
  });
});

describe('כשהחג יוצא', () => {
  const reasons = (now: Date) => suggestForToday(book, { now, limit: 99 }).map((s) => s.reason);
  it('בערב שבו פסח יוצא מתחילה המימונה', () => {
    const last = day('28.4.27');
    expect(reasons(at(last, 15))).toContain('מתאים לפסח');
    expect(titles(at(last, 15))).not.toContain('מופלטות');
    for (const now of [at(last, 21), at(day('29.4.27'), 9), at(day('29.4.27'), 17)]) {
      expect(reasons(now), now.toString()).not.toContain('מתאים לפסח');
      expect(top(now).map((s) => [s.recipe.title, s.reason]), now.toString()).toContainEqual(['מופלטות', 'מתאים למימונה']);
    }
    expect(titles(at(day('30.4.27'), 9))).not.toContain('מופלטות');
  });
  it('כשפסח יוצא בערב שבת חוגגים את המימונה במוצאי שבת', () => {
    // תשפ"ב: שביעי של פסח היה ביום שישי, 22 באפריל 2022
    expect(titles(new Date(2022, 3, 22, 22))).not.toContain('מופלטות');
    expect(titles(new Date(2022, 3, 23, 11))).not.toContain('מופלטות');
    expect(titles(new Date(2022, 3, 23, 22))).toContain('מופלטות');
    expect(titles(new Date(2022, 3, 24, 10))).toContain('מופלטות');
  });
  it('ביום האחרון של חנוכה עוד מציעים סופגניות, ובערב כבר לא', () => {
    expect(titles(new Date(2026, 11, 12, 9))).toContain('סופגניות');
    expect(titles(new Date(2026, 11, 12, 22))).not.toContain('סופגניות');
  });
});

describe('בחג עצמו', () => {
  it('מה שבושל אתמול לא חוזר מיד, גם אם זה מאכל של החג', () => {
    const now = new Date(2026, 11, 8, 9);
    const cooked = book.map((r) => (r.title === 'סופגניות' ? { ...r, lastCooked: now.getTime() - 86_400_000 } : r));
    expect(suggestForToday(cooked, { now }).map((s) => s.recipe.title)).not.toContain('סופגניות');
  });
  it('מאכל של חג נמוך מחוץ לעונה, אבל לא נעלם מההצעות', () => {
    const june = suggestForToday(book, { now: new Date(2027, 5, 21, 9), limit: 99 }).map((s) => s.recipe.title);
    expect(june).toHaveLength(book.length);
    expect(june.indexOf('סופגניות')).toBeGreaterThan(everyday.length);
  });
});
