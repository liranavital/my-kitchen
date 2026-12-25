import { describe, expect, it } from 'vitest';
import { addToList, aisleOf, groupByAisle, isBuyable, itemLabel, mergeLines, reviveList, shoppingShareText } from './shopping';
import { splitIngredient } from './ingredientName';
import { scaleIngredient } from './scale';

describe('splitIngredient', () => {
  it('separates quantity, unit and name', () => {
    expect(splitIngredient('3 כפות שמן זית')).toEqual({ qty: 3, unit: 'כפות', name: 'שמן זית' });
    expect(splitIngredient('1 בצל בינוני קצוץ')).toEqual({ qty: 1, unit: '', name: 'בצל' });
    expect(splitIngredient('6 עגבניות בשלות מאוד, מגוררות')).toEqual({ qty: 6, unit: '', name: 'עגבניות' });
    expect(splitIngredient('1 ק"ג קמח לבן מנופה').name).toBe('קמח לבן');
    expect(splitIngredient('1 פלפל אדום חתוך לרצועות').name).toBe('פלפל אדום');
    expect(splitIngredient('4 שיני שום פרוסות')).toEqual({ qty: 4, unit: 'שיני', name: 'שום' });
    expect(splitIngredient('2 פרוסות לחם')).toEqual({ qty: 2, unit: 'פרוסות', name: 'לחם' });
    expect(splitIngredient('מלח ופלפל שחור לפי הטעם')).toMatchObject({ qty: null, name: 'מלח ופלפל שחור' });
  });
});

describe('aisleOf', () => {
  it('sorts ingredients into supermarket aisles', () => {
    expect(aisleOf('עגבניות')).toBe('produce');
    expect(aisleOf('פלפל אדום')).toBe('produce');
    expect(aisleOf('פלפל שחור')).toBe('spices');
    expect(aisleOf('שמן זית')).toBe('spices');
    expect(aisleOf('ביצים')).toBe('dairy');
    expect(aisleOf('חזה עוף')).toBe('meat');
    expect(aisleOf('קמח תופח')).toBe('pantry');
    expect(aisleOf('נייר אפייה')).toBe('other');
  });
});

describe('addToList', () => {
  it('merges the same ingredient and unit across recipes', () => {
    let list = addToList([], ['2 כוסות קמח', '3 ביצים'], 'חלה');
    list = addToList(list, ['1 כוס קמח', '2 ביצים', '½ כוס סוכר'], 'עוגה');
    const flour = list.find((i) => i.name === 'קמח')!;
    expect(flour.qty).toBe(3);
    expect(flour.from).toEqual(['חלה', 'עוגה']);
    expect(itemLabel(flour)).toBe('3 כוסות קמח');
    expect(itemLabel(list.find((i) => i.name === 'ביצים')!)).toBe('5 ביצים');
    expect(list).toHaveLength(3);
  });
  it('keeps different units apart and skips water and headers', () => {
    const list = addToList([], ['לבצק:', '200 גרם חמאה', '1 כף חמאה', '1 כוס מים פושרים']);
    expect(list.map(itemLabel)).toEqual(['200 גרם חמאה', '1 כף חמאה']);
  });
  it('keeps the original text when there is no quantity', () => {
    const list = addToList([], ['מלח לפי הטעם']);
    expect(itemLabel(list[0])).toBe('מלח לפי הטעם');
  });
  it('does not merge into an item that was already bought', () => {
    let list = addToList([], ['2 ביצים']);
    list = list.map((i) => ({ ...i, checked: true }));
    list = addToList(list, ['2 ביצים']);
    expect(list).toHaveLength(2);
  });
});

describe('grouping and sharing', () => {
  it('groups by aisle and shares only what is left to buy', () => {
    let list = addToList([], ['2 עגבניות', '1 כף שמן', '3 ביצים']);
    list = list.map((i) => (i.name === 'ביצים' ? { ...i, checked: true } : i));
    expect(groupByAisle(list).map((g) => g.id)).toEqual(['produce', 'dairy', 'spices']);
    const text = shoppingShareText(list);
    expect(text).toContain('☐ 2 עגבניות');
    expect(text).not.toContain('ביצים');
  });
});

describe('measure words without a number', () => {
  it('strips leading measures like "קורט" and "חופן"', async () => {
    const { splitIngredient: split } = await import('./ingredientName');
    expect(split('קורט פלפל שחור').name).toBe('פלפל שחור');
    expect(split('חופן פטרוזיליה קצוצה').name).toBe('פטרוזיליה');
  });
});

