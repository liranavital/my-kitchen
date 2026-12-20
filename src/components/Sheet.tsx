import { useEffect, useRef, useState, type ReactNode } from 'react';

/**
 * גיליון תחתון בסגנון iOS: צף מעל הקצוות, ידית למעלה, סגירה בהחלקה למטה, בלחיצה בחוץ או ב-Escape.
 */
export default function Sheet({
  onClose,
  label,
  tall = false,
  canClose = true,
  children,
}: {
  onClose: () => void;
  label: string;
  tall?: boolean;
  /** false בזמן פעולה שאסור לקטוע (למשל סריקה) */
  canClose?: boolean;
  children: ReactNode;
}) {
  const [drag, setDrag] = useState(0);
  const [closing, setClosing] = useState(false);
  const start = useRef<number | null>(null);
  const sheetRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  const canCloseRef = useRef(canClose);
  canCloseRef.current = canClose;

  const close = () => {
    if (!canCloseRef.current) return;
    setClosing(true);
    window.setTimeout(() => closeRef.current(), 220);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close();
    window.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    sheetRef.current?.focus();
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, []);

  // גוררים רק מהידית/מראש הגיליון, או כשהתוכן גלול למעלה
  const onPointerDown = (e: React.PointerEvent) => {
    const sheet = sheetRef.current;
    const fromTop = e.clientY - (sheet?.getBoundingClientRect().top ?? 0) < 56;
    if (!fromTop && (sheet?.scrollTop ?? 0) > 0) return;
    if (!fromTop && (e.target as HTMLElement).closest('input, textarea, button, label, a, [role=button]')) return;
    start.current = e.clientY;
  };
  const onPointerMove = (e: React.PointerEvent) => {
    if (start.current === null) return;
    setDrag(Math.max(0, e.clientY - start.current));
  };
  const onPointerUp = () => {
    if (start.current === null) return;
    start.current = null;
    if (drag > 110 && canCloseRef.current) close();
    else setDrag(0);
  };

  return (
    <div className={`sheet-backdrop ${closing ? 'closing' : ''}`} onClick={close}>
      <div
        ref={sheetRef}
        className={`bottom-sheet ${tall ? 'tall' : ''} ${closing ? 'closing' : ''}`}
        style={drag ? { transform: `translateY(${drag}px)`, transition: 'none' } : undefined}
        onClick={(e) => e.stopPropagation()}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        role="dialog"
        aria-modal="true"
        aria-label={label}
        tabIndex={-1}
      >
        <div className="grabber" aria-hidden="true" />
        {children}
      </div>
    </div>
  );
}
