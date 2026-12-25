import { useEffect, useMemo, useState } from 'react';
import { isStillDeleted, listDeleted, type DeletedRecipe } from '../lib/storage';
import type { Recipe } from '../types';

/** מתכונים שהוציאה מהספר ועוד אפשר להחזיר */
export function useRemoved(recipes: Recipe[]): Recipe[] {
  const [deleted, setDeleted] = useState<DeletedRecipe[]>([]);
  // נקרא שוב אחרי כל שינוי בספר, כי החזרה מוציאה מתכון מהרשימה
  useEffect(() => void listDeleted().then(setDeleted, () => undefined), [recipes]);
  return useMemo(() => deleted.filter((d) => isStillDeleted(d, recipes)).map((d) => d.recipe), [deleted, recipes]);
}
