import { useState } from 'react';
import Icon from '../../components/Icon';
import WhatsAppIcon from '../../components/WhatsAppIcon';
import { PROFILE } from '../../data/profile';
import { logbookText } from '../../lib/logbook';
import { whatsappUrl } from '../../lib/share';

/** היומן יוצא מהטלפון רק מכאן, רק בלחיצה שלה, ורק אחרי שיכלה לראות אותו */
export default function HelperPanel() {
  const [text] = useState(() => logbookText());
  return (
    <section className="panel">
      <h2>משהו לא עובד?</h2>
      <p className="hint">אפשר לשלוח ל{PROFILE.helper} כמה שורות שעוזרות לתקן: באילו ימים פתחת את הספר, ומה השתבש. אין בהן שום דבר מהמתכונים.</p>
      <details className="settings-more">
        <summary>
          לראות מה נשלח <Icon name="chevron" size={22} />
        </summary>
        <p className="logbook-text">{text}</p>
      </details>
      <a className="btn btn-block" href={whatsappUrl(text)} target="_blank" rel="noopener noreferrer">
        <WhatsAppIcon /> לשלוח ל{PROFILE.helper}
      </a>
    </section>
  );
}
