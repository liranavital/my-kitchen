import type { Recipe } from '../types';

const DAY = 86_400_000;

/** מספר היום (מקומי) – משתנה בחצות */
export function dayNumber(d: Date): number {
  return Math.floor(new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() / DAY);
}

/**
 * "המתכון של היום": קבוע לאורך היום ומתחלף בחצות.
 * מעדיף מועדפים ומדלג על מה שבושל בשלושת הימים האחרונים.
 */
export function recipeOfTheDay(recipes: Recipe[], date = new Date()): Recipe | null {
  if (!recipes.length) return null;
  const sorted = [...recipes].sort((a, b) => a.id.localeCompare(b.id));
  const fresh = sorted.filter((r) => !r.lastCooked || date.getTime() - r.lastCooked > 3 * DAY);
  const pool = fresh.length ? fresh : sorted;
  // מועדפים מופיעים פעמיים במאגר – סיכוי כפול
  const weighted = pool.flatMap((r) => (r.favorite ? [r, r] : [r]));
  const n = dayNumber(date);
  // ערבוב דטרמיניסטי פשוט לפי היום, כדי שימים סמוכים לא יחזרו על אותו סדר
  const idx = Math.abs((n * 2654435761) % 2147483647) % weighted.length;
  return weighted[idx];
}
