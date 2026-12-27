/**
 * מוצא מתכון בדף: קודם JSON-LD של schema.org, אחר כך microdata, אחר כך הטקסט עצמו, ולבסוף לפחות שם ותמונה.
 * לוגיקה טהורה: מקבלת HTML ומחזירה טקסט נקי בלבד. שום HTML של האתר לא יוצא מכאן.
 */
import type { ImportedRecipe } from '../src/lib/importTypes';
import { hasVerb, quantityIn } from '../src/lib/paragraph';
import { cleanLine, mergeStepHeaders, tidyTitle } from '../src/lib/smartPaste';
import { isNode, list, servingsOf, textOf, timesOf, type Node } from './fields';
import { withGroups } from './groups';
import { attr, metaContent, tags, textLine, textLines, upToLastTag } from './html';
import { readData, streamed } from './pageData';
import { cleanText, openPage, pageLines } from './pageLines';
import { isPan, recipeFromText, splitNumbered } from './recipeFromText';

export { minutesOf, servingsOf } from './fields';

export interface PageContent {
  /** null: אין בדף מתכון מסודר */
  recipe: Omit<ImportedRecipe, 'image' | 'source'> | null;
  /** שם הדף, גם כשאין מתכון */
  title: string;
  site: string;
  /** כתובות של תמונות, מהמתאימה ביותר */
  images: string[];
}

/** הרבה מעל כל מתכון אמיתי. מגן מדף שמנסה להחזיר תשובה ענקית */
const LIMITS = { title: 200, site: 60, ingredients: 200, ingredient: 500, steps: 100, step: 2000 };

export function extractPage(html: string, url: URL): PageContent {
  const meta = metaContent(html);
  const host = url.hostname.replace(/^www\./, '');
  const site = (textLine(meta('og:site_name')) || host).slice(0, LIMITS.site);
  const names = [site, host];
  const pageTitle = cleanTitle(meta('og:title') || (upToLastTag(html).match(/<title\b[^>]*>([^<]*)/i)?.[1] ?? ''), names);
  const title = nameInHeadings(pageTitle, topHeadings(html), names) || pageTitle;

  const { recipes, byId } = jsonLd(html);
  const candidates = [...recipes, ...(recipes.some(isFull) ? [] : microdata(html))];
  const best = bestOf(candidates, title) ?? candidates.find((r) => ingredientsOf(r).length > 0 || stepsOf(r.recipeInstructions).length > 0);
  const images = [...list(best?.image).flatMap((v) => imageUrls(v, byId)), meta('og:image'), meta('twitter:image')];
  const tidy = best && toRecipe(best, title, names);
  const recipe =
    tidy && isFull(best)
      ? complete(tidy, html)
      : (withText(html, title, names, tidy) ?? fromData(html, title, names) ?? tidy ?? null);
  return { recipe: recipe && { ...recipe, ingredients: oneByOne(recipe.ingredients), servings: recipe.servings ?? servingsOf(recipe.ingredients.find((l) => FOR_HOW_MANY.test(l))) }, title, site, images: [...new Set(images.filter(Boolean))] };
}

/** שמות של חלקים, ומה שכתוב בדף וחסר בנתונים. אם הוספנו, או שיש שם משהו שלא הבנו, היא מתבקשת לבדוק */
function complete(tidy: Recipe, html: string): Recipe {
  const { ingredients, unsure } = withGroups(tidy.ingredients, pageLines(openPage(html), { strict: false }));
  return { ...tidy, ingredients, ...(unsure && { guessed: true }) };
}

