import { describe, expect, it } from 'vitest';
import { recipeToShareText } from './share';
import { cleanLine, mergeStepHeaders, parseRecipeText, tidyTitle } from './smartPaste';
import { FIXTURES } from '../test/fixtures';

describe('cleanLine', () => {
  it('strips bullets, numbering, emoji and WhatsApp markup', () => {
    expect(cleanLine('• 2 כוסות קמח')).toBe('2 כוסות קמח');
    expect(cleanLine('1. מחממים תנור')).toBe('מחממים תנור');
    expect(cleanLine('1.5 כוסות מים')).toBe('1.5 כוסות מים');
    expect(cleanLine('🥚 3 ביצים')).toBe('3 ביצים');
    expect(cleanLine('*מצרכים:*')).toBe('מצרכים:');
    expect(cleanLine('1️⃣ מחממים תנור')).toBe('מחממים תנור');
    expect(cleanLine('👩🏽‍🍳 שמן זית 🫒🫒')).toBe('שמן זית');
  });
});

describe('parseRecipeText', () => {
  it('splits a recipe with headings', () => {
    const text = `*עוגת גבינה של אמא* 🍰
ל-10 מנות

מצרכים:
- 500 גרם גבינה לבנה
- 4 ביצים
- חצי כוס סוכר

אופן ההכנה:
1. מחממים תנור ל-170 מעלות.
2. מערבבים הכל בקערה.
3. אופים 50 דקות.

טיפ: להשאיר בתנור כבוי עם דלת פתוחה כדי שלא תשקע.`;
    const r = parseRecipeText(text);
    expect(r.title).toBe('עוגת גבינה של אמא');
    expect(r.servings).toBe(10);
    expect(r.ingredients).toEqual(['500 גרם גבינה לבנה', '4 ביצים', 'חצי כוס סוכר']);
    expect(r.steps).toEqual(['מחממים תנור ל-170 מעלות.', 'מערבבים הכל בקערה.', 'אופים 50 דקות.']);
    expect(r.notes).toContain('להשאיר בתנור כבוי');
  });

  it('guesses ingredients and steps without headings', () => {
    const text = `פסטה ברוטב עגבניות
חבילת פסטה
3 כפות שמן זית
2 שיני שום
מבשלים את הפסטה לפי ההוראות על האריזה
מטגנים את השום בשמן ומוסיפים רסק`;
    const r = parseRecipeText(text);
    expect(r.title).toBe('פסטה ברוטב עגבניות');
    expect(r.ingredients).toEqual(['חבילת פסטה', '3 כפות שמן זית', '2 שיני שום']);
    expect(r.steps).toHaveLength(2);
  });

  it('handles steps that follow ingredients without a heading', () => {
    const r = parseRecipeText(`רכיבים
2 כוסות אורז
3 כוסות מים
מבשלים את האורז במים 20 דקות על אש קטנה`);
    expect(r.ingredients).toEqual(['2 כוסות אורז', '3 כוסות מים']);
    expect(r.steps).toEqual(['מבשלים את האורז במים 20 דקות על אש קטנה']);
  });

  it('accepts inline ingredient list after the heading', () => {
    const r = parseRecipeText('סלט\nמצרכים: עגבנייה, מלפפון, בצל\nהכנה: קוצצים הכל ומתבלים');
    expect(r.ingredients).toEqual(['עגבנייה', 'מלפפון', 'בצל']);
    expect(r.steps).toEqual(['קוצצים הכל ומתבלים']);
  });
});

describe('tidyTitle', () => {
  it.each([
    ['מתכון לעוגת תפוחים', 'עוגת תפוחים'],
    ['מתכון: עוגת תפוחים', 'עוגת תפוחים'],
    ['המתכון של סבתא רחל', 'של סבתא רחל'],
    ['מתכון לביבות תפוחי אדמה', 'לביבות תפוחי אדמה'],
    ['מתכון ללביבות', 'לביבות'],
    ['מתכון לחמניות', 'לחמניות'],
    ['*"הקוגל של דודה"* 😋', 'הקוגל של דודה'],
    ['מתכונים מהבית', 'מתכונים מהבית'],
    ['שם המתכון: פשטידת תירס!', 'פשטידת תירס'],
  ])('%s', (raw, clean) => expect(tidyTitle(raw)).toBe(clean));
});

describe('mergeStepHeaders', () => {
  it('joins a part name to the step after it, and never drops a line', () => {
    expect(mergeStepHeaders(['לבצק:', 'לשים', 'מתפיחים', 'למילוי:', 'מטגנים', 'להגשה:'])).toEqual(['לבצק: לשים', 'מתפיחים', 'למילוי: מטגנים', 'להגשה:']);
  });
});

