import { describe, expect, it } from 'vitest';
import { ingredientsForStep } from './stepIngredients';
import { mentions } from './ingredientName';

const shakshuka = ['3 כפות שמן זית', '1 בצל בינוני קצוץ', '4 שיני שום פרוסות', '6 עגבניות בשלות מאוד, מגוררות', '6 ביצים', 'מלח ופלפל שחור לפי הטעם'];

describe('mentions', () => {
  it('finds an ingredient with Hebrew prefixes and plural/singular forms', () => {
    expect(mentions('מטגנים את הבצל', 'בצל')).toBe(true);
    expect(mentions('מוסיפים את העגבניות', 'עגבניות')).toBe(true);
    expect(mentions('שוברים ביצה אחת', 'ביצים')).toBe(true);
    expect(mentions('מחממים בשמן', 'שמן זית')).toBe(true);
    expect(mentions('מערבבים היטב', 'ביצים')).toBe(false);
  });
});

describe('ingredientsForStep', () => {
  it('returns the scaled ingredient lines used in a step', () => {
    expect(ingredientsForStep('מחממים שמן זית במחבת ומטגנים את הבצל 5 דקות.', shakshuka)).toEqual(['3 כפות שמן זית', '1 בצל בינוני קצוץ']);
    expect(ingredientsForStep('שוברים לתוכן את הביצים וממליחים', shakshuka)).toEqual(['6 ביצים']);
    expect(ingredientsForStep('מגישים חם', shakshuka)).toEqual([]);
  });
});

describe('מילה שלמה, ולא כל מה שמתחיל אותו דבר', () => {
  it('לא מתבלבל בין מצרכים שמתחילים באותן אותיות', () => {
    const cases: [step: string, name: string][] = [
      ['מקציפים את החלבונים', 'חלב'],
      ['מחממים את השמן', 'שמנת מתוקה'],
      ['יוצקים את השמנת', 'שמן'],
      ['מלחצים בעדינות', 'מלח'],
      ['מפזרים שומשום', 'שום'],
      ['מכינים את הלביבות', 'הל'],
      ['מוסיפים כרובית', 'כרוב'],
      ['חותכים את תפוחי האדמה', 'תפוחים'],
      ['מוסיפים אבקת אפייה', 'אבקת סוכר'],
    ];
    for (const [step, name] of cases) expect(mentions(step, name), `${name} ב"${step}"`).toBe(false);
  });
  it('מוצא יחיד, רבים, אותיות שימוש וכתיב אחר', () => {
    const cases: [step: string, name: string][] = [
      ['מוסיפים את החלב ומערבבים', 'חלב'],
      ['ומהשמנת מכינים קרם', 'שמנת מתוקה'],
      ['חותכים כל עגבניה לארבע', 'עגבניות'],
      ['מניחים פרוסות עגבנייה', 'עגבניות'],
      ['חוצים את החצילים', 'חציל'],
      ['קולפים את תפוחי האדמה', 'תפוחי אדמה'],
      ['מועכים כל תפוח אדמה', 'תפוחי אדמה'],
      ['מפזרים מעל אבקת סוכר', 'אבקת סוכר'],
      ['ממלאים בריבה', 'ריבת תות'],
      ['הופכים את הכנפיים', 'כנפי עוף'],
      ['מכניסים את העוף לתנור', 'כרעי עוף'],
      ['ממיסים את החמאה', 'חמאה'],
      ['מוסיפים גבינה וביצה', 'ביצים'],
    ];
    for (const [step, name] of cases) expect(mentions(step, name), `${name} ב"${step}"`).toBe(true);
  });
  it('בשלב של החלבונים לא מופיע החלב', () => {
    expect(ingredientsForStep('מקציפים את החלבונים עם הסוכר', ['1 כוס חלב', '4 חלבונים', '½ כוס סוכר'])).toEqual(['4 חלבונים', '½ כוס סוכר']);
  });
});

