import type { Recipe } from '../types';
import { categoryOf } from '../types';
import { formatMinutes } from '../lib/timers';
import { navigate } from '../hooks/useHashRoute';
import Icon from './Icon';

export function RecipeImage({ recipe, className = '' }: { recipe: Recipe; className?: string }) {
  if (recipe.image) return <img className={`recipe-img ${className}`} src={recipe.image} alt="" loading="lazy" decoding="async" />;
  return (
    <div className={`recipe-img placeholder cat-${recipe.category} ${className}`} aria-hidden="true">
      <span>{recipe.emoji || categoryOf(recipe.category).emoji}</span>
    </div>
  );
}

export function FavButton({ on, onToggle, className = '' }: { on: boolean; onToggle: () => void; className?: string }) {
  return (
    <button
      className={`fav-btn ${on ? 'on' : ''} ${className}`}
      aria-label={on ? 'הסרה מהמועדפים' : 'הוספה למועדפים'}
      aria-pressed={on}
      onClick={(e) => {
        e.stopPropagation();
        onToggle();
      }}
    >
      <Icon name="heart" size={20} filled={on} />
    </button>
  );
}

const open = (r: Recipe) => navigate(`/recipe/${encodeURIComponent(r.id)}`);

/** כרטיס מתכון: תמונה גדולה, והשם עליה בשכבת צבע עדינה */
export default function RecipeCard({ recipe, onToggleFavorite, size = 'grid' }: { recipe: Recipe; onToggleFavorite: () => void; size?: 'grid' | 'wide' }) {
  const total = (recipe.prepMinutes || 0) + (recipe.cookMinutes || 0);
  const cat = categoryOf(recipe.category);
  return (
    <article className={`card card-${size}`} onClick={() => open(recipe)} role="link" tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && open(recipe)}>
      <RecipeImage recipe={recipe} />
      <div className="card-shade" aria-hidden="true" />
      <FavButton on={recipe.favorite} onToggle={onToggleFavorite} />
      <div className="card-body">
        <h3 className="card-title">{recipe.title}</h3>
        <div className="card-meta">
          <span>{cat.label}</span>
          {total > 0 && <span>· {formatMinutes(total)}</span>}
        </div>
      </div>
    </article>
  );
}