describe('real life WhatsApp messages', () => {
  it('drops chat timestamps, forward marks and greetings, and finds the name inside the greeting', () => {
    const r = parseRecipeText(`הועברה
[10:31, 25.12.2026] דודה שרה: היי אמא, הנה המתכון לעוגת תפוחים 😘
[10:32, 25.12.2026] דודה שרה: 3 ביצים
כוס סוכר
[10:33, 25.12.2026] דודה שרה: מערבבים הכל ואופים 40 דקות
בתיאבון!!!`);
    expect(r).toMatchObject({ title: 'עוגת תפוחים', ingredients: ['3 ביצים', 'כוס סוכר'], steps: ['מערבבים הכל ואופים 40 דקות'] });
    expect(parseRecipeText('25/12/2026, 10:31 - שרה: מרק כתום\n2 גזרים\nמבשלים שעה').title).toBe('מרק כתום');
  });

  it.each([
    ['מה צריך?', 'איך מכינים?'],
    ['*מרכיבים* 🛒', '*הכנה* 👩‍🍳'],
    ['המצרכים:', 'הוראות ההכנה -'],
    ['חומרים', 'איך עושים'],
    ['מצרכים למתכון:', 'אופן הכנה:'],
    ['צריך:', 'להכנה:'],
  ])('understands the headings %s / %s', (ingredients, steps) => {
    const r = parseRecipeText(`קוסקוס מהיר\n${ingredients}\n🔸 2 כוסות קוסקוס\n🔸 כף שמן\n${steps}\n1️⃣ מרתיחים מים\n2️⃣ שופכים על הקוסקוס ומכסים`);
    expect(r.title).toBe('קוסקוס מהיר');
    expect(r.ingredients).toEqual(['2 כוסות קוסקוס', 'כף שמן']);
    expect(r.steps).toEqual(['מרתיחים מים', 'שופכים על הקוסקוס ומכסים']);
  });

  it('keeps the parts of a recipe as headers in the ingredients, and next to the step in the steps', () => {
    const r = parseRecipeText(`בורקס גבינה
מצרכים לבצק:
3 כוסות קמח
200 גרם חמאה
למילוי
250 גרם גבינה
קורט מלח
אופן ההכנה
לבצק:
לשים קמח וחמאה
למילוי:
מערבבים גבינה ומלח`);
    expect(r.ingredients).toEqual(['לבצק:', '3 כוסות קמח', '200 גרם חמאה', 'למילוי:', '250 גרם גבינה', 'קורט מלח']);
    expect(r.steps).toEqual(['לבצק: לשים קמח וחמאה', 'למילוי: מערבבים גבינה ומלח']);
  });

  it('reads servings and times, without turning them into ingredients or steps', () => {
    const r = parseRecipeText('קציצות\n👨‍👩‍👧 4-6 מנות · ⏱️ 35 דק׳\nהכנה: 20 דקות\nזמן בישול: שעה וחצי\nחצי קילו בשר\n2 פרוסות לחם\nמגלגלים קציצות');
    expect(r).toMatchObject({ servings: 4, prepMinutes: 20, cookMinutes: 90, ingredients: ['חצי קילו בשר', '2 פרוסות לחם'], steps: ['מגלגלים קציצות'] });
    expect(parseRecipeText('טוסט\n2 פרוסות לחם\nצולים').servings).toBeUndefined();
    expect(parseRecipeText('עוגיות\nיוצא 30 עוגיות\nכוס קמח\nאופים').servings).toBe(30);
    expect(parseRecipeText('קציצות\nקילו כרישה\n2 ביצים\nמטגנים.\nזה יוצא בערך 20 קציצות.')).toMatchObject({ servings: 20, steps: ['מטגנים.'] });
  });

  it('splits ingredients that were written in one line, but not a remark after a comma', () => {
    const r = parseRecipeText('עוגה בחושה\n3 ביצים, כוס סוכר, 2 כוסות קמח, שקית אבקת אפייה\n1 תפוז, סחוט\nמערבבים ואופים');
    expect(r.ingredients).toEqual(['3 ביצים', 'כוס סוכר', '2 כוסות קמח', 'שקית אבקת אפייה', '1 תפוז, סחוט']);
  });

  it('puts the amount first when it was written last', () => {
    expect(parseRecipeText('עוגה\nמצרכים\nקמח - 2 כוסות\nשמן: חצי כוס\nביצים – 3').ingredients).toEqual(['2 כוסות קמח', 'חצי כוס שמן', '3 ביצים']);
  });

  it('treats numbered lines without a verb as steps', () => {
    const r = parseRecipeText('ביצה קשה\nביצה אחת\n1. סיר קטן עם מים\n2. 10 דקות על האש');
    expect(r.ingredients).toEqual(['ביצה אחת']);
    expect(r.steps).toEqual(['סיר קטן עם מים', '10 דקות על האש']);
  });

  it('never drops a line it does not understand', () => {
    const words = 'קטיפה ירוקה בצל כוכבים';
    const r = parseRecipeText(`${words}\nמשהו לא ברור\nעוד משפט ארוך מאוד שאין בו שום פועל מוכר ושום כמות בכלל כאן`);
    expect([r.title, ...r.ingredients, ...r.steps, r.notes].join('\n')).toContain('משהו לא ברור');
    expect([r.title, ...r.ingredients, ...r.steps, r.notes].join('\n')).toContain('שום פועל מוכר');
    expect(r.title).toBe(words);
  });

  it('reads back every recipe that the app itself sends as text', () => {
    for (const recipe of FIXTURES) {
      const r = parseRecipeText(recipeToShareText({ ...recipe, createdAt: 1, updatedAt: 1, source: { url: 'https://example.com/a', site: 'example.com' } }, recipe.servings, true));
      expect(r.title).toBe(recipe.title);
      expect(r.ingredients).toEqual(recipe.ingredients);
      expect(r.steps).toEqual(recipe.steps);
      expect(r.servings).toBe(recipe.servings);
      expect(r.notes).toBe(recipe.notes.trim());
      expect(r.prepMinutes).toBe(recipe.prepMinutes + recipe.cookMinutes);
    }
  });
});

