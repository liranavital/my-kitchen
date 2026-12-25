import { describe, expect, it } from 'vitest';
import { inKitchen } from './measure';
import { parseIngredient, writeAmount } from './scale';
import { ratio, type Kind } from './units';

/** הכמות כמו שהיא תיכתב לידה, עם יחידה ובלי שם */
const say = (qty: number, unit: string) => writeAmount(qty, unit, '').trim();

const table = (unit: string, cases: [number, string][]) => {
  for (const [qty, expected] of cases) expect(say(qty, unit), `${qty} ${unit}`).toBe(expected);
};

describe('כמויות שאפשר למדוד במטבח', () => {
  it('כוסות: רבעים ושלישים, והשאר בכפות', () => {
    table('כוס', [
      [1, '1 כוס'], [0.25, '¼ כוס'], [1 / 3, '⅓ כוס'], [2.5, '2½ כוסות'], [1 + 2 / 3, '1⅔ כוסות'],
      [1 / 8, '2 כפות'], [3 / 8, '6 כפות'], [0.4, '6 כפות'], [0.1, '1½ כפות'], [1 / 6, '2½ כפות'],
      [1.125, 'כוס ו-2 כפות'], [0.6, '½ כוס ו-2 כפות'], [1.875, '1¾ כוסות ו-2 כפות'], [1.0625, 'כוס וכף'], [2.125, '2 כוסות ו-2 כפות'],
      // פחות מכף: כפיות
      [1 / 32, '½ כף'], [1 / 64, '¾ כפית'],
    ]);
  });
  it('כפות: שלמות וחצאים, והשאר בכפיות', () => {
    table('כף', [
      [3, '3 כפות'], [1.5, '1½ כפות'], [0.5, '½ כף'],
      [0.25, '¾ כפית'], [1 / 3, '1 כפית'], [2 / 3, '2 כפיות'], [0.75, '2¼ כפיות'],
      [1.25, 'כף ו-¾ כפית'], [2.25, '2 כפות ו-¾ כפית'], [1.75, '1½ כפות ו-¾ כפית'],
      // כל כך קרוב לחצי, שאין הבדל
      [2.4, '2½ כפות'], [5.25, '5 כפות'],
    ]);
  });
  it('כפיות: רבעים, ומה שביניהם במילים', () => {
    table('כפית', [
      [1, '1 כפית'], [0.75, '¾ כפית'], [2.25, '2¼ כפיות'],
      [3 / 8, 'קצת פחות מ-½ כפית'], [0.2, 'קצת פחות מ-¼ כפית'], [0.3, 'קצת יותר מ-¼ כפית'], [0.9, 'קצת פחות מכפית'], [1.125, 'קצת יותר מכפית'],
      [1 / 8, 'קורט'], [0.02, 'קורט'],
    ]);
  });
  it('גרם ומ"ל: מספרים עגולים. קילו וליטר: רבעים, והשאר בגרם', () => {
    table('גרם', [[375, '375 גרם'], [262.5, '265 גרם'], [333.3, '335 גרם'], [37.5, '38 גרם'], [2.5, '2½ גרם'], [1500, '1,500 גרם']]);
    table('מ"ל', [[187.5, '190 מ"ל'], [500, '500 מ"ל']]);
    table('ק"ג', [[1.5, '1½ ק"ג'], [0.75, '¾ ק"ג'], [0.375, '375 גרם'], [1.2, '1 ק"ג ו-200 גרם'], [2.625, '2 ק"ג ו-625 גרם']]);
    table('קילו', [[1.2, 'קילו ו-200 גרם'], [2, '2 קילו'], [0.1, '100 גרם']]);
    table('ליטר', [[0.5, '½ ליטר'], [1.2, 'ליטר ו-200 מ"ל'], [0.4, '400 מ"ל']]);
  });
  it('דברים שסופרים: השבר הקרוב, ואם הוא רחוק אומרים את זה', () => {
    table('ביצה', [[1.5, '1½ ביצים'], [6, '6 ביצים'], [0.5, '½ ביצה'], [8.75, '9 ביצים'], [10.5, '11 ביצים']]);
    table('כרוב', [[1 / 3, '⅓ כרוב'], [0.375, 'קצת יותר מ-⅓ כרוב'], [0.4, 'קצת יותר מ-⅓ כרוב'], [0.875, 'קצת פחות מ-1 כרוב'], [1.125, 'קצת יותר מ-1 כרוב'], [0.125, '⅛ כרוב']]);
    table('שקית', [[0.5, '½ שקית'], [1.5, '1½ שקיות'], [0.875, 'קצת פחות משקית']]);
  });
});

describe('כל כמות שהיא', () => {
  const KINDS: [Kind, string][] = [['cup', 'כוס'], ['tbsp', 'כף'], ['tsp', 'כפית'], ['kilo', 'ק"ג'], ['gram', 'גרם'], ['liter', 'ליטר'], ['ml', 'מ"ל'], ['pack', 'חבילה'], ['count', '']];
  const amounts = Array.from({ length: 1500 }, (_, i) => (i + 1) / 97);

  it('קרובה לכמות המדויקת, או אומרת שהיא רק בערך', () => {
    for (const [kind] of KINDS)
      for (const qty of amounts) {
        const { hedge, parts } = inKitchen(qty, kind);
        const why = `${qty} ${kind}`;
        if (!parts.length) {
          expect(qty * ratio(kind, 'tsp')!, why).toBeLessThanOrEqual(0.15);
          continue;
        }
        const shown = parts.reduce((sum, p) => sum + p.n * (p.kind === kind ? 1 : ratio(p.kind, kind)!), 0);
        expect(Math.min(...parts.map((p) => p.n)), why).toBeGreaterThan(0);
        if (hedge) expect(hedge.includes('יותר'), why).toBe(qty > shown);
        // כמה גרמים בודדים, או שמינית של בצל: אין מידה קטנה יותר
        else if (qty >= (kind === 'gram' || kind === 'ml' ? 4 : 0.25)) expect(Math.abs(shown - qty) / qty, why).toBeLessThanOrEqual(0.071);
      }
  });
  it('נקראת בחזרה לאותה כמות, בלי נקודה עשרונית', () => {
    for (const [kind, unit] of KINDS)
      for (const qty of amounts) {
        const text = writeAmount(qty, unit, 'תות');
        expect(text).not.toMatch(/\d\.\d|(^|\s)0/);
        const { parts } = inKitchen(qty, kind);
        if (!parts.length) continue;
        const shown = parts.reduce((sum, p) => sum + p.n * (p.kind === parts[0].kind ? 1 : ratio(p.kind, parts[0].kind)!), 0);
        expect(parseIngredient(text).qty, text).toBeCloseTo(shown, 6);
      }
  });
});
