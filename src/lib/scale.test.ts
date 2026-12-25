import { describe, expect, it } from 'vitest';
import { COLLECTION } from '../data/recipes';
import { formatQuantity, parseIngredient, scaleIngredient, scaleIngredients, servingsFactor, splitAtAmount } from './scale';
import { ratio } from './units';

describe('formatQuantity', () => {
  it('formats whole numbers and nice fractions', () => {
    expect(formatQuantity(2)).toBe('2');
    expect(formatQuantity(0.5)).toBe('½');
    expect(formatQuantity(1.5)).toBe('1½');
    expect(formatQuantity(0.25)).toBe('¼');
    expect(formatQuantity(1 / 3)).toBe('⅓');
    expect(formatQuantity(2 / 3)).toBe('⅔');
    expect(formatQuantity(2.75)).toBe('2¾');
  });
  it('rounds awkward values sensibly', () => {
    expect(formatQuantity(1.2)).toBe('1.2');
    expect(formatQuantity(333.333)).toBe('333');
    expect(formatQuantity(12.4)).toBe('12');
    expect(formatQuantity(2.98)).toBe('3');
    expect(formatQuantity(0)).toBe('0');
  });
});

describe('parseIngredient', () => {
  it('parses integers, decimals, fractions and mixed numbers', () => {
    expect(parseIngredient('2 כוסות קמח')).toMatchObject({ qty: 2, rest: 'כוסות קמח' });
    expect(parseIngredient('1.5 ק"ג עוף')).toMatchObject({ qty: 1.5, rest: 'ק"ג עוף' });
    expect(parseIngredient('1/2 כפית מלח')).toMatchObject({ qty: 0.5, rest: 'כפית מלח' });
    expect(parseIngredient('1 1/2 כוסות מים')).toMatchObject({ qty: 1.5 });
    expect(parseIngredient('½ כוס סוכר')).toMatchObject({ qty: 0.5, rest: 'כוס סוכר' });
    expect(parseIngredient('1¾ כוסות מים')).toMatchObject({ qty: 1.75 });
  });
  it('parses ranges and approximate prefix', () => {
    expect(parseIngredient('3-4 עגבניות')).toMatchObject({ qty: 3, qtyMax: 4, rest: 'עגבניות' });
    expect(parseIngredient('כ-2 כוסות ציר')).toMatchObject({ qty: 2, prefix: 'כ-' });
  });
  it('parses Hebrew quantity words', () => {
    expect(parseIngredient('חצי כוס שמן')).toMatchObject({ qty: 0.5, rest: 'כוס שמן' });
    expect(parseIngredient('שתי ביצים')).toMatchObject({ qty: 2, rest: 'ביצים' });
    expect(parseIngredient('כוס וחצי סוכר')).toMatchObject({ qty: 1.5, rest: 'כוס סוכר' });
    expect(parseIngredient('2 וחצי כוסות קמח')).toMatchObject({ qty: 2.5, rest: 'כוסות קמח' });
    expect(parseIngredient('ביצה אחת')).toMatchObject({ qty: 1, rest: 'ביצה' });
  });
  it('does not invent quantities', () => {
    expect(parseIngredient('מלח ופלפל לפי הטעם').qty).toBeNull();
    expect(parseIngredient('חציל גדול').qty).toBeNull(); // "חצי" is a prefix of the word, not a quantity
    expect(parseIngredient('שמיר קצוץ').qty).toBeNull();
    expect(parseIngredient('לבצק:').isHeader).toBe(true);
  });
});

