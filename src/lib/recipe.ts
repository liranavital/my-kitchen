/**
 * שער הכניסה היחיד למתכונים: הופך כל קלט (גם מגרסה ישנה של האפליקציה, גם פגום) למתכון תקין.
 * העיקרון: לתקן ולהשלים, אף פעם לא לזרוק תוכן שאמא כתבה.
 */
import { CATEGORIES, DEFAULT_CATEGORY, type CategoryId, type Recipe, type RecipeDraft, type RecipeSource } from '../types';
import { guessCategories } from './guessCategory';
import { OCCASIONS, type OccasionId } from './hebcal';

export function newId(): string {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `r-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

const isCategory = (v: unknown): v is CategoryId => CATEGORIES.some((c) => c.id === v);
const isOccasion = (v: unknown): v is OccasionId => typeof v === 'string' && Object.prototype.hasOwnProperty.call(OCCASIONS, v);

const text = (v: unknown): string => (typeof v === 'string' ? v : '');
/** מזהה כמו "__proto__" מעותק זדוני היה מתבלבל עם מה שיש לכל אובייקט */
const safeId = (v: unknown): string => (text(v) in {} ? '' : text(v));
const optionalText = (v: unknown): string | undefined => text(v).trim() || undefined;
const lines = (v: unknown): string[] =>
  Array.isArray(v) ? v.filter((x) => typeof x === 'string' || typeof x === 'number').map((x) => String(x).trim()).filter(Boolean) : [];
const positive = (v: unknown): number => {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? n : 0;
};

/** כתובת אתר תקינה בלבד (http/https), כדי שלחיצה על "המתכון המקורי" תהיה תמיד בטוחה */
export function normalizeSource(v: unknown): RecipeSource | undefined {
  const url = text((v as RecipeSource | undefined)?.url);
  try {
    const u = new URL(url);
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return undefined;
    return { url: u.href, site: optionalText((v as RecipeSource).site) ?? u.hostname.replace(/^www\./, '') };
  } catch {
    return undefined;
  }
}

/** תגיות בלי כפילויות ובלי רווחים מיותרים */
export function normalizeTags(v: unknown): string[] {
  return [...new Set(lines(v).map((t) => t.replace(/^#/, '').replace(/\s+/g, ' ').trim()).filter(Boolean))];
}

/** מחזיר מתכון תקין, או null אם אין בקלט אפילו שם */
export function normalizeRecipe(raw: unknown, now = Date.now()): Recipe | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const r = raw as Record<string, unknown>;
  const title = text(r.title).trim();
  if (!title) return null;
  // גרסה 1 שמרה קטגוריה אחת (category) והערות בשם secretNotes
  const categories = [...new Set((Array.isArray(r.categories) ? r.categories : [r.category]).filter(isCategory))];
  const occasions = Array.isArray(r.occasions) ? [...new Set(r.occasions.filter(isOccasion))] : [];
  const createdAt = positive(r.createdAt) || now;
  return {
    id: safeId(r.id) || newId(),
    title,
    categories: categories.length ? categories : [DEFAULT_CATEGORY],
    tags: normalizeTags(r.tags),
    prepMinutes: Math.round(positive(r.prepMinutes)),
    cookMinutes: Math.round(positive(r.cookMinutes)),
    servings: positive(r.servings) || 4,
    servingsGuessed: positive(r.servings) && r.servingsGuessed !== true ? undefined : true,
    ingredients: lines(r.ingredients),
    steps: lines(r.steps),
    notes: text(r.notes) || text(r.secretNotes),
    from: optionalText(r.from),
    story: optionalText(r.story),
    occasions: occasions.length ? occasions : undefined,
    source: normalizeSource(r.source),
    cookedCount: Math.round(positive(r.cookedCount)) || undefined,
    lastCooked: positive(r.lastCooked) || undefined,
    image: /^data:image\//.test(text(r.image)) ? text(r.image) : undefined,
    emoji: optionalText(r.emoji),
    favorite: r.favorite === true,
    favoriteAt: positive(r.favoriteAt) || undefined,
    createdAt,
    updatedAt: positive(r.updatedAt) || createdAt,
  };
}

const DRAFT_FIELDS = ['title', 'categories', 'tags', 'prepMinutes', 'cookMinutes', 'servings', 'servingsGuessed', 'ingredients', 'steps', 'notes', 'from', 'story', 'occasions', 'source', 'image', 'emoji'] as const;

/** מתכון באמצע כתיבה עובר באותו שער, אבל בלי להשלים: שדה ריק אומר "עוד לא מילאה", ומה שלא היה בו לא נוסף */
export function normalizeDraft(raw: unknown): RecipeDraft | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const r = raw as Record<string, unknown>;
  const clean = normalizeRecipe({ ...r, title: text(r.title).trim() || 'בלי שם' })!;
  const asWritten = {
    ...clean,
    title: text(r.title),
    servings: positive(r.servings) || undefined,
    servingsGuessed: r.servingsGuessed === true ? (true as const) : undefined,
    categories: Array.isArray(r.categories) ? r.categories.filter(isCategory) : [],
  };
  return Object.fromEntries(DRAFT_FIELDS.filter((key) => key in r).map((key) => [key, asWritten[key]]));
}

/** הסוג שהיא בחרה, ועד שבחרה: ניחוש מהשם. בלי זה "עוגת תפוחים" הייתה נכנסת לעיקריות */
export const kindsOf = (d: RecipeDraft): CategoryId[] => (d.categories?.length ? d.categories : (guessCategories(d.title ?? '', d.ingredients) ?? []));

/**
 * טיוטה מוכנה לשמירה. existing = עריכה של מתכון קיים.
 * הלב ויומן הבישולים נלקחים תמיד מהמתכון עצמו: טיוטה יכולה לחכות שבוע, ובינתיים היא בישלה וסימנה.
 */
export function draftToRecipe(draft: RecipeDraft, existing?: Recipe, now = Date.now()): Recipe | null {
  const { cookedCount, lastCooked, favorite = draft.favorite } = existing ?? {};
  const whole = { ...existing, ...draft };
  return normalizeRecipe({ ...whole, categories: kindsOf(whole), cookedCount, lastCooked, favorite, id: existing?.id, createdAt: existing?.createdAt, updatedAt: now }, now);
}

/**
 * הלב ויומן הבישולים שלה עוברים גם לגרסה אחרת של אותו מתכון. היומן אף פעם לא מתקצר.
 * בלב קובעת הלחיצה האחרונה שלה. בלי תאריך (לבבות מלפני שהוא נרשם) אי אפשר לדעת, ולכן מעדיפים להשאיר לב מאשר לאבד אותו.
 */
export function keepDiary(recipe: Recipe, other: Recipe): Recipe {
  const max = (a = 0, b = 0) => Math.max(a, b) || undefined;
  const [mine = 0, theirs = 0] = [recipe.favoriteAt, other.favoriteAt];
  const favorite = mine === theirs ? recipe.favorite || other.favorite : (mine > theirs ? recipe : other).favorite;
  return { ...recipe, favorite, favoriteAt: max(mine, theirs), cookedCount: max(recipe.cookedCount, other.cookedCount), lastCooked: max(recipe.lastCooked, other.lastCooked) };
}

/** יש בטיוטה משהו ששווה לשמור? */
/** צילום של דף מהמחברת, בלי שום דבר כתוב. אז התמונה היא המתכון */
export const isOnlyPhoto = (r: Pick<Recipe, 'image' | 'ingredients' | 'steps'>): boolean => !!r.image && r.ingredients.length === 0 && r.steps.length === 0;

export function draftHasContent(d: RecipeDraft): boolean {
  return !!(d.title?.trim() || d.ingredients?.some((l) => l.trim()) || d.steps?.some((l) => l.trim()) || d.notes?.trim() || d.story?.trim() || d.image);
}