describe('ברכה שיש בה מתכון', () => {
  it('שום מצרך לא הולך לאיבוד', () => {
    expect(parseRecipeText('הנה המתכון: 2 כוסות קמח, 3 ביצים, כוס סוכר, חצי כוס שמן').ingredients).toEqual(['2 כוסות קמח', '3 ביצים', 'כוס סוכר', 'חצי כוס שמן']);
    const long = parseRecipeText('היי אמא, 2 כוסות קמח 3 ביצים וכוס סוכר\nלערבב הכול ולאפות');
    expect(long.ingredients).toEqual(['2 כוסות קמח', '3 ביצים', 'כוס סוכר']);
    expect(long.steps).toEqual(['לערבב הכול ולאפות']);
  });
  it('ברכה רגילה עדיין לא מצרך, גם אם יש בה מספר מנות', () => {
    const r = parseRecipeText('היי אמא, הנה המתכון לעוגת תפוחים ל-12 מנות\n3 ביצים\n2 כוסות קמח');
    expect(r.ingredients).toEqual(['3 ביצים', '2 כוסות קמח']);
    expect(r.title).toContain('עוגת תפוחים');
  });
  it('פסיק בתוך מספר לא חותך את המצרך', () => {
    expect(parseRecipeText('מצרכים: 1,5 כוסות קמח, 3 ביצים,כוס סוכר').ingredients).toEqual(['1,5 כוסות קמח', '3 ביצים', 'כוס סוכר']);
  });
});

