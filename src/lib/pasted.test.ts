import { describe, expect, it } from 'vitest';
import { FIXTURES } from '../test/fixtures';
import { understandPaste, withPageDetails } from './pasted';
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

describe('withPageDetails', () => {
  const page = { title: 'שם מהדף', image: 'data:image/jpeg;base64,AA', source: { url: 'https://a-example.com/', site: 'א' }, categories: ['soups' as const] };
  it('adds the name, picture and source of the page to the text she pasted', () => {
    expect(withPageDetails({ title: 'מצרכים', ingredients: ['גזר'] }, page)).toEqual({ ...page, ingredients: ['גזר'] });
    expect(withPageDetails({ title: 'שלי' }, undefined)).toEqual({ title: 'שלי' });
  });
});
