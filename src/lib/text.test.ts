import { describe, expect, it } from 'vitest';
import { caretInField, forTime, fromField, keepNumbers, splitFractions, toField } from './text';

describe('keepNumbers', () => {
  it('ties a range and its unit together', () => {
    expect(keepNumbers('אופים 6-8 דקות')).toBe('אופים 6\u2060-\u20608\u00a0דקות');
    expect(keepNumbers('½ כוס')).toBe('½\u00a0כוס');
    expect(keepNumbers('⅛ כפית')).toBe('⅛\u00a0כפית');
  });
  it('leaves other text as is', () => {
    expect(keepNumbers('מערבבים היטב - ומגישים')).toBe('מערבבים היטב - ומגישים');
  });
});

it('forTime: מקף רק לפני מספר', () => {
  expect(['20 דקות', 'שעה וחצי', 'חצי שעה'].map(forTime)).toEqual(['ל-20 דקות', 'לשעה וחצי', 'לחצי שעה']);
});

it('splitFractions: רק מספרים שהשבר בהם היה מתהפך', () => {
  const found = (text: string) => splitFractions(keepNumbers(text)).filter((_, i) => i % 2).map((s) => s.replaceAll('\u2060', ''));
  expect(found('3½ כוסות מים, ו-1-1½ כפות סוכר')).toEqual(['3½', '1-1½']);
  expect(found('½-1 כפית, או 1½–2')).toEqual(['½-1', '1½–2']);
  expect(found('½ כוס, 6-8 דקות ב-180 מעלות, 2.5 ק"ג')).toEqual([]);
  expect(splitFractions('בלי כמות')).toEqual(['בלי כמות']);
});

describe('שברים בתוך שדה כתיבה', () => {
  it('הסימנים הנסתרים רק סביב שבר שצמוד למספר, ואף פעם לא נשארים בטקסט', () => {
    expect(toField('1½ כוסות, ½ כפית, 2 ביצים')).toBe('1\u200e½\u200e כוסות, ½ כפית, 2 ביצים');
    expect(fromField(toField('1½ כוסות'), 0, '').text).toBe('1½ כוסות');
  });

  it('הדבקה של אותו טקסט בדיוק לא מוחקת כלום', () => {
    expect(fromField('1½ כוסות', 8, '1½ כוסות')).toEqual({ text: '1½ כוסות', caret: 8 });
  });

  it('כל הקלדה ומחיקה נותנות בדיוק מה ששדה רגיל היה נותן', () => {
    let seed = 7;
    const random = (n: number) => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) % n;
    const LETTERS = ['1', '2', '½', '¾', ' ', 'כ', '-'];
    for (let round = 0; round < 200; round++) {
      let [text, at] = ['1½ כוס', 0];
      for (let step = 0; step < 30; step++) {
        const shown = toField(text);
        // הסמן יכול לעמוד משני הצדדים של סימן נסתר
        let spot = caretInField(shown, at);
        if (shown[spot] === '\u200e' && random(2)) spot++;
        const key = random(3);
        const letter = LETTERS[random(LETTERS.length)];
        const [raw, caret] =
          key === 0 ? [shown.slice(0, spot) + letter + shown.slice(spot), spot + 1] : key === 1 && spot > 0 ? [shown.slice(0, spot - 1) + shown.slice(spot), spot - 1] : [shown.slice(0, spot) + shown.slice(spot + 1), spot];
        const [plain, plainAt] =
          key === 0 ? [text.slice(0, at) + letter + text.slice(at), at + 1] : key === 1 && spot > 0 ? [text.slice(0, at - 1) + text.slice(at), at - 1] : [text.slice(0, at) + text.slice(at + 1), at];
        const now = fromField(raw, caret, text, !(key === 1 && spot > 0));
        expect(now, `${text} | ${at} | ${key}`).toEqual({ text: plain, caret: plainAt });
        ({ text, caret: at } = now);
        at = random(3) ? at : random(text.length + 1);
      }
    }
  });
});
