import { useLayoutEffect, useRef } from 'react';

/** שדה שגדל עם הטקסט, כדי ששם או מצרך ארוך ייראה כולו */
export default function GrowingField({ ref, ...props }: React.ComponentProps<'textarea'>) {
  const own = useRef<HTMLTextAreaElement | null>(null);
  useLayoutEffect(() => {
    const el = own.current!;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight + el.offsetHeight - el.clientHeight}px`;
  }, [props.value]);
  return (
    <textarea
      {...props}
      ref={(el) => {
        own.current = el;
        if (typeof ref === 'function') ref(el);
        else if (ref) ref.current = el;
      }}
      rows={1}
      enterKeyHint="next"
      className="input"
    />
  );
}
