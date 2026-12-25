import { describe, expect, it } from 'vitest';
import { COLLECTION } from '../data/recipes';
import { addFromRecipe, addToList, aisleOf, groupByAisle, isAmountChanged, isBuyable, isListed, itemLabel, mergeLines, reviveList, shoppingShareText } from './shopping';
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
    expect(aisleOf('עגבניות מרוסקות')).toBe('pantry');
    expect(aisleOf('עגבניות מגוררות')).toBe('produce');
    expect(aisleOf('פלפל שחור')).toBe('spices');
    expect(aisleOf('שמן זית')).toBe('spices');
    expect(aisleOf('ביצים')).toBe('dairy');
    expect(aisleOf('חזה עוף')).toBe('meat');
    expect(aisleOf('קמח תופח')).toBe('pantry');
    expect(aisleOf('נייר אפייה')).toBe('other');
    expect(aisleOf('קוקוס טחון')).toBe('pantry');
    expect(aisleOf('שקדים טחונים')).toBe('pantry');
    expect(aisleOf('כמון טחון')).toBe('spices');
    expect(aisleOf('בשר טחון')).toBe('meat');
    expect(aisleOf('טחון')).toBe('meat');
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
    const list = addToList([], ['לבצק:', '200 גרם חמאה', '1 חבילת חמאה', '1 כוס מים פושרים']);
    expect(list.map(itemLabel)).toEqual(['200 גרם חמאה', '1 חבילת חמאה']);
  });
  it('keeps the original text when there is no quantity', () => {
    const list = addToList([], ['מלח לפי הטעם']);
    expect(itemLabel(list[0])).toBe('מלח לפי הטעם');
    // ממתכון קונים מלח, ולא "לפי הטעם"
    const fromRecipe = addToList([], ['מלח לפי הטעם', 'פטרוזיליה קצוצה לקישוט'], 'שקשוקה');
    expect(fromRecipe.map(itemLabel)).toEqual(['מלח', 'פטרוזיליה']);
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
  it('ההודעה מסודרת לפי מחלקות, ובכל מחלקה לפי האל"ף-בי"ת', () => {
    expect(shoppingShareText(addToList([], ['2 גזרים', 'חלב', '3 בצלים'])).split('\n').slice(1)).toEqual(['', '*🥬 ירקות ופירות*', '☐ 3 בצלים', '☐ 2 גזרים', '', '*🥚 חלב וביצים*', '☐ חלב']);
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
      ['רוזמרין', 'produce'],
      ['כרישה', 'produce'],
      ['זיתים', 'pantry'],
      ['בוטנים', 'pantry'],
      ['גריסי פנינה', 'pantry'],
      ['לוביה קפואה', 'pantry'],
      ['מצות', 'pantry'],
      ['יין אדום מתוק', 'pantry'],
      ['מרגרינה', 'dairy'],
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
    const broken = { name: 'חלב', qty: 2, from: ['עוגה', 5], parts: { עוגה: null, חלה: { unit: 3, qty: 1 }, פשטידה: { unit: '', qty: 'א' }, מרק: { unit: '', qty: 2 } } };
    expect(reviveList(JSON.stringify([broken, { name: ' ' }]))).toMatchObject([{ qty: 2, from: ['עוגה'] }]);
    expect(reviveList(JSON.stringify([broken]))[0].parts).toEqual({ מרק: { unit: '', qty: 2 } });
  });
  it('מה שכתבה בעצמה נשאר במילים שלה גם אחרי שסגרה את האפליקציה', () => {
    expect(reviveList(JSON.stringify(addToList([], ['חלב, 3%', 'נייר טואלט, 48 גלילים']))).map(itemLabel)).toEqual(['חלב, 3%', 'נייר טואלט, 48 גלילים']);
  });
});