/** "(4-6 מנות):" מעל הרשימה הוא לא שם של חלק */
const FOR_HOW_MANY = /^\(?ל?-?\s?\d[\d\s–-]*(?:מנות|סועדים)\)?:$/;
/** "1/2 כפית שטוחה כורכום": כפיות, כפות וכוסות בלבד. "חצי כבש" ו"2 קצוצים" הם תיאור של מה שלפניהם, וגם "כף לטיגון" */
const SPOONFUL = /^(?:(?:\d[\d./½¼¾⅓⅔ ]*|חצי|רבע|שליש|שלושת רבעי|שני שליש)\s+)?(?:כפית|כפיות|כף|כפות|כוס|כוסות|קורט|קמצוץ)(?: (?:שטוח|גדוש)(?:ה|ות))?\s+(?!ל)[א-ת]{2}/;
/** רק שמות שאינם יכולים להיות מצרך: "ליקר" שהופך לכותרת נעלם מרשימת הקניות */
const BARE_PART = /^ל(?:הגשה|קישוט|עיטור|ציפוי|מילוי|מלית|רוטב|בצק|קרם|קצפת|זיגוג|סירופ|תיבול|מרינדה|בסיס|טיגון|פיזור)$/;
/** מצרך אחד בכל שורה. "חצי כפית כורכום, כפית פפריקה, רבע כפית פלפל" בשורה אחת לא משתנה נכון עם מספר המנות */
function oneByOne(ingredients: string[]): string[] {
  const lines = ingredients.filter((line) => !FOR_HOW_MANY.test(line)).flatMap((line, i) => {
    const parts = line.replace(/\.$/, '').split(/,\s+/);
    if (parts.length > 2 && parts.every((t) => SPOONFUL.test(t))) return parts;
    return [i + 1 < ingredients.length && BARE_PART.test(line) ? `${line}:` : line];
  });
  // כותרת שאין תחתיה כלום: "לפני שמתחילים:"
  while (lines.length > 1 && lines.at(-1)!.endsWith(':')) lines.pop();
  return lines;
}

type Recipe = NonNullable<PageContent['recipe']>;
const isFull = (r: Node) => ingredientsOf(r).length > 0 && stepsOf(r.recipeInstructions).length > 0;

/** בדף יש לפעמים כמה מתכונים מלאים. שלנו הוא זה שעל שמו הדף, ואם אין כזה, הראשון */
function bestOf(recipes: Node[], title: string): Node | undefined {
  const full = recipes.filter(isFull);
  const page = nameKey(title);
  const name = (r: Node) => nameKey(textLine(textOf(r.name)));
  return (
    full.find((r) => name(r) && name(r) === page) ??
    full.find((r) => name(r).length > 3 && page.includes(name(r))) ??
    full.find((r) => page.length > 3 && name(r).includes(page)) ??
    full[0]
  );
}

const limit = (lines: string[], many: number, long: number) => lines.slice(0, many).map((l) => l.slice(0, long));

/** אין schema.org, או שחסרים בו השלבים או המצרכים: משלימים מהטקסט שבדף */
function withText(html: string, title: string, names: string[], partial?: Recipe): Recipe | null {
  const found = recipeFromText(html);
  if (!found) return null;
  const near = found.another ? (found.above.find((t) => !names.map(nameKey).includes(nameKey(t))) ?? '') : nameInHeadings(title, found.above, names) || longerName(title, found.above);
  return {
    title: partial?.title || cleanTitle(near, names) || title,
    ingredients: partial?.ingredients.length ? partial.ingredients : limit(found.ingredients, LIMITS.ingredients, LIMITS.ingredient),
    steps: partial?.steps.length ? partial.steps : limit(found.steps, LIMITS.steps, LIMITS.step),
    servings: partial?.servings ?? found.servings ?? null,
    prepMinutes: partial?.prepMinutes ?? found.prepMinutes ?? null,
    cookMinutes: partial?.cookMinutes ?? found.cookMinutes ?? null,
    guessed: true,
    ...((partial?.notes || found.notes) && { notes: [...new Set([partial?.notes, found.notes].filter(Boolean).join('\n').split('\n'))].join('\n').slice(0, LIMITS.step) }),
  };
}

/** הדף ריק, והמתכון נמצא רק בנתונים שהדפדפן מצייר ממנו */
function fromData(html: string, title: string, names: string[]): Recipe | null {
  const roots = [...scripts(html).flatMap(({ attrs, body }) => (/application\/json/i.test(attrs) ? [parseJson(body)] : [])), ...streamed(html)];
  if (roots.length === 0) return null;
  const { recipes, html: post } = readData(roots);
  const best = bestOf(recipes, title);
  return best ? { ...toRecipe(best, title, names), guessed: true } : withText(post, title, names);
}

