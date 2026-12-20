import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react';

type Toast = (message: string) => void;
const ToastContext = createContext<Toast>(() => undefined);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [message, setMessage] = useState<string | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const show = useCallback<Toast>((msg) => {
    setMessage(msg);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setMessage(null), 4200);
  }, []);
  return (
    <ToastContext.Provider value={show}>
      {children}
      <div
        className={`toast ${message ? 'show' : ''}`}
        role="status"
        aria-live="polite"
        onClick={() => {
          window.clearTimeout(timer.current);
          setMessage(null);
        }}
      >
        {message}
      </div>
    </ToastContext.Provider>
  );
}

export const useToast = () => useContext(ToastContext);
