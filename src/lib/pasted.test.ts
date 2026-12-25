import { describe, expect, it } from 'vitest';
import { FIXTURES } from '../test/fixtures';
import { MESSAGES, NOT_RECIPES } from '../test/messages';
import { understandPaste, whatToCheck, withPageDetails, type PastedText } from './pasted';
import { recipeLinkText, recipeToShareText } from './share';
import { encodeRecipe } from './shareLink';

const full = 'מרק כתום\n2 גזרים\n1 בטטה\nמבשלים שעה';

describe('understandPaste', () => {
  it('knows a link, with or without words around it', () => {
    expect(understandPaste('https://a-example.com/soup')).toEqual({ kind: 'link', url: 'https://a-example.com/soup' });
    expect(understandPaste('מרק כתום | טעים\nhttps://a-example.com/soup')).toEqual({ kind: 'link', url: 'https://a-example.com/soup' });
    expect(understandPaste('  \n ')).toEqual({ kind: 'empty' });
  });

  it('reads text into a draft, with a guess of the kind', () => {
    expect(understandPaste(full)).toMatchObject({ kind: 'text', draft: { title: 'מרק כתום', ingredients: ['2 גזרים', '1 בטטה'], steps: ['מבשלים שעה'], categories: ['soups'] } });
  });

  it('says when nothing in the text looks like a recipe, and still keeps the text', () => {
    for (const chat of ['אמא את באה היום?', 'תתקשרי אליי בבקשה', 'היי מה נשמע אני מגיעה ביום שישי עם הילדים ונביא איתנו עוגה אז לא צריך להכין כלום', 'כל הכבוד על המתכון שלך! היה טעים מאוד, כולם אהבו'])
      expect(understandPaste(chat), chat).toMatchObject({ kind: 'text', isRecipe: false });
    for (const recipe of [full, 'סלט\nמצרכים: עגבנייה, מלפפון, בצל', 'חצי קילו בשר ביצה בצל מגורר', 'אורז לבן: מטגנים אורז בשמן, מוסיפים מים ומבשלים']) expect(understandPaste(recipe), recipe).toMatchObject({ isRecipe: true });
  });

  it('prefers a full recipe over the link next to it, and keeps the link as the source', () => {
    expect(understandPaste(`${full}\nhttps://a-example.com/soup`)).toMatchObject({ kind: 'text', draft: { title: 'מרק כתום', steps: ['מבשלים שעה'], source: { url: 'https://a-example.com/soup', site: 'a-example.com' } } });
  });

  it('prefers a recipe that was sent from the app, also when its text came along', async () => {
    const data = await encodeRecipe({ ...FIXTURES[0], createdAt: 1, updatedAt: 1 });
    const message = `${recipeToShareText({ ...FIXTURES[0], createdAt: 1, updatedAt: 1 })}\nלהוספה לספר: https://app.example.com/#/import/${data}`;
    expect(understandPaste(message)).toEqual({ kind: 'shared', data });
    expect(understandPaste(recipeLinkText(FIXTURES[0], `https://app.example.com/#/import/${data}`))).toEqual({ kind: 'shared', data });
  });
});