describe('scaleIngredient', () => {
  it('returns the original line unchanged at factor 1', () => {
    expect(scaleIngredient('חצי כוס שמן', 1)).toBe('חצי כוס שמן');
  });
  it('doubles and halves quantities', () => {
    expect(scaleIngredient('2 כוסות קמח', 2)).toBe('4 כוסות קמח');
    expect(scaleIngredient('3 ביצים', 0.5)).toBe('1½ ביצים');
    expect(scaleIngredient('1/2 כפית מלח', 2)).toBe('1 כפית מלח');
    expect(scaleIngredient('250 גרם חמאה', 1.5)).toBe('375 גרם חמאה');
    expect(scaleIngredient('3-4 עגבניות', 2)).toBe('6-8 עגבניות');
    expect(scaleIngredient('כ-2 כוסות ציר', 0.5)).toBe('כ-1 כוס ציר');
  });
  it('fixes singular / plural of the unit', () => {
    expect(scaleIngredient('חצי כוס סוכר', 4)).toBe('2 כוסות סוכר');
    expect(scaleIngredient('2 כוסות קמח', 0.5)).toBe('1 כוס קמח');
    expect(scaleIngredient('1 כף שמן', 3)).toBe('3 כפות שמן');
    expect(scaleIngredient('ביצה אחת', 2)).toBe('2 ביצים');
    expect(scaleIngredient('4 שיני שום', 0.25)).toBe('1 שן שום');
    expect(scaleIngredient('כוס וחצי סוכר', 2)).toBe('3 כוסות סוכר');
  });
  it('leaves lines without quantities and headers alone', () => {
    expect(scaleIngredient('מלח לפי הטעם', 2)).toBe('מלח לפי הטעם');
    expect(scaleIngredient('לציפוי:', 3)).toBe('לציפוי:');
  });
  it('scales a whole list', () => {
    expect(scaleIngredients(['1 ק"ג קמח', 'לבצק:', '2 ביצים'], 0.5)).toEqual(['½ ק"ג קמח', 'לבצק:', '1 ביצה']);
  });
});

describe('servingsFactor', () => {
  it('computes the ratio and guards bad input', () => {
    expect(servingsFactor(4, 8)).toBe(2);
    expect(servingsFactor(4, 2)).toBe(0.5);
    expect(servingsFactor(0, 4)).toBe(1);
    expect(servingsFactor(4, 0)).toBe(1);
  });
});

