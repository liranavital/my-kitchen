import { useCallback, useState, type RefCallback } from 'react';

/** מסך אחד לפני ואחרי: כשהיא גוללת, התמונה כבר שם */
const AHEAD = '100%';

/** צופה אחד לכל התמונות. אחד לכל תמונה היה שוב מאט ספר גדול */
let watcher: IntersectionObserver | undefined;
const waiting = new Map<Element, () => void>();

const forget = (el: Element) => {
  waiting.delete(el);
  watcher?.unobserve(el);
};
const wait = (el: Element, show: () => void) => {
  watcher ??= new IntersectionObserver(
    (entries) => {
      for (const { isIntersecting, target } of entries) if (isIntersecting) waiting.get(target)?.();
    },
    { rootMargin: `${AHEAD} 0px` },
  );
  waiting.set(el, show);
  watcher.observe(el);
};

const onScreen = (el: Element) => {
  const { top, bottom } = el.getBoundingClientRect();
  return bottom > 0 && top < innerHeight;
};

/** מי שמזיז את המסך בעצמו, לפני שהוא מצויר, קורא לזה אחרי ההזזה. אחרת חזרה לרשימה מהבהבת בלי תמונות */
export function showOnScreen() {
  for (const [el, show] of [...waiting]) if (onScreen(el)) show();
}

/** האם זה כבר קרוב למסך. מרגע שכן, נשאר כן */
export function useNear(): [boolean, RefCallback<Element>] {
  const [near, setNear] = useState(() => typeof IntersectionObserver === 'undefined');
  const ref = useCallback((el: Element | null) => {
    if (!el) return;
    const show = () => {
      forget(el);
      setNear(true);
    };
    // מה שכבר על המסך לא מחכה לצופה, שמגיע רק אחרי הציור
    if (typeof IntersectionObserver === 'undefined' || onScreen(el)) show();
    else wait(el, show);
    return () => forget(el);
  }, []);
  return [near, ref];
}
