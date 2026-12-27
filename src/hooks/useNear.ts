import { useCallback, useRef, useState } from 'react';

/** מסך אחד לפני ואחרי: כשהיא גוללת, התמונה כבר שם */
const AHEAD = '100%';

/** צופה אחד לכל התמונות. אחד לכל תמונה היה שוב מאט ספר גדול */
let watcher: IntersectionObserver | undefined;
const waiting = new WeakMap<Element, () => void>();
const watch = () =>
  (watcher ??= new IntersectionObserver(
    (entries) => {
      for (const { isIntersecting, target } of entries) if (isIntersecting) waiting.get(target)?.();
    },
    { rootMargin: `${AHEAD} 0px` },
  ));

/** האם זה כבר קרוב למסך. מרגע שכן, נשאר כן */
export function useNear(): [boolean, (el: Element | null) => void] {
  const [near, setNear] = useState(() => typeof IntersectionObserver === 'undefined');
  const watched = useRef<Element | null>(null);
  const ref = useCallback((el: Element | null) => {
    if (watched.current) {
      watch().unobserve(watched.current);
      waiting.delete(watched.current);
    }
    watched.current = el;
    if (!el) return;
    // מה שכבר על המסך לא מחכה לצופה. אחרת כל חזרה לספר הייתה מהבהבת בלי תמונות
    const { top, bottom } = el.getBoundingClientRect();
    if (bottom > 0 && top < innerHeight) return setNear(true);
    waiting.set(el, () => setNear(true));
    watch().observe(el);
  }, []);
  return [near, ref];
}
