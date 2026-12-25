import { describe, expect, it } from 'vitest';
import { quickest } from '../src/test/quickest';
import { decodeHtml } from './html';
import { cleanTitle, extractPage, minutesOf, parseJson, servingsOf, stepsOf } from './recipeFromHtml';

// כל המתכונים והדפים כאן הומצאו בשביל הבדיקות. שום דבר לא הועתק מאתר אמיתי.
const URL_ = new URL('https://www.taim-example.com/recipes/12');
const recipe = {
  '@type': 'Recipe',
  name: 'עוגת תפוזים בחושה',
  recipeYield: '8 מנות',
  prepTime: 'PT15M',
  cookTime: 'PT40M',
  image: 'https://img.taim-example.com/orange.jpg',
  recipeIngredient: ['2 תפוזים', '3 ביצים', '2 כוסות קמח'],
  recipeInstructions: [
    { '@type': 'HowToStep', text: 'סוחטים את התפוזים.' },
    { '@type': 'HowToStep', text: 'מערבבים הכול ואופים 40 דקות.' },
  ],
};
const ld = (data: unknown, raw = false) => `<script type="application/ld+json">${raw ? data : JSON.stringify(data).replace(/<\//g, '<\\/')}</script>`;
const page = (body: string, head = '') => `<!doctype html><html><head><title>עוגת תפוזים | טעים לדוגמה</title>${head}</head><body>${body}</body></html>`;
const read = (html: string) => extractPage(html, URL_);
const expected = { title: 'עוגת תפוזים בחושה', ingredients: ['2 תפוזים', '3 ביצים', '2 כוסות קמח'], steps: ['סוחטים את התפוזים.', 'מערבבים הכול ואופים 40 דקות.'], servings: 8, prepMinutes: 15, cookMinutes: 40 };

