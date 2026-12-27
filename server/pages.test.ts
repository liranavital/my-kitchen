import { describe, expect, it } from 'vitest';
import { quickest } from '../src/test/quickest';
import { FRESH_PAGES, PAGES, THIRD_PAGES, type PageCase } from './pages.fixtures';
import { SEEN_PAGES } from './pagesSeen.fixtures';
import { extractPage } from './recipeFromHtml';

const read = (html: string) => extractPage(html, new URL('https://www.x.example/recipe/12')).recipe;
const all = [...PAGES, ...FRESH_PAGES, ...THIRD_PAGES, ...SEEN_PAGES];

describe('מתכונים מתוך דפים שבנויים כמו באתרים אמיתיים', () => {
  it.each(all.map((page) => [page.name, page] as [string, PageCase]))('%s', (_name, { html, want }) => {
    expect(read(html)).toEqual(want && { servings: null, prepMinutes: null, cookMinutes: null, ...want });
  });

  it('שום תגית לא יוצאת החוצה', () => {
    for (const { html } of all) expect(JSON.stringify(read(html))).not.toMatch(/<\/?[a-z!]/i);
    const bad = '<img src=x onerror=alert(1)>';
    const ld = (data: object) => `<script type="application/ld+json">${JSON.stringify(data)}</script>`;
    const post = { type: 'paragraph', nodes: [{ textData: { text: `2 ביצים${bad}` } }] };
    const words = ['מצרכים', 'הכנה', 'מערבבים.'].map((text) => ({ type: 'paragraph', nodes: [{ textData: { text } }] }));
    const pages = [
      `<h2>מצרכים</h2><ul><li>2 ביצים${bad}</li><li>כוס קמח</li></ul><h2>הכנה</h2><p>מערבבים${bad} ואופים.</p>`,
      `<h4>לבצק${bad}</h4><p>2 ביצים</p><p>כוס קמח</p>${ld({ '@type': 'Recipe', name: `עוגה${bad}`, recipeIngredient: ['2 ביצים', 'כוס קמח'], recipeInstructions: [`מערבבים${bad}`] })}`,
      `<script type="application/json">${JSON.stringify([words[0], post, post, words[1], words[2]])}</script>`,
    ];
    for (const html of pages) {
      expect(read(html)?.ingredients.length).toBeGreaterThan(1);
      expect(JSON.stringify(read(html))).not.toMatch(/<img|onerror/i);
    }
  });
});

describe('מהירות', () => {
  const comment = '<li class="comment depth-1"><div class="comment-body"><cite class="fn">רינה</cite><a href="#c">3 בינואר בשעה 10:20</a><p>הכנתי עם 2 כוסות קמח ויצא מושלם, תודה רבה על המתכון</p></div></li>\n';
  const heavy = (html: string) => html.replace(/<\/body>/i, `<ul>${comment.repeat(2400)}</ul></body>`);

  // נמדד לבד: 10–45 אלפיות השנייה
  it('דף רגיל של 450KB', () => {
    const pages = PAGES.filter((p) => p.want && /<\/body>/i.test(p.html)).slice(0, 8).map((p) => heavy(p.html));
    expect(pages[0].length).toBeGreaterThan(400_000);
    pages.forEach(read);
    expect(pages.map((html) => quickest(() => read(html), 150)).sort((a, b) => a - b)[pages.length >> 1]).toBeLessThan(150);
  });

  const json = (data: unknown) => `<script type="application/json">${JSON.stringify(data)}</script>`;
  const flatList = `<script type="application/ld+json">${JSON.stringify({ '@type': 'Recipe', name: 'א', recipeIngredient: Array.from({ length: 200 }, (_, i) => `${i % 3} ביצים`), recipeInstructions: ['מערבבים'] })}</script>`;
  it.each<[string, string]>([
    ['טקסט אחד בגודל 4MB', `מצרכים${'< '.repeat(2_000_000)}`],
    ['מספרים בלי סוף', `מצרכים<p>${'1 '.repeat(2_000_000)}</p>`],
    ['תוויות של זמן', `מצרכים<p>${'זמן '.repeat(1_000_000)}`],
    ['שברים שלא נסגרו', `מצרכים${'<sup '.repeat(400_000)}`],
    ['שברים', `מצרכים${'<sup>1</sup>/<sub>'.repeat(60_000)}`],
    ['חלקים של שורה', `מצרכים${'<p><span>קמח</span><span>2 כוסות</span></p>'.repeat(30_000)}`],
    ['שורות של טבלה', `מצרכים<table>${'<tr><td>2<td>ביצים'.repeat(60_000)}`],
    ['שמות class ארוכים', `מצרכים<div class="${'share-'.repeat(100_000)}">א</div>`],
    ['עיצוב שלא נסגר', `מצרכים${'<i style="font-weight:'.repeat(60_000)}`],
    ['נתונים מקוננים', `<script type="application/json">${'['.repeat(400_000)}</script>`],
    ['המון פסקאות בנתונים', json(Array(60_000).fill({ type: 'paragraph', text: 'מצרכים' }))],
    ['המון דפים בתוך הנתונים', json(Array(3000).fill('<p>מצרכים</p><p>2 ביצים</p>'.repeat(5)))],
    ['זמן הכנה שלא נגמר', `<script type="application/ld+json">${JSON.stringify({ '@type': 'Recipe', name: 'א', totalTime: '1 שעה '.repeat(150_000), recipeIngredient: ['2 ביצים'], recipeInstructions: ['מערבבים'] })}</script>`],
    ['המון נתונים שבורים', '<script type="application/json">{"a"</script>'.repeat(20_000)],
    ['אותו מצרך שוב ושוב, מול רשימה ארוכה', flatList + '<p>0 ביצים</p><p>1 ביצים</p><p>2 ביצים</p>'.repeat(40_000)],
  ])('דף עוין לא תוקע את השרת: %s', (_name, html) => {
    expect(quickest(() => read(html), 1500)).toBeLessThan(1500);
  });
});

