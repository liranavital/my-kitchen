import type { Recipe } from '../types';
import { categoryOf } from '../types';
import { formatMinutes } from '../lib/timers';
import { navigate } from '../hooks/useHashRoute';

export function RecipeImage({ recipe, className = '' }: { recipe: Recipe; className?: string }) {
  if (recipe.image) return <img className={`recipe-img ${className}`} src={recipe.image} alt="" loading="lazy" />;
  return (
    <div className={`recipe-img placeholder cat-${recipe.category} ${className}`} aria-hidden="true">
      <span>{recipe.emoji || categoryOf(recipe.category).emoji}</span>
    </div>
  );
}

export default function RecipeCard({ recipe, onToggleFavorite }: { recipe: Recipe; onToggleFavorite: () => void }) {
  const total = (recipe.prepMinutes || 0) + (recipe.cookMinutes || 0);
  const cat = categoryOf(recipe.category);
  return (
    <article className="card" onClick={() => navigate(`/recipe/${encodeURIComponent(recipe.id)}`)}>
      <RecipeImage recipe={recipe} />
      <button
        className={`fav-btn ${recipe.favorite ? 'on' : ''}`}
        aria-label={recipe.favorite ? 'הסרה מהמועדפים' : 'הוספה למועדפים'}
        aria-pressed={recipe.favorite}
        onClick={(e) => {
          e.stopPropagation();
          onToggleFavorite();
        }}
      >
        {recipe.favorite ? '❤️' : '🤍'}
      </button>
      <div className="card-body">
        <h3 className="card-title">{recipe.title}</h3>
        <div className="card-meta">
          <span className="chip-sm">{cat.label}</span>
          {total > 0 && <span>⏱️ {formatMinutes(total)}</span>}
        </div>
      </div>
    </article>
  );
}