describe('JSON-LD', () => {
  it('reads a plain recipe, with its image and site', () => {
    const p = read(page(ld({ '@context': 'https://schema.org', ...recipe }), '<meta property="og:site_name" content="טעים לדוגמה">'));
    expect(p.recipe).toEqual(expected);
    expect(p.images[0]).toBe('https://img.taim-example.com/orange.jpg');
    expect(p.site).toBe('טעים לדוגמה');
  });

  it.each<[string, unknown]>([
    ['@graph', { '@context': 'https://schema.org', '@graph': [{ '@type': 'WebSite', name: 'אתר' }, recipe] }],
    ['an array', [{ '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', name: 'בית' }] }, recipe]],
    ['a list of types', { ...recipe, '@type': ['NewsArticle', 'Recipe'] }],
    ['a full type address', { ...recipe, '@type': 'http://schema.org/Recipe' }],
    ['WebPage.mainEntity', { '@type': 'WebPage', name: 'דף', mainEntity: recipe }],
    ['mainEntityOfPage in an array of graphs', [{ '@graph': [{ '@type': 'Article', about: [recipe] }] }]],
  ])('finds a recipe inside %s', (_name, data) => expect(read(page(ld(data))).recipe).toEqual(expected));

  it('מתכון קשור שכתוב קודם לא מחליף את המתכון של הדף, גם כשהשם שלו ארוך משם הדף', () => {
    const other = { ...recipe, name: 'סלט כרוב' };
    const orange = { ...recipe, name: 'עוגת תפוזים של סבתא' };
    expect(read(page(ld([other, orange]))).recipe?.title).toBe('עוגת תפוזים של סבתא');
    expect(read(page(`<script type="application/json">${JSON.stringify({ related: [other], post: orange })}</script>`)).recipe?.title).toBe('עוגת תפוזים של סבתא');
  });

  it('goes over all the script tags, also when one of them is broken', () => {
    const html = page(`<script>var a = "<b>";</script>${ld('{ this is not json', true)}${ld({ '@type': 'Organization', name: 'חברה' })}<SCRIPT id=x TYPE='application/ld+json'>${JSON.stringify(recipe)}</SCRIPT>`);
    expect(read(html).recipe).toEqual(expected);
  });

  it('prefers the full recipe over short references to other recipes', () => {
    const others = { '@type': 'ItemList', itemListElement: [{ '@type': 'Recipe', name: 'מתכון אחר' }, { '@type': 'Recipe', name: 'ועוד אחד', recipeIngredient: ['מלח'] }] };
    expect(read(page(ld(others) + ld(recipe))).recipe).toEqual(expected);
  });

  it('resolves an image that is only referenced by id', () => {
    const graph = [{ '@type': 'ImageObject', '@id': '#pic', url: 'https://img.taim-example.com/big.jpg' }, { ...recipe, image: { '@id': '#pic' } }];
    expect(read(page(ld({ '@graph': graph }))).images[0]).toBe('https://img.taim-example.com/big.jpg');
    expect(read(page(ld({ ...recipe, image: [{ '@type': 'ImageObject', contentUrl: '/a.jpg' }, '/b.jpg'] }))).images).toEqual(['/a.jpg', '/b.jpg']);
  });

  it('repairs the common mistakes of real sites', () => {
    const broken: [string, string][] = [
      ['ירידת שורה וטאב בתוך מחרוזת', '{"@type":"Recipe","name":"מרק\tכתום","recipeIngredient":["גזר","בטטה"],"recipeInstructions":"קולפים\nמבשלים"}'],
      ['פסיק מיותר', '{"@type":"Recipe","name":"מרק כתום","recipeIngredient":["גזר","בטטה",],"recipeInstructions":["קולפים","מבשלים",],}'],
      ['הערת HTML', '<!-- {"@type":"Recipe","name":"מרק כתום","recipeIngredient":["גזר","בטטה"],"recipeInstructions":["קולפים","מבשלים"]} -->'],
      ['CDATA', '//<![CDATA[\n{"@type":"Recipe","name":"מרק כתום","recipeIngredient":["גזר","בטטה"],"recipeInstructions":["קולפים","מבשלים"]}\n//]]>'],
      ['CDATA בהערה', '/* <![CDATA[ */{"@type":"Recipe","name":"מרק כתום","recipeIngredient":["גזר","בטטה"],"recipeInstructions":["קולפים","מבשלים"]}/* ]]> */;'],
      ['סימון לא חוקי', '{"@type":"Recipe","name":"מרק כתום","recipeIngredient":["גזר","בטטה"],"recipeInstructions":["קולפ\\ים","מבשלים"]}'],
      ['קידוד מלא', '{&quot;@type&quot;:&quot;Recipe&quot;,&quot;name&quot;:&quot;מרק כתום&quot;,&quot;recipeIngredient&quot;:[&quot;גזר&quot;,&quot;בטטה&quot;],&quot;recipeInstructions&quot;:[&quot;קולפים&quot;,&quot;מבשלים&quot;]}'],
    ];
    for (const [what, raw] of broken) expect(read(page(ld(raw, true))).recipe, what).toMatchObject({ title: 'מרק כתום', ingredients: ['גזר', 'בטטה'], steps: ['קולפים', 'מבשלים'] });
  });

  it('survives Hebrew units with an unescaped quote mark', () => {
    expect(parseJson('{"a":["1 ק"ג עוף","250 מ"ל, חלב"],"b":"תבנית 26 ס"מ"}')).toEqual({ a: ['1 ק"ג עוף', '250 מ"ל, חלב'], b: 'תבנית 26 ס"מ' });
    expect(parseJson('not json at all')).toBeNull();
  });

  it('cleans tags, entities (also double encoded), numbering, headings and repeats', () => {
    const { recipe: r } = read(page(ld({
      '@type': 'Recipe',
      name: 'מרק &quot;סבתא&quot; &amp;amp; ירקות',
      recipeIngredient: ['  2&nbsp;גזרים ', '&lt;b&gt;1&lt;/b&gt; בצל', '<a href="https://ads.example.com">½ כפית</a> מלח', 'חצי ק&amp;quot;ג בטטה', '', '• שמיר', '• שמיר'],
      recipeInstructions: ['1. קולפים את הגזר&hellip;', 'שלב 2: מבשלים &#1513;&#x5E2;ה', '3) טוחנים', '3) טוחנים'],
    })));
    expect(r).toMatchObject({
      title: 'מרק "סבתא" & ירקות',
      ingredients: ['2 גזרים', '1 בצל', '½ כפית מלח', 'חצי ק"ג בטטה', 'שמיר'],
      steps: ['קולפים את הגזר…', 'מבשלים שעה', 'טוחנים'],
    });
  });

  it('drops a list that appears twice, but keeps salt that is needed twice', () => {
    const twice = { ...recipe, recipeIngredient: [...recipe.recipeIngredient, ...recipe.recipeIngredient] };
    expect(read(page(ld(twice))).recipe!.ingredients).toEqual(recipe.recipeIngredient);
    const salt = ['קמח', 'מלח', 'בשר', 'מלח'];
    expect(read(page(ld({ ...recipe, recipeIngredient: salt }))).recipe!.ingredients).toEqual(salt);
  });

  it('"קורט מלח" בשני חלקים של המתכון נשאר פעמיים, ורשימה שכל שורה בה הוכפלה לא', () => {
    const parts = ['500 גרם קמח', 'קורט מלח', 'קורט מלח', '1 ביצה', '1 ביצה', '2 כפות סוכר'];
    expect(read(page(ld({ ...recipe, recipeIngredient: parts }))).recipe!.ingredients).toEqual(parts);
    const doubled = recipe.recipeIngredient.flatMap((l) => [l, l]);
    expect(read(page(ld({ ...recipe, recipeIngredient: doubled }))).recipe!.ingredients).toEqual(recipe.recipeIngredient);
  });

  it('מצרך שהכמות שלו בשדה נפרד לא מאבד אותה', () => {
    const recipeIngredient = [
      { '@type': 'PropertyValue', name: 'קמח', value: '2 כוסות' },
      { '@type': 'PropertyValue', name: 'סוכר', value: 200, unitText: 'גרם' },
      { '@type': 'HowToSupply', name: 'ביצים', requiredQuantity: { '@type': 'QuantitativeValue', value: 3 } },
      { '@type': 'HowToSupply', name: 'חלב', requiredQuantity: { value: '½', unitText: 'כוס' } },
      { name: '1 כפית וניל', value: '1' },
      { name: 'מלח' },
    ];
    expect(read(page(ld({ ...recipe, recipeIngredient }))).recipe!.ingredients).toEqual(['2 כוסות קמח', '200 גרם סוכר', '3 ביצים', '½ כוס חלב', '1 כפית וניל', 'מלח']);
  });

  it.each<[string, string, string]>([
    ['meta שלא נסגר', '<meta ', ''],
    ['פסקאות שלא נסגרו', '<p ', ''],
    ['title שלא נסגר', '<title ', ''],
    ['script שלא נסגר', '<script ', ''],
    ['הערות שלא נסגרו', '<!-- ', ''],
    ['itemtype בלי סוף', 'itemtype=', ''],
    ['רווחים בתוך JSON', ' ', '<script type="application/ld+json">{'],
    ['תגיות מקוננות של מתכון', '<div itemprop="recipeIngredient">', '<div itemscope itemtype="https://schema.org/Recipe">'],
    ['אלפי תגיות מקוננות', '<b>', '<div itemscope itemtype="https://schema.org/Recipe"><i itemprop="name">'],
  ])('דף עוין לא תוקע את השרת: %s', (_name, bit, start) => {
    const junk = bit.repeat(200_000 / bit.length);
    const readAll = () => {
      read(page(`${start}${junk}`));
      read(page(ld({ ...recipe, name: junk, recipeIngredient: [junk], recipeInstructions: junk })));
      read(`${start}${junk}} x`);
    };
    // נמדד: היום עד 0.2 שניות. לפני ההגנה כל אחד מאלה לקח בין 2.4 ליותר מ-20 שניות
    expect(quickest(readAll, 1500)).toBeLessThan(1500);
  });

  it('ingredients in one string', () => {
    expect(read(page(ld({ ...recipe, recipeIngredient: 'קמח<br>סוכר<br/>ביצים' }))).recipe!.ingredients).toEqual(['קמח', 'סוכר', 'ביצים']);
    expect(read(page(ld({ ...recipe, recipeIngredient: 'קמח, סוכר, ביצים' }))).recipe!.ingredients).toEqual(['קמח', 'סוכר', 'ביצים']);
  });

  it('never returns HTML or endless content', () => {
    const { recipe: r } = read(page(ld({ ...recipe, name: 'א<script>alert(1)</script><img src=x onerror=alert(1)>'.repeat(100), recipeIngredient: Array(5000).fill(0).map((_, i) => `${i} ${'x'.repeat(900)}`) })));
    expect(JSON.stringify(r)).not.toMatch(/<|alert/);
    expect(r!.title.length).toBeLessThanOrEqual(200);
    expect(r!.ingredients).toHaveLength(200);
    expect(r!.ingredients[0].length).toBeLessThanOrEqual(500);
  });
});

