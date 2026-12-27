import { artKeyFor, artUrl } from '../lib/art';
import { useNear } from '../hooks/useNear';
import { categoryOf, mainCategory, type Recipe } from '../types';

/** תמונה היא מאות אלפי אותיות, וגם loading="lazy" קורא את כולן. בספר של 300 מתכונים זו שנייה שלמה לפני שרואים משהו */
function Photo({ src, className }: { src: string; className: string }) {
  const [near, ref] = useNear();
  return near ? <img className={className} src={src} alt="" decoding="async" /> : <div ref={ref} className={className} />;
}

/** התמונה של המתכון. אין תמונה? איור מתאים על רקע בצבע הקטגוריה */
export default function RecipeImage({ recipe, className = '' }: { recipe: Pick<Recipe, 'title' | 'categories' | 'image' | 'emoji' | 'occasions'> & { id?: string }; className?: string }) {
  if (recipe.image) return <Photo className={`recipe-img ${className}`} src={recipe.image} />;
  const category = mainCategory(recipe);
  const url = artUrl(artKeyFor(recipe));
  return (
    <div className={`recipe-img placeholder cat-${category} ${className}`} aria-hidden="true">
      {url ? <img className="art" src={url} alt="" loading="lazy" decoding="async" /> : <span>{recipe.emoji || categoryOf(category).emoji}</span>}
    </div>
  );
}