/** הודעות כמו שהן באמת מגיעות: פסקה אחת, הכתבה קולית, העברה, ודברים שנזכרו בהם בסוף */
const MESSY: Record<string, { text: string; is: Partial<ReturnType<typeof parseRecipeText>>; /** מילים שהן לא חלק מהמתכון, ומותר שלא יופיעו */ dropped?: string }> = {
  'פסקה אחת, בלי כותרות': {
    text: 'עוגת תפוחים של שרה. 3 תפוחים, 2 כוסות קמח, כוס סוכר, חצי כוס שמן ו-3 ביצים. מקלפים את התפוחים וחותכים לקוביות. מערבבים הכל ביחד ואופים בתנור 40 דקות על 180. בהצלחה!',
    is: {
      title: 'עוגת תפוחים של שרה',
      ingredients: ['3 תפוחים', '2 כוסות קמח', 'כוס סוכר', 'חצי כוס שמן', '3 ביצים'],
      steps: ['מקלפים את התפוחים וחותכים לקוביות.', 'מערבבים הכל ביחד ואופים בתנור 40 דקות על 180.'],
      notes: '',
    },
    dropped: 'בהצלחה',
  },
  'הכתבה קולית, בלי שום סימן פיסוק': {
    text: 'קציצות של דודה רחל לוקחים חצי קילו בשר ביצה בצל מגורר וכוס פירורי לחם מערבבים הכל טוב עושים כדורים ומטגנים בשמן חם 5 דקות מכל צד אה וגם 2 כפות פטרוזיליה',
    is: {
      title: 'קציצות של דודה רחל',
      ingredients: ['חצי קילו בשר', 'ביצה', 'בצל מגורר', 'כוס פירורי לחם', '2 כפות פטרוזיליה'],
      steps: ['מערבבים הכל טוב', 'עושים כדורים ומטגנים בשמן חם 5 דקות מכל צד'],
    },
    dropped: 'לוקחים אה וגם',
  },
  'הכתבה עם מספרים במילים': {
    text: 'אז ככה בשביל הקוגל צריך חבילה של אטריות שלוש ביצים חצי כוס סוכר ורבע כוס שמן מבשלים את האטריות ומסננים אחר כך מערבבים את הכל ושמים בתבנית ואופים שעה עד שזה חום',
    is: {
      title: 'הקוגל',
      ingredients: ['חבילה של אטריות', 'שלוש ביצים', 'חצי כוס סוכר', 'רבע כוס שמן'],
      steps: ['מבשלים את האטריות ומסננים', 'אחר כך מערבבים את הכל ושמים בתבנית ואופים שעה עד שזה חום'],
    },
    dropped: 'אז ככה בשביל צריך',
  },
  'הכתבה עם המילים "מצרכים" ו"הכנה" באמצע': {
    text: 'אורז לבן מצרכים 2 כוסות אורז 4 כוסות מים כפית מלח הכנה לשים הכל בסיר ולבשל 20 דקות',
    is: { title: 'אורז לבן', ingredients: ['2 כוסות אורז', '4 כוסות מים', 'כפית מלח'], steps: ['לשים הכל בסיר ולבשל 20 דקות'] },
    dropped: 'מצרכים הכנה',
  },
  "אימוג'י בכל מקום, ½ וספרות": {
    text: '🍰 עוגת גבינה פירורים 🍰\n🧀 500 גרם גבינה לבנה 5%\n🥚🥚 4 ביצים\n🍚 ½ כוס סוכר\n🥛 1 1/2 כוסות חלב\n✨ מערבבים הכל ✨\n🔥 170 מעלות 50 דקות\n😘😘😘\nבהצלחה אמא יקרה ❤️',
    is: { title: 'עוגת גבינה פירורים', ingredients: ['500 גרם גבינה לבנה 5%', '4 ביצים', '½ כוס סוכר', '1 1/2 כוסות חלב'], steps: ['מערבבים הכל', '170 מעלות 50 דקות'], notes: '' },
    dropped: 'בהצלחה אמא יקרה',
  },
  'כמה הודעות שהועברו, עם שעות, ומצרך שנזכרו בו אחר כך': {
    text: "הועבר\n[24/12/2026, 18:02] מיכל: אמא זה המתכון של הפשטידה\n[24/12/2026, 18:03] מיכל: פשטידת ברוקולי\n[24/12/2026, 18:03] מיכל: 1 שקית ברוקולי קפוא\n3 ביצים\n1½ כוסות גבינה מגוררת\n[24/12/2026, 18:04] מיכל: מבשלים את הברוקולי 5 דק' ומסננים\nמערבבים עם השאר\nתנור 180 חצי שעה\n[24/12/2026, 18:05] מיכל: אה וגם 2 כפות שמן\n[24/12/2026, 18:05] מיכל: 👍",
    is: {
      title: 'פשטידת ברוקולי',
      ingredients: ['1 שקית ברוקולי קפוא', '3 ביצים', '1½ כוסות גבינה מגוררת', '2 כפות שמן'],
      steps: ["מבשלים את הברוקולי 5 דק' ומסננים", 'מערבבים עם השאר', 'תנור 180 חצי שעה'],
      notes: '',
    },
    dropped: 'הועבר מיכל אמא זה המתכון של הפשטידה אה וגם 24/12/2026 18:02 18:03 18:04 18:05',
  },
  'סיפור לפני, ופרידה אחרי': {
    text: 'היי אמא! מה שלומך? דיברתי עם רונית והיא נתנה לי את המתכון לעוגיות טחינה שאהבת. כוס טחינה, כוס סוכר, 2 כוסות קמח, 200 גרם חמאה. מערבבים, עושים כדורים, אופים 12 דקות ב-180. תגידי לי איך יצא, נשיקות 😘',
    is: {
      title: 'עוגיות טחינה',
      ingredients: ['כוס טחינה', 'כוס סוכר', '2 כוסות קמח', '200 גרם חמאה'],
      steps: ['מערבבים, עושים כדורים, אופים 12 דקות ב-180.'],
      notes: 'דיברתי עם רונית והיא נתנה לי את המתכון לעוגיות טחינה שאהבת.\nתגידי לי איך יצא, נשיקות 😘',
    },
    dropped: 'היי אמא מה שלומך',
  },
  'כותרות בתוך פסקה אחת': {
    text: 'לביבות קישואים מצרכים: 3 קישואים, 2 ביצים, 4 כפות קמח, מלח ופלפל אופן ההכנה: מגררים את הקישואים וסוחטים. מערבבים עם השאר. מטגנים בשמן חם עד שזהוב. טיפ: לסחוט טוב טוב',
    is: {
      title: 'לביבות קישואים',
      ingredients: ['3 קישואים', '2 ביצים', '4 כפות קמח', 'מלח ופלפל'],
      steps: ['מגררים את הקישואים וסוחטים.', 'מערבבים עם השאר.', 'מטגנים בשמן חם עד שזהוב.'],
      notes: 'לסחוט טוב טוב',
    },
    dropped: 'מצרכים אופן ההכנה טיפ',
  },
  'השם, נקודתיים והכול ברצף, ומצרך שנשכח': {
    text: 'פנקייקים: כוס קמח, כוס חלב, מערבבים ומטגנים משני הצדדים. שכחתי, צריך גם 2 ביצים. בתאבון 😋',
    is: { title: 'פנקייקים', ingredients: ['כוס קמח', 'כוס חלב', '2 ביצים'], steps: ['מערבבים ומטגנים משני הצדדים.'] },
    dropped: 'שכחתי צריך גם בתאבון',
  },
  'הכמויות בתוך ההוראות: הכול נשאר בהכנה, כמו שנכתב': {
    text: 'אורז לבן: מטגנים כוס אורז בכף שמן, מוסיפים כוס וחצי מים רותחים וכפית מלח, מכסים ומבשלים על אש נמוכה 18 דקות',
    is: { title: 'אורז לבן', ingredients: [], steps: ['מטגנים כוס אורז בכף שמן', 'מוסיפים כוס וחצי מים רותחים וכפית מלח', 'מכסים ומבשלים על אש נמוכה 18 דקות'] },
  },
  'לא ברור איזו כמות שייכת למה: לא נוגעים': {
    text: 'עוגה קמח 2 כוסות סוכר כוס ביצים 3 מערבבים ואופים חצי שעה',
    is: { ingredients: [], steps: ['עוגה קמח 2 כוסות סוכר כוס ביצים 3 מערבבים ואופים חצי שעה'] },
  },
};

