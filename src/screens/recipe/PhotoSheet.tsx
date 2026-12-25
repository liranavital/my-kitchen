import { useState } from 'react';
import Sheet from '../../components/Sheet';
import { useWakeLock } from '../../hooks/useWakeLock';
import './photo-sheet.css';

/** התמונה כולה. לפעמים זה דף מהמחברת של סבתא, ובראש המתכון רואים ממנו רק פס */
export default function PhotoSheet({ image, title, onClose }: { image: string; title: string; onClose: () => void }) {
  const [big, setBig] = useState(false);
  // מבשלים מתוך התמונה, עם ידיים בקמח
  useWakeLock(true);
  return (
    <Sheet
      title={title}
      tall
      onClose={onClose}
      foot={
        <button className="btn btn-primary btn-xl" onClick={() => setBig(!big)}>
          {big ? 'להקטין' : 'להגדיל'}
        </button>
      }
    >
      <div className="photo-full" tabIndex={0} role="group" aria-label="התמונה. אפשר לגלול בה">
        <img className={big ? 'big' : ''} src={image} alt={`התמונה של ${title}`} />
      </div>
    </Sheet>
  );
}