describe('instructions', () => {
  it.each<[string, unknown, string[]]>([
    ['a string with lines', 'קוצצים\n\nמטגנים\r\nמגישים', ['קוצצים', 'מטגנים', 'מגישים']],
    ['an array of strings', ['קוצצים', 'מטגנים'], ['קוצצים', 'מטגנים']],
    ['HTML paragraphs', '<p>קוצצים</p><p>מטגנים<br>מגישים</p>', ['קוצצים', 'מטגנים', 'מגישים']],
    ['an HTML list with a heading', '<h3>אופן ההכנה:</h3><ol><li>קוצצים</li><li><span>מטגנים</span></li></ol>', ['קוצצים', 'מטגנים']],
    ['one numbered line', '1. קוצצים 2. מטגנים 3. מגישים', ['קוצצים', 'מטגנים', 'מגישים']],
    ['steps with only a name', [{ '@type': 'HowToStep', name: 'קוצצים' }], ['קוצצים']],
    ['text wins over the short name', { '@type': 'HowToStep', name: 'קיצוץ', text: 'קוצצים את הבצל דק' }, ['קוצצים את הבצל דק']],
    ['directions inside a step', [{ '@type': 'HowToStep', itemListElement: [{ '@type': 'HowToDirection', text: 'קוצצים' }, { '@type': 'HowToTip', text: 'סכין חדה עוזרת' }] }], ['קוצצים', 'סכין חדה עוזרת']],
    ['an ItemList', { '@type': 'ItemList', itemListElement: [{ '@type': 'ListItem', item: { '@type': 'HowToStep', text: 'קוצצים' } }] }, ['קוצצים']],
    ['nothing', undefined, []],
    ['מספר לבד בשורה', ['1', 'קוצצים', '2.', 'מטגנים'], ['קוצצים', 'מטגנים']],
    ['כל המתכון בתוך השדה של ההכנה', 'מצרכים:\n2 בצלים\nשמן\nאופן ההכנה:\nקוצצים\nמטגנים', ['קוצצים', 'מטגנים']],
    ['רק הפניה לכתבה', 'הוראות ההכנה המלאות בגוף הכתבה', []],
    ['רק קישור', 'https://www.x.example/recipe', []],
  ])('%s', (_name, value, steps) => expect(stepsOf(value)).toEqual(steps));

  it('puts the name of a section next to its first step', () => {
    const sections = [
      { '@type': 'HowToSection', name: 'לבצק', itemListElement: [{ '@type': 'HowToStep', text: 'לשים' }, { '@type': 'HowToStep', text: 'מתפיחים' }] },
      { '@type': 'HowToSection', name: 'למילוי:', itemListElement: 'מערבבים' },
    ];
    expect(stepsOf(sections)).toEqual(['לבצק: לשים', 'מתפיחים', 'למילוי: מערבבים']);
  });

  it('splits one very long paragraph into sentences, and leaves a short one alone', () => {
    const long = 'מחממים תנור ל-180 מעלות ומשמנים תבנית. '.repeat(6).trim();
    expect(stepsOf(long)).toHaveLength(6);
    expect(stepsOf('מחממים תנור. אופים.')).toEqual(['מחממים תנור. אופים.']);
  });
});