/** שורות כמו שכותבים בבית, ומה יוצא מהן כפול ובחצי */
describe('שורות של מטבח אמיתי', () => {
  const check = (cases: [line: string, doubled: string, halved: string][]) => {
    for (const [line, doubled, halved] of cases) {
      expect(scaleIngredient(line, 2), `${line} ×2`).toBe(doubled);
      expect(scaleIngredient(line, 0.5), `${line} ×½`).toBe(halved);
    }
  };

  it('יחידה בלי מספר היא אחת', () => {
    check([
      ['כוס סוכר', '2 כוסות סוכר', '½ כוס סוכר'],
      ['כפית מלח', '2 כפיות מלח', '½ כפית מלח'],
      ['קילו תפוחי אדמה', '2 קילו תפוחי אדמה', '½ קילו תפוחי אדמה'],
      ['חבילת שמרים', '2 חבילות שמרים', '½ חבילת שמרים'],
      ['שן שום', '2 שיני שום', '½ שן שום'],
      ['כף אחת דבש', '2 כפות דבש', '½ כף דבש'],
      ['בצל גדול אחד', '2 בצלים גדולים', '½ בצל גדול'],
      ['תפוח אדמה אחד', '2 תפוחי אדמה', '½ תפוח אדמה'],
    ]);
  });
  it('מצרך שסופרים, ביחיד ובלי מספר, הוא אחד', () => {
    check([
      ['ביצה', '2 ביצים', '½ ביצה'],
      ['בצל גדול קצוץ', '2 בצלים גדולים קצוצים', '½ בצל גדול קצוץ'],
      ['תפוח אדמה, קלוף', '2 תפוחי אדמה, קלופים', '½ תפוח אדמה, קלוף'],
      ['פלפל אדום', '2 פלפלים אדומים', '½ פלפל אדום'],
      ['שורש סלרי', '2 שורשי סלרי', '½ שורש סלרי'],
      ['מקל קינמון', '2 מקלות קינמון', '½ מקל קינמון'],
      ['ביצה להברשה', '2 ביצים להברשה', '½ ביצה להברשה'],
      ['ביצה או שתיים', '2-4 ביצים', '½-1 ביצה'],
    ]);
  });
  it('שורות שהבודק מצא', () => {
    const doubled: [string, string][] = [
      ['2 כוסות וחצי קמח', '5 כוסות קמח'],
      ['3 ושליש כוסות סוכר', '6⅔ כוסות סוכר'],
      ['1 ו-1/2 כוסות חלב', '3 כוסות חלב'],
      ['3 עד 4 שיני שום', '6 עד 8 שיני שום'],
      ['1,000 גרם קמח', '2,000 גרם קמח'],
      ['2,5 כוסות מים', '5 כוסות מים'],
      ['אחת עשרה ביצים', '22 ביצים'],
      ['2 ביצים + חלמון', '4 ביצים + 2 חלמונים'],
      ['כף שמן', '2 כפות שמן'],
      ['קילו קמח', '2 קילו קמח'],
      ['חבילת חמאה', '2 חבילות חמאה'],
      ['קמח - 2 כוסות', 'קמח - 4 כוסות'],
      ['מלח לפי הטעם', 'מלח לפי הטעם'],
    ];
    for (const [line, expected] of doubled) expect(scaleIngredient(line, 2), line).toBe(expected);
  });
  it('מספר או פלוס שלא הבנו: השורה כולה נשארת, ולא משתנה רק בחציה', () => {
    for (const line of ['2 בצלים 3 גזרים', '2 xl 3 ביצים', '2 כוסות קמח + שמנת', '3 ביצים (בערך 2 גדולות 1 קטנה)']) expect(scaleIngredient(line, 2), line).toBe(line);
    check([
      ['2 כפות שמן + קצת לטיגון', '4 כפות שמן + קצת לטיגון', '1 כף שמן + קצת לטיגון'],
      ['4 נתחי סלמון, 150 גרם כל אחד', '8 נתחי סלמון, 150 גרם כל אחד', '2 נתחי סלמון, 150 גרם כל אחד'],
      ['2 פחיות טונה 160 גרם', '4 פחיות טונה 160 גרם', '1 פחית טונה 160 גרם'],
      ['1. 2 כוסות קמח', '1. 4 כוסות קמח', '1. 1 כוס קמח'],
      ['2 ביצים מידה 4', '4 ביצים מידה 4', '1 ביצה מידה 4'],
    ]);
  });
  it('שבר שבא אחרי היחידה', () => {
    check([
      ['2 כוסות וחצי קמח', '5 כוסות קמח', '1¼ כוסות קמח'],
      ['שתי כוסות ורבע חלב', '4½ כוסות חלב', 'כוס ו-2 כפות חלב'],
      ['כוס ושליש מים', '2⅔ כוסות מים', '⅔ כוס מים'],
      ['כוס ושלושת רבעי קמח', '3½ כוסות קמח', '¾ כוס ו-2 כפות קמח'],
      ['כוס אחת וחצי סוכר', '3 כוסות סוכר', '¾ כוס סוכר'],
      ['קילו וחצי עוף', '3 קילו עוף', '¾ קילו עוף'],
      ['לימון וחצי', '3 לימונים', 'בערך 1 לימון'],
    ]);
  });
  it('טווח, בכל דרך שכותבים אותו', () => {
    for (const line of ['2-3 שיני שום', '2 - 3 שיני שום', '2–3 שיני שום', '2 או 3 שיני שום', 'שתיים-שלוש שיני שום', 'שתיים שלוש שיני שום'])
      check([[line, '4-6 שיני שום', '1-2 שיני שום']]);
    check([
      ['2 עד 3 שיני שום', '4 עד 6 שיני שום', '1 עד 2 שיני שום'],
      ['כף או שתיים סוכר', '2-4 כפות סוכר', '½-1 כף סוכר'],
      ['חצי עד שלושת רבעי כוס מים', '1 עד 1½ כוסות מים', '¼ עד ⅓ כוס מים'],
      ['כוס עד כוס וחצי מים', '2 עד 3 כוסות מים', '½ עד ¾ כוס מים'],
    ]);
  });
  it('"בערך" נשאר בערך', () => {
    check([
      ['כחצי כוס מים', 'כ-1 כוס מים', 'כ-¼ כוס מים'],
      ['כשתי כפות שמן', 'כ-4 כפות שמן', 'כ-1 כף שמן'],
      ['כ 3 כוסות קמח', 'כ-6 כוסות קמח', 'כ-1½ כוסות קמח'],
      ['בערך 2 כוסות מים', 'בערך 4 כוסות מים', 'בערך 1 כוס מים'],
    ]);
  });
  it('הכמות אחרי שם המצרך', () => {
    check([
      ['קמח - 2 כוסות', 'קמח - 4 כוסות', 'קמח - 1 כוס'],
      ['סוכר: 3 כפות', 'סוכר: 6 כפות', 'סוכר: 1½ כפות'],
      ['שמן חצי כוס', 'שמן 1 כוס', 'שמן ¼ כוס'],
      ['ביצים 3', 'ביצים 6', 'ביצים 1½'],
    ]);
  });
  it('כמה כמויות בשורה אחת גדלות יחד', () => {
    check([
      ['2 כוסות + 2 כפות קמח', '4¼ כוסות קמח', 'כוס וכף קמח'],
      ['כוס ו-2 כפות סוכר', '2¼ כוסות סוכר', '½ כוס וכף סוכר'],
      ['4 ביצים + חלמון אחד', '8 ביצים + 2 חלמונים', '2 ביצים + ½ חלמון'],
      ['2 כפות שמן או 30 גרם חמאה', '4 כפות שמן או 60 גרם חמאה', '1 כף שמן או 15 גרם חמאה'],
      ['3 כפות שמן זית ועוד 2 כפות לטיגון', '6 כפות שמן זית ועוד 4 כפות לטיגון', '1½ כפות שמן זית ועוד 1 כף לטיגון'],
      ['מיץ מחצי לימון', 'מיץ מ-1 לימון', 'מיץ מ-¼ לימון'],
      ['1 עוף שלם חתוך ל-8 חלקים (או 1.5 ק"ג כרעיים)', '2 עופות שלמים חתוכים ל-8 חלקים (או 3 ק"ג כרעיים)', '½ עוף שלם חתוך ל-8 חלקים (או ¾ ק"ג כרעיים)'],
    ]);
  });
  it('בסוגריים: המשקל של כל קופסה נשאר, והכמות עצמה גדלה', () => {
    check([
      ['2 קופסאות טונה (160 גרם)', '4 קופסאות טונה (160 גרם)', '1 קופסת טונה (160 גרם)'],
      ['1 כוס (200 גרם) סוכר', '2 כוסות (400 גרם) סוכר', '½ כוס (100 גרם) סוכר'],
      ['חצי חבילה חמאה (100 גרם)', '1 חבילה חמאה (200 גרם)', '¼ חבילה חמאה (50 גרם)'],
      ['200 גרם חמאה (חבילה)', '400 גרם חמאה (2 חבילות)', '100 גרם חמאה (½ חבילה)'],
    ]);
  });
  it('מספר שהוא לא כמות לא משתנה', () => {
    for (const line of ['7% שמנת', 'קמח תופח 70%', 'מלח', 'קורט מלח', 'פלפל', 'פלפל שחור', 'פלפל אדום מתוק', 'בצל ירוק', 'עוף טחון', 'שמן לטיגון', 'מים לפי הצורך', 'תבנית 26', 'לבצק:'])
      expect(scaleIngredient(line, 2), line).toBe(line);
    expect(scaleIngredient('250 גרם גבינה לבנה 5%', 2)).toBe('500 גרם גבינה לבנה 5%');
  });
  it('מה שחושב פעם אחת אפשר לקרוא שוב: "כוס ו-2 כפות" היא כמות אחת', () => {
    expect(parseIngredient('כוס ו-2 כפות סוכר')).toMatchObject({ qty: 1.125, kind: 'cup', rest: 'כוס סוכר' });
    expect(parseIngredient('קצת פחות מ-½ כפית מלח')).toMatchObject({ qty: 0.5, kind: 'tsp' });
    expect(parseIngredient('קצת יותר מכפית מלח')).toMatchObject({ qty: 1, kind: 'tsp' });
    expect(parseIngredient('1 ק"ג ו-200 גרם עוף').qty).toBeCloseTo(1.2, 6);
  });
});

