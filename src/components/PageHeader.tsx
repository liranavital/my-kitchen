import type { ReactNode } from 'react';
import { goBack } from '../hooks/useHashRoute';
import { useScrolled } from '../hooks/useScrolled';
import Icon from './Icon';

/**
 * כותרת בסגנון iOS: כותרת גדולה בתוך הדף, וכשגוללים – פס עליון שקוף-זכוכית עם כותרת קטנה.
 */
export default function PageHeader({
  title,
  eyebrow,
  back,
  actions,
  large = true,
  onBack,
  hero,
}: {
  title: string;
  /** שורה קטנה מעל הכותרת הגדולה (ברכה, תאריך) */
  eyebrow?: ReactNode;
  /** לאן חוזרים אם אין היסטוריה; בלי – אין כפתור חזרה */
  back?: string;
  actions?: ReactNode;
  large?: boolean;
  /** במקום חזרה רגילה (למשל: לשאול לפני שיוצאים בלי לשמור) */
  onBack?: () => void;
  /** במקום הכותרת הגדולה: אזור עליון מלא (נכנס גם מתחת לשורת המצב) */
  hero?: ReactNode;
}) {
  const scrolled = useScrolled(large ? 44 : 4);
  return (
    <>
      <div className={`nav-bar ${hero ? 'overlay' : ''} ${scrolled || !large ? 'solid' : ''}`}>
        <div className="nav-side">
          {back !== undefined && (
            <button className="nav-back" onClick={() => (onBack ? onBack() : goBack(back))} aria-label="חזרה">
              <Icon name="back" size={22} />
            </button>
          )}
        </div>
        <div className={`nav-title ${scrolled || !large ? 'show' : ''}`} aria-hidden={large && !scrolled}>
          {title}
        </div>
        <div className="nav-side end">{actions}</div>
      </div>
      {hero ?? <div className="nav-spacer" />}
      {large && !hero && (
        <header className="large-title">
          {eyebrow && <div className="eyebrow">{eyebrow}</div>}
          <h1>{title}</h1>
        </header>
      )}
    </>
  );
}
