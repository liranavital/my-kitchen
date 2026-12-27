import { useMemo } from 'react';
import { categoryOf, type CategoryId, type Recipe } from '../../types';
import type { AddToBookFn } from '../../components/AddToBook';
import BackHeader from '../../components/BackHeader';
import Icon from '../../components/Icon';
import IdeaRows from '../../components/IdeaRows';
import { RecipeGrid } from '../../components/RecipeCard';
import { navigate } from '../../hooks/useHashRoute';
import { useNow, useNowPer } from '../../hooks/useNow';
import { useRemoved } from '../../hooks/useRemoved';
import { sceneUrl } from '../../lib/art';
import { ideasFor } from '../../lib/recipeSearch/demo';
import { searchRecipes } from '../../lib/search';

/** כל המתכונים מסוג אחד, או כל האהובים */
export default function CategoryPage({ category, recipes, onToggleFavorite, onAdd }: { category: CategoryId | 'favorites'; recipes: Recipe[]; onToggleFavorite: (r: Recipe) => void; onAdd: AddToBookFn }) {
  const favorites = category === 'favorites';
  const list = useMemo(() => searchRecipes(recipes, favorites ? { favoritesOnly: true } : { category }), [recipes, favorites, category]);
  const removed = useRemoved(recipes);
  const now = useNow();
  const today = useNowPer(now, now.toDateString());
  const ideas = useMemo(() => (favorites ? [] : ideasFor(category, [...recipes, ...removed], today)), [recipes, removed, favorites, category, today]);
  return (
    <div className="page">
      <BackHeader title={favorites ? 'האהובים שלי' : categoryOf(category).label} />
      {list.length > 0 ? (
        <div className="category-list">
          <RecipeGrid recipes={list} onToggleFavorite={onToggleFavorite} />
        </div>
      ) : (
        <div className="empty">
          {favorites && <img src={sceneUrl('notebook')} alt="" />}
          <p>עוד אין כאן מתכונים.</p>
          {favorites && <p>לוחצים על הלב שעל מתכון, והוא מופיע כאן.</p>}
          {favorites ? (
            <button className="btn btn-primary" onClick={() => navigate('/', true)}>
              לכל המתכונים
            </button>
          ) : (
            <button className="btn btn-primary" onClick={() => navigate('/add', true)}>
              <Icon name="plus" /> להוסיף מתכון
            </button>
          )}
        </div>
      )}
      {ideas.length > 0 && (
        <section>
          <h2 className="section-title">רעיונות שעוד לא בספר</h2>
          <IdeaRows ideas={ideas} onAdd={onAdd} />
        </section>
      )}
    </div>
  );
}