describe('שלב שמדבר על קבוצה ולא על כל מצרך בשמו', () => {
  const meatballs = ['לקציצות:', '700 גרם בשר טחון', '1 ביצה', '1 כפית מלח', 'לרוטב:', '1 בצל קצוץ', '2 כפות רסק עגבניות', '1 כפית מלח'];

  it('"כל מצרכי הקציצות" הם כל מה שתחת הכותרת "לקציצות"', () => {
    expect(ingredientsForStep('מערבבים בידיים את כל מצרכי הקציצות', meatballs)).toEqual(['700 גרם בשר טחון', '1 ביצה', '1 כפית מלח']);
    expect(ingredientsForStep('מבשלים את מצרכי הרוטב 10 דקות', meatballs)).toEqual(['1 בצל קצוץ', '2 כפות רסק עגבניות', '1 כפית מלח']);
    expect(ingredientsForStep('מערבבים את כל המצרכים לרוטב', meatballs)).toEqual(['1 בצל קצוץ', '2 כפות רסק עגבניות', '1 כפית מלח']);
    expect(ingredientsForStep('מערבבים את מצרכי הציפוי', meatballs)).toEqual([]);
  });
  it('בלי כותרות אלה כל המצרכים', () => {
    const pancakes = ['1 כוס קמח', '1 כוס חלב', '1 ביצה'];
    expect(ingredientsForStep('מערבבים את כל המצרכים', pancakes)).toEqual(pancakes);
    expect(ingredientsForStep('טורפים את כל מצרכי הבלילה', pancakes)).toEqual(pancakes);
  });
  it('"התבלינים" הם כל התבלינים שברשימה', () => {
    const list = ['3 כפות שמן זית', '6 עגבניות', '1 כפית פפריקה מתוקה', '1 כפית כמון', '½ כפית סוכר', 'מלח ופלפל שחור לפי הטעם'];
    expect(ingredientsForStep('מוסיפים את העגבניות, התבלינים והסוכר', list)).toEqual(list.slice(1));
  });
  it('"כל הירקות" ו"המצרכים היבשים"', () => {
    expect(ingredientsForStep('חותכים את כל הירקות', ['3 גזרים', '2 קישואים', '1 עוף', '1 כף מלח'])).toEqual(['3 גזרים', '2 קישואים']);
    expect(ingredientsForStep('מערבבים את כל המצרכים היבשים', ['2 כוסות קמח', '1 כוס סוכר', '1 כפית קינמון', '3 ביצים', '1 כוס שמן'])).toEqual(['2 כוסות קמח', '1 כוס סוכר', '1 כפית קינמון']);
  });
  it('פלפל אדום הוא לא הפלפל שליד המלח', () => {
    const list = ['1 פלפל אדום', '1 כפית פלפל שחור'];
    expect(ingredientsForStep('מוסיפים מלח ופלפל', list)).toEqual(['1 כפית פלפל שחור']);
    expect(ingredientsForStep('מוסיפים את המלח והפלפל', list)).toEqual(['1 כפית פלפל שחור']);
    expect(ingredientsForStep('ממלאים את הפלפלים', ['8 פלפלים בינוניים', '1 כפית פלפל שחור'])).toEqual(['8 פלפלים בינוניים']);
  });
});

describe('אותו מצרך בשתי קבוצות', () => {
  const challah = ['לבצק:', '1 ק"ג קמח', '2 ביצים', '½ כוס שמן', '1 כף מלח', 'להברשה:', '1 ביצה טרופה', 'שומשום'];

  it('בכל שלב רק מה ששייך אליו', () => {
    expect(ingredientsForStep('מוסיפים ביצים, שמן ומלח ולשים', challah)).toEqual(['2 ביצים', '½ כוס שמן', '1 כף מלח']);
    expect(ingredientsForStep('מברישים בביצה ומפזרים שומשום', challah)).toEqual(['1 ביצה טרופה', 'שומשום']);
  });
  it('גם כשהשם זהה: הבצל של הרוטב ולא של הקציצות', () => {
    const list = ['לקציצות:', 'חצי קילו בשר', '1 בצל', 'לרוטב:', '2 בצלים', '6 עגבניות'];
    expect(ingredientsForStep('מטגנים את הבצל ומוסיפים את העגבניות', list)).toEqual(['2 בצלים', '6 עגבניות']);
  });
  it('כשאי אפשר לדעת מראים את שניהם', () => {
    expect(ingredientsForStep('טורפים את הביצים', challah)).toEqual(['2 ביצים', '1 ביצה טרופה']);
  });
});
