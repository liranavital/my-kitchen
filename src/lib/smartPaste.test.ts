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
      const r = parseRecipeText(recipeToShareText({ ...recipe, createdAt: 1, updatedAt: 1, source: { url: 'https://example.com/a', site: 'example.com' } }));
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
    expect(long.ingredients.join(' ')).toContain('2 כוסות קמח 3 ביצים וכוס סוכר');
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