describe('הודעות אמיתיות, מהטקסט ועד מה שאומרים לה', () => {
  const read = (text: string) => understandPaste(text) as PastedText;
  const said = ({ draft, more, unsure }: PastedText) => whatToCheck(draft, { unsure, more: more.length });

  it.each(MESSAGES)('$about', (m) => {
    const got = read(m.text);
    expect(got.isRecipe).toBe(true);
    expect({ title: got.draft.title, ingredients: got.draft.ingredients, steps: got.draft.steps }).toEqual({ title: m.title, ingredients: m.ingredients, steps: m.steps });
    expect(got.more.map((r) => r.title)).toEqual(m.more ?? []);
    if (m.notes !== undefined) expect(got.draft.notes).toBe(m.notes);
    if (m.check) expect(said(got)).not.toContain('מילאתי בשבילך');
    else expect(said(got)).toContain('מילאתי בשבילך');
  });

  it.each(MESSAGES)('שום מצרך, כמות או שלב לא הלכו לאיבוד: $about', (m) => {
    const { draft, more } = read(m.text);
    const kept = [draft, ...more].flatMap((d) => [d.title, ...d.ingredients!, ...d.steps!, d.notes]).join('\n');
    const amounts = m.text.split('\n').map((l) => l.replace(/^\[.*?\]|^\d+\. |^מתכון \d/, '')).join('\n').match(/[\d¼½¾]+|כוס\S*|כפ?ו?י?ת?(?= )|קופס\S+|חביל\S+|חצי|רבע/g) ?? [];
    for (const amount of amounts) expect(kept, amount).toContain(amount);
  });

  it.each(NOT_RECIPES)('לא מתכון: %s', (text) => expect(understandPaste(text)).toMatchObject({ isRecipe: false }));

  it('מתכון שהאפליקציה עצמה שולחת חוזר בדיוק כמו שהיה, בלי מצרכים שנוספו מתוך השלבים', () => {
    for (const r of FIXTURES) expect(read(recipeToShareText({ ...r, createdAt: 1, updatedAt: 1 })), r.title).toMatchObject({ draft: { title: r.title, ingredients: r.ingredients, steps: r.steps }, more: [], unsure: false });
  });

  // הגבול רחב כי מכונת הבדיקות עמוסה לפעמים. ביטוי שהזמן שלו ריבועי היה לוקח כאן דקות
  it('הודעה ענקית שהודבקה בטעות לא תוקעת את הטלפון', { timeout: 60_000 }, () => {
    for (const piece of ['מילה ', '2 ', 'כוס ', 'מערבבים, ', '2 כוסות קמח\n', 'היי אמא מה שלומך ', 'הבטחתי לך את זה כבר אתמול בטלפון כשדיברנו\n', 'לוקחים 3 תפוחי אדמה ומגררים. ', 'סלט כרוב\n2 כרובים\nכף סוכר\nקוצצים\n', '30 - ', '(', 'א: ', 'מתכון של ', '😘']) {
      const started = performance.now();
      understandPaste(piece.repeat(100_000 / piece.length));
      expect(performance.now() - started, piece).toBeLessThan(5000);
    }
  });
});

describe('whatToCheck', () => {
  const draft = { title: 'מרק', ingredients: ['2 גזרים'], steps: ['מבשלים'] };
  it.each([
    [draft, {}, 'מילאתי בשבילך. כדאי לעבור ולבדוק.'],
    [draft, { unsure: true }, 'כתבתי מה שהבנתי. כדאי לבדוק שלא חסר שום מצרך.'],
    [{ ...draft, title: '' }, { unsure: true }, 'כתבתי מה שהבנתי. נשאר להשלים את השם.'],
    [{ ...draft, ingredients: [] }, {}, 'כתבתי מה שהבנתי. נשאר להשלים את המצרכים.'],
    [{}, {}, 'כתבתי מה שהבנתי. נשאר להשלים את השם, את המצרכים ואת ההכנה.'],
    [draft, { more: 1 }, 'היו כאן שני מתכונים. זה הראשון, והשני מחכה לך ב"הוספה".'],
    [draft, { more: 2 }, 'היו כאן 3 מתכונים. זה הראשון, והשאר מחכים לך ב"הוספה".'],
  ])('%j %j', (d, about, text) => expect(whatToCheck(d, about)).toBe(text));
});

describe('withPageDetails', () => {
  const page = { title: 'שם מהדף', image: 'data:image/jpeg;base64,AA', source: { url: 'https://a-example.com/', site: 'א' }, categories: ['soups' as const] };
  it('adds the name, picture and source of the page to the text she pasted', () => {
    expect(withPageDetails({ title: 'מצרכים', ingredients: ['גזר'] }, page)).toEqual({ ...page, ingredients: ['גזר'] });
    expect(withPageDetails({ title: 'שלי' }, undefined)).toEqual({ title: 'שלי' });
  });
});