describe('שמות נקיים ומחלקות נכונות', () => {
  it('drops preparation words from the name', () => {
    const names: [string, string][] = [
      ['1 בצל מגורר וסחוט', 'בצל'],
      ['3 שיני שום כתושות', 'שום'],
      ['2 גזרים חתוכים לעיגולים', 'גזרים'],
      ['1 עוף שלם חתוך ל-8 חלקים', 'עוף'],
      ['1 כוס אורז לא מבושל', 'אורז'],
      ['100 גרם חמאה קרה', 'חמאה'],
      ['800 גרם בצק עלים מופשר', 'בצק עלים'],
    ];
    for (const [line, name] of names) expect(splitIngredient(line).name, line).toBe(name);
  });
  it('finds the right aisle for names that contain another ingredient', () => {
    const aisles: [string, string][] = [
      ['שמנת מתוקה', 'dairy'],
      ['שמן זית', 'spices'],
      ['שעועית לבנה', 'pantry'],
      ['גבינה לבנה', 'dairy'],
      ['שעועית ירוקה', 'produce'],
      ['ביסקוויטים טחונים', 'pantry'],
      ['ריבת תות', 'pantry'],
      ['שום גבישי', 'spices'],
      ['שום', 'produce'],
      ['חלב קוקוס', 'pantry'],
      ['אגוז מוסקט', 'spices'],
      ['אגוזי מלך', 'pantry'],
    ];
    for (const [name, aisle] of aisles) expect(aisleOf(name), name).toBe(aisle);
  });
  it('water, ice and headers are not something to buy', () => {
    expect(['2 כוסות מים רותחים', 'מים לפי הצורך', 'קרח', 'לבצק:', ' '].some(isBuyable)).toBe(false);
    expect(['1 כפית מי ורדים', 'מלח', '2 ביצים'].every(isBuyable)).toBe(true);
  });
});

describe('רשימה שנשמרה בטלפון', () => {
  it('comes back as it was, and broken entries never crash the screen', () => {
    const list = addToList([], ['2 ביצים', 'מלח'], 'חלה');
    expect(reviveList(JSON.stringify(list))).toEqual(list);
    expect(reviveList(null)).toEqual([]);
    expect(reviveList('{')).toEqual([]);
    expect(reviveList('{"a":1}')).toEqual([]);
    expect(reviveList('[null, 5, {"name": "חלב"}]')).toMatchObject([{ name: 'חלב', unit: '', qty: null, checked: false, from: [], aisle: 'dairy' }]);
  });
});

