import { useState } from 'react';
import { petalPopFrom } from '../lib/celebrate';
import Icon from './Icon';

/** לב: אהוב או לא. פריחה קטנה כשמוסיפים */
export default function FavButton({ on, title, onToggle }: { on: boolean; title: string; onToggle: () => void }) {
  // הלב "פועם" רק ברגע הלחיצה – לא בכל פעם שהמסך מצויר מחדש
  const [popped, setPopped] = useState(false);
  return (
    <button
      className={`fav-btn ${on ? 'on' : ''} ${on && popped ? 'pop' : ''}`}
      aria-label={on ? `${title}: להוציא מהאהובים` : `${title}: להוסיף לאהובים`}
      aria-pressed={on}
      onAnimationEnd={() => setPopped(false)}
      onClick={(e) => {
        if (!on) {
          petalPopFrom(e.currentTarget);
          setPopped(true);
        }
        onToggle();
      }}
    >
      <Icon name="heart" size={26} filled={on} />
    </button>
  );
}