describe('minutesOf', () => {
  it('שעות כתובות בשבר, וטווח הוא לא סכום', () => {
    const cases: [string, number][] = [['1/2 שעה', 30], ['שעה עד שעה וחצי', 60], ['שעה ו-20 דקות', 80], ['20 דקות הכנה, 40 דקות אפייה', 60], ['ארבעים וחמש דקות', 45]];
    for (const [text, minutes] of cases) expect(minutesOf(text), text).toBe(minutes);
  });

  it.each<[unknown, number | null]>([
    ['PT45M', 45], ['PT1H30M', 90], ['P0DT45M', 45], ['P1DT2H', 1560], ['PT90M', 90], ['P0Y0M0DT0H35M0.000S', 35], ['PT1.5H', 90], ['PT3600S', 60], ['pt20m', 20],
    ['45', 45], [30, 30], ['45 דקות', 45], ['שעה וחצי', 90], [['PT10M'], 10], ['PT0M', null], ['PT', null], ['', null], ['בערך', null], [undefined, null], ['P400D', null],
    ['20 min', 20], ['1 hour 10 minutes', 70], ['2 hrs', 120], ['00:20', 20], ['1:30', 90], ['01:15:00', 75],
  ])('%s', (v, minutes) => expect(minutesOf(v)).toBe(minutes));

  it('completes a missing part from the total time', () => {
    const times = (t: object) => {
      const { prepTime: _p, cookTime: _c, ...rest } = recipe;
      const r = read(page(ld({ ...rest, ...t }))).recipe!;
      return [r.prepMinutes, r.cookMinutes];
    };
    expect(times({ totalTime: 'PT1H' })).toEqual([60, null]);
    expect(times({ totalTime: 'PT1H', prepTime: 'PT20M' })).toEqual([20, 40]);
    expect(times({ totalTime: 'PT1H', cookTime: 'PT45M' })).toEqual([15, 45]);
    expect(times({ totalTime: 'PT1H', prepTime: 'PT60M' })).toEqual([60, null]);
    expect(times({})).toEqual([null, null]);
  });
});