describe('splitAtAmount', () => {
  it('מוצא את מה שצריך להדגיש, בלי לשנות אף אות', () => {
    const cases: [string, string | null][] = [
      ['2 כוסות קמח', '2'], ['כוס וחצי קמח', 'כוס וחצי'], ['כוס ו-2 כפות סוכר', 'כוס ו-2 כפות'], ['קמח - 2 כוסות', '2'],
      ['כ-3 ביצים', 'כ-3'], ['2-3 שיני שום', '2-3'], ['מלח לפי הטעם', null], ['לבצק:', null],
    ];
    for (const [line, amount] of cases) {
      const parts = splitAtAmount(line);
      expect(parts?.[1] ?? null, line).toBe(amount);
      if (parts) expect(parts.join('')).toBe(line);
    }
  });
});

describe('כל מתכוני האפליקציה, בכל מספר מנות', () => {
  const lines = [...new Set(COLLECTION.flatMap((r) => r.ingredients))];

  it('אין נקודה עשרונית, והכמות הכתובה קרובה לכמות המדויקת', () => {
    expect(lines.length).toBeGreaterThan(80);
    for (const line of lines)
      for (const factor of [0.25, 0.5, 0.75, 1.5, 1.75, 2, 3]) {
        const text = scaleIngredient(line, factor);
        const why = `${line} ×${factor} = ${text}`;
        expect(text, why).not.toMatch(/\d\.\d|NaN|undefined| 0 |  /);
        const before = parseIngredient(line);
        if (before.qty === null) {
          expect(parseIngredient(text).qty, why).toBeNull();
          continue;
        }
        const after = parseIngredient(text);
        const exact = before.qty * factor;
        if (after.qty === null) {
          expect(text, why).toMatch(/^קורט /);
          expect(exact * ratio(before.kind!, 'tsp')!, why).toBeLessThanOrEqual(0.15);
          continue;
        }
        const written = after.qty * (after.kind === before.kind ? 1 : ratio(after.kind!, before.kind!)!);
        // דברים שסופרים מתעגלים לשלם או לחצי
        if (after.prefix.startsWith('בערך')) expect(Math.abs(written - exact), why).toBeLessThanOrEqual(0.5);
        else if (after.prefix.startsWith('פחות')) expect(exact, why).toBeLessThan(written);
        else if (after.prefix.startsWith('קצת יותר')) expect(exact, why).toBeGreaterThan(written);
        else if (after.prefix.startsWith('קצת פחות')) expect(exact, why).toBeLessThan(written);
        else expect(Math.abs(written - exact) / exact, why).toBeLessThanOrEqual(0.07);
      }
  });
  it('7 מנות במקום 4, כפול וחצי: עברית נקייה', () => {
    const cases: [line: string, seven: string, doubled: string, halved: string][] = [
      ['1 בצל בינוני קצוץ', 'בערך 2 בצלים בינוניים קצוצים', '2 בצלים בינוניים קצוצים', '½ בצל בינוני קצוץ'],
      ['1 פלפל אדום חתוך לרצועות', 'בערך 2 פלפלים אדומים חתוכים לרצועות', '2 פלפלים אדומים חתוכים לרצועות', '½ פלפל אדום חתוך לרצועות'],
      ['6 עגבניות בשלות מאוד, מגוררות', 'בערך 11 עגבניות בשלות מאוד, מגוררות', '12 עגבניות בשלות מאוד, מגוררות', '3 עגבניות בשלות מאוד, מגוררות'],
      ['6 ביצים', 'בערך 11 ביצים', '12 ביצים', '3 ביצים'],
      ['½ כפית סוכר', 'קצת פחות מכפית סוכר', '1 כפית סוכר', '¼ כפית סוכר'],
      ['¼ כוס פטרוזיליה קצוצה', '7 כפות פטרוזיליה קצוצה', '½ כוס פטרוזיליה קצוצה', '2 כפות פטרוזיליה קצוצה'],
      ['1½ כוסות סוכר', '2⅔ כוסות סוכר', '3 כוסות סוכר', '¾ כוס סוכר'],
      ['3 שיני שום כתושות', 'בערך 5 שיני שום כתושות', '6 שיני שום כתושות', 'בערך 2 שיני שום כתושות'],
      ['1 ביצה טרופה', 'בערך 2 ביצים טרופות', '2 ביצים טרופות', '½ ביצה טרופה'],
      ['1 כרוב לבן קטן', 'בערך 2 כרובים לבנים קטנים', '2 כרובים לבנים קטנים', '½ כרוב לבן קטן'],
      ['1 קילו תפוחי אדמה', '1¾ קילו תפוחי אדמה', '2 קילו תפוחי אדמה', '½ קילו תפוחי אדמה'],
    ];
    for (const [line, seven, doubled, halved] of cases) {
      expect(lines, line).toContain(line);
      expect([7 / 4, 2, 1 / 2].map((f) => scaleIngredient(line, f)), line).toEqual([seven, doubled, halved]);
    }
  });
  it('השם והתואר שאחריו תמיד מסכימים ביניהם', () => {
    const one = /(?:^| )(?:בצל|פלפל|ביצה|עגבנייה|גזר|לימון|חציל|כרוב|קישוא|שן שום) (?:\S+(?:ים|ות))(?= |$|,)/;
    const many = /(?:^| )(?:בצלים|פלפלים|ביצים|עגבניות|גזרים|לימונים|חצילים|כרובים|קישואים|שיני שום) (?!דק$|להגשה)(?:\S*(?:ול|ון|וץ|וף|וס|וש|ום|ני|לם|ורר|ה))(?= |$|,)/;
    for (const line of lines)
      for (const factor of [0.5, 1.75, 2]) {
        const text = scaleIngredient(line, factor);
        expect(text).not.toMatch(one);
        expect(text).not.toMatch(many);
      }
  });
  it('בלי שינוי במנות השורה נשארת כמו שנכתבה', () => {
    for (const line of lines) expect(scaleIngredient(line, 1)).toBe(line);
  });
});

