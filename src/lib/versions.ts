/**
 * מה היה כתוב במתכון לפני שהשתנה. הגרסאות הקודמות שמורות בתוך הרשומה של המתכון עצמו:
 * הן נכתבות יחד איתו בפעולה אחת, יוצאות איתו מהספר וחוזרות איתו, ואין מה לנקות אחריהן.
 */
import type { Recipe } from '../types';
import { normalizeRecipe } from './recipe';

export interface PastVersion {
  /** מתי היא הוחלפה */
  until: number;
  recipe: Recipe;
}

/** איך גרסה כתובה בטלפון. תמונה היא הדבר הכבד, ולכן היא לא נכתבת שוב כשהיא לא השתנתה */
interface StoredVersion extends PastVersion {
  /** אותה תמונה כמו בגרסה שבאה אחריה */
  sameImage?: boolean;
}

/** רשומה של מתכון בספר */
export type RecipeRecord = Recipe & { past?: StoredVersion[] };

const KEEP = 5;

/** מה נחשב תוכן, ואיך קוראים לו על המסך. הלב ויומן הבישולים הם לא תוכן */
const PARTS: [string, (r: Recipe) => unknown][] = [
  ['השם', (r) => r.title],
  ['המצרכים', (r) => r.ingredients],
  ['ההכנה', (r) => r.steps],
  ['ההערות', (r) => r.notes.trim()],
  ['התמונה', (r) => r.image],
  ['המנות והזמנים', (r) => [r.servingsGuessed ? 0 : r.servings, r.prepMinutes, r.cookMinutes]],
  ['הסיפור', (r) => [r.from, r.story]],
  ['הסוג', (r) => [r.categories, r.tags, r.occasions]],
];
const text = (part: unknown) => (typeof part === 'string' ? part : (JSON.stringify(part) ?? ''));

/** באילו חלקים הגרסאות שונות */
const changedParts = (a: Recipe, b: Recipe): string[] => PARTS.filter(([, part]) => text(part(a)) !== text(part(b))).map(([name]) => name);

export const sameContent = (a: Recipe, b: Recipe): boolean => changedParts(a, b).length === 0;

/** "היו 12 מצרכים, ועכשיו אין." כמה שורות היו וכמה יש: ככה רואים מיד איפה חסר משהו */
function counted(was: string[], is: string[], one: string, many: string): string {
  if (was.length === is.length) return '';
  const before = was.length === 0 ? `לא היו ${many}` : was.length === 1 ? `היה ${one} אחד` : `היו ${was.length} ${many}`;
  return `${before}, ועכשיו ${is.length === 0 ? 'אין' : is.length === 1 ? 'אחד' : is.length}.`;
}
const spoken = (words: string[]) => (words.length > 1 ? `${words.slice(0, -1).join(', ')} ו${words.at(-1)}` : words[0]);

/** מה היה אחרת בגרסה הקודמת, או ריק כשהתוכן זהה */
export function whatDiffers(version: Recipe, now: Recipe): string {
  const counts = { המצרכים: counted(version.ingredients, now.ingredients, 'מצרך', 'מצרכים'), ההכנה: counted(version.steps, now.steps, 'שלב', 'שלבים') };
  const said = Object.values(counts).filter(Boolean);
  const rest = changedParts(version, now).filter((name) => !counts[name as keyof typeof counts]);
  return [...said, rest.length > 0 && `${said.length > 0 ? 'שונים גם' : 'מה שונה'}: ${spoken(rest)}.`].filter(Boolean).join(' ');
}

/** הגרסאות הקודמות שברשומה, מהאחרונה לראשונה */
export function readPast(record: unknown, current: Recipe): PastVersion[] {
  const past = (record as RecipeRecord | undefined)?.past;
  if (!Array.isArray(past)) return [];
  let image = current.image;
  return past.flatMap((v) => {
    const recipe = normalizeRecipe({ ...v?.recipe, ...(v?.sameImage && { image }) });
    if (!recipe) return [];
    image = recipe.image;
    return [{ until: Number(v.until) || recipe.updatedAt, recipe }];
  });
}

const onlyNote = (a: Recipe, b: Recipe) => changedParts(a, b).join() === 'ההערות';

/**
 * ההערה נשמרת מעצמה בכל פעם שהטלפון ננעל באמצע הכתיבה. כל עוד היא רק גדלה, שום מילה לא הלכה לאיבוד
 * והגרסה שלפני ההערה כבר שמורה.
 */
const growingNote = (next: Recipe, current: Recipe, [last]: PastVersion[]) =>
  !!last && onlyNote(next, current) && onlyNote(last.recipe, current) && next.notes.includes(current.notes.trim());

/** כשאין מקום יוצא קודם תיקון ישן של הערה, ורק אחריו גרסה שיש בה מצרכים או הכנה אחרים. האחרונה תמיד נשארת */
function makeRoom(versions: PastVersion[], next: Recipe) {
  while (versions.length > KEEP) {
    let out = versions.length - 1;
    while (out > 0 && !onlyNote(versions[out].recipe, versions[out - 1]?.recipe ?? next)) out--;
    versions.splice(out > 0 ? out : versions.length - 1, 1);
  }
}

/** הרשומה החדשה של המתכון, עם מה שהיה כתוב בו עד עכשיו */
export function withPast(next: Recipe, current: Recipe, past: PastVersion[], now = Date.now()): RecipeRecord {
  const kept = [...(growingNote(next, current, past) ? [] : [{ until: now, recipe: current }]), ...past].filter((v) => !sameContent(v.recipe, next));
  makeRoom(kept, next);
  let image = next.image;
  const stored = kept.map(({ until, recipe }): StoredVersion => {
    const sameImage = recipe.image === image;
    image = recipe.image;
    return sameImage ? { until, recipe: { ...recipe, image: undefined }, sameImage } : { until, recipe };
  });
  return stored.length ? { ...next, past: stored } : next;
}
