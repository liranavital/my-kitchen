import { artKeyFor, artUrl } from '../lib/art';
import { useNear } from '../hooks/useNear';
import { categoryOf, mainCategory, type Recipe } from '../types';

/** תמונה שקופה בגודל נקודה */
const BLANK = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==';

/**
 * תמונה היא מאות אלפי אותיות, וגם loading="lazy" קורא את כולן. בספר של 300 מתכונים זו שנייה שלמה לפני שרואים משהו.
 * האלמנט הוא אותו אלמנט לפני ואחרי: כשמחליפים אותו הדפדפן קוטע את המעבר בין המסכים, והרשימה זזה.
 */
function LazyPhoto({ src, className }: { src: string; className: string }) {
  const [near, ref] = useNear();
  return <img ref={ref} className={className} src={near ? src : BLANK} alt="" decoding="async" />;
}

interface Props {
  recipe: Pick<Recipe, 'title' | 'categories' | 'image' | 'emoji' | 'occasions'>;
  className?: string;
  /** ברשימה ארוכה: התמונה נטענת רק כשהיא מתקרבת למסך */
  lazy?: boolean;
}

/** התמונה של המתכון. אין תמונה? איור מתאים על רקע בצבע הקטגוריה */
export default function RecipeImage({ recipe, className = '', lazy = false }: Props) {
  if (recipe.image) {
    const photo = { className: `recipe-img ${className}`, src: recipe.image };
    return lazy ? <LazyPhoto {...photo} /> : <img {...photo} alt="" loading="lazy" decoding="async" />;
  }
  const category = mainCategory(recipe);
  const url = artUrl(artKeyFor(recipe));
  return (
    <div className={`recipe-img placeholder cat-${category} ${className}`} aria-hidden="true">
      {url ? <img className="art" src={url} alt="" loading="lazy" decoding="async" /> : <span>{recipe.emoji || categoryOf(category).emoji}</span>}
    </div>
  );
}
