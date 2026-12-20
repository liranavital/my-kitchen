import { useCallback, useEffect, useState } from 'react';
import { addManual, addToList, type ShoppingItem } from '../lib/shopping';

const KEY = 'mk:shopping';

export function useShoppingList() {
  const [items, setItems] = useState<ShoppingItem[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(KEY) || '[]');
    } catch {
      return [];
    }
  });
  useEffect(() => localStorage.setItem(KEY, JSON.stringify(items)), [items]);

  return {
    items,
    addLines: useCallback((lines: string[], title?: string) => setItems((l) => addToList(l, lines, title)), []),
    addText: useCallback((text: string) => setItems((l) => addManual(l, text)), []),
    toggle: useCallback((id: string) => setItems((l) => l.map((i) => (i.id === id ? { ...i, checked: !i.checked } : i))), []),
    remove: useCallback((id: string) => setItems((l) => l.filter((i) => i.id !== id)), []),
    clearChecked: useCallback(() => setItems((l) => l.filter((i) => !i.checked)), []),
    clearAll: useCallback(() => setItems([]), []),
  };
}

export type ShoppingApi = ReturnType<typeof useShoppingList>;
