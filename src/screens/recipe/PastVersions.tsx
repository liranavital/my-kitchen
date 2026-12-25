import { useEffect, useState } from 'react';
import type { Recipe } from '../../types';
import Sheet from '../../components/Sheet';
import { useBringBack } from '../../hooks/useBringBack';
import { timeAgo } from '../../lib/cooked';
import { pastVersions } from '../../lib/storage';
import { whatDiffers, type PastVersion } from '../../lib/versions';
import './versions.css';

/** "מהיום ב-14:05", "מאתמול". השעה רק היום, כשיכולים להיות כמה שינויים ברצף */
const when = (at: number) => `מ${timeAgo(at)}${timeAgo(at) === 'היום' ? ` ב-${new Date(at).toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit' })}` : ''}`;

/** שמרה, ורק אחר כך גילתה שמשהו נמחק. כשאין למה לחזור, אין כאן כלום */
export default function PastVersions({ recipe }: { recipe: Recipe }) {
  const bringBack = useBringBack();
  const [past, setPast] = useState<PastVersion[]>([]);
  const [open, setOpen] = useState(false);
  useEffect(() => void pastVersions(recipe.id).then(setPast, () => undefined), [recipe]);

  if (past.length === 0) return null;
  return (
    <>
      <button className="link-btn no-print" onClick={() => setOpen(true)}>
        להחזיר את מה שהיה כתוב קודם
      </button>
      {open && (
        <Sheet title="איך היה המתכון קודם" onClose={() => setOpen(false)}>
          <ul className="versions">
            {past.map(({ until, recipe: version }) => (
              <li key={until}>
                <span>
                  <strong>לפני השינוי {when(until)}</strong>
                  <small>{whatDiffers(version, recipe)}</small>
                </span>
                <button
                  className="btn btn-ghost btn-sm"
                  aria-label={`להחזיר את מה שהיה לפני השינוי ${when(until)}`}
                  onClick={() => {
                    setOpen(false);
                    void bringBack(version);
                  }}
                >
                  להחזיר
                </button>
              </li>
            ))}
          </ul>
          <p className="hint">גם מה שכתוב עכשיו יישמר, ואפשר יהיה לחזור אליו.</p>
        </Sheet>
      )}
    </>
  );
}
