import { useEffect, useRef, useState, type ReactNode } from 'react';
import { openLayer } from '../lib/layers';
import Portal from './Portal';

let openSheets = 0;

/**
 * גיליון שעולה מלמטה. נסגר בכפתור "סגירה", בלחיצה מחוץ לו, בחזרה של הטלפון או ב-Escape.
 * foot = הכפתור הראשי, שנשאר תמיד גלוי בתחתית.
 */
export default function Sheet({
  onClose,
  title,
  tall = false,
  canClose = true,
  foot,
  children,
}: {
  onClose: () => void;
  title: string;
  tall?: boolean;
  /** false בזמן פעולה שאסור לקטוע */
  canClose?: boolean;
  foot?: ReactNode;
  children: ReactNode;
}) {
  const [closing, setClosing] = useState(false);
  const sheetRef = useRef<HTMLDivElement>(null);
  const latest = useRef({ onClose, canClose });
  latest.current = { onClose, canClose };

  const leaving = useRef(false);

  /** false: עכשיו אסור לסגור */
  const close = (): boolean => {
    if (!latest.current.canClose) return false;
    if (leaving.current) return true;
    leaving.current = true;
    setClosing(true);
    window.setTimeout(() => latest.current.onClose(), 200);
    return true;
  };

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    const root = document.getElementById('root');
    openSheets++;
    root?.setAttribute('inert', '');
    document.body.style.overflow = 'hidden';
    // רק אם שום שדה בפנים לא קיבל כבר פוקוס (autoFocus)
    if (!sheetRef.current?.contains(document.activeElement)) sheetRef.current?.focus({ preventScroll: true });
    const closeLayer = openLayer(close);
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close();
    window.addEventListener('keydown', onKey);
    return () => {
      closeLayer();
      window.removeEventListener('keydown', onKey);
      openSheets--;
      if (openSheets === 0) {
        root?.removeAttribute('inert');
        document.body.style.overflow = '';
      }
      opener?.focus?.({ preventScroll: true });
    };
  }, []);

  return (
    <Portal>
      <div className={`sheet-backdrop ${closing ? 'closing' : ''}`} onClick={(e) => e.target === e.currentTarget && close()}>
        <div ref={sheetRef} className={`bottom-sheet ${tall ? 'tall' : ''}`} role="dialog" aria-modal="true" aria-label={title} tabIndex={-1}>
          <div className="sheet-cloth gingham" />
          <div className="sheet-head">
            <h2>{title}</h2>
            <button className="sheet-close" onClick={close} disabled={!canClose}>
              סגירה
            </button>
          </div>
          <div className="sheet-content">{children}</div>
          {foot && <div className="sheet-foot">{foot}</div>}
        </div>
      </div>
    </Portal>
  );
}
