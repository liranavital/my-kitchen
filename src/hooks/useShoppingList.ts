import { useCallback, useEffect, useRef, useState } from 'react';
import { addFromRecipe, addManual, reviveList, type ShoppingItem } from '../lib/shopping';

const KEY = 'mk:shopping';

/** null: אין עוד רשימה, או שאי אפשר לקרוא מהטלפון */
function saved(): string | null {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

/**
 * הרשימה יכולה להיות פתוחה בשני חלונות. לכן כותבים רק כשהיא משנה משהו, אף פעם לא בפתיחה,
 * וכל שינוי ממשיך ממה ששמור עכשיו בטלפון. אחרת חלון אחד דורס מצרך שנוסף בשני.
 */
export function useShoppingList() {
  const [start] = useState(() => {
    const text = saved();
    return { text, items: reviveList(text) };
  });
  const [items, setItems] = useState(start.items);
  /** מה שעל המסך, ומה שראינו בטלפון בפעם האחרונה. שונים רק אם שמירה נכשלה */
  const last = useRef(start);

  const catchUp = useCallback(() => {
    const text = saved();
    if (text && text !== last.current.text) last.current = { text, items: reviveList(text) };
  }, []);
  const change = useCallback(
    (next: (list: ShoppingItem[]) => ShoppingItem[]) => {
      catchUp();
      const list = next(last.current.items);
      let { text } = last.current;
      try {
        const written = JSON.stringify(list);
        localStorage.setItem(KEY, written);
        text = written;
      } catch {
        /* הרשימה עדיין על המסך, ותישמר בשינוי הבא */
      }
      last.current = { text, items: list };
      setItems(list);
    },
    [catchUp],
  );
  // מה שנוסף בחלון אחר מופיע גם כאן
  useEffect(() => {
    const show = () => {
      catchUp();
      setItems(last.current.items);
    };
    const onChange = (e: StorageEvent) => e.key === KEY && show();
    window.addEventListener('storage', onChange);
    // חלון שהיה ברקע לא תמיד מקבל את ההודעה. כשחוזרים אליו קוראים שוב
    const onReturn = () => !document.hidden && show();
    document.addEventListener('visibilitychange', onReturn);
    // ומה שנוסף אחרי שקראנו את הרשימה, ולפני שהתחלנו להקשיב
    show();
    return () => {
      window.removeEventListener('storage', onChange);
      document.removeEventListener('visibilitychange', onReturn);
    };
  }, [catchUp]);

  return {
    items,
    /** all: כל המצרכים של המתכון, גם אלה שלא בחרה */
    addLines: useCallback((picked: string[], title: string, all = picked) => change((l) => addFromRecipe(l, picked, all, title)), [change]),
    addText: useCallback((text: string) => change((l) => addManual(l, text)), [change]),
    /** מה שהיא ביקשה, ולא "להפוך": ייתכן שבחלון אחר זה כבר סומן */
    check: useCallback((id: string, checked: boolean) => change((l) => l.map((i) => (i.id === id ? { ...i, checked } : i))), [change]),
    clearChecked: useCallback(() => change((l) => l.filter((i) => !i.checked)), [change]),
    clearAll: useCallback(() => change(() => []), [change]),
    /** ביטול של ניקוי: מחזיר את מה שהוסר, בלי לדרוס מה שנוסף בינתיים */
    putBack: useCallback((removed: ShoppingItem[]) => change((l) => [...removed, ...l.filter((i) => !removed.some((r) => r.id === i.id))]), [change]),
  };
}

export type ShoppingApi = ReturnType<typeof useShoppingList>;
