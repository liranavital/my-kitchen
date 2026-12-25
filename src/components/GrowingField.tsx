import { useEffect, useLayoutEffect, useRef } from 'react';
import { caretInField, fromField, toField } from '../lib/text';

function fit(el: HTMLTextAreaElement) {
  if (!el.clientWidth) return; // עוד סגור בתוך "עוד פרטים"
  const y = window.scrollY;
  el.style.height = 'auto';
  el.style.height = `${el.scrollHeight + el.offsetHeight - el.clientHeight}px`;
  // הכיווץ לרגע מקצר את הדף, ובתחתית המסך הוא היה קופץ בכל אות
  if (window.scrollY !== y) window.scrollTo(0, y);
}

interface Props extends Omit<React.ComponentProps<'textarea'>, 'value' | 'onChange'> {
  value: string;
  onText: (text: string) => void;
}

/** שדה שגדל עם הטקסט, כדי ששם, מצרך או הערה ארוכים ייראו כולם. לא ב-CSS, כי field-sizing קיים רק מ-iOS 26 */
export default function GrowingField({ ref, value, onText, ...props }: Props) {
  const own = useRef<HTMLTextAreaElement | null>(null);
  const shown = toField(value);
  /** איפה הסמן צריך להיות אחרי שהסימנים הנסתרים נוספו או ירדו. בלי זה הוא היה קופץ לסוף */
  const caret = useRef<number | null>(null);
  useLayoutEffect(() => {
    const el = own.current!;
    if (caret.current !== null && document.activeElement === el) {
      const at = caretInField(shown, caret.current);
      el.setSelectionRange(at, at);
    }
    caret.current = null;
    fit(el);
  }, [shown]);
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
      value={shown}
      onChange={(e) => {
        const el = e.target;
        const typed = fromField(el.value, el.selectionStart, value, (e.nativeEvent as InputEvent).inputType === 'deleteContentForward');
        caret.current = el.value === toField(typed.text) ? null : typed.caret;
        onText(typed.text);
      }}
      ref={(el) => {
        own.current = el;
        if (typeof ref === 'function') ref(el);
        else if (ref) ref.current = el;
      }}
    />
  );
}
