import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { onLeaveScreen } from '../hooks/useHashRoute';
import Portal from './Portal';

interface ToastAction {
  label: string;
  onClick: () => void;
  /** נעלמת כשעוברים מסך. "להחזיר" לא: זה חייב להישאר גם אחרי שחוזרים לספר */
  passing?: boolean;
}
/** הודעה קצרה. עם פעולה ("להחזיר") היא נשארת יותר זמן, כדי שיהיה מתי ללחוץ */
type ShowToast = (message: string, action?: ToastAction) => void;
const ToastContext = createContext<ShowToast>(() => undefined);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<{ message: string; action?: ToastAction } | null>(null);
  const [visible, setVisible] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  const show = useCallback<ShowToast>((message, action) => {
    setToast({ message, action });
    setVisible(true);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setVisible(false), action ? 9000 : 4500);
  }, []);
  // הודעה בלי "להחזיר" שייכת למסך שבו נאמרה. המעבר שהיא עצמה מספרת עליו ("המתכון נשמר") קורה מיד, ולא סוגר אותה
  const passing = !toast?.action || toast.action.passing;
  useEffect(() => {
    if (!visible || !passing) return;
    const since = Date.now();
    return onLeaveScreen(() => (toast?.action || Date.now() - since > 900) && setVisible(false));
  }, [toast, visible, passing]);
  return (
    <ToastContext.Provider value={show}>
      {children}
      <Portal>
        <div className={`toast ${visible ? 'show' : ''}`} role="status" aria-live="polite">
          <span>{toast?.message}</span>
          {toast?.action && (
            <button
              onClick={() => {
                toast.action!.onClick();
                setVisible(false);
              }}
            >
              {toast.action.label}
            </button>
          )}
        </div>
      </Portal>
    </ToastContext.Provider>
  );
}

export const useToast = () => useContext(ToastContext);
