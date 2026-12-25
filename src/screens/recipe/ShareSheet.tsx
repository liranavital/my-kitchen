import { useEffect, useState } from 'react';
import type { Recipe } from '../../types';
import Icon from '../../components/Icon';
import Sheet from '../../components/Sheet';
import { useToast } from '../../components/Toast';
import WhatsAppIcon from '../../components/WhatsAppIcon';
import { recipeToShareText, whatsappUrl } from '../../lib/share';
import { canShareLink, shareLink } from '../../lib/shareLink';

export default function ShareSheet({ recipe, servings, onClose }: { recipe: Recipe; servings: number; onClose: () => void }) {
  const toast = useToast();
  // הקישור מוכן מראש: בספארי, פתיחת וואטסאפ חייבת לקרות מיד בלחיצה
  const [link, setLink] = useState('');
  useEffect(() => {
    let alive = true;
    if (canShareLink()) shareLink(recipe).then((l) => alive && setLink(l), () => undefined);
    return () => {
      alive = false;
    };
  }, [recipe]);
  const text = `${recipeToShareText(recipe, servings)}${link ? `\n\nלהוספה לספר המתכונים שלך:\n${link}` : ''}`;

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
    </Sheet>
  );
}