describe('חיבור כמויות', () => {
  const buy = (...lines: string[]) => addToList([], lines).map(itemLabel);

  it('יחידות של אותו דבר מתחברות, והתוצאה במידות של מטבח', () => {
    const cases: [string[], string][] = [
      [['כוס סוכר', '2 כפות סוכר'], 'כוס ו-2 כפות סוכר'],
      [['2 כפות סוכר', 'כוס סוכר'], 'כוס ו-2 כפות סוכר'],
      [['2 כפות שמן', 'כפית שמן'], '2 כפות וכפית שמן'],
      [['1 ק"ג קמח', '500 גרם קמח'], '1½ ק"ג קמח'],
      [['200 גרם קמח', "300 ג' קמח", '100 ג׳ קמח'], '600 גרם קמח'],
      [['קילו עגבניות', '½ ק"ג עגבניות'], '1½ קילו עגבניות'],
      [['1 ליטר חלב', '250 מ"ל חלב'], '1¼ ליטר חלב'],
      [['קופסת טונה', '2 קופסאות טונה'], '3 קופסאות טונה'],
      [['¼ כוס שמן', '⅓ כוס שמן'], '½ כוס וכף שמן'],
    ];
    for (const [lines, expected] of cases) expect(buy(...lines), lines.join(' + ')).toEqual([expected]);
  });
  it('שלושה שלישים הם כוס שלמה: מחברים את המספרים, לא את מה שכתוב', () => {
    expect(buy('⅓ כוס סוכר', '⅓ כוס סוכר', '⅓ כוס סוכר')).toEqual(['1 כוס סוכר']);
    expect(buy(...Array(8).fill('⅛ כוס סוכר'))).toEqual(['1 כוס סוכר']);
  });
  it('אותו מצרך ביחיד, ברבים ובכתיב אחר', () => {
    expect(buy('ביצה', '2 ביצים')).toEqual(['3 ביצים']);
    expect(buy('ביצה אחת', '3 ביצים')).toEqual(['4 ביצים']);
    expect(buy('כוס סוכר', 'כוס סוכר')).toEqual(['2 כוסות סוכר']);
    expect(buy('2 עגבניות', '1 עגבניה', '1 עגבנייה')).toEqual(['4 עגבניות']);
    expect(buy('1 גבעול סלרי', '2 גבעולי סלרי')).toEqual(['3 גבעולי סלרי']);
  });
  it('מטווח קונים את הכמות הגדולה', () => {
    expect(buy('2-3 עגבניות')).toEqual(['3 עגבניות']);
    expect(buy('3-4 בצלים')).toEqual(['4 בצלים']);
    expect(buy('2-3 שיני שום', '2 שיני שום')).toEqual(['5 שיני שום']);
  });
  it('מה שאי אפשר לחבר נשאר בשתי שורות', () => {
    expect(buy('200 גרם חמאה', '2 כפות חמאה')).toHaveLength(2);
    expect(buy('חבילת שמרים', '2 כפות שמרים')).toHaveLength(2);
    expect(buy('שמן זית', 'שמן קנולה')).toHaveLength(2);
    expect(buy('צרור פטרוזיליה', '¼ כוס פטרוזיליה')).toHaveLength(2);
  });
  it('שורה בלי כמות לא מוסיפה ולא מוחקת כמות', () => {
    expect(buy('כפית מלח', 'מלח לפי הטעם')).toEqual(['1 כפית מלח']);
    expect(buy('מלח לפי הטעם', 'כפית מלח')).toEqual(['1 כפית מלח']);
  });
  it('שורה מחושבת נקראת נכון גם ברשימה', () => {
    expect(buy(...['1¼ כוסות קמח', '1 כף סוכר'].map((l) => scaleIngredient(l, 1.5)))).toEqual(['1¾ כוסות ו-2 כפות קמח', '1½ כפות סוכר']);
  });
  it('מוצר אחר בסופר הוא שורה אחרת', () => {
    const apart = [
      ['100 גרם שוקולד מריר', '100 גרם שוקולד לבן'],
      ['2 כוסות קמח (כוסמין)', '1 כוס קמח'],
      ['1 כפית פפריקה חמה', '1 כפית פפריקה'],
      ['50 גרם שמרים טריים', '20 גרם שמרים'],
      ['1 ק"ג בשר קצוץ', '1 ק"ג בשר'],
      ['1 כוס שעועית מבושלת', '1 כוס שעועית'],
    ];
    for (const lines of apart) expect(buy(...lines)).toEqual(lines);
  });
  it('אותו מוצר, גם כשכתוב איך מכינים אותו', () => {
    expect(buy('פטרוזיליה קצוצה לקישוט', '¼ כוס פטרוזיליה')).toEqual(['¼ כוס פטרוזיליה']);
    expect(buy('בצל קצוץ', '2 בצלים')).toEqual(['3 בצלים']);
    expect(buy('200 גרם חמאה (חבילה)', '100 גרם חמאה רכה (לא חובה)', '50 גרם חמאה (או מרגרינה)')).toEqual(['350 גרם חמאה']);
    expect(buy('1 כוס קמח (כוסמין)', '1 כוס קמח כוסמין')).toHaveLength(1);
  });
  it('שני מצרכים באותה שורה נכנסים שניהם', () => {
    expect(buy('2 ביצים + חלמון')).toEqual(['2 ביצים', '1 חלמון']);
    expect(buy('3 כפות שמן זית + 2 כפות לטיגון')).toEqual(['5 כפות שמן זית']);
    expect(buy('2 כוסות + 2 כפות קמח')).toEqual(['2 כוסות ו-2 כפות קמח']);
  });
  it('כל שורה שנספרת באמת נכנסת, ושורה שלא נכנסת לא נספרת', () => {
    const lines = ['1,000 גרם קמח', '2 כוסות', '3', 'לבצק:', '1 כוס מים', '', '5%', 'מלח', '2 ביצים'];
    const { list, added } = mergeLines([], lines, 'חלה');
    expect(list.map(itemLabel)).toEqual(['1,000 גרם קמח', 'מלח', '2 ביצים']);
    expect(added).toBe(3);
    expect(lines.filter(isBuyable)).toHaveLength(added);
    // נוספו שתיים, גם אם הרשימה עצמה לא התארכה
    expect(mergeLines(list, ['3 ביצים', 'כפית מלח'])).toMatchObject({ added: 2, list: { length: 3 } });
  });
});