describe('servingsOf', () => {
  it.each<[unknown, number | null]>([
    [6, 6], ['6', 6], ['4-6 מנות', 4], ['ל-8 סועדים', 8], [['12', '12 עוגיות'], 12], ['Serves 4', 4], ['שש מנות', 6], [{ '@type': 'QuantitativeValue', value: 5 }, 5],
    ['עוגה אחת', null], ['תבנית 26 ס"מ', null], [['קוטר 24', '10 מנות'], 10], ['0', null], ['5000', null], ['', null], [undefined, null],
    // כיכר אחת היא לא מנה אחת
    [['1', '1 loaf'], null], ['2 כיכרות', null], ['1 עוגה', null], ['3 צנצנות', 3], ['מנה אחת', 1],
  ])('%j', (v, n) => expect(servingsOf(v)).toBe(n));
});

describe('cleanTitle', () => {
  const site = ['טעים לדוגמה', 'taim-example.com'];
  it.each([
    ['עוגת תפוזים | טעים לדוגמה', 'עוגת תפוזים'],
    ['עוגת תפוזים - טעים לדוגמה', 'עוגת תפוזים'],
    ['עוגת תפוזים - בלי אפייה', 'עוגת תפוזים - בלי אפייה'],
    ['עוגת תפוזים | מתכונים | טעים לדוגמה', 'עוגת תפוזים'],
    ['מתכון לעוגת תפוזים – Taim Example', 'עוגת תפוזים'],
    ['  עוגת\n תפוזים  ', 'עוגת תפוזים'],
    ['טעים לדוגמה', 'טעים לדוגמה'],
  ])('%s', (raw, clean) => expect(cleanTitle(raw, site)).toBe(clean));
});

