import { artKeyFor, artUrl } from '../lib/art';
import { categoryOf, mainCategory, type Recipe } from '../types';

/** התמונה של המתכון. אין תמונה? איור מתאים על רקע בצבע הקטגוריה */
export default function RecipeImage({ recipe, className = '' }: { recipe: Pick<Recipe, 'title' | 'categories' | 'image' | 'emoji' | 'occasions'> & { id?: string }; className?: string }) {
  if (recipe.image) return <img className={`recipe-img ${className}`} src={recipe.image} alt="" loading="lazy" decoding="async" />;
  const category = mainCategory(recipe);
  const url = artUrl(artKeyFor(recipe));
  return (
    <div className={`recipe-img placeholder cat-${category} ${className}`} aria-hidden="true">
      {url ? <img className="art" src={url} alt="" loading="lazy" decoding="async" /> : <span>{recipe.emoji || categoryOf(category).emoji}</span>}
    </div>
  );
}
