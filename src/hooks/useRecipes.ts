import { useCallback, useEffect, useState } from 'react';
import type { Recipe } from '../types';
import { deleteRecipe, loadRecipes, saveRecipe, saveRecipes } from '../lib/storage';

/**
 * ספר המתכונים שבזיכרון. כל פעולה קודם נשמרת בטלפון ורק אחר כך מוצגת,
 * כך שמה שרואים על המסך הוא תמיד מה שבאמת שמור.
 */
export function useRecipes() {
  const [recipes, setRecipes] = useState<Recipe[] | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(() => {
    setFailed(false);
    loadRecipes().then(setRecipes, () => setFailed(true));
  }, []);
  useEffect(load, [load]);

  const importMany = useCallback(async (list: Recipe[]) => {
    await saveRecipes(list);
    const ids = new Set(list.map((r) => r.id));
    setRecipes((prev) => [...(prev ?? []).filter((r) => !ids.has(r.id)), ...list]);
  }, []);

  const upsert = useCallback(async (recipe: Recipe) => {
    await saveRecipe(recipe);
    setRecipes((prev) => [...(prev ?? []).filter((r) => r.id !== recipe.id), recipe]);
  }, []);

  const remove = useCallback(async (id: string) => {
    await deleteRecipe(id);
    setRecipes((prev) => (prev ?? []).filter((r) => r.id !== id));
  }, []);

  return { recipes, failed, retry: load, upsert, remove, importMany };
}
