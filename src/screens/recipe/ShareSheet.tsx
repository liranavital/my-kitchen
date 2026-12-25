import { useEffect, useState } from 'react';
import type { Recipe } from '../../types';
import Icon from '../../components/Icon';
import Sheet from '../../components/Sheet';
import { useToast } from '../../components/Toast';
import WhatsAppIcon from '../../components/WhatsAppIcon';
import { recipeLinkText, recipeToShareText, whatsappUrl } from '../../lib/share';
import { canShareLink, shareLink } from '../../lib/shareLink';
import './share-sheet.css';

/** לרוב האנשים שולחים את המתכון עצמו, במילים. הקישור הוא רק למי שגם לה יש ספר כזה: לאחרים הוא נראה כמו הודעה חשודה */
export default function ShareSheet({ recipe, servings, onClose }: { recipe: Recipe; servings: number; onClose: () => void }) {
  const toast = useToast();
  // ההערות הן פתק לעצמה. הן יוצאות מהספר רק אם היא מבקשת
  const [withNotes, setWithNotes] = useState(false);
  // הקישורים מוכנים מראש: בספארי, פתיחת וואטסאפ חייבת לקרות מיד בלחיצה
  const [links, setLinks] = useState({ plain: '', full: '' });
  useEffect(() => {
    let alive = true;
    if (canShareLink()) Promise.all([shareLink({ ...recipe, notes: '' }), shareLink(recipe)]).then(([plain, full]) => alive && setLinks({ plain, full }), () => undefined);
    return () => {
      alive = false;
    };
  }, [recipe]);
  const link = withNotes ? links.full : links.plain;
  const text = recipeToShareText(recipe, servings, withNotes);

  const other = async () => {
    try {
      if (navigator.share) await navigator.share({ title: recipe.title, text });
      else {
        await navigator.clipboard.writeText(text);
        toast('המתכון הועתק. אפשר להדביק אותו בכל מקום.');
      }
      onClose();
    } catch {
      /* התחרטה באמצע */
    }
  };

  return (
    <Sheet title="לשלוח את המתכון" onClose={onClose}>
      {recipe.notes.trim() && (
        <label className="ing share-notes">
          <input type="checkbox" checked={withNotes} onChange={() => setWithNotes(!withNotes)} />
          <span className="ing-check" aria-hidden="true" />
          <span className="ing-text">לשלוח גם את ההערות שלי</span>
        </label>
      )}
      <a className="btn btn-whatsapp btn-xl" href={whatsappUrl(text)} target="_blank" rel="noopener noreferrer" onClick={onClose}>
        <WhatsAppIcon /> בוואטסאפ
      </a>
      <button className="btn btn-block" onClick={other}>
        <Icon name="share" /> בדרך אחרת
      </button>
      <button
        className="btn btn-block"
        onClick={() => {
          onClose();
          // אחרי שהגיליון נסגר, כדי שלא יודפס גם הוא
          window.setTimeout(() => window.print(), 300);
        }}
      >
        <Icon name="print" /> להדפיס
      </button>
      {link && (
        <a className="share-to-book" href={whatsappUrl(recipeLinkText(recipe, link))} target="_blank" rel="noopener noreferrer" onClick={onClose}>
          <Icon name="book" size={28} />
          <span>
            <b>למישהי שיש לה את הספר</b>
            <small>המתכון ייכנס ישר לספר שלה</small>
          </span>
        </a>
      )}
    </Sheet>
  );
}