const nameKey = (s: string) => s.toLowerCase().replace(/^www\./, '').replace(/[^\p{L}\p{N}]+/gu, '');

/** כותרת הדף היא לפעמים "הבלוג של תמי: עוגת שוקולד". מה שכתוב גם בה וגם בכותרת שבדף הוא השם, אם הוא לא שם האתר */
function nameInHeadings(title: string, headings: string[], names: string[]): string {
  const sites = names.map(nameKey);
  return headings.find((h) => nameKey(h).length > 2 && nameKey(title).includes(nameKey(h)) && !sites.some((n) => n.includes(nameKey(h)))) ?? '';
}

/** כותרת הדף היא "המטבח של זהבה - ממולאים", ומעל המתכון כתוב "עלי גפן ממולאים" */
const longerName = (title: string, headings: string[]): string => {
  const parts = title.split(/\s+[-–|:]\s+|:\s+/).slice(1).map(nameKey).filter((p) => p.length > 3 && !/^ה?מתכו/.test(p));
  return headings.find((h) => h.split(' ').length <= 7 && parts.some((p) => nameKey(h).includes(p))) ?? '';
};

function topHeadings(html: string): string[] {
  const found: string[] = [];
  const open = /<h1\b[^>]*>/gi;
  const close = /<\/h1/gi;
  const text = upToLastTag(html);
  for (let m = open.exec(text); m && found.length < 5; m = open.exec(text)) {
    close.lastIndex = open.lastIndex;
    const end = close.exec(text);
    if (!end) break;
    if (end.index - open.lastIndex < 2000) found.push(textLine(text.slice(open.lastIndex, end.index)));
    open.lastIndex = end.index;
  }
  return found;
}

/** באתרים מסוימים גם "תבנית בקוטר 24" ו"יש להשתמש בכוס של 240 מ\"ל" רשומים כמצרך. זה חשוב, אבל לא ברשימת הקניות */
const isAdvice = (line: string) => isPan(line) || (/^יש ל[א-ת]{3,} /.test(line) && !line.endsWith(':'));

function toRecipe(r: Node, pageTitle: string, siteNames: string[]): Recipe {
  const listed = ingredientsOf(r);
  const notes = listed.filter(isAdvice);
  return {
    title: cleanTitle(textOf(list(r.name ?? r.headline)[0]), siteNames) || pageTitle,
    ingredients: limit(listed.filter((l) => !notes.includes(l)), LIMITS.ingredients, LIMITS.ingredient),
    steps: limit(stepsOf(r.recipeInstructions), LIMITS.steps, LIMITS.step),
    servings: servingsOf(r.recipeYield ?? r.yield),
    ...timesOf(r),
    ...(notes.length > 0 && { notes: notes.join('\n').slice(0, LIMITS.step) }),
  };
}

/* ---------- JSON-LD ---------- */

function scripts(page: string): { attrs: string; body: string }[] {
  const html = upToLastTag(page);
  const found: { attrs: string; body: string }[] = [];
  const open = /<script\b([^>]*)>/gi;
  const close = /<\/script/gi;
  for (let m = open.exec(html); m; m = open.exec(html)) {
    close.lastIndex = open.lastIndex;
    const end = close.exec(html);
    if (!end) break;
    if (/json/i.test(m[1])) found.push({ attrs: m[1], body: html.slice(open.lastIndex, end.index) });
    open.lastIndex = end.index;
  }
  return found;
}

function jsonLd(page: string): { recipes: Node[]; byId: Map<string, Node> } {
  const recipes: Node[] = [];
  const byId = new Map<string, Node>();
  let budget = 20_000; // תקרה לצמתים, כדי שדף עוין לא יעסיק את השרת
  const visit = (v: unknown, depth: number) => {
    if (depth > 12 || budget-- <= 0) return;
    if (Array.isArray(v)) return v.forEach((x) => visit(x, depth + 1));
    if (!isNode(v)) return;
    if (typeof v['@id'] === 'string' && Object.keys(v).length > 1) byId.set(v['@id'], v);
    if (hasType(v, 'Recipe')) recipes.push(v);
    else Object.values(v).forEach((x) => visit(x, depth + 1));
  };
  for (const { attrs, body } of scripts(page)) if (/ld\+json/i.test(attrs)) visit(parseJson(body), 0);
  return { recipes, byId };
}

