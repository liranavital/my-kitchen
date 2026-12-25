/**
 * איורי האוכל (SVG שצוירו במיוחד לאפליקציה) – במקום אימוג'י.
 * קובץ שעוד לא קיים פשוט לא נטען, ואז מוצג אימוג'י (ככה אין שבירה).
 */
import { mainCategory, type CategoryId, type Recipe } from '../types';

const urls = import.meta.glob('../assets/art/*.svg', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const raws = import.meta.glob('../assets/art/*.svg', { eager: true, query: '?raw', import: 'default' }) as Record<string, string>;

const byKey = (map: Record<string, string>) =>
  Object.fromEntries(Object.entries(map).map(([path, v]) => [path.split('/').pop()!.replace('.svg', ''), v]));

const ART_URL = byKey(urls);
const ART_RAW = byKey(raws);

export type ArtKey = 'salad' | 'soup' | 'shakshuka' | 'challah' | 'cake' | 'sufganiya' | 'holiday';

const BY_CATEGORY: Record<CategoryId, ArtKey> = {
  salads: 'salad',
  soups: 'soup',
  mains: 'shakshuka',
  sides: 'salad',
  baking: 'challah',
  desserts: 'cake',
  holidays: 'holiday',
};

/** איזה איור מתאים למתכון: לפי מתכון הדוגמה, חנוכה, או הקטגוריה */
export function artKeyFor(r: Pick<Recipe, 'title' | 'categories' | 'occasions'> & { id?: string }): ArtKey {
  if (r.id === 'seed-sufganiyot' || r.occasions?.includes('hanukkah')) return 'sufganiya';
  return BY_CATEGORY[mainCategory(r)];
}

/** האיור של הקטגוריה עצמה (הכפתורים במסך הבית) */
export const categoryArt = (c: CategoryId): string | undefined => ART_URL[BY_CATEGORY[c]];

export const artUrl = (key: ArtKey): string | undefined => ART_URL[key];
export const artSvg = (key: ArtKey): string | undefined => ART_RAW[key];
export const ALL_ART: ArtKey[] = ['shakshuka', 'soup', 'salad', 'challah', 'cake', 'sufganiya', 'holiday'];