/** כל תיקון כאן נולד מאתר אחד. באתרים אחרים אותה שורה היא בדיוק מה שצריך לקנות, ואסור לגעת בה */
describe('כלל שנולד מאתר אחד לא משנה שורה תקינה באתר אחר', () => {
  const STEPS = ['מערבבים את הכול.', 'אופים 40 דקות.'];
  const data = (recipeIngredient: string[]) => `<script type="application/ld+json">${JSON.stringify({ '@type': 'Recipe', name: 'מתכון', recipeIngredient, recipeInstructions: STEPS })}</script>`;
  const items = (lines: string[]) => `<ul>${lines.map((l) => `<li>${l}</li>`).join('')}</ul>`;

  it.each([
    ['מספר של נתח, של פסטה ושל קמח', ["קילו בשר כתף מס' 5", 'חבילת ספגטי מספר 5', 'כוס קמח 00', 'מיכל שמנת מתוקה 250', 'קופסת שימורים 400']],
    ['תיאור עם מספרים אחרי פסיק', ['1 ק"ג בשר טחון, חצי בקר, חצי כבש', '3 בצלים, 2 קצוצים, 1 פרוס לטבעות', '6 ביצים, 4 שלמות, 2 חלמונים', '3 כפות שמן, 1 כף לטיגון, 2 כפות לרוטב']],
    ['מצרך שמתחיל ב"תבנית"', ['תבנית בצק פריך מוכנה', 'תבנית ביצי שליו', '2 תבניות טארטלט מוכנות', 'כוס סוכר']],
    ['כמויות בשורות נפרדות', ['קמח', '500', 'סוכר', '200']],
    ['חצי יחידה ומשקל', ['0.5 יחידות 400 גרם קמח', 'כוס סוכר']],
  ])('%s', (_name, lines) => {
    expect(read(data(lines))).toMatchObject({ ingredients: lines, steps: STEPS });
  });

  it('כמות, מידה ושם בשלוש שורות של אותו מצרך', () => {
    const three = (parts: string[]) => `<li itemprop="recipeIngredient">${parts.map((x) => `<div>${x}</div>`).join('')}</li>`;
    const html = `<div itemscope itemtype="https://schema.org/Recipe"><h1 itemprop="name">עוגה</h1><ul>${three(['500', 'גרם', 'קמח'])}${three(['3', 'ביצים'])}${three(['1/2', 'כוס', 'חלב'])}</ul><div itemprop="recipeInstructions"><p>מערבבים.</p><p>אופים.</p></div></div>`;
    expect(read(html)!.ingredients).toEqual(['500 גרם קמח', '3 ביצים', '1/2 כוס חלב']);
  });

  const LIST = ['2 כוסות קמח', '3 ביצים', 'כוס סוכר'];
  /** מה שכתוב בדף בין הרשימה, שבנתונים היא מלאה, ובין ההכנה */
  const after = (html: string) => read(`<h1>מתכון</h1><h2>המרכיבים</h2>${items(LIST)}${html}<h2>אופן ההכנה</h2>${items(STEPS)}${data(LIST)}`)!;
  it.each([
    ['לתשומת לבכם:', ['כל המצרכים בטמפרטורת החדר', 'מומלץ להשתמש במיץ סחוט טרי']],
    ['לפני שמתחילים', ['מחממים תנור ל-170 מעלות', 'משמנים תבנית אינגליש קייק']],
    ['להכנה מראש:', ['אפשר להכין יום קודם', 'שומרים בקופסה סגורה']],
    ['לשאלות ותגובות', ['כתבו לנו', 'נשמח לענות']],
    ['לתבנית כפולה:', ['4 כוסות קמח', '6 ביצים', '2 כוסות סוכר']],
  ])('אחרי רשימה מלאה, מה שכתוב תחת "%s" הוא לא עוד מצרכים', (title, lines) => {
    expect(after(`<p>${title}</p>${items(lines)}`).ingredients).toEqual(LIST);
  });

  it('ציוד, ערכים תזונתיים וטיפים שאחרי החלק החסר נשארים בחוץ', () => {
    const { ingredients, guessed } = after(`<p>להגשה:</p>${items(['אבקת סוכר'])}<p>ציוד:</p>${items(['מיקסר', '2 קערות'])}<p>ערכים תזונתיים</p>${items(['שומן 12 גרם'])}`);
    expect(ingredients).toEqual([...LIST, 'להגשה:', 'אבקת סוכר']);
    expect(guessed).toBe(true);
    expect(after(`<p>להגשה:</p>${items(['אבקת סוכר'])}<p>טיפים:</p>${items(['2 ביצים גדולות עדיפות'])}`).ingredients).toEqual([...LIST, 'להגשה:', 'אבקת סוכר']);
  });

  it('חלק חסר שיש בו קישור: מה שבטוח נכנס, והיא מתבקשת לבדוק', () => {
    expect(after(`<p>לציפוי:</p>${items(['<a href="/s">100 גרם שוקולד</a>', '3 כפות שמנת'])}<a href="/t">טבלת המרות</a>`)).toMatchObject({ ingredients: [...LIST, 'לציפוי:', '100 גרם שוקולד', '3 כפות שמנת'], guessed: true });
    expect(after(`<p>עיטור:</p>${items(['<a href="/s">אבקת סוכר</a>', '3 כפות שמנת'])}`).guessed).toBe(true);
  });

  it('שם של מצרך עם שתי כמויות, ומצרך שכתוב שוב בלי כמות, נשארים ברשימה', () => {
    const text = (lines: string[]) => read(`<h1>מתכון</h1><h2>מצרכים</h2>${items(lines)}<h2>אופן ההכנה</h2>${items(STEPS)}`)!.ingredients;
    expect(text(['קמח: 500 גרם, 4 כוסות', '3 ביצים'])[0]).toContain('קמח');
    expect(text(['קמח: 500 גרם, 4 כוסות', '3 ביצים'])[0]).toContain('500');
    expect(text(['2 כפות אבקת סוכר', 'אבקת סוכר', '3 ביצים'])).toEqual(['2 כפות אבקת סוכר', 'אבקת סוכר', '3 ביצים']);
    // חלונית עם שם המוצר ליד כל שורה
    expect(text(['2 כוסות קמח לבן מנופה', 'קמח לבן מנופה', '3 ביצים', '5 כפות סוכר חום', 'סוכר חום'])).toEqual(['2 כוסות קמח לבן מנופה', '3 ביצים', '5 כפות סוכר חום']);
  });

  it('תבנית והסבר על הכוס, כשההכנה כתובה רק בדף: עוברים להערות ולא נעלמים', () => {
    const lines = ['תבנית עגולה בקוטר 24', ...LIST, 'יש להשתמש בכוס של 200 מ"ל'];
    const onlyList = `<script type="application/ld+json">${JSON.stringify({ '@type': 'Recipe', name: 'מתכון', recipeIngredient: lines })}</script>`;
    const got = read(`<h1>מתכון</h1><h2>מצרכים</h2>${items(LIST)}<h2>אופן ההכנה</h2>${items(STEPS)}${onlyList}`)!;
    expect(got.ingredients).toEqual(LIST);
    expect(got.notes).toContain('תבנית עגולה בקוטר 24');
    expect(got.notes).toContain('200 מ"ל');
  });

  it('כמה מנות יוצא מהמתכון הוא לא שם של חלק', () => {
    const got = read(`<h1>מתכון</h1><p>(4-6 מנות):</p>${items(LIST)}<h2>אופן ההכנה</h2>${items(STEPS)}${data(LIST)}`)!;
    expect(got.ingredients).toEqual(LIST);
  });

  it('פסקה שמגיעה בנתונים שלוש פעמים היא שלב אחד', () => {
    const body = '<p>מצרכים:</p><ul><li>2 ביצים</li><li>כוס קמח</li></ul><p>הכנה:</p><p>מערבבים הכול ואופים 20 דקות.</p>';
    const html = `<h1>עוגה</h1><script type="application/json">${JSON.stringify({ a: body, b: { c: body }, d: [body, '<p>הכנה:</p><p>מערבבים הכול ואופים 20 דקות.</p>'] }).replace(/</g, '\\u003c')}</script>`;
    expect(read(html)!.steps).toEqual(['מערבבים הכול ואופים 20 דקות.']);
  });
});
