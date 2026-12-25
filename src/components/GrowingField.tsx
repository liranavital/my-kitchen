import { useEffect, useLayoutEffect, useRef } from 'react';

function fit(el: HTMLTextAreaElement) {
  if (!el.clientWidth) return; // עוד סגור בתוך "עוד פרטים"
  const y = window.scrollY;
  el.style.height = 'auto';
  el.style.height = `${el.scrollHeight + el.offsetHeight - el.clientHeight}px`;
  // הכיווץ לרגע מקצר את הדף, ובתחתית המסך הוא היה קופץ בכל אות
  if (window.scrollY !== y) window.scrollTo(0, y);
}

/** שדה שגדל עם הטקסט, כדי ששם, מצרך או הערה ארוכים ייראו כולם. לא ב-CSS, כי field-sizing קיים רק מ-iOS 26 */
export default function GrowingField({ ref, ...props }: React.ComponentProps<'textarea'>) {
  const own = useRef<HTMLTextAreaElement | null>(null);
  useLayoutEffect(() => fit(own.current!), [props.value]);
  // גם כשהשדה נפתח או כשהטלפון מסתובב
  useEffect(() => {
    const el = own.current!;
    let width = el.clientWidth;
    const watch = new ResizeObserver(() => {
      if (el.clientWidth === width) return;
      width = el.clientWidth;
      fit(el);
    });
    watch.observe(el);
    return () => watch.disconnect();
  }, []);
  return (
    <textarea
      rows={1}
      enterKeyHint="next"
      className="input"
      {...props}
      ref={(el) => {
        own.current = el;
        if (typeof ref === 'function') ref(el);
        else if (ref) ref.current = el;
      }}
    />
  );
}