describe('כל צירוף של מספר, יחידה ושם', () => {
  const NUMBERS = ['1', '2', '12', '250', '1,000', '1.5', '½', '1½', '1 1/2', '2-3', '2 עד 3', 'חצי', 'שלושת רבעי', 'שתים עשרה', 'כ-2', 'קורט', ''];
  const UNITS = ['כוס', 'כפות', 'כפית', 'גרם', 'ק"ג', 'מ"ל', 'שיני', 'חבילות', 'צרור', '', 'כוס וחצי', 'כוס ו-2 כפות'];
  const NAMES = ['קמח', 'ביצים', 'ביצה', 'בצלים גדולים', 'שמנת מתוקה 38%', 'חמאה (100 גרם)', 'עוף חתוך ל-8 חלקים', 'קמח + קצת לקימוח', 'בצק עלים 400 גרם'];

  it('תמיד משהו שאפשר למדוד, ושום מילה לא נעלמת', () => {
    for (const number of NUMBERS)
      for (const unit of UNITS)
        for (const name of NAMES) {
          const line = [number, unit, name].filter(Boolean).join(' ');
          expect(scaleIngredient(line, 1)).toBe(line);
          for (const factor of [0.5, 7 / 4, 3]) {
            const scaled = scaleIngredient(line, factor);
            const what = `${line} ×${factor}: ${scaled}`;
            if (scaled !== line) expect(scaled, what).not.toMatch(/\d\.\d|NaN|undefined|(^|\s)0(\s|$)/);
            for (const word of ['38%', 'ל-8 חלקים', 'לקימוח']) if (line.includes(word)) expect(scaled, what).toContain(word);
          }
          expect((splitAtAmount(line) ?? [line]).join('')).toBe(line);
        }
  });
});

it('פסקה ענקית שהודבקה בשדה של מצרך נשארת כמו שהיא, ומיד', () => {
  const story = 'ואז מוסיפים 2 כוסות קמח ומערבבים היטב, '.repeat(500);
  const start = performance.now();
  expect(scaleIngredient(story, 2)).toBe(story);
  expect(performance.now() - start).toBeLessThan(200);
});
