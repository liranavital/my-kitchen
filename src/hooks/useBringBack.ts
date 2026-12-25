import { useCallback } from 'react';
import { useToast } from '../components/Toast';
import type { Recipe } from '../types';
import { useBook } from './useRecipes';

/** מחזיר גרסה קודמת של מתכון, ומיד מציע גם להתחרט על זה */
export function useBringBack() {
  const { bringBack } = useBook();
  const toast = useToast();
  return useCallback(
    async (version: Recipe) => {
      const failed = () => toast('לא הצלחתי להחזיר את הגרסה הקודמת. אפשר לנסות שוב.');
      try {
        const replaced = await bringBack(version);
        toast('הגרסה הקודמת חזרה לספר', {
          label: 'התחרטתי',
          onClick: () => bringBack(replaced).then(() => toast('הגרסה החדשה שוב בספר'), failed),
        });
      } catch {
        failed();
      }
    },
    [bringBack, toast],
  );
}
