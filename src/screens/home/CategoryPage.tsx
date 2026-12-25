import { useMemo } from 'react';
import { categoryOf, type CategoryId, type Recipe } from '../../types';
import BackHeader from '../../components/BackHeader';
import Icon from '../../components/Icon';
import { RecipeGrid } from '../../components/RecipeCard';
import { navigate } from '../../hooks/useHashRoute';
import { searchRecipes } from '../../lib/search';

/** כל המתכונים מסוג אחד, או כל האהובים */
export default function CategoryPage({ category, recipes, onToggleFavorite }: { category: CategoryId | 'favorites'; recipes: Recipe[]; onToggleFavorite: (r: Recipe) => void }) {
  const favorites = category === 'favorites';
  const list = useMemo(() => searchRecipes(recipes, favorites ? { favoritesOnly: true } : { category }), [recipes, favorites, category]);
  return (
    <div className="page">
      <BackHeader title={favorites ? 'האהובים שלי' : categoryOf(category).label} />
      {list.length > 0 ? (
        <div className="category-list">
          <RecipeGrid recipes={list} onToggleFavorite={onToggleFavorite} />
        </div>
      ) : (
        <div className="empty">
          <p>
            {favorites ? (
              <>
                עוד אין כאן מתכונים.
                <br />
                לוחצים על הלב שעל מתכון, והוא מופיע כאן.
              </>
            ) : (
              'עוד אין כאן מתכונים.'
            )}
          </p>
          {!favorites && (
            <button className="btn btn-primary" onClick={() => navigate('/add', true)}>
              <Icon name="plus" /> להוסיף מתכון
            </button>
          )}
        </div>
      )}
    </div>
  );
}
