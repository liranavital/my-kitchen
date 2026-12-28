import { expect, it } from 'vitest';
import { withGroups } from './groups';
import type { Line } from './pageLines';

const line = (text: string, level = 0): Line => ({ text, level, link: false, numbered: false });
const flat = ['2 כוסות קמח', '1 ביצה', '3 תפוחים'];

it('מחזיר לרשימה שטוחה את השמות של החלקים שכתובים בדף', () => {
  const lines = [line('מצרכים', 2), line('לבצק', 4), line('2 כוסות קמח'), line('1 ביצה'), line('למילוי'), line('3 תפוחים')];
  expect(withGroups(flat, lines).ingredients).toEqual(['לבצק:', '2 כוסות קמח', '1 ביצה', 'למילוי:', '3 תפוחים']);
});

it('"מצרכים" הוא לא שם של חלק, ורשימה שלא נמצאה בדף נשארת כמו שהיא', () => {
  expect(withGroups(flat, [line('מצרכים', 2), ...flat.map((t) => line(t))]).ingredients).toEqual(flat);
  expect(withGroups(flat, [line('לבצק', 4), line('2 כוסות קמח'), line('למילוי', 4), line('5 אגסים')]).ingredients).toEqual(flat);
  expect(withGroups(flat, []).ingredients).toEqual(flat);
});

it('שורה מודגשת שהיא פרסומת או הערה לא הופכת לשם של חלק', () => {
  for (const said of ['לרכישת גבינה במבצע', 'אפשר גם מרגרינה', 'כמות מנות', 'פרסומת', 'לצפייה בסרטון'])
    expect(withGroups(flat, [line('2 כוסות קמח'), line('1 ביצה'), line(said, 7), line('3 תפוחים')]).ingredients, said).toEqual(flat);
  for (const name of ['עוגה', 'שכבת הגבינה', 'לקרם פטיסייר'])
    expect(withGroups(flat, [line('2 כוסות קמח'), line('1 ביצה'), line(name, 7), line('3 תפוחים')]).ingredients, name).toContain(`${name}:`);
});

it('לא מוסיף שמות לרשימה שכבר מחולקת, ולא כותרת לכל שורה', () => {
  const divided = ['לבצק:', '2 כוסות קמח', '1 ביצה'];
  expect(withGroups(divided, [line('אחר', 4), line('2 כוסות קמח'), line('1 ביצה')]).ingredients).toEqual(divided);
  expect(withGroups(flat, flat.flatMap((t) => [line('כותרת', 4), line(t)])).ingredients).toEqual(flat);
});
