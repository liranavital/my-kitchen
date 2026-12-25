import { useCallback, useEffect, useState } from 'react';
import { addFromRecipe, addManual, reviveList, type ShoppingItem } from '../lib/shopping';

const KEY = 'mk:shopping';

function load(): ShoppingItem[] {
  try {
    return reviveList(localStorage.getItem(KEY));
  } catch {
    return [];
  }
}

export function useShoppingList() {
  const [items, setItems] = useState(load);
  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(items));
    } catch {
      /* הרשימה עדיין על המסך, ותישמר בשינוי הבא */
    }
  }, [items]);
  // הרשימה פתוחה גם בחלון אחר: מה שנוסף שם מופיע גם כאן, ולא נדרס
  useEffect(() => {
    const onChange = (e: StorageEvent) => e.key === KEY && setItems((mine) => (JSON.stringify(mine) === e.newValue ? mine : load()));
    window.addEventListener('storage', onChange);
    return () => window.removeEventListener('storage', onChange);
  }, []);

  return {
    items,
    /** all: כל המצרכים של המתכון, גם אלה שלא בחרה */
    addLines: useCallback((picked: string[], title: string, all = picked) => setItems((l) => addFromRecipe(l, picked, all, title)), []),
    addText: useCallback((text: string) => setItems((l) => addManual(l, text)), []),
    toggle: useCallback((id: string) => setItems((l) => l.map((i) => (i.id === id ? { ...i, checked: !i.checked } : i))), []),
    clearChecked: useCallback(() => setItems((l) => l.filter((i) => !i.checked)), []),
    clearAll: useCallback(() => setItems([]), []),
    /** ביטול של ניקוי: מחזיר את מה שהוסר, בלי לדרוס מה שנוסף בינתיים */
    putBack: useCallback((removed: ShoppingItem[]) => setItems((l) => [...removed, ...l.filter((i) => !removed.some((r) => r.id === i.id))]), []),
  };
}

export type ShoppingApi = ReturnType<typeof useShoppingList>;
