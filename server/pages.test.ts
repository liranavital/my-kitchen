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
