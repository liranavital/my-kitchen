import type { Recipe } from '../types';
import { categoryOf } from '../types';
import { formatMinutes } from '../lib/timers';
import { navigate } from '../hooks/useHashRoute';
import Icon from './Icon';
import { artKeyFor, artSvg, artUrl } from '../lib/art';
import { petalPopFrom } from '../lib/celebrate';
import { useEffect, useRef, useState } from 'react';

export function RecipeImage({ recipe, className = '' }: { recipe: Recipe; className?: string }) {
  if (recipe.image) return <img className={`recipe-img ${className}`} src={recipe.image} alt="" loading="lazy" decoding="async" />;
  const url = artUrl(artKeyFor(recipe));
  return (
    <div className={`recipe-img placeholder cat-${recipe.category} ${className}`} aria-hidden="true">
      {url ? <img className="art" src={url} alt="" loading="lazy" decoding="async" /> : <span>{recipe.emoji || categoryOf(recipe.category).emoji}</span>}
    </div>
  );
}

/**
 * תמונת הפתיחה של דף מתכון: תמונה אמיתית, או האיור (משובץ ישירות כדי שהאדים יזוזו).
 * נמתחת קצת כשמושכים למטה, וזזה לאט כשגוללים (פרלקסה).
 */
export function HeroArt({ recipe }: { recipe: Recipe }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    let frame = 0;
    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const y = window.scrollY;
        el.style.setProperty('--sy', `${Math.max(-200, Math.min(y, 600))}`);
      });
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', onScroll);
    };
  }, []);
  const svg = !recipe.image ? artSvg(artKeyFor(recipe)) : undefined;
  return (
    <div ref={ref} className={`hero-art ${recipe.image ? 'photo' : `placeholder cat-${recipe.category}`}`} aria-hidden="true">
      {recipe.image ? (
        <img className="hero-photo" src={recipe.image} alt="" />
      ) : svg ? (
        <div className="hero-svg" dangerouslySetInnerHTML={{ __html: svg }} />
      ) : (
        <span className="hero-emoji">{recipe.emoji || categoryOf(recipe.category).emoji}</span>
      )}
    </div>
  );
}

export function FavButton({ on, onToggle, className = '' }: { on: boolean; onToggle: () => void; className?: string }) {
  // הלב "פועם" רק ברגע הלחיצה – לא בכל פעם שהמסך מצויר מחדש
  const [popped, setPopped] = useState(false);
  return (
    <button
      className={`fav-btn ${on ? 'on' : ''} ${on && popped ? 'pop' : ''} ${className}`}
      aria-label={on ? 'הסרה מהאהובים' : 'הוספה לאהובים'}
      aria-pressed={on}
      onAnimationEnd={() => setPopped(false)}
      onClick={(e) => {
        e.stopPropagation();
        if (!on) {
          petalPopFrom(e.currentTarget);
          setPopped(true);
        }
        onToggle();
      }}
    >
      <Icon name="heart" size={20} filled={on} />
    </button>
  );
}

/**
 * פתיחת מתכון עם "צמיחה" של האיור מהכרטיס אל ראש דף המתכון (View Transitions, ספארי 18+).
 * השם ניתן רק לתמונה שנלחצה – כדי שלא יהיו שני אלמנטים עם אותו שם.
 */
export function openRecipe(r: Recipe, from?: Element | null) {
  const img = from?.querySelector('.recipe-img') as HTMLElement | null;
  if (img) img.style.setProperty('view-transition-name', 'recipe-art');
  navigate(`/recipe/${encodeURIComponent(r.id)}`);
}
const open = (r: Recipe, from?: Element | null) => openRecipe(r, from);

/** כרטיס מתכון: תמונה גדולה, והשם עליה בשכבת צבע עדינה */
export default function RecipeCard({ recipe, onToggleFavorite, size = 'grid' }: { recipe: Recipe; onToggleFavorite: () => void; size?: 'grid' | 'wide' }) {
  const total = (recipe.prepMinutes || 0) + (recipe.cookMinutes || 0);
  const cat = categoryOf(recipe.category);
  return (
    <article className={`card card-${size}`}>
      <RecipeImage recipe={recipe} />
      <div className="card-shade" aria-hidden="true" />
      {/* כפתור שקוף על כל הכרטיס: פתיחת המתכון. הלב הוא כפתור נפרד מעליו (לא בתוכו) */}
      <button className="card-hit" onClick={(e) => open(recipe, e.currentTarget.parentElement)} aria-label={`${recipe.title} – פתיחת המתכון`} />
      <FavButton on={recipe.favorite} onToggle={onToggleFavorite} />
      <div className="card-body" aria-hidden="true">
        <h3 className="card-title">{recipe.title}</h3>
        <div className="card-meta">
          <span>{cat.label}</span>
          {total > 0 && <span>· {formatMinutes(total)}</span>}
        </div>
      </div>
    </article>
  );
}