/** "Recipe", "http://schema.org/Recipe", "schema:Recipe", או כמה סוגים יחד */
const hasType = (v: Node, type: string) => list(v['@type']).some((t) => typeof t === 'string' && t.split(/[/:#]/).pop() === type);

export function parseJson(raw: string): unknown {
  const body = raw.trim().replace(/^[\s\ufeff]*(?:\/[/*]\s*)?(?:<!--|<!\[CDATA\[)?(?:\s*\*\/)?/, '');
  // סימן הסיום תמיד קצר, ולכן מחפשים אותו רק בסוף ולא בכל הטקסט
  const tail = Math.max(0, body.length - 40);
  const text = body.slice(0, tail) + body.slice(tail).replace(/(?:\/[/*]\s*)?(?:-->|\]\]>)?(?:\s*\*\/)?[\s;]*$/, '');
  for (const attempt of [() => text, () => repairJson(text), () => repairJson(text.replace(/&quot;/g, '"'))]) {
    try {
      return JSON.parse(attempt());
    } catch {
      /* מנסים את התיקון הבא */
    }
  }
  return null;
}

/**
 * מתקן את הטעויות הנפוצות באתרים: ירידת שורה בתוך מחרוזת, פסיק מיותר לפני סוגר,
 * וגרשיים שלא סומנו באמצע מילה (ק"ג, מ"ל).
 */
function repairJson(s: string): string {
  let out = '';
  let inString = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (!inString) {
      if (c === '"') inString = true;
      if (c === ',' && /^\s*[}\]]/.test(s.slice(i + 1, i + 200))) continue;
      out += c;
    } else if (c === '\\') {
      const next = s[++i] ?? '';
      out += /["\\/bfnrt]/.test(next) || (next === 'u' && /^[\da-f]{4}/i.test(s.slice(i + 1, i + 5))) ? c + next : next;
    } else if (c === '"') {
      // גרשיים סוגרים מחרוזת רק אם אחריהם בא סימן של JSON
      inString = !/^\s*(?:[,:}\]]|$)/.test(s.slice(i + 1, i + 200));
      out += inString ? '\\"' : c;
    } else if (c < ' ') out += c === '\n' || c === '\r' ? '\\n' : ' ';
    else out += c;
  }
  return out;
}

/* ---------- microdata ---------- */

const VOID = new Set(['meta', 'img', 'link', 'br', 'hr', 'input', 'source', 'wbr', 'area', 'col', 'embed', 'track', 'base']);
const PROPS = new Set(['name', 'recipeIngredient', 'ingredients', 'recipeInstructions', 'recipeYield', 'yield', 'prepTime', 'cookTime', 'totalTime', 'image']);

interface OpenTag {
  name: string;
  props: string[];
  attrs: string;
  contentAt: number;
  scope: boolean;
}

const RECIPE_TYPE = /schema\.org\/Recipe\b/i;
const isRecipe = (attrs: string) => RECIPE_TYPE.test(attr(attrs, 'itemtype') ?? '') || /^(?:schema:|https?:\/\/schema\.org\/)?Recipe$/.test(attr(attrs, 'typeof') ?? '');

