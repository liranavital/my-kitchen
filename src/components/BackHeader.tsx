import type { ReactNode } from 'react';
import { goBack } from '../hooks/useHashRoute';
import Icon from './Icon';

/** ראש של מסך פנימי: כפתור "חזרה" במילה, שם המסך, ומקום לפעולה אחת */
export default function BackHeader({ title, fallback = '/', onBack, children }: { title?: string; fallback?: string; onBack?: () => void; children?: ReactNode }) {
  return (
    <header className="back-head no-print">
      <div className="back-row">
        <button className="back-btn" onClick={() => (onBack ? onBack() : goBack(fallback))}>
          <Icon name="back" size={22} /> חזרה
        </button>
        {title && <h1>{title}</h1>}
        <div className="back-side">{children}</div>
      </div>
      <div className="gingham" />
    </header>
  );
}
