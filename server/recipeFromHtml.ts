/**
 * מוצא מתכון בדף: קודם JSON-LD של schema.org, אחר כך microdata, אחר כך הטקסט עצמו, ולבסוף לפחות שם ותמונה.
 * לוגיקה טהורה: מקבלת HTML ומחזירה טקסט נקי בלבד. שום HTML של האתר לא יוצא מכאן.
 */
import type { ImportedRecipe } from '../src/lib/importTypes';
import { parseIngredient } from '../src/lib/scale';
import { cleanLine, mergeStepHeaders, tidyTitle } from '../src/lib/smartPaste';
import { detectDurations } from '../src/lib/timers';
import { attr, metaContent, tags, textLine, textLines, upToLastTag } from './html';
import { recipeFromText } from './recipeFromText';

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

type Node = Record<string, unknown>;
const isNode = (v: unknown): v is Node => !!v && typeof v === 'object' && !Array.isArray(v);
const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : v === undefined || v === null ? [] : [v]);

export function extractPage(html: string, url: URL): PageContent {
  const meta = metaContent(html);
  const host = url.hostname.replace(/^www\./, '');
  const site = (textLine(meta('og:site_name')) || host).slice(0, LIMITS.site);
  const pageTitle = meta('og:title') || (upToLastTag(html).match(/<title\b[^>]*>([^<]*)/i)?.[1] ?? '');
  const title = cleanTitle(pageTitle, [site, host]);

  const graph = jsonLd(html);
  const candidates = [...graph.recipes, ...(graph.recipes.some(isFull) ? [] : microdata(html))];
  const best = candidates.find(isFull) ?? candidates.find((r) => ingredientsOf(r).length > 0 || stepsOf(r.recipeInstructions).length > 0);
  const images = [...list(best?.image).flatMap((v) => imageUrls(v, graph.byId)), meta('og:image'), meta('twitter:image')];
  return {
    recipe: best && isFull(best) ? toRecipe(best, title, [site, host]) : withText(html, title, best && toRecipe(best, title, [site, host])),
    title,
    site,
    images: [...new Set(images.filter(Boolean))],
  };
}

const isFull = (r: Node) => ingredientsOf(r).length > 0 && stepsOf(r.recipeInstructions).length > 0;

/** אין schema.org, או שחסרים בו השלבים או המצרכים: משלימים מהטקסט שבדף */
function withText(html: string, title: string, partial?: PageContent['recipe']): PageContent['recipe'] {
  const found = recipeFromText(html);
  if (!found) return partial ?? null;
  const limit = (lines: string[], many: number, long: number) => lines.slice(0, many).map((l) => l.slice(0, long));
  return {
    title: partial?.title || title,
    ingredients: partial?.ingredients.length ? partial.ingredients : limit(found.ingredients, LIMITS.ingredients, LIMITS.ingredient),
    steps: partial?.steps.length ? partial.steps : limit(found.steps, LIMITS.steps, LIMITS.step),
    servings: partial?.servings ?? found.servings ?? null,
    prepMinutes: partial?.prepMinutes ?? found.prepMinutes ?? null,
    cookMinutes: partial?.cookMinutes ?? found.cookMinutes ?? null,
    guessed: true,
    ...(found.notes && { notes: found.notes.slice(0, LIMITS.step) }),
  };
}

function toRecipe(r: Node, pageTitle: string, siteNames: string[]): PageContent['recipe'] {
  return {
    title: cleanTitle(textOf(list(r.name ?? r.headline)[0]), siteNames) || pageTitle,
    ingredients: ingredientsOf(r).slice(0, LIMITS.ingredients).map((l) => l.slice(0, LIMITS.ingredient)),
    steps: stepsOf(r.recipeInstructions).slice(0, LIMITS.steps).map((l) => l.slice(0, LIMITS.step)),
    servings: servingsOf(r.recipeYield ?? r.yield),
    ...timesOf(r),
  };
}

/* ---------- JSON-LD ---------- */