describe('חיבור כמויות', () => {
  const buy = (...lines: string[]) => addToList([], lines).map(itemLabel);

  it('יחידות של אותו דבר מתחברות', () => {
    const cases: [string[], string][] = [
      [['כוס סוכר', '2 כפות סוכר'], '1¼ כוסות סוכר'],
      [['2 כפות סוכר', 'כוס סוכר'], '1¼ כוסות סוכר'],
      [['2 כפות שמן', 'כפית שמן'], 'שמן'],
      [['1 ק"ג קמח', '500 גרם קמח'], '1½ ק"ג קמח'],
      [['200 גרם קמח', "300 ג' קמח", '100 ג׳ קמח'], '600 גרם קמח'],
      [['קילו עגבניות', '½ ק"ג עגבניות'], '1½ קילו עגבניות'],
      [['1 ליטר חלב', '250 מ"ל חלב'], '1¼ ליטר חלב'],
      [['קופסת טונה', '2 קופסאות טונה'], '3 קופסאות טונה'],
      [['¼ כוס שמן', '⅓ כוס שמן'], '⅔ כוס שמן'],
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
    expect(buy('200 גרם חמאה', 'חבילת חמאה')).toHaveLength(2);
    expect(buy('שמן זית', 'שמן קנולה')).toHaveLength(2);
  });
  it('שורה בלי כמות לא מוסיפה ולא מוחקת כמות', () => {
    expect(buy('כוס סוכר', 'סוכר לפי הטעם')).toEqual(['1 כוס סוכר']);
    expect(buy('סוכר לפי הטעם', 'כוס סוכר')).toEqual(['1 כוס סוכר']);
  });
  it('שורה מחושבת נקראת נכון גם ברשימה', () => {
    expect(buy(...['1¼ כוסות קמח', '1 כף סוכר'].map((l) => scaleIngredient(l, 1.5)))).toEqual(['2 כוסות קמח', 'סוכר']);
  });
  it('רשימה לקנייה ולא לבישול: מה שמודדים בכפות נקנה לפי השם', () => {
    const cases: [string, string][] = [
      ['1 כף חרדל', 'חרדל'],
      ['¼ כוס פטרוזיליה קצוצה', 'פטרוזיליה'],
      ['חופן פטרוזיליה קצוצה', 'פטרוזיליה'],
      ['2 כפיות אבקת אפייה', 'אבקת אפייה'],
      ['קורט פלפל שחור', 'פלפל שחור'],
      ['מעט מלח', 'מלח'],
      ['קצת שמן זית', 'שמן זית'],
      ...['שמיר', 'בזיליקום', 'עירית', 'מרווה', 'פפריקה'].map((name): [string, string] => [`¼ כוס ${name}`, name]),
      ['½ צרור פטרוזיליה', '1 צרור פטרוזיליה'],
      // כוסות של קמח, סוכר וחלב נשארות, וגם עשבים כשצריך הרבה
      ['2 כוסות קמח', '2 כוסות קמח'],
      ['½ כוס סוכר', '½ כוס סוכר'],
      ['1 כוס חלב', '1 כוס חלב'],
      ['2 כוסות פטרוזיליה', '2 כוסות פטרוזיליה'],
      // את מה שסופרים קונים שלם
      ['½ לימון', '1 לימון'],
      ['1½ בצלים', '2 בצלים'],
      ['½ חבילת חמאה', '1 חבילת חמאה'],
      ['300 גרם עדשים', '300 גרם עדשים'],
      ['0.9 קילו עגבניות', '900 גרם עגבניות'],
      ['2.6 כוסות קמח', '2⅔ כוסות קמח'],
    ];
    for (const [line, label] of cases) expect(buy(line), line).toEqual([label]);
  });
  it('כף של משהו שכבר קונים לא מוסיפה שורה', () => {
    expect(buy('200 גרם חמאה', '1 כף חמאה')).toEqual(['200 גרם חמאה']);
    expect(buy('1 כף חמאה', '200 גרם חמאה')).toEqual(['200 גרם חמאה']);
    expect(buy('¼ כוס פטרוזיליה', 'צרור פטרוזיליה')).toEqual(['1 צרור פטרוזיליה']);
    expect(buy('חבילת שמרים', '2 כפות שמרים')).toEqual(['1 חבילת שמרים']);
  });
  it('אין נקודה עשרונית ברשימה, גם לא בהודעה', () => {
    const list = addToList([], COLLECTION.flatMap((r) => [0.5, 0.9, 1.75].flatMap((f) => r.ingredients.map((l) => scaleIngredient(l, f)))));
    expect(list.length).toBeGreaterThan(100);
    expect(shoppingShareText(list)).not.toMatch(/\d\.\d|NaN|undefined/);
  });
  it('מוצר אחר בסופר הוא שורה אחרת', () => {
    const apart = [
      ['100 גרם שוקולד מריר', '100 גרם שוקולד לבן'],
      ['2 כוסות קמח (כוסמין)', '1 כוס קמח'],
      ['פפריקה חמה', 'פפריקה'],
      ['50 גרם שמרים טריים', '20 גרם שמרים'],
      ['1 ק"ג בשר קצוץ', '1 ק"ג בשר'],
      ['1 כוס שעועית מבושלת', '1 כוס שעועית'],
    ];
    for (const lines of apart) expect(buy(...lines)).toEqual(lines);
  });
  it('אותו מוצר, גם כשכתוב איך מכינים אותו', () => {
    expect(buy('פטרוזיליה קצוצה לקישוט', '¼ כוס פטרוזיליה')).toEqual(['פטרוזיליה']);
    expect(buy('בצל קצוץ', '2 בצלים')).toEqual(['3 בצלים']);
    expect(buy('200 גרם חמאה (חבילה)', '100 גרם חמאה רכה (לא חובה)', '50 גרם חמאה (או מרגרינה)')).toEqual(['350 גרם חמאה']);
    expect(buy('1 כוס קמח (כוסמין)', '1 כוס קמח כוסמין')).toHaveLength(1);
  });
  it('שני מצרכים באותה שורה נכנסים שניהם', () => {
    expect(buy('2 ביצים + חלמון')).toEqual(['2 ביצים', '1 חלמון']);
    expect(buy('½ כוס שמן זית + ½ כוס לטיגון')).toEqual(['1 כוס שמן זית']);
    expect(buy('2 כוסות + 2 כפות קמח')).toEqual(['2¼ כוסות קמח']);
  });
  it.each([
    ['עגבניות, מלפפונים, בצל סגול', ['עגבניות', 'מלפפונים', '1 בצל סגול']],
    ['מלח, פלפל שחור, פפריקה', ['מלח', 'פלפל שחור', 'פפריקה']],
    ['פטרוזיליה, כוסברה ונענע', ['פטרוזיליה', 'כוסברה', 'נענע']],
    ['2 כוסות מים, מלח', ['מלח']],
    // ומה שאחרי הפסיק הוא רק תיאור
    ['3 עגבניות, קצוצות דק', ['3 עגבניות']],
    ['עוף, בלי עור', ['1 עוף']],
    ['חזה עוף, חתוך לרצועות', ['חזה עוף']],
    ['גבינה, 5% שומן', ['גבינה']],
    ['2 כפות שמן, לטיגון', ['שמן']],
    ['1 כוס סוכר, או חצי כוס דבש', ['1 כוס סוכר']],
    ['שום, 4 שיניים', ['4 שיניים שום']],
    ['עדשים, אורז, בצל, מלח', ['עדשים', 'אורז', '1 בצל', 'מלח']],
    ['מלפפון, עגבניה, בצל, הכל קצוץ', ['1 מלפפון', '1 עגבניה', '1 בצל']],
    ['מלח, פלפל, כמון, קצת מכל אחד', ['מלח', 'פלפל', 'כמון']],
    ['חצי קילו בשר טחון, בקר או הודו', ['½ קילו בשר טחון']],
    ['100 גרם חמאה, שמן או מרגרינה', ['100 גרם חמאה']],
    ['2 עגבניות (שרי, מלח, או תמר), מלפפון', ['2 עגבניות', '1 מלפפון']],
  ])('ממתכון, "%s": כל דבר בשורה משלו', (line, expected) => {
    expect(addFromRecipe([], [line], [line], 'סלט').map(itemLabel)).toEqual(expected);
  });
  it.each([
    ['2 חלב, 3 לחם', ['2 חלב', '3 לחם']],
    ['נייר טואלט, סבון', ['נייר טואלט', 'סבון']],
    ['קוטג 5%, לחם', ['קוטג 5%', 'לחם']],
    ['גבינה לבנה, רזה', ['גבינה לבנה, רזה']],
    ['מלח ופלפל', ['מלח ופלפל']],
    // "או" בתחילת אורז, ו-ל' בתחילת לזניה, הן לא מילות חיבור
    ['חלב, אורז, ביצים', ['חלב', 'אורז', 'ביצים']],
    ['קמח, אורגנו, שמן', ['קמח', 'אורגנו', 'שמן']],
    ['תותים, אוכמניות, בננות', ['תותים', 'אוכמניות', 'בננות']],
    ['לחם, לביבות, לזניה, לימון', ['לחם', 'לביבות', 'לזניה', '1 לימון']],
    ['כוסות, רקדנית, דלת, עמילן', ['כוסות', 'רקדנית', 'דלת', 'עמילן']],
    ['לחם, תפוחים או אגסים', ['לחם', 'תפוחים או אגסים']],
    // תיאור נשאר ליד מה שהוא מתאר, ושום מילה שלה לא נעלמת
    ['לחם, גבינה 5%, קוטג', ['לחם', 'גבינה 5%', 'קוטג']],
    ['חלב, 3%, לחם', ['חלב, 3%', 'לחם']],
    ['לחם, גבינה, 5% שומן', ['לחם', 'גבינה, 5% שומן']],
    ['חלב, לחם, לא לשכוח ביצים', ['חלב', 'לחם, לא לשכוח ביצים']],
    ['סלמון, 4 נתחים', ['4 נתחים סלמון']],
    ['סלמון, 4 נתחים, לחם', ['4 נתחים סלמון', 'לחם']],
    ['בצל, 4 ביצים', ['1 בצל', '4 ביצים']],
    ['נייר טואלט, 48 גלילים', ['נייר טואלט, 48 גלילים']],
    ['מלח, גס', ['מלח, גס']],
    ['חזה עוף, לשניצל, לחם', ['חזה עוף, לשניצל', 'לחם']],
    ['2,5 קילו תפוחי אדמה', ['2½ קילו תפוחי אדמה']],
  ])('כשהיא כותבת "%s"', (line, expected) => {
    expect(addToList([], [line]).map(itemLabel)).toEqual(expected);
  });
  it('מה שחדש נוסף גם כשהראשון כבר ברשימה', () => {
    expect(addToList(addToList([], ['חלב']), ['חלב, לחם וביצים']).map(itemLabel)).toEqual(['חלב', 'לחם', 'ביצים']);
  });
  it('כל שורה שנספרת באמת נכנסת, ושורה שלא נכנסת לא נספרת', () => {
    const lines = ['1,000 גרם קמח', '2 כוסות', '3', 'לבצק:', '1 כוס מים', '', '5%', 'מלח', '2 ביצים'];
    const { list, added } = mergeLines([], lines, 'חלה');
    expect(list.map(itemLabel)).toEqual(['1 ק"ג קמח', 'מלח', '2 ביצים']);
    expect(added).toBe(3);
    expect(lines.filter(isBuyable)).toHaveLength(added);
    // נוספו שתיים, גם אם הרשימה עצמה לא התארכה
    expect(mergeLines(list, ['3 ביצים', 'כפית מלח'])).toMatchObject({ added: 2, list: { length: 3 } });
  });
});

describe('isListed', () => {
  const list = addToList(addToList([], ['4 ביצים', '1 בצל'], 'שקשוקה'), ['2 גזרים'], 'מרק');
  it('מצרך שכבר נוסף מאותו מתכון, גם אם מספר המנות השתנה', () => {
    expect(isListed(list, '8 ביצים', 'שקשוקה')).toBe(true);
    expect(isListed(list, '2 בצלים קצוצים', 'שקשוקה')).toBe(true);
  });
  it('לא כשהוא הגיע ממתכון אחר, או כשהוא כבר בסל', () => {
    expect(isListed(list, '1 גזר', 'שקשוקה')).toBe(false);
    expect(isListed(list.map((i) => ({ ...i, checked: true })), '4 ביצים', 'שקשוקה')).toBe(false);
  });
});

describe('שינוי מספר המנות אחרי שהמתכון כבר ברשימה', () => {
  const six = ['700 גרם בשר טחון', '2 ביצים', '1 בצל מגורר', '2 בצלים קצוצים', 'פטרוזיליה', '2 כפות חרדל'];
  const twelve = ['1,400 גרם בשר טחון', '4 ביצים', '2 בצלים מגוררים', '4 בצלים קצוצים', 'פטרוזיליה', '4 כפות חרדל'];
  const labels = (list: ReturnType<typeof addToList>) => list.map(itemLabel);
  const start = () => addFromRecipe([], six, six, 'קציצות');

  it('הכמות מתחלפת, ולא מצטברת', () => {
    const list = addFromRecipe(start(), twelve, twelve, 'קציצות');
    expect(labels(list)).toEqual(['1 ק"ג ו-400 גרם בשר טחון', '4 ביצים', '6 בצלים', 'פטרוזיליה', 'חרדל']);
    expect(labels(addFromRecipe(list, six, six, 'קציצות'))).toEqual(labels(start()));
  });

  it('יודעים לומר מה השתנה. מה שקונים בלי כמות לא משתנה', () => {
    const changed = (lines: string[]) => lines.filter((line) => isAmountChanged(start(), line, lines, 'קציצות'));
    expect(changed(six)).toEqual([]);
    expect(changed(twelve)).toEqual(twelve.slice(0, 4));
    expect(twelve.some((line) => isAmountChanged(start(), line, twelve, 'מרק'))).toBe(false);
  });

  it('מה שהגיע ממתכון אחר, או שהיא כתבה, נשאר', () => {
    let list = addFromRecipe(start(), ['3 ביצים'], ['3 ביצים'], 'עוגה');
    list = addToList(list, ['ביצה']);
    expect(labels(list)).toContain('6 ביצים');
    list = addFromRecipe(list, twelve, twelve, 'קציצות');
    expect(labels(list)).toContain('8 ביצים');
    expect(list.find((i) => i.name === 'ביצים')?.from).toEqual(['קציצות', 'עוגה']);
  });

  it('מה שכבר בסל לא משתנה', () => {
    const bought = start().map((i) => ({ ...i, checked: true }));
    expect(twelve.some((line) => isAmountChanged(bought, line, twelve, 'קציצות'))).toBe(false);
    const again = addFromRecipe(bought, ['2 ביצים'], six, 'קציצות');
    expect(labels(addFromRecipe(again, ['4 ביצים'], twelve, 'קציצות')).filter((l) => l.includes('ביצים'))).toEqual(['2 ביצים', '4 ביצים']);
  });

  it('אותה כמות ביחידה אחרת היא לא שינוי', () => {
    expect(isAmountChanged(addFromRecipe([], ['½ ק"ג קמח'], ['½ ק"ג קמח'], 'חלה'), '500 גרם קמח', ['500 גרם קמח'], 'חלה')).toBe(false);
  });

  it('מעדכנים רק את מה שבחרה', () => {
    expect(labels(addFromRecipe(start(), ['4 ביצים'], twelve, 'קציצות'))).toEqual(['700 גרם בשר טחון', '4 ביצים', '3 בצלים', 'פטרוזיליה', 'חרדל']);
  });

  it('אותה כמות שוב היא בקשה לעוד', () => {
    expect(labels(addFromRecipe(start(), ['2 ביצים'], six, 'קציצות'))).toContain('4 ביצים');
  });

  it('גם כשהיחידה השתנתה: גרמים שהפכו לקילו', () => {
    let list = addFromRecipe([], ['500 גרם קמח'], ['500 גרם קמח'], 'חלה');
    list = addFromRecipe(list, ['1 ק"ג קמח'], ['1 ק"ג קמח'], 'לחם');
    list = addFromRecipe(list, ['750 גרם קמח'], ['750 גרם קמח'], 'חלה');
    expect(labels(list)).toEqual(['1¾ ק"ג קמח']);
  });

  it('רשימה שנשמרה לפני שזכרנו כמויות: לא מנחשים', () => {
    const old = reviveList(JSON.stringify(start().map(({ parts: _, ...i }) => i)));
    expect(twelve.some((line) => isAmountChanged(old, line, twelve, 'קציצות'))).toBe(false);
    expect(reviveList(JSON.stringify(start()))).toEqual(start().map((i) => ({ ...i, id: expect.any(String) })));
  });
});