/** הופך microdata, וגם RDFa שבנוי באותה צורה, לאותו מבנה של JSON-LD, כדי שהניקוי יהיה אחד */
function microdata(html: string): Node[] {
  if (!/itemtype\s*=\s*["']?[^"'>]{0,300}schema\.org\/Recipe\b|typeof\s*=\s*["']?[^"'>\s]{0,30}Recipe\b/i.test(html)) return [];
  const found: Node[] = [];
  let recipe: Node | null = null;
  let stack: OpenTag[] = [];

  let room = 1_000_000; // הרבה מעל כל מתכון. תגיות מקוננות שלא נסגרו מכילות זו את זו שוב ושוב
  const add = (prop: string, value: string | null) => {
    if (!recipe || !value || (room -= value.length) < 0) return;
    const key = prop === 'ingredients' ? 'recipeIngredient' : prop;
    recipe[key] = [...list(recipe[key]), value];
  };
  /** שייך למתכון עצמו, ולא לכותב או לביקורת שמקוננים בתוכו */
  const ownProps = (t: OpenTag, parents: OpenTag[]) => {
    const scopes = parents.filter((p) => p.scope);
    if (scopes.length === 1) return t.props.filter((p) => PROPS.has(p));
    return scopes.length === 2 && scopes[1].props.includes('image') && t.props.some((p) => p === 'url' || p === 'contentUrl') ? ['image'] : [];
  };
  const close = (index: number, end: number) => {
    // תגיות שלא נסגרו נסגרות יחד עם ההורה שלהן
    const closed = stack.splice(index);
    for (let i = closed.length - 1; i >= 0; i--) {
      const t = closed[i];
      for (const p of ownProps(t, [...stack, ...closed.slice(0, i)])) {
        if (p === 'image') continue; // תמונה באה ממאפיין, לא מטקסט
        add(p, attr(t.attrs, 'content') ?? attr(t.attrs, 'datetime') ?? html.slice(t.contentAt, end));
      }
    }
  };

  for (const tag of tags(html)) {
    if (!recipe) {
      if (!tag.closing && isRecipe(tag.attrs)) {
        recipe = {};
        stack = [{ name: tag.name, props: [], attrs: tag.attrs, contentAt: tag.end, scope: true }];
      }
      continue;
    }
    if (tag.closing) {
      const at = stack.map((t) => t.name).lastIndexOf(tag.name);
      if (at === -1) continue;
      close(at, tag.start);
      if (stack.length === 0) {
        found.push(recipe);
        recipe = null;
      }
      continue;
    }
    const open: OpenTag = {
      name: tag.name,
      props: (attr(tag.attrs, 'itemprop') ?? attr(tag.attrs, 'property') ?? '').split(/\s+/).map((p) => p.replace(/^schema:/, '')).filter(Boolean),
      attrs: tag.attrs,
      contentAt: tag.end,
      scope: /(?:^|\s)(?:itemscope|typeof)(?=[\s=/]|$)/i.test(tag.attrs),
    };
    // <li> חדש סוגר את הקודם, גם אם שכחו </li>
    if ((tag.name === 'li' || tag.name === 'p') && stack.at(-1)?.name === tag.name) close(stack.length - 1, tag.start);
    const own = ownProps(open, stack);
    if (own.includes('image')) add('image', attr(tag.attrs, 'src') ?? attr(tag.attrs, 'content') ?? attr(tag.attrs, 'href'));
    if (VOID.has(tag.name)) {
      for (const p of own) if (p !== 'image') add(p, attr(tag.attrs, 'content'));
    } else if (stack.length < 500 && !/\/\s*$/.test(tag.attrs)) stack.push(open);
  }
  if (recipe) {
    close(0, html.length);
    found.push(recipe);
  }
  return found;
}

/* ---------- שדות ---------- */

/** מוריד את שם האתר מסוף הכותרת. "עוגה - בלי אפייה" נשאר, כי זה לא שם האתר */
export function cleanTitle(raw: string, siteNames: string[]): string {
  let t = textLine(raw).slice(0, 500).replace(/^ה?מתכון (?:של )?ה(?:יום|שבוע|חודש|שבת|חג)\s*[:–-]\s*/, '');
  const names = siteNames.map(nameKey).filter((n) => n.length > 2);
  for (let m = t.match(/^(.+)(\s+[-–—»:•]\s+|\s*[|]\s*)([^|]+)$/); m; m = t.match(/^(.+)(\s+[-–—»:•]\s+|\s*[|]\s*)([^|]+)$/)) {
    const last = nameKey(m[3]);
    const isSite = names.some((n) => n.includes(last) || last.includes(n) || last.includes(n.replace(/(?:co|org|net)?(?:il|com)$/, '')));
    if (!isSite && !m[2].includes('|')) break;
    t = m[1];
  }
  return tidyTitle(t).slice(0, LIMITS.title);
}

/** שורות כפולות ברצף, או רשימה שלמה שמופיעה פעמיים (גרסת מחשב וגרסת טלפון). keep: שורה שמותר לה לחזור */
function withoutRepeats(lines: string[], keep: (line: string) => boolean = () => false): string[] {
  const all = lines.length / 2;
  const doubled = all >= 2 && Number.isInteger(all) && lines.every((l, i) => l === lines[i ^ 1]);
  const out = lines.filter((l, i) => l !== lines[i - 1] || (keep(l) && !doubled));
  const half = out.length / 2;
  return half >= 2 && Number.isInteger(half) && out.slice(0, half).every((l, i) => l === out[half + i]) ? out.slice(0, half) : out;
}

const LIST_HEADING = /^(?:ה?מצרכים|ה?מרכיבים|ה?רכיבים|ingredients)\s*:?$/i;
/** בלי "מרכיבים:", שבתוך ההכנה הוא פועל */
const STEPS_HEADING = /^(?:אופן ה?הכנה|הוראות ה?הכנה|הוראות|ה?הכנה|מצרכים|instructions|directions|method)\s*:?$/i;
const cleanLines = (lines: string[], heading: RegExp, keep?: (line: string) => boolean) => withoutRepeats(lines.map(cleanText).filter((l) => l && !heading.test(l)), keep);

/** "קורט מלח" בסוף הבצק ושוב בתחילת המילוי: שתי כמויות, ולא שורה שהוכפלה בטעות */
const hasAmount = (line: string) => /^(?:קורט|קמצוץ|מעט)\s/.test(line) || quantityIn(line) !== null;

/** { name: "קמח", value: "2 כוסות" }: הכמות לפני השם, אם היא לא כבר בתוכו */
function ingredientText(v: unknown): string {
  if (!isNode(v) || v.text) return textOf(v);
  const name = textOf(v.name ?? v['@value']);
  const amount = v.value ?? v.requiredQuantity ?? v.amount ?? v.quantity;
  const count = textLine(isNode(amount) ? textOf(amount.value ?? amount.name) : textOf(amount));
  const unit = textLine(textOf(v.unitText ?? v.unit ?? (isNode(amount) ? amount.unitText : '')));
  return count && !hasAmount(name) ? [count, count.includes(unit) ? '' : unit, name].filter(Boolean).join(' ') : name;
}

/**
 * "⟨סימן⟩כפות סוכר⟨סימן⟩ 2": האתר חיבר שדות לשורה אחת, והכמות בסוף. הסימן הנסתר מראה איפה נגמר השם.
 * בלי הסימן לא נוגעים: "בשר כתף מס' 5" ו"ספגטי מספר 5" נראים אותו דבר, והמספר שם הוא לא כמות.
 */
const AMOUNT_LAST = /^\u200e\s*([א-ת]+) ([^\u200e]+?)\s*\u200e\s*(\d+(?:[./]\d+)?(?: \d+(?:\/\d+)?)?)\s*$/;
const amountFirst = (raw: string): string => raw.replace(AMOUNT_LAST, (_, unit: string, name: string, n: string) => `${n} ${unit === 'זכוכית' ? 'כוס' : unit} ${name}`);
/** רק בנתונים: אדם לא כותב ככה */
const inOrder = (line: string): string =>
  line
    // "0.5 יחידות 1 כוסות עדשים": המספר השלם הוקלד בשם, והשבר בשדה של הכמות
    .replace(/^0?(\.\d+) יחידות (\d{1,2}) (?=[א-ת]+ )/, '$2$1 ')
    .replace(/^0 (?:יחידות |יחידה )?(?=[א-ת])/, '');

/** "500", "גרם" ו"קמח" בשלוש שורות של אותו מצרך */
const oneItem = (lines: string[]): string[] => (lines.length > 1 && lines.length <= 3 && /^\d+(?:[./]\d+)?$/.test(lines[0].trim()) ? [lines.join(' ')] : lines);

function ingredientsOf(r: Node): string[] {
  const lines = list(r.recipeIngredient ?? r.ingredients).flatMap((v) => oneItem(textLines(ingredientText(v))).map((l) => inOrder(cleanText(amountFirst(l)))));
  // מספר לבד ממש מעל שם של חלק הוא כמה שורות יש בו, ואז גם זה שבסוף הרשימה. בכל מקום אחר הוא כמות
  const isCount = (i: number) => /^\d{1,3}$/.test(lines[i]) && !!lines[i + 1]?.endsWith(':');
  const counted = lines.some((_, i) => isCount(i));
  return cleanLines(lines.length === 1 && lines[0].split(', ').length > 2 ? lines[0].split(', ') : lines.filter((l, i) => !isCount(i) && !(counted && i === lines.length - 1 && /^\d{1,3}$/.test(l))), LIST_HEADING, hasAmount);
}

/** שם של שדה או עיצוב, שהאתר שפך לתוך השלבים */
const NOT_TEXT = /^field_?[\da-f]{8,}$|^[^א-ת]*\{[^{}]*:[^{}]*;[^א-ת]*$/;
/** "הוראות ההכנה המלאות בגוף הכתבה" הוא לא שלב */
const POINTER = /^https?:\S+$|בגוף ה(?:כתבה|פוסט|טקסט)|בהמשך ה(?:כתבה|דף)|(?:ראו|מופיע(?:ים|ות)?|לחצו) (?:ב|ל|כאן)|see (?:the )?(?:post|recipe|website|above|below)/i;

export function stepsOf(v: unknown): string[] {
  const all = instructionLines(v, 0);
  // יש אתרים שמדביקים בשדה של ההכנה את כל המתכון, עם המצרכים
  const list = all.findIndex((l) => LIST_HEADING.test(l));
  const from = list < 0 ? -1 : all.findIndex((l, i) => i > list && STEPS_HEADING.test(l) && !LIST_HEADING.test(l));
  // "1" לבד בשורה הוא המספר של השלב שאחריו
  const lines = mergeStepHeaders(cleanLines(from < 0 ? all : [...all.slice(0, list), ...all.slice(from)], STEPS_HEADING).filter((l) => !/^\d{1,2}[.)]?$/.test(l) && !NOT_TEXT.test(l)));
  if (lines.length === 1 && lines[0].length < 100 && POINTER.test(lines[0]) && !hasVerb(lines[0])) return [];
  return lines.length === 1 ? splitParagraph(lines[0]) : lines;
}

function instructionLines(v: unknown, depth: number): string[] {
  if (depth > 6) return [];
  if (Array.isArray(v)) return v.flatMap((x) => instructionLines(x, depth + 1));
  if (!isNode(v)) return textLines(textOf(v));
  const inner = v.itemListElement ?? v.steps;
  if (inner !== undefined && !v.text) {
    const steps = instructionLines(inner, depth + 1);
    // לחלק יש שם ("לבצק"). שם של שלב בודד הוא רק תקציר שלו
    const name = hasType(v, 'HowToSection') ? cleanLine(textLine(textOf(v.name))).replace(/[:：\s]+$/, '') : '';
    return name && steps.length ? [`${name}:`, ...steps] : steps;
  }
  if (v.item !== undefined && !v.text) return instructionLines(v.item, depth + 1);
  return textLines(textOf(v.text ?? v.description ?? v.name ?? ''));
}

/** כל ההוראות בפסקה אחת ארוכה: מחלקים לפי מספור, ואם אין אז לפי משפטים */
function splitParagraph(s: string): string[] {
  const numbered = splitNumbered(s);
  if (numbered.length > 1) return numbered;
  return s.length > 200 ? s.split(/(?<=[א-ת\d)a-z]{2}[.!])\s+(?=[א-תA-Z"(])/).filter(Boolean) : [s];
}

function imageUrls(v: unknown, byId: Map<string, Node>): string[] {
  if (typeof v === 'string') return [v];
  if (Array.isArray(v)) return v.flatMap((x) => imageUrls(x, byId));
  if (!isNode(v)) return [];
  const node = v.url || v.contentUrl ? v : (byId.get(String(v['@id'])) ?? {});
  return [node.contentUrl, node.url].flat().filter((u): u is string => typeof u === 'string').slice(0, 1);
}
