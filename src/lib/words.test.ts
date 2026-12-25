import { describe, expect, it } from 'vitest';
import { normalize } from './normalize';
import { fold, matchWord, slip, slipTo, slipToStart, wordOf } from './words';

const w = (text: string) => wordOf(fold(normalize(text)));
const same = (a: string, b: string) => matchWord(w(a), w(b)) >= 3;

describe('one word, many forms', () => {
  it.each([
    ['עוגה', 'עוגות'], ['עוגות', 'עוגת'], ['עוגיה', 'עוגיות'], ['עוגייה', 'עוגיות'], ['ביצה', 'ביצים'], ['מרקים', 'מרק'], ['תפוח', 'תפוחי'], ['שקשוקא', 'שקשוקה'],
    ['קישוא', 'קישואים'], ['ירק', 'ירקות'], ['שבת', 'לשבת'], ['לחנוכה', 'חנוכה'], ['תנור', 'בתנור'], ['אוזן', 'אוזני'], ['פרוה', 'פרווה'],
  ])('%s = %s', (a, b) => expect(same(a, b)).toBe(true));
  it.each([
    ['שמן', 'שמנת'], ['חלב', 'חלה'], ['חלבה', 'חלב'], ['עוגה', 'עוגיות'], ['לחם', 'חם'], ['בקר', 'קר'], ['שרי', 'בשרי'], ['צלי', 'בצלים'], ['פירה', 'פירות'], ['כרוב', 'כרובית'],
  ])('%s is not %s', (a, b) => expect(same(a, b)).toBe(false));
  it('knows the beginning of a word, also after a prefix letter', () => {
    expect(matchWord(w('שקש'), w('שקשוקה'))).toBe(2);
    expect(matchWord(w('חנוכ'), w('לחנוכה'))).toBe(1);
    expect(matchWord(w('מלבי'), w('לביבות'))).toBe(0);
  });
});

describe('one slip', () => {
  it('likely slips cost 1, any other letter costs 2, two slips are another word', () => {
    expect(slip('שקולד', 'שוקולד')).toBe(1);
    expect(slip('אורס', 'אורז')).toBe(1);
    expect(slip('ארוז', 'אורז')).toBe(1);
    expect(slip('שניצול', 'שניצל')).toBe(1);
    expect(slip('שקשוטה', 'שקשוקה')).toBe(2);
    expect(slip('קצוצ', 'קציצות')).toBe(Infinity);
    expect(slip('גבינה', 'טחינה')).toBe(Infinity);
  });
  it('needs four letters, and in a short word the first one must sound right', () => {
    expect(slipTo(w('עוף'), w('עוגה'))).toBe(Infinity);
    expect(slipTo(w('מנה'), w('מצה'))).toBe(Infinity);
    expect(slipTo(w('חורז'), w('אורז'))).toBe(Infinity);
    expect(slipTo(w('עורז'), w('אורז'))).toBe(1);
    expect(slipTo(w('קצצות'), w('קצוץ'))).toBe(Infinity);
  });
  it('follows a slip while the word is still being typed', () => {
    expect(slipToStart(w('שקול'), w('שוקולד'))).toBe(1);
    expect(slipToStart(w('שקו'), w('שוקולד'))).toBe(Infinity);
  });
});
