import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';

/** מצייר מחוץ ל-#root, כדי שאפשר יהיה "להקפיא" את המסך שמתחת לגיליון פתוח */
export default function Portal({ children }: { children: ReactNode }) {
  return createPortal(children, document.body);
}