describe('microdata', () => {
  const micro = `
<div itemprop="review" itemscope itemtype="https://schema.org/Review"><span itemprop="name">ביקורת על משהו אחר</span></div>
<article itemscope itemtype="http://schema.org/Recipe">
  <h1 itemprop="name">קציצות <b>עדשים</b></h1>
  <div itemprop="author" itemscope itemtype="https://schema.org/Person">מאת <span itemprop="name">רותי</span></div>
  <img itemprop="image" src="/pics/lentils.jpg" alt="a > b">
  <time itemprop="prepTime" datetime="PT25M">25 דקות</time>
  <meta itemprop="cookTime" content="PT30M"/>
  <span itemprop="recipeYield">6 מנות</span>
  <ul><li itemprop="recipeIngredient">2 כוסות עדשים<li itemprop="recipeIngredient"><span>1</span> <span>בצל</span></li><li itemprop="ingredients">מלח</li></ul>
  <div itemprop="recipeInstructions"><script>track("<li>")</script><!-- <p>ישן</p> --><p>מבשלים את העדשים</p><p>יוצרים קציצות ואופים</div>
</article>
<span itemprop="name">כותרת תחתונה</span>`;
  const want = { title: 'קציצות עדשים', ingredients: ['2 כוסות עדשים', '1 בצל', 'מלח'], steps: ['מבשלים את העדשים', 'יוצרים קציצות ואופים'], servings: 6, prepMinutes: 25, cookMinutes: 30 };

  it('reads a recipe, without mixing in the author, reviews or scripts', () => {
    const p = read(page(micro));
    expect(p.recipe).toEqual(want);
    expect(p.images[0]).toBe('/pics/lentils.jpg');
  });

  it('is used when the JSON-LD has only a name', () => {
    expect(read(page(ld({ '@type': 'Recipe', name: 'קציצות' }) + micro)).recipe).toEqual(want);
  });

  it('reads steps in nested scopes, a nested image, and a recipe whose tag never closes', () => {
    const p = read(`<div itemscope itemtype="https://schema.org/Recipe"><span itemprop="name">חביתה</span>
      <div itemprop="image" itemscope itemtype="https://schema.org/ImageObject"><meta itemprop="url" content="https://img.taim-example.com/egg.jpg"></div>
      <p itemprop="recipeIngredient">2 ביצים</p>
      <div itemprop="recipeInstructions" itemscope itemtype="https://schema.org/HowToStep"><span itemprop="text">טורפים</span></div>
      <div itemprop="recipeInstructions" itemscope itemtype="https://schema.org/HowToStep"><span itemprop="text">מטגנים</span></div>`);
    expect(p.recipe).toMatchObject({ title: 'חביתה', ingredients: ['2 ביצים'], steps: ['טורפים', 'מטגנים'] });
    expect(p.images).toEqual(['https://img.taim-example.com/egg.jpg']);
  });
});

describe('a page without a recipe', () => {
  it('still gives the name and the picture', () => {
    const p = read(page('<h1>סיפור על עוגה</h1>', `<meta content="מתכון לעוגת &quot;יום הולדת&quot; - Taim Example" property="og:title"><meta property="og:image" content="/cake.jpg">`));
    expect(p).toEqual({ recipe: null, title: 'עוגת "יום הולדת"', site: 'taim-example.com', images: ['/cake.jpg'] });
  });
  it('handles empty and broken pages', () => {
    for (const html of ['', '<', '<script type="application/ld+json">', '<!-- ', '<div itemscope itemtype="https://schema.org/Recipe"', '<a href="'.repeat(5000)]) expect(read(html).recipe).toBeNull();
  });
  it('is not stuck on a hostile page', () => {
    const started = performance.now();
    read(page('<script type="application/ld+json">'.repeat(20_000)));
    read(`<div itemscope itemtype="https://schema.org/Recipe">${'<p itemprop="name">'.repeat(20_000)}`);
    read(page(ld('['.repeat(50_000), true)));
    read(page(ld(`{"@type":"Recipe","name":"${'" '.repeat(50_000)}`, true)));
    expect(performance.now() - started).toBeLessThan(3000);
  });
});

describe('decodeHtml', () => {
  const win1255 = (s: string) => Uint8Array.from(s, (c) => (c >= 'א' && c <= 'ת' ? c.charCodeAt(0) - 0x5d0 + 0xe0 : c.charCodeAt(0)));
  it('reads old Hebrew encodings from the header, from the page, or by guessing', () => {
    expect(decodeHtml(win1255('עוגה'), 'text/html; charset=windows-1255')).toBe('עוגה');
    expect(decodeHtml(win1255('<meta charset="windows-1255">עוגה'), 'text/html')).toContain('עוגה');
    expect(decodeHtml(win1255('<meta http-equiv="Content-Type" content="text/html; charset=iso-8859-8-i">עוגה'), 'text/html')).toContain('עוגה');
    expect(decodeHtml(win1255('עוגה'), 'text/html')).toBe('עוגה');
    expect(decodeHtml(win1255('עוגה'), 'text/html; charset=no-such-thing')).toBe('עוגה');
    expect(decodeHtml(new TextEncoder().encode('\ufeffעוגה'), 'text/html')).toBe('עוגה');
  });
});