function jsonLd(page: string): { recipes: Node[]; byId: Map<string, Node> } {
  const html = upToLastTag(page);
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
  const open = /<script\b([^>]*)>/gi;
  const close = /<\/script/gi;
  for (let m = open.exec(html); m; m = open.exec(html)) {
    close.lastIndex = open.lastIndex;
    const end = close.exec(html);
    if (!end) break;
    if (/ld\+json/i.test(m[1])) visit(parseJson(html.slice(open.lastIndex, end.index)), 0);
    open.lastIndex = end.index;
  }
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

/** הופך microdata לאותו מבנה של JSON-LD, כדי שהניקוי יהיה אחד */
function microdata(html: string): Node[] {
  if (!/itemtype\s*=\s*["']?[^"'>]{0,300}schema\.org\/Recipe\b/i.test(html)) return [];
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
      if (!tag.closing && /schema\.org\/Recipe\b/i.test(attr(tag.attrs, 'itemtype') ?? '')) {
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
      props: (attr(tag.attrs, 'itemprop') ?? '').split(/\s+/).filter(Boolean),
      attrs: tag.attrs,
      contentAt: tag.end,
      scope: /(?:^|\s)itemscope(?=[\s=/]|$)/i.test(tag.attrs),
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
  let t = textLine(raw).slice(0, 500);
  const key = (s: string) => s.toLowerCase().replace(/^www\./, '').replace(/[^\p{L}\p{N}]+/gu, '');
  const names = siteNames.map(key).filter((n) => n.length > 2);
  for (let m = t.match(/^(.+)(\s+[-–—»:•]\s+|\s*[|]\s*)([^|]+)$/); m; m = t.match(/^(.+)(\s+[-–—»:•]\s+|\s*[|]\s*)([^|]+)$/)) {
    const last = key(m[3]);
    const isSite = names.some((n) => n.includes(last) || last.includes(n) || last.includes(n.replace(/(?:co|org|net)?(?:il|com)$/, '')));
    if (!isSite && !m[2].includes('|')) break;
    t = m[1];
  }
  return tidyTitle(t).slice(0, LIMITS.title);
}

/** טקסט מתוך מחרוזת או אובייקט */
const textOf = (v: unknown): string => {
  if (typeof v === 'string' || typeof v === 'number') return String(v);
  if (Array.isArray(v)) return v.map(textOf).join('\n');
  return isNode(v) ? textOf(v.text ?? v.name ?? v['@value'] ?? '') : '';
};

/** שורות כפולות ברצף, או רשימה שלמה שמופיעה פעמיים (גרסת מחשב וגרסת טלפון). keep: שורה שמותר לה לחזור */
function withoutRepeats(lines: string[], keep: (line: string) => boolean = () => false): string[] {
  const all = lines.length / 2;
  const doubled = all >= 2 && Number.isInteger(all) && lines.every((l, i) => l === lines[i ^ 1]);
  const out = lines.filter((l, i) => l !== lines[i - 1] || (keep(l) && !doubled));
  const half = out.length / 2;
  return half >= 2 && Number.isInteger(half) && out.slice(0, half).every((l, i) => l === out[half + i]) ? out.slice(0, half) : out;
}

const GENERAL_HEADING = /^(?:ה?מצרכים|ה?מרכיבים|ה?רכיבים|אופן ה?הכנה|הוראות ה?הכנה|הוראות|ה?הכנה|ingredients|instructions|directions)\s*:?$/i;
const cleanLines = (lines: string[], keep?: (line: string) => boolean) => withoutRepeats(lines.map(cleanLine).filter((l) => l && !GENERAL_HEADING.test(l)), keep);

/** "קורט מלח" בסוף הבצק ושוב בתחילת המילוי: שתי כמויות, ולא שורה שהוכפלה בטעות */
const hasAmount = (line: string) => /^(?:קורט|קמצוץ|מעט)\s/.test(line) || parseIngredient(line).qty !== null;

/** { name: "קמח", value: "2 כוסות" }: הכמות לפני השם, אם היא לא כבר בתוכו */
function ingredientText(v: unknown): string {
  if (!isNode(v) || v.text) return textOf(v);
  const name = textOf(v.name ?? v['@value']);
  const amount = v.value ?? v.requiredQuantity ?? v.amount ?? v.quantity;
  const count = textLine(isNode(amount) ? textOf(amount.value ?? amount.name) : textOf(amount));
  const unit = textLine(textOf(v.unitText ?? v.unit ?? (isNode(amount) ? amount.unitText : '')));
  return count && !hasAmount(name) ? [count, count.includes(unit) ? '' : unit, name].filter(Boolean).join(' ') : name;
}

function ingredientsOf(r: Node): string[] {
  const lines = list(r.recipeIngredient ?? r.ingredients).flatMap((v) => textLines(ingredientText(v)));
  return cleanLines(lines.length === 1 && lines[0].split(', ').length > 2 ? lines[0].split(', ') : lines, hasAmount);
}

export function stepsOf(v: unknown): string[] {
  const lines = mergeStepHeaders(cleanLines(instructionLines(v, 0)));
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
  if (/\s2[.)]\s/.test(s)) return s.split(/\s(?=\d{1,2}[.)]\s)/).map(cleanLine).filter(Boolean);
  return s.length > 200 ? s.split(/(?<=[א-ת\d)a-z]{2}[.!])\s+(?=[א-תA-Z"(])/).filter(Boolean) : [s];
}

/** ISO-8601 ("PT1H30M"), מספר דקות, או טקסט ("שעה וחצי") */
export function minutesOf(v: unknown): number | null {
  const s = textLine(textOf(Array.isArray(v) ? v[0] : v));
  const m = s.match(/^P(?:[\d.]+Y)?(?:[\d.]+M)?(?:[\d.]+W)?(?:([\d.,]+)D)?(?:T(?:([\d.,]+)H)?(?:([\d.,]+)M)?(?:([\d.,]+)S)?)?$/i);
  const n = (x?: string) => Number((x ?? '0').replace(',', '.')) || 0;
  const minutes = m
    ? n(m[1]) * 1440 + n(m[2]) * 60 + n(m[3]) + n(m[4]) / 60
    : /^\d+$/.test(s)
      ? Number(s)
      : detectDurations(s).reduce((sum, d) => sum + d.seconds, 0) / 60;
  const rounded = Math.round(minutes);
  return rounded > 0 && rounded <= 14 * 1440 ? rounded : null;
}

function timesOf(r: Node): { prepMinutes: number | null; cookMinutes: number | null } {
  const prep = minutesOf(r.prepTime);
  const cook = minutesOf(r.cookTime);
  const total = minutesOf(r.totalTime);
  if (!total || (prep && cook)) return { prepMinutes: prep, cookMinutes: cook };
  // יש זמן כולל וחסר אחד משני החלקים: משלימים אותו
  if (prep) return { prepMinutes: prep, cookMinutes: total > prep ? total - prep : null };
  if (cook) return { prepMinutes: total > cook ? total - cook : null, cookMinutes: cook };
  return { prepMinutes: total, cookMinutes: null };
}

/** מספר המנות. "תבנית 26 ס"מ" ו"עוגה אחת" הם לא מספר מנות */
export function servingsOf(v: unknown): number | null {
  for (const item of list(isNode(v) ? (v.value ?? v.name) : v)) {
    const s = textLine(textOf(item)).replace(/^(?:מתאים\s+)?ל[-־\s]?(?=\d|[א-ת]+ (?:מנות|סועדים))/, '');
    const n = /ס["״']{1,2}?מ|ס״מ|קוטר|תבנית|גרם|ק"ג|ליטר|\bcm\b|inch|\bpan\b/i.test(s)
      ? s.match(/(\d+)(?:\s*[-–]\s*\d+)?\s*(?:מנות|סועדים|servings)/i)?.[1]
      : (s.match(/\d+/)?.[0] ?? wordServings(s));
    if (n && Number(n) >= 1 && Number(n) <= 200) return Number(n);
  }
  return null;
}

/** "שש מנות" */
function wordServings(s: string): number | null {
  const { qty, rest } = parseIngredient(s);
  return qty && Number.isInteger(qty) && /^(?:מנות|מנה|סועדים|אנשים)/.test(rest) ? qty : null;
}

function imageUrls(v: unknown, byId: Map<string, Node>): string[] {
  if (typeof v === 'string') return [v];
  if (Array.isArray(v)) return v.flatMap((x) => imageUrls(x, byId));
  if (!isNode(v)) return [];
  const node = v.url || v.contentUrl ? v : (byId.get(String(v['@id'])) ?? {});
  return [node.contentUrl, node.url].flat().filter((u): u is string => typeof u === 'string').slice(0, 1);
}
