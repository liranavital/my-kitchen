import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import type { Recipe } from '../types';
import type { CopyContent } from '../lib/backup';
import { restoreDraft } from '../lib/drafts';
import { takeSnapshot } from '../lib/snapshots';
import { announceChange, bringBack, deleteRecipe, mergeRecipes, onOtherWindowChange, openBook, readBook, restoreDeleted, saveRecipe, updateRecipe, type Book } from '../lib/storage';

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
    /** מחזיר גרסה קודמת של מתכון, ומחזיר את הגרסה שהיא החליפה */
    bringBack: useCallback(
      async (version: Recipe) => {
        const { recipe, replaced } = await bringBack(version);
        showSaved(recipe);
        return replaced;
      },
      [showSaved],
    ),
    /** מחזיר מתכונים מתוך עותק, גם כאלה שעוד לא הספיקה לסיים */
    merge: useCallback(
      async ({ recipes, unfinished }: CopyContent, newPhone = false) => {
        for (const draft of unfinished) await restoreDraft(draft);
        const result = await mergeRecipes(recipes, { newPhone });
        await refresh();
        announceChange();
        return result;
      },
      [refresh],
    ),
  };
}

export type BookApi = ReturnType<typeof useRecipes>;

/** לרכיב קטן בתוך מסך, שצריך לשמור בספר בלי שכל המסכים בדרך יעבירו לו את זה */
export const BookContext = createContext<BookApi | null>(null);
export const useBook = () => useContext(BookContext)!;
