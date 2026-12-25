import { describe, expect, it } from 'vitest';
import { COLLECTION } from '../data/recipes';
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
    const kept = [draft, ...more].flatMap((d) => [d.title, ...d.ingredients!, ...d.steps!, d.notes, d.servings]).join('\n');
    const amounts = m.text.split('\n').map((l) => l.replace(/^\[.*?\]|^\d+[.)] |^מתכון \d/, '')).join('\n').match(/[\d¼½¾]+|כוס[א-ת]*|כפ?ו?י?ת?(?= )|קופס[א-ת]+|חביל[א-ת]+|חצי|רבע/g) ?? [];
    for (const amount of amounts) expect(kept, amount).toContain(amount);
  });

  it.each(NOT_RECIPES)('לא מתכון: %s', (text) => expect(understandPaste(text)).toMatchObject({ isRecipe: false }));

  it('מתכון שהאפליקציה עצמה שולחת חוזר בדיוק כמו שהיה, בלי מצרכים שנוספו מתוך השלבים', () => {
    // גם כל הספר שמגיע עם האפליקציה: שם יש את כל המידות, הכותרות והניסוחים
    for (const r of [...FIXTURES, ...COLLECTION]) {
      const { draft, more, unsure } = read(recipeToShareText({ ...r, createdAt: 1, updatedAt: 1 }));
      expect({ title: draft.title, ingredients: draft.ingredients, steps: draft.steps, servings: draft.servings }, r.title).toEqual({ title: r.title, ingredients: r.ingredients, steps: r.steps, servings: r.servings });
      expect({ more, unsure }, r.title).toEqual({ more: [], unsure: false });
    }
  });

  describe('אותו מתכון, בכל דרך שאפשר לפתוח, לרשום ולחתום אותו', () => {
    const NAMES = ['עוגת תפוזים', 'מרק עדשים', 'קציצות ברוטב', 'שקשוקה', 'לביבות קישואים'];
    const OPENINGS = [
      (n: string) => n,
      (n: string) => `*${n}* 🍽️`,
      (n: string) => `בקיצור ${n}`,
      (n: string) => `נו אז ${n}-`,
      (n: string) => `המתכון ל${n}:`,
      (n: string) => `מצרכים ל${n}:`,
      (n: string) => `${n}, לוקחים`,
      (n: string) => `${n} ל-6 אנשים`,
      (n: string) => `${n}, זה מה שאני זוכרת:`,
      (n: string) => `איך מכינים ${n}? ככה:`,
      (n: string) => `הבטחתי ולא שכחתי! ${n} -`,
      (n: string) => `היי פרחי מה שלומך? הנה המתכון ל${n}`,
      (n: string) => `גילה שלחה לי, תעבירי גם לרבקה.\n${n}`,
      (n: string) => `פרחוש מתכון מנצח ל${n} מחברה בעבודה:`,
      (n: string) => `אהלן זו רותי 🙂 רשמתי לך את המתכון ל${n}:`,
      (n: string) => `סליחה על ההודעות הארוכות 😂 אז ככה: ל${n} צריך`,
      (n: string) => `אמא היום בצהריים הייתי אצל דודה שושנה והיא לימדה אותי להכין ${n}, תקשיבי:`,
    ];
    const NO_NAME = [() => '', () => 'מה נשמע אמא? 🌸', () => "פרח'לה,"];
    const LISTS = [
      ['2 צרורות פטרוזיליה', '20 גר מלח', 'כף גדושה פפריקה', '3 ביצים'],
      ['חצי קילו קמח', '2 ראשי שום', 'בצל אחד', '300 מ"ל מים', 'כוס וחצי סוכר'],
    ];
    const STYLES = [
      (l: string[]) => `\n${l.join('\n')}\n`,
      (l: string[]) => `\n${l.map((x) => `- ${x}`).join('\n')}\n`,
      (l: string[]) => `\n${l.join(', ')}\n`,
      (l: string[]) => ` ${l.join(', ')}. `,
      (l: string[]) => ` ${l.join(' + ')}. `,
      (l: string[]) => ` ${l.join(' ')} `,
    ];
    const COOKING = ['מערבבים הכול ואופים 40 דקות', 'את מערבבת הכול. אחר כך את אופה 40 דקות', 'לערבב ולאפות 40 דק 180'];
    const GOODBYES = ['', '. נשיקות, מאיה', '\nנשיקות, מאיה', '. בהצלחה! דליה', '\nבהצלחה! דליה', '\nתגידי לי איך יצא 😘', '\nשלך, רחל', '.\nרחל'];

    it.each(STYLES.map((style, i) => [i, style] as const))('רשימה מסוג %i', (_, style) => {
      let turn = 0;
      for (const opening of [...OPENINGS, ...NO_NAME])
        for (const list of LISTS)
          for (const goodbye of GOODBYES) {
            const [name, cooking] = [NAMES[turn % NAMES.length], COOKING[turn++ % COOKING.length]];
            const text = `${opening(name)}${style(list)}${cooking}${goodbye}`.trim();
            const got = read(text);
            expect({ title: got.draft.title, ingredients: got.draft.ingredients, more: got.more }, text).toEqual({ title: OPENINGS.includes(opening) ? name : '', ingredients: list, more: [] });
            expect(got.draft.steps!.join(' '), text).toContain('40');
            expect(got.draft.steps!.join(' '), text).not.toMatch(/מאיה|דליה|רחל|נשיקות|בהצלחה|תגידי/);
          }
    });
  });

  it('"מילאתי בשבילך" נאמר רק כשכל כמות שבהודעה הגיעה למצרכים או לשלבים, גם בהודעה בלי שום סדר', { timeout: 60_000 }, () => {
    const CHAT = ['היי פרחי מה שלומך', 'גילה שלחה לי את זה', 'דיברתי עם רותי אתמול', 'הילדים אוהבים את זה', 'לא לדלג על זה', 'תראי איזה יופי', 'אל תגלי לאף אחד', 'זה מה שאני זוכרת'];
    const NAMES = ['עוגת תפוזים', 'מרק עדשים', 'המתכון לקציצות', 'שקשוקה', 'קובה חמוסטה', 'חמין של אמא'];
    const FOOD = ['2 כוסות אורז', '3 ביצים', 'חצי קילו קמח', '4 כפות סוכר', '200 גרם חמאה', 'שתי עגבניות', '4 שיני שום', '2 צרורות נענע', 'חבילת שמרים', 'רבע כוס שמן'];
    const COOKING = ['מערבבים הכול', 'אופים 40 דקות', 'את מטגנת את זה טוב', 'לבשל שעה', 'תוסיפי מלח'];
    const BETWEEN = ['\n', '\n', '. ', ', ', ' ', ' - ', ': ', ' + ', '! ', ' 😘 '];
    // אקראי, אבל אותו דבר בכל הרצה
    let seed = 7;
    const random = (n: number) => (seed = (seed * 48271) % 2147483647) % n;
    const pick = <T>(from: T[]) => from[random(from.length)];
    let sure = 0;
    for (let i = 0; i < 600; i++) {
      const start = random(FOOD.length);
      const food = [...FOOD, ...FOOD].slice(start, start + 2 + random(4));
      const parts = [...food];
      for (let n = random(4); n > 0; n--) parts.splice(random(parts.length + 1), 0, pick(CHAT));
      parts.splice(random(2), 0, pick(NAMES));
      for (let n = 1 + random(3); n > 0; n--) parts.splice(parts.length - random(2), 0, pick(COOKING));
      const text = parts.map((p, k) => (k > 0 ? pick(BETWEEN) : '') + p).join('');
      const got = read(text);
      if (!said(got).startsWith('מילאתי')) continue;
      sure++;
      const kept = [...got.draft.ingredients!, ...got.draft.steps!].join('\n');
      for (const f of food) expect(kept, text).toContain(f);
    }
    expect(sure).toBeGreaterThan(80);
  });

  // הגבול רחב כי מכונת הבדיקות עמוסה לפעמים. ביטוי שהזמן שלו ריבועי היה לוקח כאן דקות
  it('הודעה ענקית שהודבקה בטעות לא תוקעת את הטלפון', { timeout: 60_000 }, () => {
    for (const piece of ['מילה ', 'קמח, סוכר, ביצים, חלב\n', '2 ', 'כוס ', 'מערבבים, ', '2 כוסות קמח\n', 'היי אמא מה שלומך ', 'הבטחתי לך את זה כבר אתמול בטלפון כשדיברנו\n', 'לוקחים 3 תפוחי אדמה ומגררים. ', 'סלט כרוב\n2 כרובים\nכף סוכר\nקוצצים\n', '30 - ', '(', 'א: ', 'מתכון של ', '😘']) {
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
