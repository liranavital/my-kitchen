import { expect, it } from 'vitest';
import { readData } from './pageData';

it('מוצא מתכון בתוך הנתונים של הדף, עם השמות של החלקים', () => {
  const recipe = { title: 'עוגת גבינה', servings: 8, ingredients: [{ title: 'לבסיס', items: ['200 גרם ביסקוויטים'] }, { title: 'לקרם:', items: ['500 גרם גבינה'] }], steps: ['מפוררים', 'מערבבים'] };
  expect(readData([{ props: { pageProps: { recipe } } }]).recipes).toMatchObject([
    { name: 'עוגת גבינה', recipeYield: 8, recipeIngredient: ['לבסיס:', '200 גרם ביסקוויטים', 'לקרם:', '500 גרם גבינה'], recipeInstructions: ['מפוררים', 'מערבבים'] },
  ]);
});

it('הופך פוסט מעוצב לפסקאות, והטקסט שבו לא יכול להפוך לתגיות', () => {
  const nodes = [{ type: 'HEADING', nodes: [{ textData: { text: 'מצרכים' } }] }, { type: 'PARAGRAPH', nodes: [{ textData: { text: '2 ביצים ' } }, { textData: { text: '<b> & קמח' } }] }];
  expect(readData([{ richContent: { nodes } }]).html).toBe('<h3>מצרכים</h3>\n<p>2 ביצים &lt;b> &amp; קמח</p>\n');
});

it('נתונים בלי מתכון', () => {
  expect(readData([null, 5, 'שלום', { ingredients: [], steps: [] }, { ingredients: ['קמח'] }])).toEqual({ recipes: [], html: '' });
});
