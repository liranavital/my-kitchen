import { useCallback, useEffect, useRef, useState } from 'react';
import type { Recipe } from '../types';
import { takeSnapshot } from '../lib/snapshots';
import { announceChange, deleteRecipe, mergeRecipes, onOtherWindowChange, openBook, readBook, restoreDeleted, saveRecipe, updateRecipe, type Book } from '../lib/storage';

const SNAPSHOT_DELAY = 3000;

/**
 * ספר המתכונים שבזיכרון. כל פעולה קודם נשמרת בטלפון ורק אחר כך מוצגת,
 * כך שמה שרואים על המסך הוא תמיד מה שבאמת שמור. פעולה שנכשלה נזרקת למסך שביקש אותה.
 */
export function useRecipes() {
  const [book, setBook] = useState<Book | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(() => {
    setFailed(false);
    openBook().then(setBook, () => setFailed(true));
  }, []);
  useEffect(load, [load]);

  /** כמה פעמים הספר השתנה כאן. קריאה שהתחילה לפני שינוי כבר לא עדכנית, וצריך לקרוא שוב */
  const changes = useRef(0);
  const refresh = useCallback(async (): Promise<void> => {
    const before = changes.current;
    const fresh = await readBook();
    if (before === changes.current) setBook(fresh);
    else await refresh();
  }, []);
  useEffect(() => onOtherWindowChange(() => void refresh().catch(() => undefined)), [refresh]);

  /** מציג את מה שנשמר, ומעדכן חלונות אחרים */
  const show = useCallback((edit: (recipes: Recipe[]) => Recipe[]) => {
    changes.current++;
    setBook((b) => b && { ...b, recipes: edit(b.recipes) });
    announceChange();
  }, []);
  const showSaved = useCallback((saved: Recipe) => show((all) => [...all.filter((r) => r.id !== saved.id), saved]), [show]);

  useEffect(() => {
    if (!book) return;
    const timer = window.setTimeout(() => void takeSnapshot(book.recipes).catch(() => undefined), SNAPSHOT_DELAY);
    return () => window.clearTimeout(timer);
  }, [book]);

  return {
    recipes: book?.recipes ?? null,
    damaged: book?.damaged ?? 0,
    failed,
    retry: load,
    save: useCallback(async (recipe: Recipe) => showSaved(await saveRecipe(recipe)), [showSaved]),
    /** שינוי קטן על הגרסה ששמורה עכשיו, למשל לב או "בישלתי" */
    update: useCallback(async (id: string, edit: (r: Recipe) => Recipe) => showSaved(await updateRecipe(id, edit)), [showSaved]),
    remove: useCallback(
      async (id: string) => {
        await deleteRecipe(id);
        show((all) => all.filter((r) => r.id !== id));
      },
      [show],
    ),
    /** מחזיר מתכון שנמחק */
    restore: useCallback(
      async (id: string) => {
        await restoreDeleted(id);
        await refresh();
        announceChange();
      },
      [refresh],
    ),
    /** מחזיר מתכונים מתוך עותק */
    merge: useCallback(
      async (list: Recipe[]) => {
        const result = await mergeRecipes(list);
        await refresh();
        announceChange();
        return result;
      },
      [refresh],
    ),
  };
}

export type BookApi = ReturnType<typeof useRecipes>;
