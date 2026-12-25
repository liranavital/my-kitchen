import { describe, expect, it } from 'vitest';
import { extractPage } from './recipeFromHtml';
import { recipeFromText, splitNumbered } from './recipeFromText';

const page = (body: string, head = '') => `<!doctype html><html><head><title>עוגת תפוזים של דליה | הבלוג של דליה</title>${head}</head><body>
<nav><ul><li><a href="/">ראשי</a></li><li><a href="/r">מתכונים</a></li><li><a href="/i">מצרכים</a></li><li>הכנה</li></ul></nav>
${body}
<aside><h3>מתכונים אחרונים</h3><ul><li>2 כוסות קפה</li><li>מרק עדשים</li></ul></aside>
<footer>כל הזכויות שמורות</footer></body></html>`;

const BLOG = page(`<article><h1>עוגת תפוזים של דליה</h1>
<p>את העוגה הזו אני אופה כל חורף, כשהעץ בחצר מתמלא. המצרכים פשוטים ויש אותם בכל בית.</p>
<p>זמן הכנה: 15 דקות</p><p>זמן אפייה: 40 דקות</p>
<h3><strong>מצרכים (ל-12 מנות):</strong></h3>
<ul><li>3 ביצים</li><li>1 כוס סוכר</li><li>¾ כוס שמן</li><li>1 כוס מיץ תפוזים</li><li>2&frac12; כוסות קמח תופח</li><li>קליפה מגוררת של תפוז</li></ul>
<div class="ad">פרסומת</div>
<h3>אופן ההכנה:</h3>
<p>1. מחממים תנור ל-170 מעלות.<br>2. טורפים ביצים וסוכר עד שהתערובת בהירה.</p>
<p>3. מוסיפים את השמן, המיץ, הקמח והקליפה ומערבבים.<br>4. אופים 40 דקות, עד שקיסם יוצא יבש.</p>
<p>טיפ: העוגה טעימה עוד יותר למחרת.</p>
<h4>שתפו את המתכון</h4><p>פייסבוק</p>
<h3>3 תגובות</h3><p>רינה: הכנתי עם 4 ביצים ויצא נהדר</p></article>`);