describe('הודעות מבולגנות', () => {
  const words = (text: string) => text.split(/[\s,.!?:]+/).map((w) => w.replace(/^ו-?(?=.{2})|[^\p{L}\p{N}%½/]/gu, '')).filter(Boolean);
  for (const [name, { text, is, dropped = '' }] of Object.entries(MESSY)) {
    it(name, () => expect(parseRecipeText(text)).toMatchObject(is));
    it(`${name}: שום מילה לא הלכה לאיבוד`, () => {
      const r = parseRecipeText(text);
      const kept = new Set([...words([r.title, ...r.ingredients, ...r.steps, r.notes].join(' ')), ...words(dropped), ...dropped.split(' ').flatMap(words)]);
      expect(words(text).filter((w) => !kept.has(w))).toEqual([]);
    });
  }

  it('מילות פרידה בסוף הן לא שלב', () => {
    for (const bye of ['בהצלחה!', 'בתיאבון 😋', 'בהצלחה ובתיאבון לכולם', '❤️❤️'])
      expect(parseRecipeText(`מרק כתום\n2 גזרים\nמבשלים שעה\n${bye}`), bye).toMatchObject({ steps: ['מבשלים שעה'], notes: '' });
    expect(parseRecipeText('מרק כתום\n2 גזרים\nמבשלים שעה\nתספרי לי איך יצא 😘')).toMatchObject({ steps: ['מבשלים שעה'], notes: 'תספרי לי איך יצא 😘' });
  });

  it('"ועוד" עם זמן הוא שלב, ועם כמות הוא מצרך', () => {
    const r = parseRecipeText('ביצים\n4 ביצים\nמבשלים 8 דקות\nועוד 2 דקות בלי אש\nועוד כפית מלח');
    expect(r).toMatchObject({ ingredients: ['4 ביצים', 'כפית מלח'], steps: ['מבשלים 8 דקות', 'ועוד 2 דקות בלי אש'] });
  });
});
