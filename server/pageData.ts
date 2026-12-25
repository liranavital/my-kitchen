/**
 * יש אתרים שהמתכון שלהם לא כתוב בדף עצמו אלא בנתונים שהדפדפן מצייר ממנו (Wix, ‏Next.js).
 * מחפשים שם אובייקט שיש בו מצרכים והוראות, או את הטקסט של הפוסט כדי לקרוא אותו כמו דף רגיל.
 */
import { isNode, list, type Node } from './fields';

const LIST_KEYS = ['recipeIngredient', 'ingredients', 'ingredientGroups', 'ingredientSections'];
const STEP_KEYS = ['recipeInstructions', 'instructions', 'directions', 'steps', 'preparation', 'method'];
const pick = (node: Node, keys: string[]) => keys.map((k) => node[k]).find((v) => (Array.isArray(v) ? v.length > 0 : typeof v === 'string' && v.length > 0));

/** תקרה לצמתים ולטקסט, כדי שדף עוין לא יעסיק את השרת */
const MOST_NODES = 60_000;
const MOST_TEXT = 400_000;

const escape = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const HEBREW = /מצרכים|מרכיבים|רכיבים|חומרים|מה צריך/;

/** ingredientGroups: [{ title: "לבצק", items: [...] }] הופך לרשימה אחת עם כותרות */
function flat(v: unknown): unknown {
  if (!Array.isArray(v)) return v;
  return v.flatMap((x) => {
    if (!isNode(x)) return [x];
    const items = [x.items, x.ingredients, x.list, x.steps].find(Array.isArray);
    const name = [x.title, x.name, x.heading].find((t) => typeof t === 'string' && t);
    return items ? [...(name ? [`${String(name).replace(/:$/, '')}:`] : []), ...items] : [x];
  });
}

interface PageData {
  recipes: Node[];
  /** הטקסט של הפוסט כ-HTML פשוט, כל פסקה בשורה */
  html: string;
}

export function readData(roots: unknown[]): PageData {
  const recipes: Node[] = [];
  const html: string[] = [];
  let nodes = MOST_NODES;
  let room = MOST_TEXT;
  const write = (s: string) => {
    if ((room -= s.length) >= 0) html.push(s);
  };
  /** הטקסט של פסקה אחת, שמפוזר בין צמתים של עיצוב */
  const plain = (v: unknown, depth = 0): string => {
    if (depth > 6 || nodes-- <= 0 || !isNode(v)) return '';
    const own = isNode(v.textData) ? v.textData.text : v.text;
    return typeof own === 'string' ? own : list(v.nodes ?? v.children ?? v.content).map((x) => plain(x, depth + 1)).join('');
  };
  const visit = (v: unknown, depth: number) => {
    if (depth > 30 || nodes-- <= 0) return;
    if (typeof v === 'string') {
      if (/<(?:p|br|li|h[1-6]|div)\b/i.test(v) && HEBREW.test(v)) write(`<div>${v}</div>`);
      return;
    }
    if (Array.isArray(v)) return v.forEach((x) => visit(x, depth + 1));
    if (!isNode(v)) return;
    const [ingredients, steps] = [pick(v, LIST_KEYS), pick(v, STEP_KEYS)];
    if (ingredients && steps && recipes.length < 50)
      recipes.push({ name: v.name ?? v.title, recipeIngredient: flat(ingredients), recipeInstructions: flat(steps), recipeYield: v.recipeYield ?? v.servings ?? v.yield ?? v.portions, prepTime: v.prepTime, cookTime: v.cookTime, totalTime: v.totalTime, image: v.image });
    const type = typeof v.type === 'string' ? v.type.toLowerCase() : '';
    if (/^(?:paragraph|unstyled|heading|header|blockquote|(?:un)?ordered-list-item)/.test(type)) {
      const text = plain(v).trim();
      const tag = type.startsWith('head') ? 'h3' : 'p';
      if (text) write(`<${tag}>${escape(text)}</${tag}>\n`);
      return;
    }
    Object.values(v).forEach((x) => visit(x, depth + 1));
  };
  roots.forEach((root) => visit(root, 0));
  return { recipes, html: html.join('') };
}