describe('דף בלי schema.org', () => {
  it('נקרא לפי הכותרות, בלי תפריטים, פרסומות ותגובות', () => {
    const found = recipeFromText(BLOG)!;
    expect(found.ingredients).toEqual(['3 ביצים', '1 כוס סוכר', '¾ כוס שמן', '1 כוס מיץ תפוזים', '2½ כוסות קמח תופח', 'קליפה מגוררת של תפוז']);
    expect(found.steps).toEqual([
      'מחממים תנור ל-170 מעלות.',
      'טורפים ביצים וסוכר עד שהתערובת בהירה.',
      'מוסיפים את השמן, המיץ, הקמח והקליפה ומערבבים.',
      'אופים 40 דקות, עד שקיסם יוצא יבש.',
    ]);
    expect(found).toMatchObject({ servings: 12, prepMinutes: 15, cookMinutes: 40, notes: 'העוגה טעימה עוד יותר למחרת.' });
  });

  it('השם בא מכותרת הדף, בלי שם האתר', () => {
    const { recipe } = extractPage(BLOG, new URL('https://www.dalia.example/cake'));
    expect(recipe).toMatchObject({ title: 'עוגת תפוזים של דליה', servings: 12, prepMinutes: 15, cookMinutes: 40, guessed: true });
    expect(recipe!.ingredients).toHaveLength(6);
  });

  it('מצרכים לבצק ולמילוי נשארים בקבוצות, ואתר שלם בתוך form נקרא', () => {
    const found = recipeFromText(
      page(`<form id="aspnetForm"><table><tr><td><b>מצרכים לבצק:</b><br>3 כוסות קמח<br>200 גרם חמאה<br>1 ביצה<br><b>למילוי:</b><br>250 גרם גבינה בולגרית<br>1 ביצה<br><br>
      <b>הוראות הכנה</b><br>מערבבים את חומרי הבצק ומצננים שעה.<br>מרדדים, ממלאים בגבינה ואופים 25 דקות.</td></tr></table></form>`),
    )!;
    expect(found.ingredients).toEqual(['לבצק:', '3 כוסות קמח', '200 גרם חמאה', '1 ביצה', 'למילוי:', '250 גרם גבינה בולגרית', '1 ביצה']);
    expect(found.steps).toEqual(['מערבבים את חומרי הבצק ומצננים שעה.', 'מרדדים, ממלאים בגבינה ואופים 25 דקות.']);
  });

  it('תוכן עניינים לפני המתכון לא מבלבל, ורשימת קישורים אחריו לא נכנסת', () => {
    const found = recipeFromText(
      page(`<ul><li>מצרכים</li><li>אופן ההכנה</li><li>טיפים</li></ul>
      <h2>מצרכים</h2><p>1 קילו עגבניות</p><p>5 שיני שום</p><p>מלח</p>
      <h2>אופן ההכנה</h2><p>קולפים את העגבניות וחותכים לקוביות.</p><p>מבשלים עם השום על אש קטנה שעתיים.</p>
      <div><a>סלטים</a></div><div><a>מרקים</a></div><div><a>עוגות</a></div><div><a>צור קשר</a></div>`),
    )!;
    expect(found.ingredients).toEqual(['1 קילו עגבניות', '5 שיני שום', 'מלח']);
    expect(found.steps).toEqual(['קולפים את העגבניות וחותכים לקוביות.', 'מבשלים עם השום על אש קטנה שעתיים.']);
  });

  it('עוד דרכים שבהן כותבים מתכון בבלוג', () => {
    const post = recipeFromText(
      page(`<div class="post-body"><span>היום מתכון שקיבלתי מהשכנה.<br /><br /><b>מה צריך:</b><br />1 ק"ג חזה עוף<br />3 כפות סילאן<br />מלח ופלפל<br /><br />
      <b>איך מכינים:</b><br />מערבבים הכול ומשרים חצי שעה.<br />צולים 5 דקות מכל צד.<br /><br />בתאבון!<br />נורית</span></div>`),
    )!;
    expect(post.ingredients).toEqual(['1 ק"ג חזה עוף', '3 כפות סילאן', 'מלח ופלפל']);
    expect(post.steps).toEqual(['מערבבים הכול ומשרים חצי שעה.', 'צולים 5 דקות מכל צד.']);

    const cheesecake = recipeFromText(
      page(`<h2>מצרכים לתבנית 24 ס"מ</h2><h3>לתחתית</h3><ul><li>200 גרם ביסקוויטים</li><li>100 גרם חמאה מומסת</li></ul><h3>למילוי הגבינה</h3><ul><li>750 גרם גבינה לבנה</li><li>4 ביצים</li></ul>
      <h2>הכנת התחתית:</h2><p>טוחנים את הביסקוויטים ומערבבים עם החמאה.</p><h2>הכנת המילוי:</h2><p>מערבבים ויוצקים מעל.</p><h2>עוד מתכונים שתאהבו</h2><p>עוגת שוקולד</p>`),
    )!;
    expect(cheesecake.ingredients).toEqual(['לתחתית:', '200 גרם ביסקוויטים', '100 גרם חמאה מומסת', 'למילוי הגבינה:', '750 גרם גבינה לבנה', '4 ביצים']);
    expect(cheesecake.steps).toEqual(['הכנת התחתית: טוחנים את הביסקוויטים ומערבבים עם החמאה.', 'הכנת המילוי: מערבבים ויוצקים מעל.']);
    expect(cheesecake.notes).toBe('לתבנית 24 ס"מ');

    const pairs = recipeFromText(
      page(`<div>זמן הכנה</div><div>20 דקות</div><div>רמת קושי</div><div>קל</div><div>מספר מנות</div><div>6</div><h2>המרכיבים</h2><div><b>2</b> <span>כוסות</span> <span>אורז</span></div><div>1 בצל</div>
      <h2>אופן ההכנה</h2><div>שלב 1</div><div>מטגנים את הבצל.</div><div>שלב 2</div><div>מוסיפים את האורז ומבשלים 20 דקות.</div><div>תגיות: אורז, קל</div>`),
    )!;
    expect(pairs).toMatchObject({ servings: 6, prepMinutes: 20, ingredients: ['2 כוסות אורז', '1 בצל'], steps: ['מטגנים את הבצל.', 'מוסיפים את האורז ומבשלים 20 דקות.'] });

    const short = recipeFromText(page('<p>מצרכים: 2 ביצים, כוס סוכר, 2 כוסות קמח</p><p>הכנה: מערבבים הכול ואופים 40 דקות.</p>'))!;
    expect(short.ingredients).toEqual(['2 ביצים', 'כוס סוכר', '2 כוסות קמח']);
    expect(short.steps).toEqual(['מערבבים הכול ואופים 40 דקות.']);
  });

  it('דף שרק מדבר על אוכל הוא לא מתכון', () => {
    expect(recipeFromText(page('<h2>מצרכים</h2><p>חשוב לבחור מצרכים טריים.</p><h2>הכנה</h2><p>מתחילים מוקדם.</p>'))).toBeNull();
    expect(recipeFromText(page('<h2>מצרכים</h2><p>2 ביצים</p><p>כוס קמח</p>'))).toBeNull();
    expect(recipeFromText(page('<h1>חדשות</h1><p>3 אנשים אכלו 2 עוגות.</p>'))).toBeNull();
    expect(recipeFromText('')).toBeNull();
  });

  const items = (lines: string[]) => recipeFromText(page(`<h2>מצרכים</h2><ul>${lines.map((l) => `<li>${l}</li>`).join('')}</ul><h2>הכנה</h2><p>מערבבים הכול ואופים.</p>`))?.ingredients;

  it('מצרך בלי כמות לא הופך לשם של חלק, ולא נעלם מרשימת הקניות', () => {
    const plain = ['2 ביצים', 'לימון', 'כוס סוכר', 'רוטב סויה', '3 כפות דבש', 'בצק עלים', '1 ביצה', 'קרם קוקוס', '2 בצלים', 'ליים', '1 כוס מים', 'לבבות ארטישוק', '2 גזרים'];
    expect(items(plain)).toEqual(plain);
    expect(items(['לבצק', '2 כוסות קמח', 'לקרם שוקולד', '1 שמנת', '<b>רוטב סויה</b>', '3 כפות סויה'])).toEqual(['לבצק:', '2 כוסות קמח', 'לקרם שוקולד:', '1 שמנת', 'רוטב סויה:', '3 כפות סויה']);
  });

  it('שבר ב-sup וב-sub הוא לא אחת-עשרה חלקי שתיים', () => {
    expect(items(['1<sup>1</sup>/<sub>2</sub> כוסות קמח', '<sup>3</sup>&frasl;<sub>4</sub> כוס סוכר'])).toEqual(['1 1/2 כוסות קמח', '3/4 כוס סוכר']);
  });

  it('כמות ושם בתאים נפרדים, בכל סדר', () => {
    const cells = (rows: string[][]) => recipeFromText(page(`<h2>מצרכים</h2><table>${rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</table><h2>הכנה</h2><p>מערבבים הכול ואופים.</p>`))?.ingredients;
    expect(cells([['קמח', '500 גרם'], ['ביצים', '2'], ['מלח', 'קורט']])).toEqual(['500 גרם קמח', '2 ביצים', 'קורט מלח']);
    expect(cells([['500', 'גרם', 'קמח'], ['2', '', 'ביצים'], ['', '', 'מלח']])).toEqual(['500 גרם קמח', '2 ביצים', 'מלח']);
  });

  it('זמן שהוא שלב לא נחשב לזמן של כל המתכון', () => {
    const found = recipeFromText(page('<h2>מצרכים</h2><p>2 ביצים</p><p>כוס קמח</p><h2>הכנה</h2><p>מערבבים</p><p>שעה במקרר</p><p>אופים</p>'))!;
    expect(found.steps).toEqual(['מערבבים', 'שעה במקרר', 'אופים']);
    expect(found.prepMinutes).toBeUndefined();
  });

  it('דף של חנות הוא לא מתכון', () => {
    expect(recipeFromText(page('<h2>מוצרים</h2><ul><li>2 חבילות מגבונים</li><li>3 בקבוקי סבון</li><li>4 גלילי נייר</li></ul><h2>הוראות</h2><p>מוסיפים לסל ומשלמים בקופה.</p>'))).toBeNull();
  });

  it('שלבים ממוספרים בשורה אחת, ומספר שהוא לא הבא בתור נשאר בטקסט', () => {
    expect(splitNumbered('1. קוצצים 2. מטגנים 3) מגישים')).toEqual(['קוצצים', 'מטגנים', 'מגישים']);
    expect(splitNumbered('אופים ב-180. מוציאים אחרי 20. מגישים')).toEqual(['אופים ב-180. מוציאים אחרי 20. מגישים']);
  });

  it('משלים את מה שחסר ב-schema.org של האתר', () => {
    const partial = `<script type="application/ld+json">${JSON.stringify({ '@type': 'Recipe', name: 'עוגת תפוזים', recipeIngredient: ['3 ביצים', 'כוס סוכר'] })}</script>`;
    const { recipe } = extractPage(BLOG.replace('</head>', `${partial}</head>`), new URL('https://dalia.example/cake'));
    expect(recipe).toMatchObject({ title: 'עוגת תפוזים', ingredients: ['3 ביצים', 'כוס סוכר'], prepMinutes: 15, notes: 'העוגה טעימה עוד יותר למחרת.' });
    expect(recipe!.steps).toHaveLength(4);
  });

  // נמדד לבד: עד 0.17 שניות לדף. לפני התקרה על מספר השורות הדף השלישי לקח 3 שניות
  it.each<[string, string]>([
    ['תפריטים שלא נסגרו', '<nav>'.repeat(200_000)],
    ['רק כותרות', '<p>מצרכים</p>'.repeat(100_000)],
    ['המון מתכונים ריקים', '<p>מצרכים</p><p>2 ביצים</p><p>הכנה</p>'.repeat(30_000)],
    ['המון מתכונים שלמים', '<p>מצרכים</p><p>2 ביצים</p><p>כוס קמח</p><p>הכנה</p><p>מערבבים ואופים.</p>'.repeat(15_000)],
    ['אזורים מקוננים', `מצרכים${'<div>א'.repeat(150_000)}`],
    ['לשוניות', `מצרכים${Array.from({ length: 30_000 }, (_, i) => `<a href="#x${i}">א</a><div id="x${i}">ב</div>`).join('')}`],
    ['מספרים בלי סוף', `<p>מצרכים</p><p>2 ביצים</p><p>3 כוסות קמח</p><p>הכנה</p><p>${'1. מערבבים 2. '.repeat(40_000)}</p>`],
    ['תגיות שקודדו פעמיים', `מצרכים${'&amp;lt;p&amp;gt;'.repeat(50_000)}`],
  ])('דף ענק או עוין לא תוקע את השרת: %s', (_name, html) => {
    const start = performance.now();
    recipeFromText(html);
    expect(performance.now() - start).toBeLessThan(800);
  });
});
